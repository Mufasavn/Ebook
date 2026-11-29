import PDFKit
import SwiftUI
import UIKit

final class PDFController: ObservableObject {
    weak var pdfView: PDFView?

    func selectedText() -> String? {
        pdfView?.currentSelection?.string?.nilIfEmpty
    }

    func currentPageText() -> String? {
        guard let text = pdfView?.currentPage?.string else { return nil }
        return text.replacingOccurrences(of: "-\n", with: "")
            .replacingOccurrences(of: "\n", with: " ")
            .nilIfEmpty
    }

    func currentPageImage() -> UIImage? {
        guard let page = pdfView?.currentPage else { return nil }
        let b = page.bounds(for: .mediaBox)
        let scale = 2200 / max(b.width, b.height, 1)
        return page.thumbnail(of: CGSize(width: b.width * scale, height: b.height * scale), for: .mediaBox)
    }

    func go(to index: Int) {
        guard let v = pdfView, let page = v.document?.page(at: index) else { return }
        v.go(to: page)
    }
}

/// PDFView + các lớp hoà trộn màu để đổi nền trang PDF theo giao diện (giấy, đêm…)
final class PDFContainerView: UIView {
    let pdfView = PDFView()
    private let invertView = UIView()
    private let tintView = UIView()
    private let liftView = UIView()

    override init(frame: CGRect) {
        super.init(frame: frame)
        for v in [pdfView, invertView, tintView, liftView] {
            v.frame = bounds
            v.autoresizingMask = [.flexibleWidth, .flexibleHeight]
            addSubview(v)
        }
        for v in [invertView, tintView, liftView] { v.isUserInteractionEnabled = false }
        pdfView.backgroundColor = .white
        invertView.backgroundColor = .white
        invertView.layer.compositingFilter = "differenceBlendMode"
        tintView.layer.compositingFilter = "multiplyBlendMode"
        liftView.layer.compositingFilter = "screenBlendMode"
    }

    required init?(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }

    func apply(theme: ReaderTheme) {
        // Sáng: nhân màu nền → trang trắng thành màu giấy, chữ đen giữ nguyên.
        // Tối: đảo màu → nhân màu chữ → nâng nền lên màu nền của giao diện.
        invertView.isHidden = !theme.isDark
        liftView.isHidden = !theme.isDark
        tintView.backgroundColor = theme.isDark ? theme.uiText : theme.uiBackground
        liftView.backgroundColor = theme.uiBackground
    }
}

struct PDFReaderView: UIViewRepresentable {
    let document: PDFDocument
    let initialPage: Int
    let theme: ReaderTheme
    let paged: Bool
    let controller: PDFController
    let onPageChange: (Int) -> Void
    let onTapCenter: () -> Void

    func makeCoordinator() -> Coordinator { Coordinator(self) }

    func makeUIView(context: Context) -> PDFContainerView {
        let container = PDFContainerView()
        let pdf = container.pdfView
        pdf.pageShadowsEnabled = false
        pdf.displaysPageBreaks = true
        if paged {
            pdf.displayMode = .singlePage
            pdf.displayDirection = .horizontal
            pdf.usePageViewController(true, withViewOptions: [UIPageViewController.OptionsKey.interPageSpacing: 16])
        } else {
            pdf.displayMode = .singlePageContinuous
            pdf.displayDirection = .vertical
        }
        pdf.document = document
        pdf.autoScales = true
        if let page = document.page(at: initialPage) {
            pdf.go(to: page)
            DispatchQueue.main.async { pdf.go(to: page) }
        }
        controller.pdfView = pdf
        context.coordinator.observe(pdf)

        let tap = UITapGestureRecognizer(target: context.coordinator, action: #selector(Coordinator.tapped(_:)))
        tap.cancelsTouchesInView = false
        tap.delegate = context.coordinator
        pdf.addGestureRecognizer(tap)

        container.apply(theme: theme)
        return container
    }

    func updateUIView(_ container: PDFContainerView, context: Context) {
        context.coordinator.parent = self
        container.apply(theme: theme)
    }

    final class Coordinator: NSObject, UIGestureRecognizerDelegate {
        var parent: PDFReaderView
        private var token: NSObjectProtocol?

        init(_ parent: PDFReaderView) { self.parent = parent }

        deinit {
            if let token { NotificationCenter.default.removeObserver(token) }
        }

        func observe(_ pdf: PDFView) {
            token = NotificationCenter.default.addObserver(forName: .PDFViewPageChanged, object: pdf, queue: .main) { [weak self, weak pdf] _ in
                guard let self, let pdf, let page = pdf.currentPage, let doc = pdf.document else { return }
                self.parent.onPageChange(doc.index(for: page))
            }
        }

        @objc func tapped(_ g: UITapGestureRecognizer) {
            guard let pdf = g.view as? PDFView else { return }
            if pdf.currentSelection != nil {
                pdf.clearSelection()
                return
            }
            // Chế độ lật trang: chạm mép trái/phải để lật, chạm giữa để hiện menu
            let x = g.location(in: pdf).x / max(pdf.bounds.width, 1)
            if parent.paged && x < 0.25 {
                pdf.goToPreviousPage(nil)
            } else if parent.paged && x > 0.75 {
                pdf.goToNextPage(nil)
            } else {
                parent.onTapCenter()
            }
        }

        func gestureRecognizer(_ g: UIGestureRecognizer, shouldRecognizeSimultaneouslyWith other: UIGestureRecognizer) -> Bool { true }
    }
}

struct TOCEntry: Identifiable {
    let id = UUID()
    let title: String
    let page: Int
    let depth: Int
}

enum PDFOutlineReader {
    static func entries(from doc: PDFDocument) -> [TOCEntry] {
        guard let root = doc.outlineRoot else { return [] }
        var out: [TOCEntry] = []
        func walk(_ node: PDFOutline, _ depth: Int) {
            for i in 0..<node.numberOfChildren {
                guard let child = node.child(at: i) else { continue }
                if let page = child.destination?.page {
                    out.append(TOCEntry(title: child.label ?? "", page: doc.index(for: page), depth: depth))
                }
                walk(child, depth + 1)
            }
        }
        walk(root, 0)
        return out
    }
}
