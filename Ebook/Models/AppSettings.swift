import SwiftUI

/// Giao diện màu khi đọc
struct ReaderTheme: Identifiable, Hashable {
    let id: String
    let name: String
    let bg: UInt32
    let text: UInt32
    let isDark: Bool

    var background: Color { Color(hex: bg) }
    var foreground: Color { Color(hex: text) }
    var uiBackground: UIColor { UIColor(hex: bg) }
    var uiText: UIColor { UIColor(hex: text) }
    var bgCSS: String { String(format: "#%06X", bg) }
    var textCSS: String { String(format: "#%06X", text) }

    static let white     = ReaderTheme(id: "white",     name: "Trắng",    bg: 0xFFFFFF, text: 0x1C1C1E, isDark: false)
    static let paper     = ReaderTheme(id: "paper",     name: "Giấy",     bg: 0xF5EDDC, text: 0x4A3B2A, isDark: false)
    static let green     = ReaderTheme(id: "green",     name: "Xanh dịu", bg: 0xE3EDDC, text: 0x2D3A2A, isDark: false)
    static let night     = ReaderTheme(id: "night",     name: "Đêm",      bg: 0x1F1F21, text: 0xC4C4C6, isDark: true)
    static let warmNight = ReaderTheme(id: "warmNight", name: "Đêm ấm",   bg: 0x1C1A17, text: 0xC8B79A, isDark: true)
    static let black     = ReaderTheme(id: "black",     name: "Đen",      bg: 0x000000, text: 0x8E8E8E, isDark: true)

    static let all: [ReaderTheme] = [.white, .paper, .green, .night, .warmNight, .black]
    static var light: [ReaderTheme] { all.filter { !$0.isDark } }
    static var dark: [ReaderTheme] { all.filter { $0.isDark } }

    static func with(id: String) -> ReaderTheme { all.first { $0.id == id } ?? .paper }
}

enum ReaderFont: String, CaseIterable, Identifiable {
    case serif, georgia, palatino, times, sans, rounded
    var id: String { rawValue }

    var name: String {
        switch self {
        case .serif: return "New York"
        case .georgia: return "Georgia"
        case .palatino: return "Palatino"
        case .times: return "Times"
        case .sans: return "San Francisco"
        case .rounded: return "Tròn (Rounded)"
        }
    }

    var css: String {
        switch self {
        case .serif: return "ui-serif, 'New York', Georgia, serif"
        case .georgia: return "Georgia, serif"
        case .palatino: return "Palatino, 'Palatino Linotype', serif"
        case .times: return "'Times New Roman', Times, serif"
        case .sans: return "-apple-system, 'Helvetica Neue', sans-serif"
        case .rounded: return "ui-rounded, -apple-system, sans-serif"
        }
    }

    func font(size: CGFloat) -> Font {
        switch self {
        case .serif: return .system(size: size, design: .serif)
        case .georgia: return .custom("Georgia", size: size)
        case .palatino: return .custom("Palatino", size: size)
        case .times: return .custom("Times New Roman", size: size)
        case .sans: return .system(size: size)
        case .rounded: return .system(size: size, design: .rounded)
        }
    }
}

/// Toàn bộ cài đặt của app, lưu trong UserDefaults.
final class AppSettings: ObservableObject {
    static let shared = AppSettings()
    private let d = UserDefaults.standard

    // Giao diện
    @Published var autoTheme: Bool { didSet { d.set(autoTheme, forKey: "autoTheme") } }
    @Published var dayThemeID: String { didSet { d.set(dayThemeID, forKey: "dayThemeID") } }
    @Published var nightThemeID: String { didSet { d.set(nightThemeID, forKey: "nightThemeID") } }
    @Published var manualThemeID: String { didSet { d.set(manualThemeID, forKey: "manualThemeID") } }
    @Published var nightStartHour: Int { didSet { d.set(nightStartHour, forKey: "nightStartHour") } }
    @Published var dayStartHour: Int { didSet { d.set(dayStartHour, forKey: "dayStartHour") } }

