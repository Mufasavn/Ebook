import SwiftData
import SwiftUI
import WebKit

/// Trình duyệt nhỏ trong app: tự bắt các file PDF/EPUB được tải về và đưa vào Thư viện
final class BrowserModel: NSObject, ObservableObject, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate {
    @Published var title = ""
    @Published var url: URL?
    @Published var canGoBack = false
    @Published var canGoForward = false
    @Published var progress: Double = 0
    @Published var isDocument = false
    @Published var activeDownloads = 0

    var onFileDownloaded: ((URL) -> Void)?
    var onError: ((String) -> Void)?

    private(set) lazy var webView: WKWebView = {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        let view = WKWebView(frame: .zero, configuration: config)
        view.navigationDelegate = self
        view.uiDelegate = self
        view.allowsBackForwardNavigationGestures = true
        observations = [
            view.observe(\.title, options: [.new]) { [weak self] v, _ in self?.title = v.title ?? "" },
            view.observe(\.url, options: [.new]) { [weak self] v, _ in self?.url = v.url },
            view.observe(\.canGoBack, options: [.new]) { [weak self] v, _ in self?.canGoBack = v.canGoBack },
            view.observe(\.canGoForward, options: [.new]) { [weak self] v, _ in self?.canGoForward = v.canGoForward },
            view.observe(\.estimatedProgress, options: [.new]) { [weak self] v, _ in self?.progress = v.estimatedProgress },
        ]
        return view
    }()

    private var observations: [NSKeyValueObservation] = []
    private var destinations: [ObjectIdentifier: URL] = [:]

    func saveCurrentDocument() {
        guard let url = webView.url else { return }
        webView.startDownload(using: URLRequest(url: url)) { [weak self] download in
            download.delegate = self
        }
    }

    // MARK: Navigation

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        decisionHandler(navigationAction.shouldPerformDownload ? .download : .allow)
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationResponse: WKNavigationResponse,
                 decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        let response = navigationResponse.response
        let mime = response.mimeType?.lowercased() ?? ""
        let ext = response.url?.pathExtension.lowercased() ?? ""
        let disposition = (response as? HTTPURLResponse)?.value(forHTTPHeaderField: "Content-Disposition")?.lowercased() ?? ""
        let isEPUB = mime == "application/epub+zip" || ext == "epub"
        let isPDF = mime == "application/pdf" || ext == "pdf"

        if navigationResponse.isForMainFrame { isDocument = isPDF }

        if isEPUB || disposition.contains("attachment") || !navigationResponse.canShowMIMEType {
            decisionHandler(.download)
        } else {
            decisionHandler(.allow)
        }
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
        download.delegate = self
    }

    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) {
        download.delegate = self
    }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        // Link mở tab mới → mở luôn trong cửa sổ hiện tại
        if navigationAction.targetFrame == nil { webView.load(navigationAction.request) }
        return nil
    }

    // MARK: Download

    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse,
                  suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
        let dir = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString, directoryHint: .isDirectory)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let dest = dir.appending(path: suggestedFilename.isEmpty ? "book" : suggestedFilename)
        destinations[ObjectIdentifier(download)] = dest
        activeDownloads += 1
        completionHandler(dest)
    }

    func downloadDidFinish(_ download: WKDownload) {
        activeDownloads = max(0, activeDownloads - 1)
        if let dest = destinations.removeValue(forKey: ObjectIdentifier(download)) {
            onFileDownloaded?(dest)
        }
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        activeDownloads = max(0, activeDownloads - 1)
        destinations.removeValue(forKey: ObjectIdentifier(download))
        onError?("Tải về thất bại: \(error.localizedDescription)")
    }
}

private struct BrowserWebView: UIViewRepresentable {
    let model: BrowserModel
    let startURL: URL

    func makeUIView(context: Context) -> WKWebView {
        let view = model.webView
        if view.url == nil { view.load(URLRequest(url: startURL)) }
        return view
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}
}

struct WebBrowserView: View {
    let startURL: URL
    @Environment(\.modelContext) private var context
    @Environment(\.dismiss) private var dismiss
    @StateObject private var model = BrowserModel()
    @State private var toast: String?
    @State private var errorText: String?
    @State private var importing = false

    var body: some View {
        NavigationStack {
            BrowserWebView(model: model, startURL: startURL)
                .ignoresSafeArea(edges: .bottom)
                .overlay(alignment: .top) {
                    if model.progress < 1 {
                        ProgressView(value: model.progress).progressViewStyle(.linear)
                    }
                }
                .overlay {
                    if importing || model.activeDownloads > 0 {
                        BusyOverlay(text: model.activeDownloads > 0 ? "Đang tải sách về…" : "Đang thêm vào Thư viện…")
                    }
                }
                .navigationTitle(model.title.isEmpty ? (model.url?.host() ?? "") : model.title)
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) {
                        Button("Xong") { dismiss() }
                    }
                    ToolbarItemGroup(placement: .bottomBar) {
                        Button { model.webView.goBack() } label: { Image(systemName: "chevron.backward") }
                            .disabled(!model.canGoBack)
                        Button { model.webView.goForward() } label: { Image(systemName: "chevron.forward") }
                            .disabled(!model.canGoForward)
                        Spacer()
                        if model.isDocument {
                            Button { model.saveCurrentDocument() } label: {
                                Label("Lưu vào Thư viện", systemImage: "square.and.arrow.down")
                                    .labelStyle(.titleAndIcon)
                            }
                            .buttonStyle(.borderedProminent)
                        }
                        Spacer()
                        Button { model.webView.reload() } label: { Image(systemName: "arrow.clockwise") }
                        if let url = model.url {
                            ShareLink(item: url) { Image(systemName: "square.and.arrow.up") }
                        }
                    }
                }
                .toast($toast)
                .errorAlert($errorText)
                .onAppear {
                    model.onFileDownloaded = { file in
                        Task { @MainActor in
                            importing = true
                            defer { importing = false }
                            do {
                                let book = try await BookImporter.importFile(at: file, into: context,
                                                                             source: model.url?.host() ?? "")
                                toast = "✅ Đã thêm “\(book.title)” vào Thư viện"
                            } catch {
                                errorText = error.localizedDescription
                            }
                        }
                    }
                    model.onError = { message in
                        Task { @MainActor in errorText = message }
                    }
                }
        }
    }
}
