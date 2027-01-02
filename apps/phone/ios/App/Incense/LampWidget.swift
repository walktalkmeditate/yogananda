import SwiftUI
import WidgetKit

/// The brass lamp of the altar of five, in the light of the hour: dark until somebody lights it, and burning until morning.
struct LampWidget: Widget {
    var body: some WidgetConfiguration {
        let lamp = StaticConfiguration(kind: Lamp.kind, provider: Through()) { LampView(now: $0) }
            .configurationDisplayName("The lamp")
            .description("Dark until you light it, and burning until morning. A wide one has the line of the day beside it.")
            .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular])
        if #available(iOS 17, *) { return lamp.contentMarginsDisabled() }
        return lamp
    }
}

/// What is seen from one moment on.
struct LampNow: TimelineEntry {
    let date: Date
    let picture: String
    let isLit: Bool
    let line: Line?
}

/// A line of the year, as the site wrote it down for the apps.
struct Line: Decodable {
    let day: String
    let who: String
    let says: String
    let from: String
}

/// The files that the app holds. The widget lies inside of it.
private enum Held {
    static let site = Bundle.main.bundleURL.deletingLastPathComponent().deletingLastPathComponent().appendingPathComponent("public")
    static let lines = (try? JSONDecoder().decode([Line].self, from: Data(contentsOf: site.appendingPathComponent("lines.json")))) ?? []
    /// The typeface of the site, with its lines closer together.
    static let words: Bool = CTFontManagerRegisterFontsForURL(site.appendingPathComponent("lamp/words.ttf") as CFURL, .process, nil)
}

/// The day, as the lamp goes through it.
private struct Through: TimelineProvider {
    /// Before the altar was ever opened, nobody knows where the sun is.
    private static let byDay = 7...17

    /// By the clock on the wall, wherever that is.
    private static func clock(_ format: String) -> DateFormatter {
        let clock = DateFormatter()
        clock.locale = Locale(identifier: "en_US_POSIX")
        clock.dateFormat = format
        return clock
    }

    private func now(_ date: Date, in lamp: Lamp?) -> LampNow {
        let day = Self.clock("MM-dd").string(from: date)
        let parts = Calendar.current.dateComponents([.hour, .minute], from: date)
        let minute = parts.hour! * 60 + parts.minute!
        return LampNow(
            date: date,
            picture: lamp?.light.last { $0.minute <= minute }?.picture ?? (Self.byDay.contains(parts.hour!) ? "9" : "20.5"),
            isLit: lamp?.until.map { Self.clock("yyyy-MM-dd'T'HH:mm").string(from: date) < $0 } ?? false,
            line: Held.lines.first { $0.day == day }
        )
    }

    func placeholder(in context: Context) -> LampNow {
        LampNow(date: .now, picture: "17.3", isLit: true, line: nil)
    }

    func getSnapshot(in context: Context, completion: @escaping (LampNow) -> Void) {
        let now = now(.now, in: Lamp.kept)
        completion(context.isPreview ? LampNow(date: now.date, picture: "17.3", isLit: true, line: now.line) : now)
    }

    /// It changes with the light, with the line at midnight, and when it goes out.
    func getTimeline(in context: Context, completion: @escaping (Timeline<LampNow>) -> Void) {
        let lamp = Lamp.kept
        let today = Calendar.current.startOfDay(for: .now)
        var changes = [0, 1].flatMap { day in
            ((lamp?.light.map(\.minute) ?? []) + [0]).compactMap { minute in
                Calendar.current.date(byAdding: .day, value: day, to: today).flatMap { Calendar.current.date(bySettingHour: minute / 60, minute: minute % 60, second: 0, of: $0) }
            }
        }
        if let out = lamp?.until.flatMap(Self.clock("yyyy-MM-dd'T'HH:mm").date) { changes.append(out) }
        let ahead = Set(changes).filter { $0 > .now && $0.timeIntervalSinceNow < 24 * 60 * 60 }.sorted()
        completion(Timeline(entries: ([.now] + ahead).map { now($0, in: lamp) }, policy: .atEnd))
    }
}

private struct LampView: View {
    @Environment(\.widgetFamily) private var family
    let now: LampNow

    private var inWords: String {
        let lamp = now.isLit ? "The lamp burns until morning." : "The lamp waits to be lit."
        guard family == .systemMedium, let line = now.line else { return lamp }
        return "\(lamp) \(line.says) \(line.who)"
    }

    var body: some View {
        Group {
            if family == .accessoryCircular { Small(isLit: now.isLit) } else { Seen(now: now, isWide: family == .systemMedium) }
        }
        .modifier(OnNothing())
        .widgetURL(Lamp.way)
        .accessibilityElement(children: .combine)
        .accessibilityLabel(inWords)
    }
}

private struct OnNothing: ViewModifier {
    func body(content: Content) -> some View {
        if #available(iOS 17, *) { content.containerBackground(.black, for: .widget) } else { content }
    }
}

/// The picture, with the line on the stone beside the lamp.
private struct Seen: View {
    let now: LampNow
    let isWide: Bool
    /// The stone begins this far to the right, and the cloth this far down, as shares of the picture.
    private static let (stone, cloth) = (0.415, 0.865)

