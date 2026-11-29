import PDFKit
import SwiftData
import SwiftUI
import Translation

struct ReaderView: View {
    @Bindable var book: Book
    @EnvironmentObject private var settings: AppSettings
    @Environment(\.modelContext) private var context
    @Environment(\.dismiss) private var dismiss
    @Environment(\.scenePhase) private var scenePhase

    @StateObject private var tracker = ReadingTracker()
    @StateObject private var pdfController = PDFController()
    @StateObject private var epubController = EPUBController()

    @State private var pdfDocument: PDFDocument?
    @State private var epub: EPUBBook?
    @State private var chapterTitles: [String] = []
    @State private var loadError: String?

    @State private var showChrome = true
    @State private var showBookmarks = false
    @State private var showSettings = false
    @State private var showTOC = false
    @State private var scrub: Double?
    @State private var toast: String?
    @State private var clock = Date()

    @State private var todayBase: Double = 0
    @State private var goalCelebrated = false

    // Dịch
    @State private var showTranslation = false
    @State private var translationText = ""
    @State private var translateChapter = false
    @State private var trTexts: [String] = []
    @State private var trTrigger = 0
    @State private var trChapter = 0
    @State private var translating = false

    private let clockTimer = Timer.publish(every: 30, on: .main, in: .common).autoconnect()

    private var theme: ReaderTheme { settings.theme(at: clock) }
    private var goalSeconds: Double { Double(settings.dailyGoalMinutes * 60) }
    private var todayMinutes: Int { Int((todayBase + tracker.sessionSeconds) / 60) }

    var body: some View {
        ZStack {
            theme.background.ignoresSafeArea()

            readerContent

            // Lọc ánh sáng xanh + giảm sáng thêm (dưới mức tối thiểu của iPhone)
            Color(red: 1, green: 0.55, blue: 0.15)
                .opacity(settings.warmth * 0.35)
                .blendMode(.multiply)
                .ignoresSafeArea()
                .allowsHitTesting(false)
            Color.black
                .opacity(settings.dim * 0.65)
                .ignoresSafeArea()
                .allowsHitTesting(false)

            if showChrome {
                chrome.transition(.opacity)
            }

            if translating {
                VStack {
                    HStack(spacing: 8) {
                        ProgressView().controlSize(.small)
                        Text("Đang dịch chương…").font(.footnote.weight(.medium))
                    }
                    .padding(.horizontal, 14).padding(.vertical, 8)
                    .background(.regularMaterial, in: Capsule())
                    .padding(.top, showChrome ? 70 : 8)
                    Spacer()
                }
                .allowsHitTesting(false)
            }

            if tracker.showEyeBreak {
                EyeBreakView { tracker.showEyeBreak = false }
            }
        }
        .toast($toast)
        .statusBarHidden(!showChrome)
        .preferredColorScheme(theme.isDark ? .dark : .light)
        .animation(.easeInOut(duration: 0.2), value: showChrome)
        .sheet(isPresented: $showBookmarks) {
            BookmarksSheet(book: book) { jump(to: $0) }
        }
        .sheet(isPresented: $showSettings) {
            ReaderSettingsSheet(isPDF: book.format == .pdf)
                .environmentObject(settings)
                .presentationDetents([.medium, .large])
        }
        .sheet(isPresented: $showTOC) {
            TOCSheet(title: book.title, entries: tocEntries, currentPage: book.currentPage,
                     totalPages: book.totalPages, isPDF: book.format == .pdf) { goTo($0) }
        }
        .translationPresentation(isPresented: $showTranslation, text: translationText)
        .modifier(ChapterTranslationModifier(trigger: trTrigger, texts: trTexts,
                                             onResult: applyTranslations,
                                             onError: { message in
                                                 translating = false
                                                 toast = "Không dịch được: \(message)"
                                             }))
        .onAppear(perform: open)
        .onDisappear(perform: close)
        .onChange(of: scenePhase) { _, phase in
            if phase == .active { tracker.start() } else { flush(); tracker.pause() }
        }
        .onReceive(clockTimer) { clock = $0 }
        .onChange(of: tracker.sessionSeconds) { _, _ in checkGoal() }
        .onChange(of: translateChapter) { _, on in
            if on { startChapterTranslation() } else { epubController.removeTranslations() }
        }
        .onChange(of: settings.bilingualMode) { _, _ in
            if translateChapter { startChapterTranslation() }
        }
    }

    // MARK: - Nội dung

