import Foundation
import SwiftData
import UserNotifications

/// Đếm thời gian đọc thực tế. Chỉ tính khi có thao tác trong 5 phút gần nhất
/// (lật trang / cuộn), để không tính lúc bỏ quên điện thoại.
@MainActor
final class ReadingTracker: ObservableObject {
    @Published private(set) var sessionSeconds: Double = 0
    @Published var showEyeBreak = false
    var eyeBreakEnabled = true

    private var flushed: Double = 0
    private var lastActivity = Date()
    private var sinceBreak: Double = 0
    private var timer: Timer?

    func start() {
        guard timer == nil else { return }
        lastActivity = Date()
        timer = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] _ in
            Task { @MainActor in self?.tick() }
        }
    }

    func pause() {
        timer?.invalidate()
        timer = nil
    }

    func activity() { lastActivity = Date() }

    private func tick() {
        guard Date().timeIntervalSince(lastActivity) < 300 else { return }
        sessionSeconds += 1
        if eyeBreakEnabled {
            sinceBreak += 1
            if sinceBreak >= 20 * 60 {
                sinceBreak = 0
                showEyeBreak = true
            }
        }
    }

    /// Số giây chưa được lưu vào cơ sở dữ liệu
    func takeUnflushed() -> Double {
        let s = sessionSeconds - flushed
        flushed = sessionSeconds
        return s
    }
}

enum Stats {
    static func dailyTotals(_ sessions: [ReadingSession]) -> [Date: Double] {
        let cal = Calendar.current
        var out: [Date: Double] = [:]
        for s in sessions { out[cal.startOfDay(for: s.date), default: 0] += s.seconds }
        return out
    }

    static func currentStreak(_ daily: [Date: Double], goal: Double, today: Date = .now) -> Int {
        let cal = Calendar.current
        var day = cal.startOfDay(for: today)
        // Hôm nay chưa đạt thì chuỗi vẫn tính đến hôm qua
        if (daily[day] ?? 0) < goal { day = cal.date(byAdding: .day, value: -1, to: day)! }
        var n = 0
        while (daily[day] ?? 0) >= goal {
            n += 1
            day = cal.date(byAdding: .day, value: -1, to: day)!
        }
        return n
    }

    static func longestStreak(_ daily: [Date: Double], goal: Double) -> Int {
        let cal = Calendar.current
        let days = daily.filter { $0.value >= goal }.keys.sorted()
        var best = 0, cur = 0
        var prev: Date?
        for d in days {
            if let p = prev, cal.dateComponents([.day], from: p, to: d).day == 1 { cur += 1 } else { cur = 1 }
            best = max(best, cur)
            prev = d
        }
        return best
    }

    @MainActor
    static func secondsToday(context: ModelContext) -> Double {
        let start = Calendar.current.startOfDay(for: .now)
        let descriptor = FetchDescriptor<ReadingSession>(predicate: #Predicate { $0.date >= start })
        return ((try? context.fetch(descriptor)) ?? []).reduce(0) { $0 + $1.seconds }
    }
}

enum ReminderScheduler {
    static func update(enabled: Bool, time: Date, goalMinutes: Int) {
        let center = UNUserNotificationCenter.current()
        center.removePendingNotificationRequests(withIdentifiers: ["daily-reading"])
        guard enabled else { return }
        center.requestAuthorization(options: [.alert, .sound]) { granted, _ in
            guard granted else { return }
            let content = UNMutableNotificationContent()
            content.title = "Đến giờ đọc sách rồi 📖"
            content.body = "Dành \(goalMinutes) phút cho cuốn sách của bạn để giữ chuỗi ngày đọc nhé!"
            content.sound = .default
            let comps = Calendar.current.dateComponents([.hour, .minute], from: time)
            let trigger = UNCalendarNotificationTrigger(dateMatching: comps, repeats: true)
            center.add(UNNotificationRequest(identifier: "daily-reading", content: content, trigger: trigger))
        }
    }
}
