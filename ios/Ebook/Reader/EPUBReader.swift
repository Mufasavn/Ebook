import SwiftUI
import UIKit
import WebKit

final class EPUBController: ObservableObject {
    weak var webView: WKWebView?

    func selectedText(_ completion: @escaping (String?) -> Void) {
        guard let webView else { return completion(nil) }
        webView.evaluateJavaScript("window.getSelection().toString()") { result, _ in
            completion((result as? String)?.nilIfEmpty)
        }
    }

    func visibleText(_ completion: @escaping (String) -> Void) {
        guard let webView else { return completion("") }
        webView.evaluateJavaScript("window.__visibleText ? window.__visibleText() : ''") { result, _ in
            completion((result as? String) ?? "")
        }
    }

    func paragraphs(_ completion: @escaping ([String]) -> Void) {
        guard let webView else { return completion([]) }
        webView.evaluateJavaScript("window.__collectParagraphs ? window.__collectParagraphs() : []") { result, _ in
            completion((result as? [String]) ?? [])
        }
    }

    func insertTranslations(_ texts: [String], bilingual: Bool) {
        guard let data = try? JSONEncoder().encode(texts), let json = String(data: data, encoding: .utf8) else { return }
        webView?.evaluateJavaScript("window.__insertTranslations && window.__insertTranslations(\(json), \(bilingual))")
    }

    func removeTranslations() {
        webView?.evaluateJavaScript("window.__removeTranslations && window.__removeTranslations()")
    }

    func scroll(to fraction: Double) {
        webView?.evaluateJavaScript("window.__scrollToFraction && window.__scrollToFraction(\(fraction))")
    }
}

enum ReaderCSS {
    static func make(theme: ReaderTheme, settings: AppSettings) -> String {
        let link = theme.isDark ? "#8FB3E0" : "#2F5F98"
        let tr = theme.isDark ? "#E0C48A" : "#7A4E12"
        let trBorder = theme.isDark ? "rgba(224,196,138,.45)" : "rgba(122,78,18,.35)"
        return """
        html, body { background: \(theme.bgCSS) !important; color: \(theme.textCSS) !important; -webkit-text-size-adjust: 100%; }
        body { font-family: \(settings.readerFont.css) !important; font-size: \(Int(settings.fontSize))px !important;
               line-height: \(String(format: "%.2f", settings.lineHeight)) !important; margin: 0 !important;
               padding: 20px 22px 140px 22px !important; text-align: justify; -webkit-hyphens: auto; hyphens: auto;
               word-wrap: break-word; -webkit-tap-highlight-color: transparent; }
        body * { color: inherit !important; background-color: transparent !important; font-family: inherit !important; line-height: inherit !important; }
        p { margin-top: 0 !important; margin-bottom: 0.9em !important; }
        h1, h2, h3, h4 { line-height: 1.3 !important; text-align: left; }
        img, svg, image, video { max-width: 100% !important; height: auto !important; }
        a { color: \(link) !important; text-decoration: none !important; }
        .__tr { color: \(tr) !important; margin: -0.35em 0 1.1em 0 !important; padding-left: 0.7em;
                border-left: 3px solid \(trBorder); text-align: left; }
        .__tr_hidden + .__tr { color: inherit !important; border-left: none; padding-left: 0; margin: 0 0 0.9em 0 !important; text-align: justify; }
        .__tr_hidden { display: none !important; }
        """
    }
}

private enum ReaderJS {
    static func start(css: String) -> String {
        """
        (function(){
          var css = \(css.jsLiteral);
          function apply(){
            var s = document.getElementById('__reader_style');
            if (s && s.parentNode) { s.parentNode.removeChild(s); }
            s = document.createElement('style'); s.id = '__reader_style'; s.textContent = css;
            (document.head || document.documentElement).appendChild(s);
          }
          window.__applyStyle = function(c){ css = c; apply(); };
          window.__reapply = apply;
          if (!document.querySelector('meta[name=viewport]')) {
            var m = document.createElement('meta'); m.name = 'viewport';
            m.content = 'width=device-width, initial-scale=1, maximum-scale=1';
            (document.head || document.documentElement).appendChild(m);
          }
          apply();
        })();
        """
    }

