import Foundation

struct EPUBBook {
    let rootDir: URL
    let title: String?
    let author: String?
    let spine: [URL]
    let coverURL: URL?
}

enum EPUBParser {
    static func parse(rootDir: URL) throws -> EPUBBook {
        let containerURL = rootDir.appending(path: "META-INF/container.xml")
        let containerDelegate = ContainerDelegate()
        let p1 = XMLParser(data: try Data(contentsOf: containerURL))
        p1.delegate = containerDelegate
        p1.parse()
        guard let opfPath = containerDelegate.rootfile else {
            throw ImportError.unreadable("EPUB bị lỗi (thiếu container.xml).")
        }

        let opfURL = rootDir.appending(path: opfPath)
        let opfDir = opfURL.deletingLastPathComponent()
        let opf = OPFDelegate()
        let p2 = XMLParser(data: try Data(contentsOf: opfURL))
        p2.shouldProcessNamespaces = true
        p2.delegate = opf
        p2.parse()

        func resolve(_ href: String) -> URL {
            let clean = href.components(separatedBy: "#").first ?? href
            return opfDir.appending(path: clean.removingPercentEncoding ?? clean)
        }

        let spine = opf.spine
            .compactMap { opf.manifest[$0] }
            .filter { $0.mediaType.contains("html") }
            .map { resolve($0.href) }

        var coverItem = opf.manifest.values.first { $0.properties.contains("cover-image") }
        if coverItem == nil, let cid = opf.coverID { coverItem = opf.manifest[cid] }
        if coverItem == nil {
            coverItem = opf.manifest.values.first {
                $0.mediaType.hasPrefix("image/") &&
                ($0.id.lowercased().contains("cover") || $0.href.lowercased().contains("cover"))
            }
        }
        if let c = coverItem, !c.mediaType.hasPrefix("image/") { coverItem = nil }

        return EPUBBook(rootDir: rootDir, title: opf.title, author: opf.author,
                        spine: spine, coverURL: coverItem.map { resolve($0.href) })
    }

    /// Lấy tiêu đề chương từ thẻ h1–h3 hoặc <title>
    static func chapterTitle(for url: URL) -> String? {
        guard let s = try? String(contentsOf: url, encoding: .utf8) else { return nil }
        let patterns = ["<h[1-3][^>]*>([\\s\\S]*?)</h[1-3]>", "<title[^>]*>([\\s\\S]*?)</title>"]
        for pattern in patterns {
            guard let regex = try? NSRegularExpression(pattern: pattern, options: [.caseInsensitive]),
                  let match = regex.firstMatch(in: s, range: NSRange(s.startIndex..., in: s)),
                  let range = Range(match.range(at: 1), in: s) else { continue }
            let text = String(s[range]).strippingHTML
            if !text.isEmpty && text.count < 120 { return text }
        }
        return nil
    }
}

private final class ContainerDelegate: NSObject, XMLParserDelegate {
    var rootfile: String?

    func parser(_ parser: XMLParser, didStartElement elementName: String, namespaceURI: String?,
                qualifiedName qName: String?, attributes attributeDict: [String: String] = [:]) {
        if rootfile == nil, elementName == "rootfile" || elementName.hasSuffix(":rootfile") {
            rootfile = attributeDict["full-path"]
        }
    }
}

private final class OPFDelegate: NSObject, XMLParserDelegate {
    struct Item {
        let id: String
        let href: String
        let mediaType: String
        let properties: String
    }

    var manifest: [String: Item] = [:]
    var spine: [String] = []
    var title: String?
    var author: String?
    var coverID: String?

    private var current: String?
    private var buffer = ""

    func parser(_ parser: XMLParser, didStartElement elementName: String, namespaceURI: String?,
                qualifiedName qName: String?, attributes attributeDict: [String: String] = [:]) {
        switch elementName {
        case "title", "creator":
            current = elementName
            buffer = ""
        case "meta":
            if attributeDict["name"] == "cover" { coverID = attributeDict["content"] }
        case "item":
            if let id = attributeDict["id"], let href = attributeDict["href"] {
                manifest[id] = Item(id: id, href: href,
                                    mediaType: attributeDict["media-type"] ?? "",
                                    properties: attributeDict["properties"] ?? "")
            }
        case "itemref":
            if let idref = attributeDict["idref"] { spine.append(idref) }
        default:
            break
        }
    }

    func parser(_ parser: XMLParser, foundCharacters string: String) {
        if current != nil { buffer += string }
    }

    func parser(_ parser: XMLParser, didEndElement elementName: String, namespaceURI: String?,
                qualifiedName qName: String?) {
        guard elementName == current else { return }
        let text = buffer.trimmed
        if !text.isEmpty {
            if elementName == "title", title == nil { title = text }
            if elementName == "creator", author == nil { author = text }
        }
        current = nil
    }
}
