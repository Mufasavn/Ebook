import Charts
import SwiftData
import SwiftUI

struct HabitView: View {
    @EnvironmentObject private var settings: AppSettings
    @Query(sort: \ReadingSession.date) private var sessions: [ReadingSession]
    @Query private var books: [Book]
    @State private var year = Calendar.current.component(.year, from: .now)

    private var goalSeconds: Double { Double(settings.dailyGoalMinutes * 60) }

    var body: some View {
        let daily = Stats.dailyTotals(sessions)
        NavigationStack {
            ScrollView {
                VStack(spacing: 16) {
                    todayCard(daily)
                    streakCard(daily)
                    weekCard(daily)
                    yearSection(daily)
                }
                .padding()
            }
            .background(Color(.systemGroupedBackground))
            .navigationTitle("Thói quen đọc")
        }
    }

    // MARK: Hôm nay

    private func todayCard(_ daily: [Date: Double]) -> some View {
        let seconds = daily[Calendar.current.startOfDay(for: .now)] ?? 0
        let minutes = Int(seconds / 60)
        let fraction = min(1, seconds / max(goalSeconds, 1))
        return Card {
            HStack(spacing: 22) {
                ZStack {
                    Circle().stroke(Color.orange.opacity(0.18), lineWidth: 14)
                    Circle()
                        .trim(from: 0, to: fraction)
                        .stroke(Color.orange, style: StrokeStyle(lineWidth: 14, lineCap: .round))
                        .rotationEffect(.degrees(-90))
                    VStack(spacing: 0) {
                        Text("\(minutes)").font(.system(size: 34, weight: .bold, design: .rounded))
                        Text("/ \(settings.dailyGoalMinutes) phút").font(.caption).foregroundStyle(.secondary)
                    }
                }
                .frame(width: 118, height: 118)

                VStack(alignment: .leading, spacing: 8) {
                    Text("Hôm nay").font(.headline)
                    if fraction >= 1 {
                        Text("Hoàn thành mục tiêu! 🎉").foregroundStyle(.green).font(.subheadline.weight(.semibold))
                    } else {
                        Text("Còn \(max(0, settings.dailyGoalMinutes - minutes)) phút nữa để giữ chuỗi ngày đọc 🔥")
                            .font(.subheadline).foregroundStyle(.secondary)
                    }
                    Stepper("Mục tiêu: \(settings.dailyGoalMinutes) phút",
                            value: $settings.dailyGoalMinutes, in: 5...180, step: 5)
                        .font(.footnote)
                }
            }
        }
    }

    // MARK: Chuỗi ngày

    private func streakCard(_ daily: [Date: Double]) -> some View {
        let current = Stats.currentStreak(daily, goal: goalSeconds)
        let longest = Stats.longestStreak(daily, goal: goalSeconds)
        return HStack(spacing: 16) {
            Card {
                StatTile(icon: "flame.fill", color: .orange, value: "\(current)", label: "ngày liên tiếp")
            }
            Card {
                StatTile(icon: "trophy.fill", color: .yellow, value: "\(longest)", label: "kỷ lục chuỗi ngày")
            }
        }
    }

    // MARK: 7 ngày

    private struct DayValue: Identifiable {
        let date: Date
        let minutes: Double
        var id: Date { date }
    }

    private func weekCard(_ daily: [Date: Double]) -> some View {
        let cal = Calendar.current
        let today = cal.startOfDay(for: .now)
        let days: [DayValue] = (0..<7).reversed().map { offset in
            let d = cal.date(byAdding: .day, value: -offset, to: today)!
            return DayValue(date: d, minutes: (daily[d] ?? 0) / 60)
        }
        let goal = Double(settings.dailyGoalMinutes)
        return Card {
            VStack(alignment: .leading, spacing: 10) {
                Text("7 ngày qua").font(.headline)
                Chart {
                    ForEach(days) { d in
                        BarMark(x: .value("Ngày", d.date, unit: .day), y: .value("Phút", d.minutes))
                            .foregroundStyle(d.minutes >= goal ? Color.orange : Color.orange.opacity(0.4))
                            .cornerRadius(4)
                    }
                    RuleMark(y: .value("Mục tiêu", goal))
                        .lineStyle(StrokeStyle(lineWidth: 1, dash: [4, 3]))
                        .foregroundStyle(.secondary)
                }
                .chartXAxis {
                    AxisMarks(values: .stride(by: .day)) { _ in
                        AxisValueLabel(format: .dateTime.weekday(.abbreviated))
                    }
                }
                .frame(height: 160)
            }
        }
    }

    // MARK: Năm

    private struct MonthValue: Identifiable {
        let month: Int
        let hours: Double
        var id: Int { month }
    }