    // Chữ
    @Published var fontSize: Double { didSet { d.set(fontSize, forKey: "fontSize") } }
    @Published var lineHeight: Double { didSet { d.set(lineHeight, forKey: "lineHeight") } }
    @Published var fontFamily: String { didSet { d.set(fontFamily, forKey: "fontFamily") } }

    // Bảo vệ mắt
    @Published var warmth: Double { didSet { d.set(warmth, forKey: "warmth") } }
    @Published var dim: Double { didSet { d.set(dim, forKey: "dim") } }
    @Published var eyeBreakReminder: Bool { didSet { d.set(eyeBreakReminder, forKey: "eyeBreakReminder") } }
    @Published var keepScreenOn: Bool { didSet { d.set(keepScreenOn, forKey: "keepScreenOn") } }

    // PDF
    @Published var pdfPaged: Bool { didSet { d.set(pdfPaged, forKey: "pdfPaged") } }

    // Dịch
    @Published var bilingualMode: Bool { didSet { d.set(bilingualMode, forKey: "bilingualMode") } }

    // Thói quen
    @Published var dailyGoalMinutes: Int { didSet { d.set(dailyGoalMinutes, forKey: "dailyGoalMinutes") } }
    @Published var reminderEnabled: Bool { didSet { d.set(reminderEnabled, forKey: "reminderEnabled") } }
    @Published var reminderTime: Date { didSet { d.set(reminderTime, forKey: "reminderTime") } }

    init() {
        let defaultReminder = Calendar.current.date(bySettingHour: 21, minute: 0, second: 0, of: .now) ?? .now
        d.register(defaults: [
            "autoTheme": true,
            "dayThemeID": ReaderTheme.paper.id,
            "nightThemeID": ReaderTheme.warmNight.id,
            "manualThemeID": ReaderTheme.paper.id,
            "nightStartHour": 19,
            "dayStartHour": 6,
            "fontSize": 19.0,
            "lineHeight": 1.65,
            "fontFamily": ReaderFont.serif.rawValue,
            "warmth": 0.0,
            "dim": 0.0,
            "eyeBreakReminder": true,
            "keepScreenOn": true,
            "pdfPaged": true,
            "bilingualMode": true,
            "dailyGoalMinutes": 20,
            "reminderEnabled": false,
        ])
        autoTheme = d.bool(forKey: "autoTheme")
        dayThemeID = d.string(forKey: "dayThemeID") ?? ReaderTheme.paper.id
        nightThemeID = d.string(forKey: "nightThemeID") ?? ReaderTheme.warmNight.id
        manualThemeID = d.string(forKey: "manualThemeID") ?? ReaderTheme.paper.id
        nightStartHour = d.integer(forKey: "nightStartHour")
        dayStartHour = d.integer(forKey: "dayStartHour")
        fontSize = d.double(forKey: "fontSize")
        lineHeight = d.double(forKey: "lineHeight")
        fontFamily = d.string(forKey: "fontFamily") ?? ReaderFont.serif.rawValue
        warmth = d.double(forKey: "warmth")
        dim = d.double(forKey: "dim")
        eyeBreakReminder = d.bool(forKey: "eyeBreakReminder")
        keepScreenOn = d.bool(forKey: "keepScreenOn")
        pdfPaged = d.bool(forKey: "pdfPaged")
        bilingualMode = d.bool(forKey: "bilingualMode")
        dailyGoalMinutes = d.integer(forKey: "dailyGoalMinutes")
        reminderEnabled = d.bool(forKey: "reminderEnabled")
        reminderTime = (d.object(forKey: "reminderTime") as? Date) ?? defaultReminder
    }

    var readerFont: ReaderFont { ReaderFont(rawValue: fontFamily) ?? .serif }

    func isDaytime(at date: Date) -> Bool {
        let h = Calendar.current.component(.hour, from: date)
        if dayStartHour < nightStartHour {
            return h >= dayStartHour && h < nightStartHour
        } else {
            return !(h >= nightStartHour && h < dayStartHour)
        }
    }

    func theme(at date: Date = .now) -> ReaderTheme {
        guard autoTheme else { return .with(id: manualThemeID) }
        return .with(id: isDaytime(at: date) ? dayThemeID : nightThemeID)
    }
}