    @ViewBuilder
    private var readerContent: some View {
        if let loadError {
            ContentUnavailableView("Không mở được sách", systemImage: "exclamationmark.triangle",
                                   description: Text(loadError))
                .overlay(alignment: .topLeading) {
                    Button { dismiss() } label: { Image(systemName: "xmark.circle.fill").font(.title) }
                        .padding()
                }
        } else if book.format == .pdf, let doc = pdfDocument {
            PDFReaderView(document: doc, initialPage: book.currentPage, theme: theme,
                          paged: settings.pdfPaged, controller: pdfController,
                          onPageChange: pdfPageChanged,
                          onTapCenter: { showChrome.toggle() })
                .id(settings.pdfPaged)
        } else if book.format == .epub, let epub, !epub.spine.isEmpty {
            let idx = min(max(book.currentPage, 0), epub.spine.count - 1)
            EPUBWebView(chapterURL: epub.spine[idx], readAccess: epub.rootDir,
                        css: ReaderCSS.make(theme: theme, settings: settings),
                        background: theme.uiBackground, startProgress: book.currentProgress,
                        controller: epubController,
                        onProgress: epubProgressChanged,
                        onTapCenter: { showChrome.toggle() },
                        onNextChapter: nextChapter,
                        onPrevChapter: prevChapter,
                        onLinkToFile: openLink,
                        onLoaded: chapterLoaded)
        } else {
            ProgressView()
        }
    }

    // MARK: - Thanh công cụ

    private var chrome: some View {
        VStack(spacing: 0) {
            HStack(spacing: 20) {
                Button { dismiss() } label: {
                    Image(systemName: "chevron.down").font(.title3.weight(.semibold))
                }
                VStack(alignment: .leading, spacing: 2) {
                    Text(book.title).font(.subheadline.weight(.semibold)).lineLimit(1)
                    Text(locationText).font(.caption).foregroundStyle(.secondary).lineLimit(1)
                }
                Spacer()
                Button { toggleBookmark() } label: {
                    Image(systemName: isBookmarked ? "bookmark.fill" : "bookmark").font(.title3)
                }
                Button { showBookmarks = true } label: {
                    Image(systemName: "list.star").font(.title3)
                }
            }
            .padding(.horizontal, 20)
            .padding(.vertical, 12)
            .background(.ultraThinMaterial)

            Spacer()

            VStack(spacing: 12) {
                if book.totalPages > 1 {
                    VStack(spacing: 2) {
                        Slider(value: Binding(get: { scrub ?? Double(book.currentPage) }, set: { scrub = $0 }),
                               in: 0...Double(max(book.totalPages - 1, 1)), step: 1,
                               onEditingChanged: { editing in
                                   if !editing, let v = scrub {
                                       goTo(Int(v))
                                       scrub = nil
                                   }
                               })
                        if let scrub {
                            Text(book.format == .pdf ? "Trang \(Int(scrub) + 1)" : chapterLabel(Int(scrub)))
                                .font(.caption).foregroundStyle(.secondary)
                        }
                    }
                }
                HStack {
                    barButton("list.bullet", "Mục lục") { showTOC = true }
                    Spacer()
                    translateMenu
                    Spacer()
                    barButton("textformat.size", "Giao diện") { showSettings = true }
                    Spacer()
                    VStack(spacing: 4) {
                        Image(systemName: todayBase + tracker.sessionSeconds >= goalSeconds ? "flame.fill" : "flame")
                            .font(.title3).foregroundStyle(.orange)
                        Text("\(todayMinutes)/\(settings.dailyGoalMinutes) phút").font(.caption2)
                    }
                    .frame(minWidth: 56)
                }
            }
            .padding(.horizontal, 24)
            .padding(.top, 12)
            .padding(.bottom, 8)
            .background(.ultraThinMaterial)
        }
        .tint(.primary)
    }