    static let end = """
    (function(){
      if (window.__reapply) window.__reapply();
      var post = function(o){ try { window.webkit.messageHandlers.reader.postMessage(o); } catch(e) {} };
      function maxScroll(){ return document.documentElement.scrollHeight - window.innerHeight; }
      function frac(){ var h = maxScroll(); return h > 0 ? Math.min(1, Math.max(0, window.scrollY / h)) : 1; }
      var t = null;
      window.addEventListener('scroll', function(){
        if (t) return;
        t = setTimeout(function(){ t = null; post({type: 'progress', value: frac()}); }, 250);
      }, {passive: true});
      window.__scrollToFraction = function(f){ window.scrollTo(0, Math.max(0, maxScroll() * f)); };
      window.__tap = function(fx, cx, cy){
        var sel = window.getSelection();
        if (sel && sel.toString().length > 0) { sel.removeAllRanges(); return 'none'; }
        var el = document.elementFromPoint(cx, cy);
        if (el && el.closest && el.closest('a')) return 'none';
        var page = window.innerHeight * 0.88;
        var atBottom = window.scrollY >= maxScroll() - 4;
        var atTop = window.scrollY <= 2;
        if (fx > 0.72) { if (atBottom) return 'next'; window.scrollBy({top: page, behavior: 'smooth'}); return 'none'; }
        if (fx < 0.28) { if (atTop) return 'prev'; window.scrollBy({top: -page, behavior: 'smooth'}); return 'none'; }
        return 'center';
      };
      var SEL = 'p,h1,h2,h3,h4,h5,h6,li,blockquote,dd,dt,figcaption';
      window.__collectParagraphs = function(){
        var out = []; var i = 0;
        document.body.querySelectorAll(SEL).forEach(function(el){
          if (el.parentElement && el.parentElement.closest(SEL)) return;
          var tx = (el.innerText || '').trim();
          if (tx.length < 2) { el.removeAttribute('data-tr-idx'); return; }
          el.setAttribute('data-tr-idx', i); i++; out.push(tx);
        });
        return out;
      };
      window.__insertTranslations = function(arr, bilingual){
        document.querySelectorAll('.__tr').forEach(function(n){ n.remove(); });
        document.querySelectorAll('[data-tr-idx]').forEach(function(el){
          var tx = arr[parseInt(el.getAttribute('data-tr-idx'))];
          if (!tx) return;
          var d = document.createElement('div'); d.className = '__tr'; d.textContent = tx;
          if (bilingual) el.classList.remove('__tr_hidden'); else el.classList.add('__tr_hidden');
          el.insertAdjacentElement('afterend', d);
        });
      };
      window.__removeTranslations = function(){
        document.querySelectorAll('.__tr').forEach(function(n){ n.remove(); });
        document.querySelectorAll('.__tr_hidden').forEach(function(n){ n.classList.remove('__tr_hidden'); });
      };
      window.__visibleText = function(){
        var els = document.body.querySelectorAll('p,h1,h2,h3,li,blockquote');
        for (var k = 0; k < els.length; k++) {
          var r = els[k].getBoundingClientRect();
          if (r.bottom > 0 && (els[k].innerText || '').trim().length > 0) return els[k].innerText.trim().substring(0, 140);
        }
        return '';
      };
    })();
    """
}

private final class WeakScriptHandler: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ target: WKScriptMessageHandler) { self.target = target }
    func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(c, didReceive: message)
    }
}

struct EPUBWebView: UIViewRepresentable {
    let chapterURL: URL
    let readAccess: URL
    let css: String
    let background: UIColor
    let startProgress: Double
    let controller: EPUBController
    let onProgress: (Double) -> Void
    let onTapCenter: () -> Void
    let onNextChapter: () -> Void
    let onPrevChapter: () -> Void
    let onLinkToFile: (URL) -> Void
    let onLoaded: () -> Void