    private func yearSection(_ daily: [Date: Double]) -> some View {
        let cal = Calendar.current
        let inYear = sessions.filter { cal.component(.year, from: $0.date) == year }
        let totalSeconds = inYear.reduce(0) { $0 + $1.seconds }
        let daysRead = daily.filter { cal.component(.year, from: $0.key) == year && $0.value > 0 }.count
        let daysGoal = daily.filter { cal.component(.year, from: $0.key) == year && $0.value >= goalSeconds }.count
        let finished = books.filter { $0.finishedAt.map { cal.component(.year, from: $0) == year } ?? false }.count
        let months: [MonthValue] = (1...12).map { m in
            MonthValue(month: m, hours: inYear.filter { cal.component(.month, from: $0.date) == m }
                .reduce(0) { $0 + $1.seconds } / 3600)
        }
        var byBook: [String: Double] = [:]
        for s in inYear { byBook[s.bookTitle, default: 0] += s.seconds }
        let topBooks = byBook.sorted { $0.value > $1.value }.prefix(5)

        let years = Set(sessions.map { cal.component(.year, from: $0.date) })
            .union([cal.component(.year, from: .now)]).sorted(by: >)

        return VStack(spacing: 16) {
            HStack {
                Text("Thống kê năm").font(.title3.weight(.bold))
                Spacer()
                Picker("Năm", selection: $year) {
                    ForEach(years, id: \.self) { Text(String($0)).tag($0) }
                }
                .pickerStyle(.menu)
            }
            .padding(.top, 8)

            LazyVGrid(columns: [GridItem(.flexible(), spacing: 16), GridItem(.flexible(), spacing: 16)], spacing: 16) {
                Card { StatTile(icon: "clock.fill", color: .blue, value: String(format: "%.1f", totalSeconds / 3600), label: "giờ đọc") }
                Card { StatTile(icon: "books.vertical.fill", color: .brown, value: "\(finished)", label: "cuốn đã đọc xong") }
                Card { StatTile(icon: "calendar", color: .teal, value: "\(daysRead)", label: "ngày có đọc sách") }
                Card { StatTile(icon: "target", color: .green, value: "\(daysGoal)", label: "ngày đạt mục tiêu") }
            }

            Card {
                VStack(alignment: .leading, spacing: 10) {
                    Text("Số giờ đọc theo tháng").font(.headline)
                    Chart(months) { m in
                        BarMark(x: .value("Tháng", "T\(m.month)"), y: .value("Giờ", m.hours))
                            .foregroundStyle(Color.orange.gradient)
                            .cornerRadius(3)
                    }
                    .frame(height: 170)
                }
            }

            Card {
                VStack(alignment: .leading, spacing: 10) {
                    Text("Lịch đọc sách \(String(year))").font(.headline)
                    YearHeatmap(daily: daily, year: year, goal: goalSeconds)
                    HStack(spacing: 4) {
                        Text("Ít").font(.caption2).foregroundStyle(.secondary)
                        ForEach([0.0, 0.3, 0.6, 1.0], id: \.self) { v in
                            RoundedRectangle(cornerRadius: 2)
                                .fill(YearHeatmap.color(seconds: v * goalSeconds, goal: goalSeconds))
                                .frame(width: 11, height: 11)
                        }
                        Text("Đạt mục tiêu").font(.caption2).foregroundStyle(.secondary)
                    }
                }
            }

            if !topBooks.isEmpty {
                Card {
                    VStack(alignment: .leading, spacing: 10) {
                        Text("Đọc nhiều nhất").font(.headline)
                        ForEach(Array(topBooks), id: \.key) { item in
                            HStack {
                                Text(item.key).font(.subheadline).lineLimit(1)
                                Spacer()
                                Text(formatDuration(item.value)).font(.subheadline).foregroundStyle(.secondary)
                            }
                        }
                    }
                }
            }
        }
    }

    private func formatDuration(_ seconds: Double) -> String {
        let m = Int(seconds / 60)
        return m >= 60 ? "\(m / 60) giờ \(m % 60) phút" : "\(m) phút"
    }
}

struct Card<Content: View>: View {
    @ViewBuilder let content: Content

    var body: some View {
        content
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(16)
            .background(Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 16))
    }
}

struct StatTile: View {
    let icon: String
    let color: Color
    let value: String
    let label: String

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Image(systemName: icon).foregroundStyle(color).font(.title3)
            Text(value).font(.system(size: 28, weight: .bold, design: .rounded))
            Text(label).font(.caption).foregroundStyle(.secondary)
        }
    }
}

struct YearHeatmap: View {
    let daily: [Date: Double]
    let year: Int
    let goal: Double

    static func color(seconds: Double, goal: Double) -> Color {
        if seconds <= 0 { return Color.gray.opacity(0.15) }
        return Color.orange.opacity(0.25 + 0.75 * min(1, seconds / max(goal, 1)))
    }

    var body: some View {
        let cal = Calendar.current
        let start = cal.date(from: DateComponents(year: year, month: 1, day: 1))!
        let dayCount = cal.range(of: .day, in: .year, for: start)?.count ?? 365
        let offset = (cal.component(.weekday, from: start) + 5) % 7 // Thứ Hai = 0
        ScrollView(.horizontal, showsIndicators: false) {
            LazyHGrid(rows: Array(repeating: GridItem(.fixed(11), spacing: 3), count: 7), spacing: 3) {
                ForEach(0..<(offset + dayCount), id: \.self) { i in
                    if i < offset {
                        Color.clear.frame(width: 11, height: 11)
                    } else {
                        let date = cal.date(byAdding: .day, value: i - offset, to: start)!
                        RoundedRectangle(cornerRadius: 2)
                            .fill(Self.color(seconds: daily[date] ?? 0, goal: goal))
                            .frame(width: 11, height: 11)
                    }
                }
            }
        }
        .frame(height: 7 * 11 + 6 * 3)
    }
}