    private func barButton(_ icon: String, _ title: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            VStack(spacing: 4) {
                Image(systemName: icon).font(.title3)
                Text(title).font(.caption2)
            }
            .frame(minWidth: 56)
        }
    }

    private var translateMenu: some View {
        Menu {
            Button { translateSelection() } label: {
                Label("Dịch đoạn đang bôi đen", systemImage: "text.cursor")
            }
            if book.format == .pdf {
                Button { translatePDFPage() } label: {
                    Label("Dịch cả trang này", systemImage: "doc.text")
                }
            }
            if book.format == .epub {
                if #available(iOS 18.0, *) {
                    Toggle(isOn: $translateChapter) {
                        Label("Tự dịch từng chương sang tiếng Việt", systemImage: "character.book.closed")
                    }
                    Picker("Kiểu hiển thị", selection: $settings.bilingualMode) {
                        Text("Song ngữ (gốc + dịch)").tag(true)
                        Text("Chỉ tiếng Việt").tag(false)
                    }
                } else {
                    Text("Dịch cả chương cần iOS 18 trở lên")
                }
            }
        } label: {
            VStack(spacing: 4) {
                Image(systemName: translateChapter ? "translate" : "character.bubble").font(.title3)
                Text("Dịch").font(.caption2)
            }
            .frame(minWidth: 56)
        }
    }

    private var locationText: String {
        switch book.format {
        case .pdf:
            return "Trang \(book.currentPage + 1)/\(max(book.totalPages, 1))"
        case .epub:
            return "\(chapterLabel(book.currentPage)) · \(Int(book.progressFraction * 100))%"
        }
    }

    private func chapterLabel(_ i: Int) -> String {
        if i < chapterTitles.count, !chapterTitles[i].isEmpty { return chapterTitles[i] }
        return "Phần \(i + 1)"
    }

    private var tocEntries: [TOCEntry] {
        switch book.format {
        case .pdf:
            return pdfDocument.map { PDFOutlineReader.entries(from: $0) } ?? []
        case .epub:
            return (0..<(epub?.spine.count ?? 0)).map { TOCEntry(title: chapterLabel($0), page: $0, depth: 0) }
        }
    }

    // MARK: - Mở / đóng sách

    private func open() {
        book.lastOpenedAt = .now
        UIApplication.shared.isIdleTimerDisabled = settings.keepScreenOn
        tracker.eyeBreakEnabled = settings.eyeBreakReminder
        tracker.start()
        todayBase = Stats.secondsToday(context: context)
        goalCelebrated = todayBase >= goalSeconds

        switch book.format {
        case .pdf:
            guard pdfDocument == nil else { return }
            if let doc = PDFDocument(url: book.fileURL) {
                pdfDocument = doc
                if book.totalPages != doc.pageCount { book.totalPages = doc.pageCount }
            } else {
                loadError = "File PDF bị lỗi hoặc đã bị xoá."
            }
        case .epub:
            guard epub == nil else { return }
            do {
                let parsed = try EPUBParser.parse(rootDir: book.fileURL)
                epub = parsed
                if book.totalPages != parsed.spine.count { book.totalPages = parsed.spine.count }
                let spine = parsed.spine
                Task {
                    let titles = await Task.detached(priority: .utility) {
                        spine.map { EPUBParser.chapterTitle(for: $0) ?? "" }
                    }.value
                    chapterTitles = titles
                }
            } catch {
                loadError = "File EPUB bị lỗi hoặc đã bị xoá."
            }
        }
    }

    private func close() {
        flush()
        tracker.pause()
        UIApplication.shared.isIdleTimerDisabled = false
        try? context.save()
    }

    private func flush() {
        let seconds = tracker.takeUnflushed()
        guard seconds >= 1 else { return }
        context.insert(ReadingSession(date: .now, seconds: seconds, bookID: book.id, bookTitle: book.title))
        book.totalReadingSeconds += seconds
        try? context.save()
    }

    private func checkGoal() {
        guard !goalCelebrated, todayBase + tracker.sessionSeconds >= goalSeconds else { return }
        goalCelebrated = true
        toast = "🎉 Đã đạt mục tiêu \(settings.dailyGoalMinutes) phút hôm nay!"
    }

    // MARK: - Điều hướng

    private func pdfPageChanged(_ index: Int) {
        guard index != book.currentPage else { return }
        book.currentPage = index
        tracker.activity()
        if index >= book.totalPages - 1 && book.totalPages > 1 { book.markFinished() }
    }

    private func epubProgressChanged(_ p: Double) {
        book.currentProgress = p
        tracker.activity()
        if book.currentPage >= book.totalPages - 1 && p > 0.97 { book.markFinished() }
    }

    private func nextChapter() {
        guard book.currentPage < book.totalPages - 1 else {
            book.markFinished()
            toast = "Bạn đã đọc hết cuốn sách 🎉"
            return
        }
        book.currentProgress = 0
        book.currentPage += 1
        tracker.activity()
    }

    private func prevChapter() {
        guard book.currentPage > 0 else { return }
        book.currentProgress = 1
        book.currentPage -= 1
        tracker.activity()
    }

    private func goTo(_ index: Int) {
        let i = min(max(index, 0), max(book.totalPages - 1, 0))
        tracker.activity()
        switch book.format {
        case .pdf:
            book.currentPage = i
            pdfController.go(to: i)
        case .epub:
            book.currentProgress = 0
            book.currentPage = i
        }
    }

    private func openLink(_ url: URL) {
        guard let spine = epub?.spine else { return }
        let target = url.standardizedFileURL.path
        if let i = spine.firstIndex(where: { $0.standardizedFileURL.path == target }) { goTo(i) }
    }

    private func chapterLoaded() {
        if translateChapter { startChapterTranslation() }
    }

    // MARK: - Trang đã lưu

    private var matchingBookmark: Bookmark? {
        (book.bookmarks ?? []).first { b in
            b.page == book.currentPage && (book.format == .pdf || abs(b.progress - book.currentProgress) < 0.04)
        }
    }

    private var isBookmarked: Bool { matchingBookmark != nil }

    private func toggleBookmark() {
        if let existing = matchingBookmark {
            context.delete(existing)
            try? context.save()
            toast = "Đã xoá trang đã lưu"
            return
        }
        switch book.format {
        case .pdf:
            let snippet = pdfDocument?.page(at: book.currentPage)?.string?
                .replacingOccurrences(of: "\n", with: " ").trimmed ?? ""
            addBookmark(label: "Trang \(book.currentPage + 1)", snippet: String(snippet.prefix(140)))
        case .epub:
            let label = "\(chapterLabel(book.currentPage)) · \(Int(book.currentProgress * 100))%"
            epubController.visibleText { addBookmark(label: label, snippet: $0) }
        }
    }

    private func addBookmark(label: String, snippet: String) {
        let progress = book.format == .epub ? book.currentProgress : 0
        let bookmark = Bookmark(page: book.currentPage, progress: progress, label: label, snippet: snippet)
        context.insert(bookmark)
        bookmark.book = book
        try? context.save()
        toast = "Đã lưu trang 🔖"
    }

    private func jump(to bookmark: Bookmark) {
        tracker.activity()
        switch book.format {
        case .pdf:
            book.currentPage = bookmark.page
            pdfController.go(to: bookmark.page)
        case .epub:
            if bookmark.page == book.currentPage {
                book.currentProgress = bookmark.progress
                epubController.scroll(to: bookmark.progress)
            } else {
                book.currentProgress = bookmark.progress
                book.currentPage = bookmark.page
            }
        }
    }

    // MARK: - Dịch

    private func present(_ text: String) {
        translationText = text
        showTranslation = true
    }

    private func translateSelection() {
        switch book.format {
        case .pdf:
            if let s = pdfController.selectedText() { present(s) } else { toast = "Chạm giữ để bôi đen đoạn cần dịch trước nhé" }
        case .epub:
            epubController.selectedText { s in
                if let s { present(s) } else { toast = "Chạm giữ để bôi đen đoạn cần dịch trước nhé" }
            }
        }
    }

    private func translatePDFPage() {
        if let text = pdfController.currentPageText() {
            present(text)
            return
        }
        guard let image = pdfController.currentPageImage() else { return }
        toast = "Trang scan – đang nhận dạng chữ…"
        Task {
            let text = await OCR.recognize(image)
            if text.trimmed.isEmpty { toast = "Không tìm thấy chữ trên trang này" } else { present(text) }
        }
    }

    private func startChapterTranslation() {
        guard translateChapter, book.format == .epub else { return }
        let chapter = book.currentPage
        let bilingual = settings.bilingualMode
        if let cached = TranslationCache.load(bookID: book.id, chapter: chapter) {
            epubController.paragraphs { _ in
                epubController.insertTranslations(cached, bilingual: bilingual)
            }
            return
        }
        epubController.paragraphs { texts in
            guard !texts.isEmpty else { return }
            translating = true
            trChapter = chapter
            trTexts = texts
            trTrigger += 1
        }
    }

    private func applyTranslations(_ out: [String]) {
        translating = false
        TranslationCache.save(out, bookID: book.id, chapter: trChapter)
        if book.currentPage == trChapter && translateChapter {
            epubController.insertTranslations(out, bilingual: settings.bilingualMode)
        }
    }
}

