import Capacitor
import CoreMotion
import WidgetKit

/// Answers what the site asks of the phone. `phone.js` is the other side of it.
@objc(PhonePlugin)
final class PhonePlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "PhonePlugin"
    let jsName = "Phone"
    let pluginMethods: [CAPPluginMethod] = ["begin", "awake", "tick", "lamp", "touched", "feel", "fill", "turn", "move", "sit", "rise", "share", "save", "spares", "keepSpare", "recordings", "fetchRecording", "letGoOf"].map {
        CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise)
    }

    private static let movesASecond = 60.0
    private static let gravity = 9.81
    /// In milliseconds: a tick this long is felt as strongly as the phone can.
    private static let strongest = 20.0
    private let motion = CMMotionManager()
    private let touch = UIImpactFeedbackGenerator(style: .soft)
    @MainActor private lazy var beads = Beads()
    private var isMoveWanted = false
    private var saving: CAPPluginCall?

    /// A sitting keeps this app awake behind a dark screen, where nobody tilts it.
    override func load() {
        let center = NotificationCenter.default
        center.addObserver(forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main) { [weak self] _ in self?.motion.stopDeviceMotionUpdates() }
        center.addObserver(forName: UIApplication.willEnterForegroundNotification, object: nil, queue: .main) { [weak self] _ in
            if self?.isMoveWanted == true { self?.feel() }
        }
        Spare.onArrival { [weak self] in self?.bridge?.triggerWindowJSEvent(eventName: "phonespare") }
    }

    /// A new page is there. Whatever the one before it wanted is over.
    @objc func begin(_ call: CAPPluginCall) {
        isMoveWanted = false
        motion.stopDeviceMotionUpdates()
        DispatchQueue.main.async {
            UIApplication.shared.isIdleTimerDisabled = false
            Sitting.shared.tidy()
            self.beads.rest()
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

    /// The lamp on the home screen is as it is on the altar.
    @objc func lamp(_ call: CAPPluginCall) {
        let light = (call.getArray("light", JSObject.self) ?? []).compactMap { one -> Lamp.Light? in
            guard let minute = (one["minute"] as? NSNumber)?.intValue, let picture = one["picture"] as? String else { return nil }
            return Lamp.Light(minute: minute, picture: picture)
        }
        let lamp = Lamp(until: call.getString("until"), light: light)
        if lamp != Lamp.kept {
            lamp.keep()
            WidgetCenter.shared.reloadTimelines(ofKind: Lamp.kind)
        }
        call.resolve()
    }

    /// A thumb lies on the beads of a mala.
    @objc func touched(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.beads.wake()
            call.resolve()
        }
    }

    @objc func feel(_ call: CAPPluginCall) {
        let what = call.getString("what", "")
        DispatchQueue.main.async {
            self.beads.feel(what)
            call.resolve()
        }
    }

    /// Tells the page how the phone is moved, until the next page.
    @objc func move(_ call: CAPPluginCall) {
        isMoveWanted = true
        feel()
        call.resolve()
    }

    private func feel() {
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
    }

    @objc func recordings(_ call: CAPPluginCall) {
        Task {
            let all = await Recordings.shared.all().map { ["address": $0.address, "made": $0.made, "share": $0.share, "file": $0.file.path] as JSObject }
            call.resolve(["all": all])
        }
    }

    /// Fetches a chapter to be kept, and answers before it has come.
    @objc func fetchRecording(_ call: CAPPluginCall) {
        Task {
            do {
                try await Recordings.shared.fetch(address: call.getString("address", ""), made: call.getString("made", ""), from: call.getString("from", ""))
                call.resolve()
            } catch {
                call.reject("It couldn't be fetched", nil, error)
            }
        }
    }

    @objc func letGoOf(_ call: CAPPluginCall) {
        Task {
            await Recordings.shared.letGo(address: call.getString("address", ""))
            call.resolve()
        }
    }

    @objc func spares(_ call: CAPPluginCall) {
        call.resolve(["spares": Spare.all])
    }

    @objc func keepSpare(_ call: CAPPluginCall) {
        guard let spare = call.getString("spare") else { return call.reject("A spare of what?") }
        do {
            try Spare.keep(spare)
            call.resolve()
        } catch {
            call.reject("It couldn't be written", nil, error)
        }
    }

    /// A file that the page made, where the phone can hand it on.
    private func unpacked(_ file: JSObject) throws -> URL {
        guard let name = file["name"] as? String, let data = (file["data"] as? String).flatMap({ Data(base64Encoded: $0) }) else { throw CocoaError(.fileReadCorruptFile) }
        let url = FileManager.default.temporaryDirectory.appendingPathComponent((name as NSString).lastPathComponent)
        try data.write(to: url)
        return url
    }

    /// Offers words or files to whatever somebody shares with.
    @objc func share(_ call: CAPPluginCall) {
        do {
            var items: [Any] = try (call.getArray("files", JSObject.self) ?? []).map(unpacked)
            if let text = call.getString("text"), !text.isEmpty { items.append(text) }
            if let url = call.getString("url").flatMap(URL.init) { items.append(url) }
            DispatchQueue.main.async { [weak self] in
                guard let page = self?.bridge?.viewController else { return call.reject("There is nothing to show it on") }
                let sheet = UIActivityViewController(activityItems: items, applicationActivities: nil)
                sheet.completionWithItemsHandler = { _, isDone, _, _ in call.resolve(["isDone": isDone]) }
                sheet.popoverPresentationController?.sourceView = page.view
                sheet.popoverPresentationController?.sourceRect = CGRect(x: page.view.bounds.midX, y: page.view.bounds.maxY, width: 0, height: 0)
                page.present(sheet, animated: true)
            }
        } catch {
            call.reject("The file couldn't be read", nil, error)
        }
    }

    /// Asks where to keep a file, and keeps it there.
    @objc func save(_ call: CAPPluginCall) {
        do {
            let file = try unpacked(call.options as? JSObject ?? [:])
            DispatchQueue.main.async { [weak self] in
                guard let self, let page = bridge?.viewController else { return call.reject("There is nothing to show it on") }
                let chooser = UIDocumentPickerViewController(forExporting: [file])
                chooser.delegate = self
                saving = call
                page.present(chooser, animated: true)
            }
        } catch {
            call.reject("The file couldn't be read", nil, error)
        }
    }
}

extension PhonePlugin: UIDocumentPickerDelegate {
    func documentPicker(_ chooser: UIDocumentPickerViewController, didPickDocumentsAt places: [URL]) {
        saving?.resolve(["isDone": true])
        saving = nil
    }

    func documentPickerWasCancelled(_ chooser: UIDocumentPickerViewController) {
        saving?.resolve(["isDone": false])
        saving = nil
    }
}
