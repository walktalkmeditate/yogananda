import CoreHaptics

/// The beads of a mala, as a thumb feels them. The motor is awake only while somebody tells them, so that each comes at once.
@MainActor
final class Beads {
    private var engine: CHHapticEngine?
    private var players: [String: CHHapticPatternPlayer] = [:]

    func wake() {
        guard CHHapticEngine.capabilitiesForHardware().supportsHaptics else { return }
        if engine == nil { engine = made() }
        try? engine?.start()
    }

    /// Somebody counts by this. So if the motor was taken away in the meantime, it is asked for anew.
    func feel(_ what: String) {
        if (try? play(what)) != nil { return }
        rest()
        try? play(what)
    }

    private func play(_ what: String) throws {
        wake()
        guard let engine, let events = Self.felt[what] else { return }
        let player = try players[what] ?? engine.makePlayer(with: CHHapticPattern(events: events, parameters: []))
        players[what] = player
        try player.start(atTime: CHHapticTimeImmediate)
    }

    func rest() {
        engine?.stop()
        engine = nil
        players = [:]
    }

    private func made() -> CHHapticEngine? {
        guard let engine = try? CHHapticEngine() else { return nil }
        /* Without sound it answers sooner, and leaves the bells of a sitting alone. */
        engine.playsHapticsOnly = true
        engine.isAutoShutdownEnabled = true
        engine.resetHandler = { [weak self] in Task { @MainActor in self?.rest() } }
        return engine
    }

    private static let felt: [String: [CHHapticEvent]] = [
        "bead": [click(0.75, 0.45)],
        "last": [click(0.75, 0.45), click(0.55, 0.1, at: 0.09)],
        "guru": [click(1, 0.15), hum(0.5, 0.05, for: 0.12), click(0.85, 0.1, at: 0.2), hum(0.35, 0.05, at: 0.2, for: 0.16)],
    ]

    private static func click(_ strong: Float, _ sharp: Float, at: TimeInterval = 0) -> CHHapticEvent {
        CHHapticEvent(eventType: .hapticTransient, parameters: how(strong, sharp), relativeTime: at)
    }

    private static func hum(_ strong: Float, _ sharp: Float, at: TimeInterval = 0, for long: TimeInterval) -> CHHapticEvent {
        CHHapticEvent(eventType: .hapticContinuous, parameters: how(strong, sharp) + [CHHapticEventParameter(parameterID: .sustained, value: 0), CHHapticEventParameter(parameterID: .decayTime, value: Float(long))], relativeTime: at, duration: long)
    }

    private static func how(_ strong: Float, _ sharp: Float) -> [CHHapticEventParameter] {
        [CHHapticEventParameter(parameterID: .hapticIntensity, value: strong), CHHapticEventParameter(parameterID: .hapticSharpness, value: sharp)]
    }
}
