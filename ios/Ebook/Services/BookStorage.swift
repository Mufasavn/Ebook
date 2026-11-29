import Foundation

enum BookStorage {
    static let booksDir: URL = {
        let url = URL.applicationSupportDirectory.appending(path: "Books", directoryHint: .isDirectory)
        try? FileManager.default.createDirectory(at: url, withIntermediateDirectories: true)
        return url
    }()

    static func translationsDir(for bookID: UUID) -> URL {
        booksDir.appending(path: "translations", directoryHint: .isDirectory)
            .appending(path: bookID.uuidString, directoryHint: .isDirectory)
    }

    static func deleteFiles(for book: Book) {
        let fm = FileManager.default
        try? fm.removeItem(at: book.fileURL)
        try? fm.removeItem(at: translationsDir(for: book.id))
    }

    static func usedBytes() -> Int64 {
        guard let e = FileManager.default.enumerator(at: booksDir, includingPropertiesForKeys: [.fileSizeKey]) else { return 0 }
        var total: Int64 = 0
        for case let url as URL in e {
            total += Int64((try? url.resourceValues(forKeys: [.fileSizeKey]).fileSize) ?? 0)
        }
        return total
    }
}

/// Lưu bản dịch từng chương để mở lại không phải dịch lại
enum TranslationCache {
    private static func url(bookID: UUID, chapter: Int) -> URL {
        BookStorage.translationsDir(for: bookID).appending(path: "\(chapter).json")
    }

    static func load(bookID: UUID, chapter: Int) -> [String]? {
        guard let data = try? Data(contentsOf: url(bookID: bookID, chapter: chapter)) else { return nil }
        return try? JSONDecoder().decode([String].self, from: data)
    }

    static func save(_ texts: [String], bookID: UUID, chapter: Int) {
        let dir = BookStorage.translationsDir(for: bookID)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        if let data = try? JSONEncoder().encode(texts) {
            try? data.write(to: url(bookID: bookID, chapter: chapter))
        }
    }
}