    func makeCoordinator() -> Coordinator { Coordinator(self) }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.userContentController.add(WeakScriptHandler(context.coordinator), name: "reader")
        let webView = WKWebView(frame: .zero, configuration: config)
        webView.isOpaque = false
        webView.backgroundColor = background
        webView.scrollView.backgroundColor = background
        webView.navigationDelegate = context.coordinator
        webView.allowsLinkPreview = false

        let tap = UITapGestureRecognizer(target: context.coordinator, action: #selector(Coordinator.tapped(_:)))
        tap.delegate = context.coordinator
        webView.addGestureRecognizer(tap)

        context.coordinator.webView = webView
        context.coordinator.installScripts(css: css)
        controller.webView = webView
        context.coordinator.load(chapterURL)
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {
        let c = context.coordinator
        c.parent = self
        webView.backgroundColor = background
        webView.scrollView.backgroundColor = background
        if c.css != css {
            c.installScripts(css: css)
            webView.evaluateJavaScript("window.__applyStyle && window.__applyStyle(\(css.jsLiteral))")
        }
        if c.loadedURL != chapterURL {
            c.load(chapterURL)
        }
    }

    final class Coordinator: NSObject, WKNavigationDelegate, WKScriptMessageHandler, UIGestureRecognizerDelegate {
        var parent: EPUBWebView
        weak var webView: WKWebView?
        var css = ""
        var loadedURL: URL?
        private var pendingProgress: Double = 0

        init(_ parent: EPUBWebView) { self.parent = parent }

        func installScripts(css: String) {
            self.css = css
            guard let ucc = webView?.configuration.userContentController else { return }
            ucc.removeAllUserScripts()
            ucc.addUserScript(WKUserScript(source: ReaderJS.start(css: css), injectionTime: .atDocumentStart, forMainFrameOnly: true))
            ucc.addUserScript(WKUserScript(source: ReaderJS.end, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        }

        func load(_ url: URL) {
            loadedURL = url
            pendingProgress = parent.startProgress
            webView?.loadFileURL(url, allowingReadAccessTo: parent.readAccess)
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            let p = pendingProgress
            if p > 0 {
                webView.evaluateJavaScript("window.__scrollToFraction(\(p))")
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) {
                    webView.evaluateJavaScript("window.__scrollToFraction(\(p))")
                }
            }
            parent.onLoaded()
        }

        func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            guard navigationAction.navigationType == .linkActivated, let url = navigationAction.request.url else {
                return decisionHandler(.allow)
            }
            if url.isFileURL {
                if url.standardizedFileURL.path == loadedURL?.standardizedFileURL.path {
                    decisionHandler(.allow) // liên kết trong cùng chương
                } else {
                    decisionHandler(.cancel)
                    parent.onLinkToFile(url)
                }
            } else {
                decisionHandler(.cancel)
                UIApplication.shared.open(url)
            }
        }

        func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {
            guard let body = message.body as? [String: Any], let type = body["type"] as? String else { return }
            if type == "progress", let v = body["value"] as? Double { parent.onProgress(v) }
        }

        @objc func tapped(_ g: UITapGestureRecognizer) {
            guard let webView else { return }
            let p = g.location(in: webView)
            let fx = p.x / max(webView.bounds.width, 1)
            webView.evaluateJavaScript("window.__tap(\(fx), \(p.x), \(p.y))") { [weak self] result, _ in
                guard let self else { return }
                switch result as? String {
                case "next": self.parent.onNextChapter()
                case "prev": self.parent.onPrevChapter()
                case "center": self.parent.onTapCenter()
                default: break
                }
            }
        }

        func gestureRecognizer(_ g: UIGestureRecognizer, shouldRecognizeSimultaneouslyWith other: UIGestureRecognizer) -> Bool { true }
    }
}