    var body: some View {
        GeometryReader { place in
            ZStack(alignment: .topLeading) {
                Picture(name: "\(now.picture)-\(now.isLit ? "lit" : "dark")", size: place.size, isWide: isWide)
                if isWide, let line = now.line {
                    Words(line: line, isLit: now.isLit)
                        .frame(width: place.size.width * (1 - Self.stone) - 16, height: place.size.height * Self.cloth - 18, alignment: .leading)
                        .offset(x: place.size.width * Self.stone, y: 12)
                }
            }
        }
    }
}

private struct Words: View {
    let line: Line
    let isLit: Bool

    private func set(_ size: CGFloat) -> Font { Held.words ? .custom("AltarWords-Regular", fixedSize: size) : .system(size: size, design: .serif) }

    var body: some View {
        VStack(alignment: .leading, spacing: 5) {
            Text(line.says).font(set(17)).minimumScaleFactor(0.55)
            VStack(alignment: .leading, spacing: 0) {
                Text(line.who)
                Text(line.from).opacity(0.75)
            }
            .font(set(10.5)).lineLimit(1).minimumScaleFactor(0.7).layoutPriority(1)
        }
        .foregroundStyle(isLit ? Color(red: 1, green: 0.95, blue: 0.84) : Color(red: 0.88, green: 0.87, blue: 0.84))
        .shadow(color: .black.opacity(0.55), radius: 3, y: 1)
    }
}

/// Cut to the very size it is shown in: a widget may hold no more than that.
private struct Picture: View {
    let name: String
    let size: CGSize
    let isWide: Bool
    @Environment(\.displayScale) private var scale
    /// Where the lamp stands, as a share of the picture.
    private static let lamp = 0.25

    private var cut: UIImage? {
        guard size.width > 0, let whole = UIImage(contentsOfFile: Held.site.appendingPathComponent("lamp/\(name).jpg").path) else { return nil }
        let larger = max(size.height / whole.size.height, size.width / whole.size.width)
        let (wide, high) = (whole.size.width * larger, whole.size.height * larger)
        let left = isWide ? 0 : min(max(0, wide * Self.lamp - size.width / 2), wide - size.width)
        let format = UIGraphicsImageRendererFormat()
        format.scale = scale
        format.opaque = true
        return UIGraphicsImageRenderer(size: size, format: format).image { _ in
            whole.draw(in: CGRect(x: -left, y: size.height - high, width: wide, height: high))
        }
    }

    var body: some View {
        if let cut {
            if #available(iOS 18, *) { Image(uiImage: cut).widgetAccentedRenderingMode(.fullColor) } else { Image(uiImage: cut) }
        } else {
            Color.black
        }
    }
}

/// For the lock screen: the lamp as an icon, with its flame or only its wick.
private struct Small: View {
    let isLit: Bool

    var body: some View {
        ZStack {
            AccessoryWidgetBackground()
            VStack(spacing: 1) {
                if isLit {
                    Fire().frame(width: 15, height: 24)
                } else {
                    Rectangle().frame(width: 1.5, height: 6).padding(.top, 18)
                }
                Bowl().frame(width: 32, height: 13)
            }
            .widgetAccentable()
        }
    }
}

/// The flame of the site's icons, on a field of 7 by 10.
private struct Fire: Shape {
    func path(in box: CGRect) -> Path {
        let size = min(box.width / 7, box.height / 10)
        func at(_ x: CGFloat, _ y: CGFloat) -> CGPoint { CGPoint(x: box.midX + x * size, y: box.minY + y * size) }
        var path = Path()
        path.move(to: at(0.7, 0))
        path.addCurve(to: at(3.5, 6.6), control1: at(0.9, 2.5), control2: at(3.5, 3.7))
        path.addCurve(to: at(0, 10), control1: at(3.5, 8.6), control2: at(2, 10))
        path.addCurve(to: at(-3.5, 6.7), control1: at(-2, 10), control2: at(-3.5, 8.6))
        path.addCurve(to: at(-1.8, 3.1), control1: at(-3.5, 5.2), control2: at(-2.7, 4))
        path.addCurve(to: at(-0.8, 4.8), control1: at(-1.7, 4), control2: at(-1.3, 4.6))
        path.addCurve(to: at(0.7, 0), control1: at(-0.9, 3), control2: at(-0.4, 1.3))
        return path
    }
}

private struct Bowl: Shape {
    func path(in box: CGRect) -> Path {
        var path = Path()
        path.move(to: CGPoint(x: box.minX, y: box.minY))
        path.addLine(to: CGPoint(x: box.maxX, y: box.minY))
        path.addCurve(to: CGPoint(x: box.midX + box.width * 0.16, y: box.maxY), control1: CGPoint(x: box.maxX - box.width * 0.06, y: box.minY + box.height * 0.62), control2: CGPoint(x: box.midX + box.width * 0.3, y: box.maxY))
        path.addLine(to: CGPoint(x: box.midX - box.width * 0.16, y: box.maxY))
        path.addCurve(to: CGPoint(x: box.minX, y: box.minY), control1: CGPoint(x: box.midX - box.width * 0.3, y: box.maxY), control2: CGPoint(x: box.minX + box.width * 0.06, y: box.minY + box.height * 0.62))
        path.closeSubpath()
        return path
    }
}
