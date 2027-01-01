import Capacitor
import CoreMotion

/// Answers what the site asks of the phone. `phone.js` is the other side of it.
@objc(PhonePlugin)
final class PhonePlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "PhonePlugin"
    let jsName = "Phone"
    let pluginMethods: [CAPPluginMethod] = ["begin", "awake", "tick", "fill", "turn", "move", "sit", "rise"].map {
        CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise)
    }

    private static let movesASecond = 60.0
    private static let gravity = 9.81
    /// In milliseconds: a tick this long is felt as strongly as the phone can.
    private static let strongest = 20.0
    private let motion = CMMotionManager()
    private let touch = UIImpactFeedbackGenerator(style: .soft)

    /// A new page is there. Whatever the one before it wanted is over.
    @objc func begin(_ call: CAPPluginCall) {
        motion.stopDeviceMotionUpdates()
        DispatchQueue.main.async {
            UIApplication.shared.isIdleTimerDisabled = false
            Sitting.shared.tidy()
            if Screen.shared.isFilled {
                Screen.shared.isFilled = false
                Screen.shared.turn(onItsSide: false)
            }
            call.resolve()
        }
    }

    /// Keeps the screen on, for as long as somebody sits before it.
    @objc func awake(_ call: CAPPluginCall) {
        let on = call.getBool("on", false)
        DispatchQueue.main.async {
            UIApplication.shared.isIdleTimerDisabled = on
            call.resolve()
        }
    }

    @objc func fill(_ call: CAPPluginCall) {
        let on = call.getBool("on", false)
        DispatchQueue.main.async {
            Screen.shared.isFilled = on
            call.resolve()
        }
    }

    @objc func turn(_ call: CAPPluginCall) {
        let on = call.getBool("on", false)
        DispatchQueue.main.async {
            Screen.shared.turn(onItsSide: on)
            call.resolve()
        }
    }

    /// Keeps a sitting to its end, whatever page is open.
    @objc func sit(_ call: CAPPluginCall) {
        guard let at = call.getDouble("at"), let minutes = call.getDouble("minutes") else { return call.reject("When, and for how long?") }
        let bells = (call.getArray("bells", JSObject.self) ?? []).compactMap { bell -> Sitting.Kept.Bell? in
            guard let ring = bell["ring"] as? String, let at = (bell["at"] as? NSNumber)?.doubleValue else { return nil }
            return Sitting.Kept.Bell(at: at, ring: ring)
        }
        let sitting = Sitting.Kept(lit: Date(timeIntervalSince1970: at / 1000), long: minutes * 60, bells: bells)
        DispatchQueue.main.async {
            Sitting.shared.begin(sitting)
            call.resolve()
        }
    }

    @objc func rise(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            Sitting.shared.rise()
            call.resolve()
        }
    }

    /// The pattern is how long it is felt, how long it pauses, and so on, in milliseconds. The longer, the stronger.
    @objc func tick(_ call: CAPPluginCall) {
        let pattern = call.getArray("pattern", Double.self) ?? []
        DispatchQueue.main.async { [touch] in
            var after = 0.0
            for (i, long) in pattern.enumerated() {
                if i.isMultiple(of: 2) {
                    DispatchQueue.main.asyncAfter(deadline: .now() + after / 1000) {
                        touch.impactOccurred(intensity: min(1, long / Self.strongest))
                    }
                }
                after += long
            }
            touch.prepare()
            call.resolve()
        }
    }

    /// Tells the page how the phone is moved, until the next page.
    @objc func move(_ call: CAPPluginCall) {
        motion.deviceMotionUpdateInterval = 1 / Self.movesASecond
        motion.startDeviceMotionUpdates(to: .main) { [weak self] moved, _ in
            guard let moved else { return }
            let (turned, pushed) = (moved.rotationRate, moved.userAcceleration)
            /* It feels a push the other way around than a page is told of it. */
            let data = String(
                format: "{\"turned\":[%.4f,%.4f],\"pushed\":[%.3f,%.3f]}",
                turned.x, turned.y, -pushed.x * Self.gravity, -pushed.y * Self.gravity)
            self?.bridge?.triggerWindowJSEvent(eventName: "phonemoved", data: data)
        }
        call.resolve()
    }
}
