import SwiftUI

struct SettingsView: View {
    @EnvironmentObject private var settings: AppSettings
    @State private var storage = ""

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    Stepper("\(settings.dailyGoalMinutes) phút mỗi ngày", value: $settings.dailyGoalMinutes, in: 5...180, step: 5)
                    Toggle("Nhắc đọc sách mỗi ngày", isOn: $settings.reminderEnabled)
                    if settings.reminderEnabled {
                        DatePicker("Giờ nhắc", selection: $settings.reminderTime, displayedComponents: .hourAndMinute)
                    }
                } header: {
                    Text("Mục tiêu hằng ngày")
                }

                Section {
                    Toggle("Tự đổi giao diện ngày / đêm", isOn: $settings.autoTheme)
                    if settings.autoTheme {
                        VStack(alignment: .leading) {
                            Text("Ban ngày").font(.subheadline.weight(.medium))
                            ThemePicker(selection: $settings.dayThemeID, themes: ReaderTheme.light)
                        }
                        VStack(alignment: .leading) {
                            Text("Ban đêm").font(.subheadline.weight(.medium))
                            ThemePicker(selection: $settings.nightThemeID, themes: ReaderTheme.dark)
                        }
                        Picker("Chuyển sang ban đêm lúc", selection: $settings.nightStartHour) {
                            ForEach(16..<24, id: \.self) { Text(String(format: "%02d:00", $0)).tag($0) }
                        }
                        Picker("Chuyển sang ban ngày lúc", selection: $settings.dayStartHour) {
                            ForEach(4..<11, id: \.self) { Text(String(format: "%02d:00", $0)).tag($0) }
                        }
                    } else {
                        ThemePicker(selection: $settings.manualThemeID)
                    }
                } header: {
                    Text("Giao diện đọc")
                } footer: {
                    Text("Gợi ý: ban ngày dùng nền **Giấy** hoặc **Xanh dịu** (đỡ chói hơn nền trắng); ban đêm dùng **Đêm ấm** – chữ màu vàng nhạt, ít ánh sáng xanh, dễ ngủ hơn.")
                }

                Section("Chữ (sách EPUB)") {
                    Picker("Phông chữ", selection: $settings.fontFamily) {
                        ForEach(ReaderFont.allCases) { Text($0.name).tag($0.rawValue) }
                    }
                    VStack(alignment: .leading) {
                        Text("Cỡ chữ: \(Int(settings.fontSize))").font(.subheadline)
                        Slider(value: $settings.fontSize, in: 13...34, step: 1)
                    }
                    VStack(alignment: .leading) {
                        Text("Giãn dòng: \(String(format: "%.1f", settings.lineHeight))").font(.subheadline)
                        Slider(value: $settings.lineHeight, in: 1.2...2.4, step: 0.1)
                    }
                    let theme = settings.theme()
                    Text("Những ngày thơ ấu, tôi thường ngồi bên cửa sổ đọc sách cho đến khi trời tối hẳn.")
                        .font(settings.readerFont.font(size: settings.fontSize))
                        .lineSpacing((settings.lineHeight - 1) * settings.fontSize * 0.6)
                        .foregroundStyle(theme.foreground)
                        .padding()
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(theme.background, in: RoundedRectangle(cornerRadius: 10))
                }

                Section {
                    VStack(alignment: .leading) {
                        Label("Lọc ánh sáng xanh", systemImage: "moon.haze").font(.subheadline)
                        Slider(value: $settings.warmth, in: 0...1)
                    }
                    VStack(alignment: .leading) {
                        Label("Giảm sáng thêm (tối hơn mức thấp nhất của iPhone)", systemImage: "circle.lefthalf.filled")
                            .font(.subheadline)
                        Slider(value: $settings.dim, in: 0...1)
                    }
                    Toggle("Nhắc nghỉ mắt mỗi 20 phút", isOn: $settings.eyeBreakReminder)
                    Toggle("Giữ màn hình sáng khi đọc", isOn: $settings.keepScreenOn)
                } header: {
                    Text("Bảo vệ mắt")
                } footer: {
                    Text("Quy tắc 20-20-20: cứ 20 phút đọc, nhìn xa 6 mét (20 feet) trong 20 giây để mắt đỡ mỏi.")
                }

                Section("Sách PDF") {
                    Toggle("Lật trang ngang như sách giấy", isOn: $settings.pdfPaged)
                }

                Section("Lưu trữ") {
                    LabeledContent("Dung lượng sách trong máy", value: storage)
                }

                Section {
                    Text("Đọc Sách 1.0 – ứng dụng cá nhân, miễn phí. Dịch bằng Apple Translation (chạy trên máy, không gửi dữ liệu ra ngoài).")
                        .font(.footnote).foregroundStyle(.secondary)
                }
            }
            .navigationTitle("Cài đặt")
            .onAppear {
                storage = ByteCountFormatter.string(fromByteCount: BookStorage.usedBytes(), countStyle: .file)
            }
            .onChange(of: settings.reminderEnabled) { _, _ in updateReminder() }
            .onChange(of: settings.reminderTime) { _, _ in updateReminder() }
            .onChange(of: settings.dailyGoalMinutes) { _, _ in updateReminder() }
        }
    }

    private func updateReminder() {
        ReminderScheduler.update(enabled: settings.reminderEnabled, time: settings.reminderTime,
                                 goalMinutes: settings.dailyGoalMinutes)
    }
}