// MARK: - Nhắc nghỉ mắt 20-20-20

struct EyeBreakView: View {
    let onClose: () -> Void
    @State private var remaining = 20

    var body: some View {
        ZStack {
            Color.black.opacity(0.55).ignoresSafeArea()
            VStack(spacing: 14) {
                Text("👀").font(.system(size: 54))
                Text("Nghỉ mắt một chút").font(.title3.weight(.bold))
                Text("Bạn đã đọc 20 phút. Hãy nhìn ra xa khoảng 6 mét trong 20 giây để mắt thư giãn.")
                    .font(.subheadline).multilineTextAlignment(.center).foregroundStyle(.secondary)
                Text("\(remaining)")
                    .font(.system(size: 44, weight: .bold, design: .rounded))
                    .monospacedDigit()
                    .contentTransition(.numericText())
                Button(remaining > 0 ? "Bỏ qua" : "Đọc tiếp", action: onClose)
                    .buttonStyle(.borderedProminent)
            }
            .padding(28)
            .frame(maxWidth: 340)
            .background(.regularMaterial, in: RoundedRectangle(cornerRadius: 24))
            .padding()
        }
        .task {
            while remaining > 0 {
                try? await Task.sleep(for: .seconds(1))
                withAnimation { remaining -= 1 }
            }
        }
    }
}
