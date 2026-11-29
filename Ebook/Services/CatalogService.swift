import Foundation

struct CatalogItem: Identifiable, Hashable {
    enum Source: Hashable { case gutenberg, wikisource, openLibrary }

    let id: String
    let source: Source
    let title: String
    let author: String
    let detail: String
    let coverURL: URL?
    /// Link tải trực tiếp (nếu có)
    let downloadURL: URL?
    /// Trang web của cuốn sách
    let pageURL: URL?

    var sourceName: String {
        switch source {
        case .gutenberg: return "Project Gutenberg"
        case .wikisource: return "Wikisource"
        case .openLibrary: return "Open Library"
        }
    }
}

struct CatalogResults {
    var wikisource: [CatalogItem] = []
    var gutenberg: [CatalogItem] = []
    var openLibrary: [CatalogItem] = []
    var isEmpty: Bool { wikisource.isEmpty && gutenberg.isEmpty && openLibrary.isEmpty }
}

/// Tìm sách ở các kho sách miễn phí, hợp pháp
enum CatalogService {
    static func search(_ query: String) async -> CatalogResults {
        async let w = try? wikisource(query)
        async let g = try? gutenberg(query)
        async let o = try? openLibrary(query)
        return CatalogResults(wikisource: (await w) ?? [],
                              gutenberg: (await g) ?? [],
                              openLibrary: (await o) ?? [])
    }

    private static func fetch(_ url: URL) async throws -> Data {
        var request = URLRequest(url: url, timeoutInterval: 25)
        request.setValue("DocSach/1.0 (personal iOS reader)", forHTTPHeaderField: "User-Agent")
        let (data, response) = try await URLSession.shared.data(for: request)
        if let http = response as? HTTPURLResponse, !(200..<300).contains(http.statusCode) {
            throw URLError(.badServerResponse)
        }
        return data
    }

    // MARK: Wikisource tiếng Việt (văn học Việt Nam đã hết bản quyền)

    private struct WSResponse: Decodable {
        let query: Query?
        struct Query: Decodable { let search: [Hit] }
        struct Hit: Decodable { let title: String; let snippet: String }
    }

    static func wikisource(_ q: String) async throws -> [CatalogItem] {
        var c = URLComponents(string: "https://vi.wikisource.org/w/api.php")!
        c.queryItems = [
            .init(name: "action", value: "query"),
            .init(name: "list", value: "search"),
            .init(name: "srsearch", value: q),
            .init(name: "srnamespace", value: "0"),
            .init(name: "srlimit", value: "25"),
            .init(name: "format", value: "json"),
        ]
        let r = try JSONDecoder().decode(WSResponse.self, from: try await fetch(c.url!))
        var seen = Set<String>()
        var out: [CatalogItem] = []
        for hit in r.query?.search ?? [] {
            let root = hit.title.components(separatedBy: "/").first ?? hit.title
            guard seen.insert(root).inserted else { continue }
            var e = URLComponents(string: "https://ws-export.wmcloud.org/")!
            e.queryItems = [
                .init(name: "format", value: "epub"),
                .init(name: "lang", value: "vi"),
                .init(name: "page", value: root),
            ]
            let path = root.replacingOccurrences(of: " ", with: "_")
                .addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? ""
            out.append(CatalogItem(id: "w-\(root)", source: .wikisource, title: root, author: "",
                                   detail: hit.snippet.strippingHTML, coverURL: nil,
                                   downloadURL: e.url,
                                   pageURL: URL(string: "https://vi.wikisource.org/wiki/\(path)")))
        }
        return Array(out.prefix(10))
    }

    // MARK: Project Gutenberg (qua Gutendex)

    private struct GutendexResponse: Decodable {
        let results: [Item]
        struct Item: Decodable {
            let id: Int
            let title: String
            let authors: [Person]
            let languages: [String]
            let formats: [String: String]
        }
        struct Person: Decodable { let name: String }
    }

    private static func flipName(_ name: String) -> String {
        let parts = name.components(separatedBy: ", ")
        return parts.count == 2 ? "\(parts[1]) \(parts[0])" : name
    }

    private static func languageName(_ codes: [String]) -> String {
        let names: [String: String] = ["en": "Tiếng Anh", "fr": "Tiếng Pháp", "de": "Tiếng Đức",
                                       "es": "Tiếng Tây Ban Nha", "it": "Tiếng Ý", "ru": "Tiếng Nga",
                                       "zh": "Tiếng Trung", "ja": "Tiếng Nhật", "vi": "Tiếng Việt"]
        return codes.map { names[$0] ?? $0.uppercased() }.joined(separator: ", ")
    }

    static func gutenberg(_ q: String) async throws -> [CatalogItem] {
        var c = URLComponents(string: "https://gutendex.com/books/")!
        c.queryItems = [.init(name: "search", value: q)]
        let r = try JSONDecoder().decode(GutendexResponse.self, from: try await fetch(c.url!))
        return r.results.prefix(15).compactMap { b in
            guard let epub = b.formats.first(where: { $0.key.hasPrefix("application/epub+zip") })?.value,
                  let url = URL(string: epub.replacingOccurrences(of: "http://", with: "https://")) else { return nil }
            return CatalogItem(
                id: "g-\(b.id)", source: .gutenberg, title: b.title,
                author: b.authors.map { flipName($0.name) }.joined(separator: ", "),
                detail: languageName(b.languages),
                coverURL: b.formats["image/jpeg"].flatMap { URL(string: $0.replacingOccurrences(of: "http://", with: "https://")) },
                downloadURL: url,
                pageURL: URL(string: "https://www.gutenberg.org/ebooks/\(b.id)"))
        }
    }

    // MARK: Open Library (thông tin sách + bản đọc trên Internet Archive)

    private struct OLResponse: Decodable {
        let docs: [Doc]
        struct Doc: Decodable {
            let key: String
            let title: String
            let author_name: [String]?
            let cover_i: Int?
            let first_publish_year: Int?
            let ebook_access: String?
            let ia: [String]?
        }
    }

    static func openLibrary(_ q: String) async throws -> [CatalogItem] {
        var c = URLComponents(string: "https://openlibrary.org/search.json")!
        c.queryItems = [
            .init(name: "q", value: q),
            .init(name: "fields", value: "key,title,author_name,cover_i,first_publish_year,ebook_access,ia"),
            .init(name: "limit", value: "12"),
        ]
        let r = try JSONDecoder().decode(OLResponse.self, from: try await fetch(c.url!))
        return r.docs.map { d in
            let access: String
            var page = URL(string: "https://openlibrary.org\(d.key)")
            switch d.ebook_access {
            case "public":
                access = "Có bản đọc miễn phí"
                if let ia = d.ia?.first { page = URL(string: "https://archive.org/details/\(ia)") }
            case "borrowable", "printdisabled":
                access = "Có thể mượn trên Internet Archive"
            default:
                access = "Chỉ có thông tin sách"
            }
            let year = d.first_publish_year.map { "\($0) · " } ?? ""
            return CatalogItem(
                id: "o-\(d.key)", source: .openLibrary, title: d.title,
                author: (d.author_name ?? []).prefix(2).joined(separator: ", "),
                detail: year + access,
                coverURL: d.cover_i.map { URL(string: "https://covers.openlibrary.org/b/id/\($0)-M.jpg")! },
                downloadURL: nil, pageURL: page)
        }
    }
}
