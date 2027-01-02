import Foundation

/// The lamp on the home screen, as the altar last told of it. The app writes it down, and the widget reads it.
struct Lamp: Codable, Equatable {
    /// From this minute of the day on, it stands in this light.
    struct Light: Codable, Equatable {
        let minute: Int
        let picture: String
    }

    static let kind = "lamp"
    /// Touched, it leads to the altar of five, and if nobody has lit that yet today, lights it.
    static let way = URL(string: "altar:/#light")!
    private static let shared = UserDefaults(suiteName: "group.app.yogananda.altar")

    /// Until when it burns, if it was lit, by the clock on the wall.
    var until: String?
    var light: [Light]

    static var kept: Lamp? {
        shared?.data(forKey: kind).flatMap { try? JSONDecoder().decode(Lamp.self, from: $0) }
    }

    func keep() {
        Self.shared?.set(try? JSONEncoder().encode(self), forKey: Self.kind)
    }
}
