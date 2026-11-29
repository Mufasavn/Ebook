import Foundation
import SwiftData

enum BookFormat: String, Codable {
    case pdf, epub
}

@Model
final class Book {
    var id: UUID
    var title: String
    var author: String
    var formatRaw: String
    /// Tên file (PDF) hoặc thư mục đã giải nén (EPUB) trong thư mục Books
    var fileName: String
    @Attribute(.externalStorage) var coverData: Data?
    var addedAt: Date
    var lastOpenedAt: Date?
    /// PDF: số trang · EPUB: số chương
    var totalPages: Int
    /// PDF: chỉ số trang hiện tại · EPUB: chỉ số chương hiện tại
    var currentPage: Int
    /// EPUB: vị trí cuộn trong chương (0…1)
    var currentProgress: Double
    var totalReadingSeconds: Double
    var isFinished: Bool
    var finishedAt: Date?
    var source: String

    @Relationship(deleteRule: .cascade, inverse: \Bookmark.book)
    var bookmarks: [Bookmark]? = []

    init(id: UUID = UUID(), title: String, author: String, format: BookFormat,
         fileName: String, coverData: Data?, totalPages: Int, source: String = "") {
        self.id = id
        self.title = title
        self.author = author
        self.formatRaw = format.rawValue
        self.fileName = fileName
        self.coverData = coverData
        self.addedAt = .now
        self.lastOpenedAt = nil
        self.totalPages = totalPages
        self.currentPage = 0
        self.currentProgress = 0
        self.totalReadingSeconds = 0
        self.isFinished = false
        self.finishedAt = nil
        self.source = source
    }

    var format: BookFormat { BookFormat(rawValue: formatRaw) ?? .pdf }

    var fileURL: URL { BookStorage.booksDir.appending(path: fileName) }

    var progressFraction: Double {
        guard totalPages > 0 else { return 0 }
        if isFinished { return 1 }
        switch format {
        case .pdf:
            return totalPages <= 1 ? 0 : Double(currentPage) / Double(totalPages - 1)
        case .epub:
            return min(1, (Double(currentPage) + currentProgress) / Double(totalPages))
        }
    }

    var sortedBookmarks: [Bookmark] {
        (bookmarks ?? []).sorted { ($0.page, $0.progress) < ($1.page, $1.progress) }
    }

    func markFinished(_ finished: Bool = true) {
        guard isFinished != finished else { return }
        isFinished = finished
        finishedAt = finished ? .now : nil
    }
}

@Model
final class Bookmark {
    var id: UUID
    var page: Int
    var progress: Double
    var label: String
    var snippet: String
    var createdAt: Date
    var book: Book?

    init(page: Int, progress: Double, label: String, snippet: String) {
        self.id = UUID()
        self.page = page
        self.progress = progress
        self.label = label
        self.snippet = snippet
        self.createdAt = .now
    }
}

/// Một phiên đọc – dùng để tính mục tiêu, chuỗi ngày (streak) và thống kê.
/// Không liên kết cứng với Book để thống kê vẫn còn khi xoá sách.
@Model
final class ReadingSession {
    var id: UUID
    var date: Date
    var seconds: Double
    var bookID: UUID?
    var bookTitle: String

    init(date: Date, seconds: Double, bookID: UUID?, bookTitle: String) {
        self.id = UUID()
        self.date = date
        self.seconds = seconds
        self.bookID = bookID
        self.bookTitle = bookTitle
    }
}
