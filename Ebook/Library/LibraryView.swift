import SwiftData
import SwiftUI
import UniformTypeIdentifiers

struct LibraryView: View {
    enum Filter: String, CaseIterable, Identifiable {
        case all = "Tất cả", reading = "Đang đọc", finished = "Đã đọc xong"
        var id: String { rawValue }
    }

    @Environment(\.modelContext) private var context
    @EnvironmentObject private var settings: AppSettings
    @Query(sort: \Book.addedAt, order: .reverse) private var books: [Book]

    @State private var reading: Book?
    @State private var filter: Filter = .all
    @State private var showImporter = false
    @State private var showLinkPrompt = false
    @State private var linkText = ""
    @State private var busy: String?
    @State private var toast: String?
    @State private var errorText: String?
    @State private var renaming: Book?
    @State private var renameText = ""
    @State private var deleting: Book?

    private let columns = [GridItem(.adaptive(minimum: 100, maximum: 150), spacing: 18)]

    private var sortedBooks: [Book] {
        books.sorted { ($0.lastOpenedAt ?? $0.addedAt) > ($1.lastOpenedAt ?? $1.addedAt) }
    }

    private var filteredBooks: [Book] {
        switch filter {
        case .all: return sortedBooks
        case .reading: return sortedBooks.filter { !$0.isFinished && $0.lastOpenedAt != nil }
        case .finished: return sortedBooks.filter { $0.isFinished }
        }
    }

    private var continueBook: Book? {
        sortedBooks.first { $0.lastOpenedAt != nil && !$0.isFinished }
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                if books.isEmpty {
                    emptyState
                } else {
                    VStack(alignment: .leading, spacing: 20) {
                        if let book = continueBook {
                            ContinueCard(book: book) { reading = book }
                        }
                        Picker("Lọc", selection: $filter) {
                            ForEach(Filter.allCases) { Text($0.rawValue).tag($0) }
                        }
                        .pickerStyle(.segmented)

                        LazyVGrid(columns: columns, alignment: .leading, spacing: 22) {
                            ForEach(filteredBooks) { book in
                                BookGridItem(book: book)
                                    .contentShape(Rectangle())
                                    .onTapGesture { reading = book }
                                    .contextMenu { contextMenu(for: book) }
                            }
                        }
                    }
                    .padding()
                }
            }
            .navigationTitle("Thư viện")
            .toolbar {
                ToolbarItem(placement: .primaryAction) {
                    Menu {
                        Button { showImporter = true } label: {
                            Label("Nhập file PDF / EPUB", systemImage: "folder")
                        }
                        Button {
                            linkText = UIPasteboard.general.string?.hasPrefix("http") == true ? (UIPasteboard.general.string ?? "") : ""
                            showLinkPrompt = true
                        } label: {
                            Label("Tải từ đường link", systemImage: "link")
                        }
                    } label: {
                        Image(systemName: "plus.circle.fill").font(.title3)
                    }
                }
            }
            .fileImporter(isPresented: $showImporter, allowedContentTypes: [.pdf, .epub],
                          allowsMultipleSelection: true, onCompletion: handleImport)
            .alert("Tải sách từ đường link", isPresented: $showLinkPrompt) {
                TextField("https://…", text: $linkText)
                    .keyboardType(.URL)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                Button("Tải về") { downloadLink() }
                Button("Huỷ", role: .cancel) {}
            } message: {
                Text("Dán link trực tiếp tới file PDF hoặc EPUB.")
            }
            .alert("Đổi tên sách", isPresented: Binding(get: { renaming != nil }, set: { if !$0 { renaming = nil } })) {
                TextField("Tên sách", text: $renameText)
                Button("Lưu") {
                    if let book = renaming, let name = renameText.nilIfEmpty { book.title = name }
                    renaming = nil
                }
                Button("Huỷ", role: .cancel) { renaming = nil }
            }
            .confirmationDialog("Xoá “\(deleting?.title ?? "")” khỏi máy?",
                                isPresented: Binding(get: { deleting != nil }, set: { if !$0 { deleting = nil } }),
                                titleVisibility: .visible) {
                Button("Xoá sách", role: .destructive) {
                    if let book = deleting {
                        BookStorage.deleteFiles(for: book)
                        context.delete(book)
                        try? context.save()
                    }
                    deleting = nil
                }
            } message: {
                Text("Thời gian đọc trong thống kê vẫn được giữ lại.")
            }
            .overlay { if let busy { BusyOverlay(text: busy) } }
            .toast($toast)
            .errorAlert($errorText)
            .fullScreenCover(item: $reading) { book in
                ReaderView(book: book).environmentObject(settings)
            }
        }
    }

    private var emptyState: some View {
        VStack(spacing: 18) {
            Image(systemName: "books.vertical")
                .font(.system(size: 64))
                .foregroundStyle(.tint)
                .padding(.top, 80)
            Text("Thư viện còn trống").font(.title2.weight(.bold))
            Text("Vào tab **Tìm sách** để tìm và tải sách, hoặc bấm **+** để nhập file PDF/EPUB có sẵn trong máy (app Tệp, iCloud Drive, Zalo, Telegram…).")
                .multilineTextAlignment(.center)
                .foregroundStyle(.secondary)
                .padding(.horizontal, 32)
            Button { showImporter = true } label: {
                Label("Nhập file sách", systemImage: "folder.badge.plus")
            }
            .buttonStyle(.borderedProminent)
        }
        .frame(maxWidth: .infinity)
    }

    @ViewBuilder
    private func contextMenu(for book: Book) -> some View {
        Button { reading = book } label: { Label("Đọc", systemImage: "book") }
        Button { book.markFinished(!book.isFinished) } label: {
            Label(book.isFinished ? "Đánh dấu chưa đọc xong" : "Đánh dấu đã đọc xong",
                  systemImage: book.isFinished ? "arrow.uturn.backward" : "checkmark.circle")
        }
        Button {
            book.currentPage = 0
            book.currentProgress = 0
            book.markFinished(false)
        } label: { Label("Đọc lại từ đầu", systemImage: "backward.end") }
        if !(book.bookmarks ?? []).isEmpty {
            Button(role: .destructive) {
                for b in book.bookmarks ?? [] { context.delete(b) }
                try? context.save()
                toast = "Đã xoá các trang đã lưu"
            } label: { Label("Xoá các trang đã lưu", systemImage: "bookmark.slash") }
        }
        Button {
            renameText = book.title
            renaming = book
        } label: { Label("Đổi tên", systemImage: "pencil") }
        Button(role: .destructive) { deleting = book } label: { Label("Xoá sách", systemImage: "trash") }
    }

    private func handleImport(_ result: Result<[URL], Error>) {
        switch result {
        case .failure(let error):
            errorText = error.localizedDescription
        case .success(let urls):
            Task { @MainActor in
                busy = "Đang nhập sách…"
                var added = 0
                for url in urls {
                    do {
                        try await BookImporter.importFile(at: url, into: context)
                        added += 1
                    } catch {
                        errorText = "\(url.lastPathComponent): \(error.localizedDescription)"
                    }
                }
                busy = nil
                if added > 0 { toast = "Đã thêm \(added) cuốn sách" }
            }
        }
    }

    private func downloadLink() {
        Task { @MainActor in
            guard let url = URL(string: linkText.trimmed), url.scheme?.hasPrefix("http") == true else {
                errorText = "Đường link không hợp lệ."
                return
            }
            busy = "Đang tải về…"
            defer { busy = nil }
            do {
                let file = try await Downloader.download(url)
                let book = try await BookImporter.importFile(at: file, into: context, source: url.host() ?? "")
                toast = "Đã thêm “\(book.title)”"
            } catch {
                errorText = error.localizedDescription
            }
        }
    }
}

