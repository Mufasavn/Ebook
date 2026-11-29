import Foundation
import PDFKit
import SwiftData
import UIKit
import ZIPFoundation

enum ImportError: LocalizedError {
    case unsupported
    case unreadable(String)

    var errorDescription: String? {
        switch self {
        case .unsupported: return "File này không phải PDF hoặc EPUB."
        case .unreadable(let reason): return reason
        }
    }
}

struct PreparedBook {
    let id: UUID
    let title: String
    let author: String
    let format: BookFormat
    let fileName: String
    let cover: Data?
    let totalPages: Int
}

enum BookImporter {
    /// Nhận dạng định dạng theo đuôi file, nếu không có thì đọc vài byte đầu
    static func detectFormat(_ url: URL) -> BookFormat? {
        switch url.pathExtension.lowercased() {
        case "pdf": return .pdf
        case "epub": return .epub
        default: break
        }
        guard let handle = try? FileHandle(forReadingFrom: url) else { return nil }
        defer { try? handle.close() }
        let head = (try? handle.read(upToCount: 1024)) ?? Data()
        if head.starts(with: [0x50, 0x4B, 0x03, 0x04]) { return .epub }
        if let range = head.range(of: Data("%PDF".utf8)), range.lowerBound < 1024 { return .pdf }
        return nil
    }

    private static func cleanFileTitle(_ url: URL) -> String {
        url.deletingPathExtension().lastPathComponent
            .replacingOccurrences(of: "_", with: " ")
            .replacingOccurrences(of: "-", with: " ")
            .replacingOccurrences(of: "\\s+", with: " ", options: .regularExpression)
            .trimmed
    }

    private static func usablePDFTitle(_ s: String?) -> String? {
        guard let s = s?.nilIfEmpty, s.count > 2 else { return nil }
        let lower = s.lowercased()
        let junk = ["microsoft word", ".doc", "untitled", ".indd", ".pdf", "document"]
        return junk.contains(where: lower.contains) ? nil : s
    }

    static func prepare(from src: URL, suggestedTitle: String?, suggestedAuthor: String?) throws -> PreparedBook {
        let accessing = src.startAccessingSecurityScopedResource()
        defer { if accessing { src.stopAccessingSecurityScopedResource() } }

        guard let format = detectFormat(src) else { throw ImportError.unsupported }
        let id = UUID()
        let fm = FileManager.default

        switch format {
        case .pdf:
            let name = "\(id.uuidString).pdf"
            let dest = BookStorage.booksDir.appending(path: name)
            try fm.copyItem(at: src, to: dest)
            guard let doc = PDFDocument(url: dest), doc.pageCount > 0 else {
                try? fm.removeItem(at: dest)
                throw ImportError.unreadable("Không mở được file PDF (file hỏng hoặc có mật khẩu).")
            }
            let attrs = doc.documentAttributes ?? [:]
            let pdfTitle = usablePDFTitle(attrs[PDFDocumentAttribute.titleAttribute] as? String)
            let pdfAuthor = (attrs[PDFDocumentAttribute.authorAttribute] as? String)?.nilIfEmpty
            var cover: Data?
            if let page = doc.page(at: 0) {
                cover = page.thumbnail(of: CGSize(width: 360, height: 520), for: .mediaBox)
                    .jpegData(compressionQuality: 0.8)
            }
            return PreparedBook(
                id: id,
                title: suggestedTitle?.nilIfEmpty ?? pdfTitle ?? cleanFileTitle(src),
                author: suggestedAuthor?.nilIfEmpty ?? pdfAuthor ?? "",
                format: .pdf, fileName: name, cover: cover, totalPages: doc.pageCount)

        case .epub:
            let dirName = id.uuidString
            let dest = BookStorage.booksDir.appending(path: dirName, directoryHint: .isDirectory)
            try fm.createDirectory(at: dest, withIntermediateDirectories: true)
            do {
                try fm.unzipItem(at: src, to: dest)
                let epub = try EPUBParser.parse(rootDir: dest)
                guard !epub.spine.isEmpty else { throw ImportError.unreadable("EPUB không có nội dung.") }
                let cover = epub.coverURL.flatMap { try? Data(contentsOf: $0) }
                    .flatMap { UIImage(data: $0) }
                    .flatMap { $0.preparingThumbnail(of: CGSize(width: 360, height: 520)) ?? $0 }
                    .flatMap { $0.jpegData(compressionQuality: 0.8) }
                return PreparedBook(
                    id: id,
                    title: suggestedTitle?.nilIfEmpty ?? epub.title?.nilIfEmpty ?? cleanFileTitle(src),
                    author: suggestedAuthor?.nilIfEmpty ?? epub.author ?? "",
                    format: .epub, fileName: dirName, cover: cover, totalPages: epub.spine.count)
            } catch {
                try? fm.removeItem(at: dest)
                if let e = error as? ImportError { throw e }
                throw ImportError.unreadable("Không đọc được file EPUB.")
            }
        }
    }

    @MainActor
    @discardableResult
    static func importFile(at src: URL, into context: ModelContext,
                           title: String? = nil, author: String? = nil,
                           source: String = "") async throws -> Book {
        let prepared = try await Task.detached(priority: .userInitiated) {
            try prepare(from: src, suggestedTitle: title, suggestedAuthor: author)
        }.value
        let book = Book(id: prepared.id, title: prepared.title, author: prepared.author,
                        format: prepared.format, fileName: prepared.fileName,
                        coverData: prepared.cover, totalPages: prepared.totalPages, source: source)
        context.insert(book)
        try? context.save()
        return book
    }
}

enum Downloader {
    /// Tải file về thư mục tạm, giữ tên file gốc do máy chủ gợi ý
    static func download(_ url: URL) async throws -> URL {
        var request = URLRequest(url: url, timeoutInterval: 120)
        request.setValue("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
                         forHTTPHeaderField: "User-Agent")
        let (tmp, response) = try await URLSession.shared.download(for: request)
        if let http = response as? HTTPURLResponse, !(200..<300).contains(http.statusCode) {
            throw ImportError.unreadable("Máy chủ trả về lỗi \(http.statusCode).")
        }
        var name = response.suggestedFilename ?? url.lastPathComponent
        if name.isEmpty { name = "book" }
        let dir = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString, directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let dest = dir.appending(path: name)
        try FileManager.default.moveItem(at: tmp, to: dest)
        return dest
    }
}
