import SwiftData
import SwiftUI

struct ThemePicker: View {
    @Binding var selection: String
    var themes: [ReaderTheme] = ReaderTheme.all

    var body: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 14) {
                ForEach(themes) { t in
                    Button { selection = t.id } label: {
                        VStack(spacing: 6) {
                            Text("Aa")
                                .font(.system(size: 18, weight: .semibold, design: .serif))
                                .foregroundStyle(t.foreground)
                                .frame(width: 52, height: 52)
                                .background(t.background, in: Circle())
                                .overlay(Circle().stroke(selection == t.id ? Color.accentColor : Color.gray.opacity(0.35),
                                                         lineWidth: selection == t.id ? 3 : 1))
                            Text(t.name).font(.caption).foregroundStyle(.primary)
                        }
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(.vertical, 6)
        }
    }
}

struct ReaderSettingsSheet: View {
    @EnvironmentObject private var settings: AppSettings
    let isPDF: Bool
    @State private var brightness = Double(UIScreen.main.brightness)

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    ThemePicker(selection: Binding(get: { settings.theme().id },
                                                   set: { settings.manualThemeID = $0; settings.autoTheme = false }))
                    Toggle("Tự đổi theo ngày / đêm", isOn: $settings.autoTheme)
                } header: {
                    Text("Màu nền")
                } footer: {
                    if settings.autoTheme {
                        Text("Ban ngày: \(ReaderTheme.with(id: settings.dayThemeID).name) · Ban đêm (từ \(settings.nightStartHour):00): \(ReaderTheme.with(id: settings.nightThemeID).name)")
                    }
                }

                Section("Độ sáng & bảo vệ mắt") {
                    sliderRow(icon: "sun.max", title: "Độ sáng màn hình", value: $brightness)
                        .onChange(of: brightness) { _, v in UIScreen.main.brightness = CGFloat(v) }
                    sliderRow(icon: "moon.haze", title: "Lọc ánh sáng xanh", value: $settings.warmth)
                    sliderRow(icon: "circle.lefthalf.filled", title: "Giảm sáng thêm", value: $settings.dim)
                }

                if isPDF {
                    Section("Sách PDF") {
                        Toggle("Lật trang ngang như sách giấy", isOn: $settings.pdfPaged)
                    }
                } else {
                    Section("Chữ") {
                        Picker("Phông chữ", selection: $settings.fontFamily) {
                            ForEach(ReaderFont.allCases) { f in
                                Text(f.name).font(f.font(size: 16)).tag(f.rawValue)
                            }
                        }
                        Stepper(value: $settings.fontSize, in: 13...34, step: 1) {
                            Label("Cỡ chữ: \(Int(settings.fontSize))", systemImage: "textformat.size")
                        }
                        Stepper(value: $settings.lineHeight, in: 1.2...2.4, step: 0.1) {
                            Label("Giãn dòng: \(String(format: "%.1f", settings.lineHeight))", systemImage: "line.3.horizontal")
                        }
                    }
                }
            }
            .navigationTitle("Giao diện đọc")
            .navigationBarTitleDisplayMode(.inline)
        }
    }

    private func sliderRow(icon: String, title: String, value: Binding<Double>) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title).font(.subheadline)
            HStack {
                Image(systemName: icon).foregroundStyle(.secondary)
                Slider(value: value, in: 0...1)
            }
        }
    }
}

struct BookmarksSheet: View {
    @Bindable var book: Book
    let onSelect: (Bookmark) -> Void
    @Environment(\.modelContext) private var context
    @Environment(\.dismiss) private var dismiss
    @State private var confirmClear = false

    var body: some View {
        NavigationStack {
            Group {
                if book.sortedBookmarks.isEmpty {
                    ContentUnavailableView("Chưa có trang nào được lưu", systemImage: "bookmark",
                                           description: Text("Khi đọc, chạm biểu tượng 🔖 ở góc trên để lưu trang."))
                } else {
                    List {
                        ForEach(book.sortedBookmarks) { b in
                            Button {
                                onSelect(b)
                                dismiss()
                            } label: {
                                VStack(alignment: .leading, spacing: 4) {
                                    Text(b.label).font(.headline)
                                    if !b.snippet.isEmpty {
                                        Text(b.snippet).font(.subheadline).foregroundStyle(.secondary).lineLimit(2)
                                    }
                                    Text(b.createdAt, format: .dateTime.day().month().year().hour().minute())
                                        .font(.caption).foregroundStyle(.tertiary)
                                }
                                .padding(.vertical, 2)
                            }
                            .tint(.primary)
                        }
                        .onDelete { offsets in
                            let items = book.sortedBookmarks
                            for i in offsets { context.delete(items[i]) }
                            try? context.save()
                        }
                    }
                }
            }
            .navigationTitle("Trang đã lưu")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Đóng") { dismiss() }
                }
                if !book.sortedBookmarks.isEmpty {
                    ToolbarItem(placement: .primaryAction) {
                        Menu {
                            Button(role: .destructive) { confirmClear = true } label: {
                                Label("Xoá tất cả", systemImage: "trash")
                            }
                        } label: {
                            Image(systemName: "ellipsis.circle")
                        }
                    }
                }
            }
            .confirmationDialog("Xoá tất cả trang đã lưu của cuốn này?", isPresented: $confirmClear,
                                titleVisibility: .visible) {
                Button("Xoá tất cả", role: .destructive) {
                    for b in book.bookmarks ?? [] { context.delete(b) }
                    try? context.save()
                }
            }
        }
    }
}

struct TOCSheet: View {
    let title: String
    let entries: [TOCEntry]
    let currentPage: Int
    let totalPages: Int
    let isPDF: Bool
    let onSelect: (Int) -> Void
    @Environment(\.dismiss) private var dismiss
    @State private var pageText = ""

    var body: some View {
        NavigationStack {
            List {
                if isPDF {
                    Section("Đi tới trang") {
                        HStack {
                            TextField("Số trang (1–\(totalPages))", text: $pageText)
                                .keyboardType(.numberPad)
                            Button("Đi") {
                                if let n = Int(pageText), n >= 1, n <= totalPages {
                                    onSelect(n - 1)
                                    dismiss()
                                }
                            }
                            .buttonStyle(.borderedProminent)
                        }
                    }
                }
                if entries.isEmpty {
                    Text(isPDF ? "File PDF này không có mục lục." : "Không có mục lục.")
                        .foregroundStyle(.secondary)
                } else {
                    Section("Mục lục") {
                        ForEach(entries) { e in
                            Button {
                                onSelect(e.page)
                                dismiss()
                            } label: {
                                HStack {
                                    Text(e.title.isEmpty ? "—" : e.title)
                                        .fontWeight(e.page == currentPage ? .semibold : .regular)
                                        .foregroundStyle(e.page == currentPage ? Color.accentColor : Color.primary)
                                        .padding(.leading, CGFloat(e.depth) * 14)
                                    Spacer()
                                    if isPDF {
                                        Text("\(e.page + 1)").foregroundStyle(.secondary).monospacedDigit()
                                    }
                                }
                            }
                        }
                    }
                }
            }
            .navigationTitle(title)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Đóng") { dismiss() } }
            }
        }
    }
}
