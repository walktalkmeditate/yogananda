import SwiftUI
import WidgetKit

@main
struct AltarWidgets: WidgetBundle {
    var body: some Widget {
        if #available(iOS 16.2, *) { IncenseWidget() }
    }
}

private extension Color {
    static let night = Color(red: 0.078, green: 0.078, blue: 0.075)
    static let brass = Color(red: 0.85, green: 0.64, blue: 0.31)
    static let darkBrass = Color(red: 0.42, green: 0.28, blue: 0.11)
    static let paste = Color(red: 0.44, green: 0.25, blue: 0.14)
    static let ember = Color(red: 1, green: 0.42, blue: 0.05)
    static let cord = Color(red: 0.62, green: 0.1, blue: 0.08)
}

@available(iOS 16.2, *)
struct IncenseWidget: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: Incense.self) { context in
            OnTheLockScreen(incense: context.attributes, state: context.state, isStale: context.isStale)
                .activityBackgroundTint(.night)
                .activitySystemActionForegroundColor(.brass)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.bottom) {
                    OnTheLockScreen(incense: context.attributes, state: context.state, isStale: context.isStale, behind: .black)
                }
            } compactLeading: {
                Flame().frame(width: 20, height: 24)
            } compactTrailing: {
                Stick(incense: context.attributes, state: context.state, behind: .black).frame(width: 34)
            } minimal: {
                Flame().frame(width: 20, height: 24)
            }
            .keylineTint(.brass)
        }
    }
}

/// The flame of the altar with the eye in it, as on the icon.
private struct Flame: View {
    var body: some View {
        Image("Flame").resizable().scaledToFit()
    }
}

@available(iOS 16.2, *)
private struct OnTheLockScreen: View {
    let incense: Incense
    let state: Incense.ContentState
    let isStale: Bool
    var behind = Color.night

    private var isOut: Bool { state.isOut || isStale }

    var body: some View {
        HStack(spacing: 18) {
            Flame().frame(width: 36, height: 55).opacity(isOut ? 0.35 : 1)
            ZStack(alignment: .top) {
                if isOut {
                    Ashes().padding(.top, 38)
                } else {
                    Stick(incense: incense, state: state, behind: behind)
                }
                Bells(left: incense.bells, fallen: isOut ? incense.bells.count : state.fallen)
                Boat().fill(LinearGradient(colors: [.brass, .darkBrass], startPoint: .top, endPoint: .bottom)).frame(height: 9).padding(.top, 42)
            }
            .frame(height: 52)
        }
        .padding(.horizontal, 22)
        .padding(.vertical, 20)
        .accessibilityElement()
        .accessibilityLabel(isOut ? Text("The incense is out.") : Text("Incense, burning until \(state.out, style: .time)"))
    }
}

/// The phone itself lets it burn down, from the right, without this app. Each part is a bar that the phone moves: a stick that glows,
/// over it a slightly shorter one that doesn't, and from the other side one that hides where they were. The phone draws a faint line
/// along the whole of each, and the last two are cut out of it.
@available(iOS 16.2, *)
private struct Stick: View {
    let incense: Incense
    let state: Incense.ContentState
    /// What is seen behind it.
    let behind: Color
    /// How much of a whole stick glows.
    private static let glows = 0.022
    private static let thin = 0.72

    private func bar(shorter: TimeInterval = 0, countsDown: Bool = true) -> some View {
        let out = state.out.addingTimeInterval(-shorter)
        return ProgressView(timerInterval: out.addingTimeInterval(-incense.long)...out, countsDown: countsDown, label: { EmptyView() }, currentValueLabel: { EmptyView() })
            .progressViewStyle(.linear)
            .scaleEffect(x: countsDown ? 1 : -1, y: Self.thin)
    }

    var body: some View {
        ZStack {
            bar().tint(.ember).shadow(color: .ember, radius: 6)
            bar(shorter: incense.long * Self.glows).tint(.paste).shadow(color: behind, radius: 3).shadow(color: behind, radius: 4)
            bar(countsDown: false).tint(behind)
            ZStack {
                bar().tint(.ember)
                bar(shorter: incense.long * Self.glows).tint(.paste)
            }
            .mask(bar())
        }
    }
}

/// The bells hang where the ember comes to them. Then their threads burn through, and they fall into the boat.
private struct Bells: View {
    let left: [Double]
    let fallen: Int

    var body: some View {
        GeometryReader { place in
            ForEach(Array(left.enumerated()), id: \.offset) { i, share in
                let lies = i < fallen
                VStack(spacing: 0) {
                    Rectangle().fill(Color.cord).frame(width: 1, height: 9).opacity(lies ? 0 : 1)
                    Bell().fill(LinearGradient(colors: [.brass, .darkBrass], startPoint: .topLeading, endPoint: .bottomTrailing)).frame(width: 14, height: 15)
                }
                .rotationEffect(.degrees(lies ? 82 : 0))
                .position(x: max(8, place.size.width * share), y: lies ? 35 : 14)
            }
        }
    }
}

private struct Bell: Shape {
    func path(in box: CGRect) -> Path {
        var path = Path()
        let (w, h) = (box.width, box.height)
        path.move(to: CGPoint(x: w * 0.5, y: 0))
        path.addCurve(to: CGPoint(x: w * 0.2, y: h * 0.5), control1: CGPoint(x: w * 0.25, y: 0), control2: CGPoint(x: w * 0.2, y: h * 0.22))
        path.addCurve(to: CGPoint(x: 0, y: h * 0.84), control1: CGPoint(x: w * 0.2, y: h * 0.68), control2: CGPoint(x: w * 0.1, y: h * 0.76))
        path.addLine(to: CGPoint(x: w, y: h * 0.84))
        path.addCurve(to: CGPoint(x: w * 0.8, y: h * 0.5), control1: CGPoint(x: w * 0.9, y: h * 0.76), control2: CGPoint(x: w * 0.8, y: h * 0.68))
        path.addCurve(to: CGPoint(x: w * 0.5, y: 0), control1: CGPoint(x: w * 0.8, y: h * 0.22), control2: CGPoint(x: w * 0.75, y: 0))
        path.addEllipse(in: CGRect(x: w * 0.38, y: h * 0.8, width: w * 0.24, height: h * 0.2))
        return path
    }
}

/// The boat of brass that the stick lies over, and that its ashes fall into, seen from the side.
private struct Boat: Shape {
    func path(in box: CGRect) -> Path {
        var path = Path()
        path.move(to: .zero)
        path.addLine(to: CGPoint(x: box.width, y: 0))
        path.addCurve(to: CGPoint(x: box.width - 26, y: box.height), control1: CGPoint(x: box.width - 4, y: box.height * 0.7), control2: CGPoint(x: box.width - 12, y: box.height))
        path.addLine(to: CGPoint(x: 26, y: box.height))
        path.addCurve(to: .zero, control1: CGPoint(x: 12, y: box.height), control2: CGPoint(x: 4, y: box.height * 0.7))
        return path
    }
}

/// What is left of it, as it fell.
private struct Ashes: View {
    var body: some View {
        Canvas { ash, size in
            for i in 0 ..< 46 {
                let along = Double(i) / 45
                let high = 2.2 + 1.5 * sin(along * 23) * sin(along * 7.3)
                let wide = size.width / 30
                ash.fill(Path(ellipseIn: CGRect(x: along * (size.width - wide), y: size.height - high, width: wide, height: high * 2)), with: .color(Color(white: 0.46 + 0.08 * sin(along * 41))))
            }
        }
        .frame(height: 5)
        .padding(.horizontal, 16)
    }
}
