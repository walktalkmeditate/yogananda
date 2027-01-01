import ActivityKit
import Foundation

/// A stick of incense on the lock screen.
@available(iOS 16.2, *)
struct Incense: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        /// When it is out, and whether it is.
        var out: Date
        var isOut: Bool
        /// How many of its bells the ember has come to.
        var fallen = 0
    }

    /// For how long a whole one burns, in seconds.
    let long: TimeInterval
    /// How much of it is left when each bell rings, 0 to 1. The one that rings as it is lit isn't among them.
    let bells: [Double]
}
