import SwiftUI
import SwiftData

struct RootView: View {
    @Environment(\.modelContext) private var context
    @State private var tab = 0
    @State private var toast: String?
    @State private var errorText: String?

    var body: some View {
        TabView(selection: $tab) {
            LibraryView()
                .tabItem { Label("Thư viện", systemImage: "books.vertical.fill") }
                .tag(0)
            SearchView()
                .tabItem { Label("Tìm sách", systemImage: "magnifyingglass") }
                .tag(1)
            HabitView()
                .tabItem { Label("Thói quen", systemImage: "flame.fill") }
                .tag(2)
            SettingsView()
                .tabItem { Label("Cài đặt", systemImage: "gearshape.fill") }
                .tag(3)
        }
        .onOpenURL { url in
            Task { @MainActor in
                do {
                    let book = try await BookImporter.importFile(at: url, into: context)
                    tab = 0
                    toast = "Đã thêm “\(book.title)” vào Thư viện"
                } catch {
                    errorText = error.localizedDescription
                }
                // File được iOS sao chép vào thư mục Inbox – dọn đi sau khi nhập
                if url.path.contains("/Inbox/") { try? FileManager.default.removeItem(at: url) }
            }
        }
        .toast($toast)
        .errorAlert($errorText)
    }
}
