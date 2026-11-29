import SwiftData
import SwiftUI

struct SearchView: View {
    @Environment(\.modelContext) private var context
    @EnvironmentObject private var settings: AppSettings
    @Query private var books: [Book]

    @State private var query = ""
    @State private var lastQuery = ""
    @State private var results = CatalogResults()
    @State private var isSearching = false
    @State private var downloading: Set<String> = []
    @State private var browser: IdentifiableURL?
    @State private var toast: String?
    @State private var errorText: String?

    private let suggestions = ["Truyện Kiều", "Số đỏ", "Tắt đèn", "Chí Phèo", "Lục Vân Tiên",
                               "Sherlock Holmes", "Pride and Prejudice", "Hemingway", "Jules Verne"]

    var body: some View {
        NavigationStack {
            List {
                if lastQuery.isEmpty {
                    introSection
                } else {
                    Section {
                        Button { openWebSearch(lastQuery) } label: {
                            Label("Tìm “\(lastQuery)” trên Internet", systemImage: "globe")
                                .font(.body.weight(.medium))
                        }
                    } footer: {
                        Text("Mở trình duyệt ngay trong app. Khi bạn bấm tải một file PDF/EPUB, sách sẽ tự động vào Thư viện.")
                    }

                    if isSearching {
                        HStack { Spacer(); ProgressView("Đang tìm trong các kho sách…"); Spacer() }
                            .listRowBackground(Color.clear)
                    }

                    if !results.wikisource.isEmpty {
                        Section {
                            ForEach(results.wikisource) { row($0) }
                        } header: {
                            Text("Văn học Việt Nam · Wikisource")
                        } footer: {
                            Text("Tác phẩm đã hết bản quyền, tải về dạng EPUB.")
                        }
                    }
                    if !results.gutenberg.isEmpty {
                        Section {
                            ForEach(results.gutenberg) { row($0) }
                        } header: {
                            Text("Sách nước ngoài miễn phí · Project Gutenberg")
                        } footer: {
                            Text("Phần lớn là bản gốc tiếng Anh. Khi đọc, bấm **Dịch → Tự dịch từng chương** để đọc song ngữ hoặc chỉ tiếng Việt.")
                        }
                    }
                    if !results.openLibrary.isEmpty {
                        Section("Thông tin sách · Open Library") {
                            ForEach(results.openLibrary) { row($0) }
                        }
                    }
                    if !isSearching && results.isEmpty {
                        Text("Không thấy trong các kho sách miễn phí. Thử bấm “Tìm trên Internet” ở trên nhé.")
                            .foregroundStyle(.secondary)
                    }
                }
            }
            .navigationTitle("Tìm sách")
            .searchable(text: $query, placement: .navigationBarDrawer(displayMode: .always),
                        prompt: "Tên sách hoặc tác giả")
            .onSubmit(of: .search) { runSearch(query) }
            .sheet(item: $browser) { item in
                WebBrowserView(startURL: item.url).environmentObject(settings)
            }
            .toast($toast)
            .errorAlert($errorText)
        }
    }

    private var introSection: some View {
        Group {
            Section {
                VStack(alignment: .leading, spacing: 10) {
                    Label("Gõ tên sách rồi bấm Tìm", systemImage: "magnifyingglass")
                        .font(.headline)
                    Text("App tìm cùng lúc trong:\n• Wikisource – văn học Việt Nam kinh điển\n• Project Gutenberg – sách nước ngoài miễn phí\n• Open Library – thông tin & ảnh bìa\n• Internet – mở trình duyệt, tải PDF/EPUB về Thư viện")
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                }
                .padding(.vertical, 4)
            }
            Section("Gợi ý") {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 8) {
                        ForEach(suggestions, id: \.self) { s in
                            Button(s) {
                                query = s
                                runSearch(s)
                            }
                            .buttonStyle(.bordered)
                            .buttonBorderShape(.capsule)
                        }
                    }
                    .padding(.vertical, 4)
                }
            }
        }
    }

    private func row(_ item: CatalogItem) -> some View {
        HStack(spacing: 12) {
            AsyncImage(url: item.coverURL) { image in
                image.resizable().scaledToFill()
            } placeholder: {
                ZStack {
                    Color.secondary.opacity(0.15)
                    Image(systemName: "book.closed").foregroundStyle(.secondary)
                }
            }
            .frame(width: 44, height: 64)
            .clipShape(RoundedRectangle(cornerRadius: 4))

            VStack(alignment: .leading, spacing: 3) {
                Text(item.title).font(.subheadline.weight(.semibold)).lineLimit(2)
                if !item.author.isEmpty {
                    Text(item.author).font(.caption).foregroundStyle(.secondary).lineLimit(1)
                }
                if !item.detail.isEmpty {
                    Text(item.detail).font(.caption2).foregroundStyle(.tertiary).lineLimit(2)
                }
            }
            Spacer(minLength: 8)
            actionButton(item)
        }
    }

    @ViewBuilder
    private func actionButton(_ item: CatalogItem) -> some View {
        if downloading.contains(item.id) {
            ProgressView()
        } else if item.downloadURL != nil && books.contains(where: { $0.title == item.title }) {
            Image(systemName: "checkmark.circle.fill").font(.title2).foregroundStyle(.green)
        } else if item.downloadURL != nil {
            Button { download(item) } label: {
                Image(systemName: "arrow.down.circle.fill").font(.title2)
            }
            .buttonStyle(.borderless)
        } else if let page = item.pageURL {
            Button { browser = IdentifiableURL(url: page) } label: {
                Image(systemName: "safari").font(.title2)
            }
            .buttonStyle(.borderless)
        }
    }

    private func runSearch(_ text: String) {
        let q = text.trimmed
        guard !q.isEmpty else { return }
        lastQuery = q
        results = CatalogResults()
        isSearching = true
        Task { @MainActor in
            let r = await CatalogService.search(q)
            guard lastQuery == q else { return }
            results = r
            isSearching = false
        }
    }

    private func openWebSearch(_ q: String) {
        var c = URLComponents(string: "https://www.google.com/search")!
        c.queryItems = [.init(name: "q", value: q)]
        if let url = c.url { browser = IdentifiableURL(url: url) }
    }

    private func download(_ item: CatalogItem) {
        guard let url = item.downloadURL else { return }
        downloading.insert(item.id)
        Task { @MainActor in
            defer { downloading.remove(item.id) }
            do {
                let file = try await Downloader.download(url)
                let book = try await BookImporter.importFile(at: file, into: context, title: item.title,
                                                             author: item.author.nilIfEmpty, source: item.sourceName)
                toast = "Đã thêm “\(book.title)” vào Thư viện"
            } catch {
                errorText = error.localizedDescription
            }
        }
    }
}