// MARK: - Các thành phần

struct CoverView: View {
    let book: Book
    var width: CGFloat? = nil

    private static let palettes: [[Color]] = [
        [Color(hex: 0x8E5B3B), Color(hex: 0x4E2F1F)],
        [Color(hex: 0x2F5D62), Color(hex: 0x1B3335)],
        [Color(hex: 0x6B4E8C), Color(hex: 0x372650)],
        [Color(hex: 0x9C3D3D), Color(hex: 0x521F1F)],
        [Color(hex: 0x3D5A80), Color(hex: 0x1F2F45)],
        [Color(hex: 0x5C7A3A), Color(hex: 0x2F3F1D)],
    ]

    var body: some View {
        Group {
            if let data = book.coverData, let image = UIImage(data: data) {
                Image(uiImage: image).resizable().scaledToFill()
            } else {
                let seed = book.title.unicodeScalars.reduce(0) { $0 &+ Int($1.value) }
                LinearGradient(colors: Self.palettes[abs(seed) % Self.palettes.count],
                               startPoint: .topLeading, endPoint: .bottomTrailing)
                    .overlay {
                        VStack(spacing: 6) {
                            Text(book.title)
                                .font(.system(.footnote, design: .serif).weight(.bold))
                                .multilineTextAlignment(.center)
                                .lineLimit(5)
                            if !book.author.isEmpty {
                                Text(book.author).font(.caption2).opacity(0.8).lineLimit(2)
                            }
                        }
                        .foregroundStyle(.white)
                        .padding(8)
                    }
            }
        }
        .frame(width: width)
        .aspectRatio(2/3, contentMode: .fit)
        .clipShape(RoundedRectangle(cornerRadius: 6))
        .shadow(color: .black.opacity(0.18), radius: 5, x: 0, y: 3)
    }
}

struct BookGridItem: View {
    let book: Book

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            CoverView(book: book)
                .overlay(alignment: .topTrailing) {
                    if book.isFinished {
                        Image(systemName: "checkmark.circle.fill")
                            .font(.title3)
                            .foregroundStyle(.white, .green)
                            .padding(5)
                    }
                }
            Text(book.title).font(.footnote.weight(.semibold)).lineLimit(2)
            if !book.author.isEmpty {
                Text(book.author).font(.caption2).foregroundStyle(.secondary).lineLimit(1)
            }
            if book.lastOpenedAt != nil && !book.isFinished {
                ProgressView(value: book.progressFraction).tint(.orange)
            }
        }
    }
}

struct ContinueCard: View {
    let book: Book
    let onOpen: () -> Void

    var body: some View {
        HStack(spacing: 16) {
            CoverView(book: book, width: 72)
            VStack(alignment: .leading, spacing: 6) {
                Text("ĐANG ĐỌC").font(.caption2.weight(.bold)).foregroundStyle(.orange)
                Text(book.title).font(.headline).lineLimit(2)
                Text("\(Int(book.progressFraction * 100))% · \(Int(book.totalReadingSeconds / 60)) phút đã đọc")
                    .font(.caption).foregroundStyle(.secondary)
                Button(action: onOpen) {
                    Label("Đọc tiếp", systemImage: "book.fill").font(.subheadline.weight(.semibold))
                }
                .buttonStyle(.borderedProminent)
                .padding(.top, 2)
            }
            Spacer(minLength: 0)
        }
        .padding(14)
        .background(Color(.secondarySystemBackground), in: RoundedRectangle(cornerRadius: 16))
    }
}
