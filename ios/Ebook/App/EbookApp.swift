import SwiftUI
import SwiftData

@main
struct EbookApp: App {
    @StateObject private var settings = AppSettings.shared

    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(settings)
                .environment(\.locale, Locale(identifier: "vi_VN"))
        }
        .modelContainer(for: [Book.self, Bookmark.self, ReadingSession.self])
    }
}
