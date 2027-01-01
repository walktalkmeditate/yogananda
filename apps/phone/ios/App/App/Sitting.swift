import ActivityKit
import AVFAudio
import UserNotifications

/// Keeps a sitting to its end, however dark the screen is: it rings the bells, and burns the incense on the lock screen.
@MainActor
final class Sitting {
    static let shared = Sitting()

    struct Kept: Equatable {
        struct Bell: Equatable {
            /// In seconds after the incense was lit.
            let at: TimeInterval
            let ring: String
        }

        let lit: Date
        let long: TimeInterval
        let bells: [Bell]
        var out: Date { lit.addingTimeInterval(long) }
    }

    /// If this app is no longer there to ring the last bell, the phone does it, so many seconds later.
    private static let standIn = (id: "the-incense-is-out", after: 3.0)
    /// The ashes lie there for as long as on the altar.
    private static let ashesLie = 30.0 * 60
    /// The last bell needs this long to fade.
    private static let fades = 15.0

    private var kept: Kept?
    private var engine: AVAudioEngine?
    private var ending: Task<Void, Never>?
    private var watching: [NSObjectProtocol] = []

    func begin(_ sitting: Kept) {
        guard sitting != kept, sitting.out > .now else { return }
        let isShorter = kept?.lit == sitting.lit
        kept = sitting
        ring()
        standIn(for: sitting)
        if #available(iOS 16.2, *) {
            Task { await isShorter ? self.show(sitting, fallen: Self.onTheWay(sitting).filter { $0.at < -sitting.lit.timeIntervalSinceNow }.count) : self.light(sitting) }
        }
        ending?.cancel()
        ending = Task {
            for (i, bell) in Self.onTheWay(sitting).enumerated() {
                let rings = sitting.lit.addingTimeInterval(bell.at)
                guard await self.waits(until: rings) else { return }
                if #available(iOS 16.2, *) { await self.show(sitting, fallen: i + 1) }
            }
            if await self.waits(until: sitting.out) { await self.isOut() }
        }
    }

    /// Neither the one that rings as it is lit, nor the one that rings when it is out.
    private static func onTheWay(_ sitting: Kept) -> [Kept.Bell] {
        sitting.bells.filter { $0.at > sitting.long * 0.03 && $0.at < sitting.long }
    }

    /// Whether the sitting still goes on by then.
    private func waits(until moment: Date) async -> Bool {
        try? await Task.sleep(for: .seconds(max(0, moment.timeIntervalSinceNow)))
        return !Task.isCancelled
    }

    /// Somebody has risen before the incense was out.
    func rise() {
        ending?.cancel()
        letGo()
        if #available(iOS 16.2, *) { Task { await self.putOut(after: 0) } }
    }

    /// What is left of a sitting that this app didn't live to end.
    func tidy() {
        guard kept == nil, #available(iOS 16.2, *) else { return }
        Task { await self.putOut(after: 0) }
    }

    private func isOut() async {
        UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: [Self.standIn.id])
        if #available(iOS 16.2, *) { await putOut(after: Self.ashesLie) }
        try? await Task.sleep(for: .seconds(Self.fades))
        if !Task.isCancelled { letGo() }
    }

    private func letGo() {
        kept = nil
        engine?.stop()
        engine = nil
        watching.forEach(NotificationCenter.default.removeObserver)
        watching = []
        UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: [Self.standIn.id])
    }

    // MARK: The bells

    /// Each bell is set to its moment. While they are waited for, silence plays, and so the phone lets this app live.
    private func ring() {
        engine?.stop()
        engine = nil
        guard let kept else { return }
        let engine = AVAudioEngine()
        let now = Date.now
        let coming: [(AVAudioPlayerNode, AVAudioFile, TimeInterval)] = kept.bells.compactMap { bell in
            let wait = kept.lit.addingTimeInterval(bell.at).timeIntervalSince(now)
            guard wait >= 0, let url = Bundle.main.url(forResource: "bell-\(bell.ring)", withExtension: "mp3", subdirectory: "public/voice"), let file = try? AVAudioFile(forReading: url) else { return nil }
            let player = AVAudioPlayerNode()
            engine.attach(player)
            engine.connect(player, to: engine.mainMixerNode, format: file.processingFormat)
            return (player, file, wait)
        }
        guard !coming.isEmpty else { return }
        do {
            /* Heard though the phone is silenced, and together with whatever else plays. */
            try AVAudioSession.sharedInstance().setCategory(.playback, options: .mixWithOthers)
            try AVAudioSession.sharedInstance().setActive(true)
            try engine.start()
        } catch {
            return
        }
        for (player, file, wait) in coming {
            player.scheduleFile(file, at: AVAudioTime(hostTime: mach_absolute_time() + AVAudioTime.hostTime(forSeconds: wait)))
            player.play()
        }
        self.engine = engine
        watch()
    }

    /// A call, or headphones that are taken off, stop all that plays. Afterward the bells that are still to come are set anew.
    private func watch() {
        guard watching.isEmpty else { return }
        let center = NotificationCenter.default
        watching = [
            center.addObserver(forName: AVAudioSession.interruptionNotification, object: nil, queue: .main) { [weak self] note in
                let kind = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt
                if kind == AVAudioSession.InterruptionType.ended.rawValue { Task { @MainActor in self?.ring() } }
            },
            center.addObserver(forName: .AVAudioEngineConfigurationChange, object: nil, queue: .main) { [weak self] _ in
                Task { @MainActor in self?.ring() }
            },
        ]
    }

    private func standIn(for sitting: Kept) {
        guard sitting.bells.last?.at == sitting.long else { return }
        let content = UNMutableNotificationContent()
        content.title = "The incense is out."
        content.sound = UNNotificationSound(named: UNNotificationSoundName("public/line.wav"))
        let wait = sitting.out.timeIntervalSinceNow + Self.standIn.after
        let trigger = UNTimeIntervalNotificationTrigger(timeInterval: wait, repeats: false)
        UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: Self.standIn.id, content: content, trigger: trigger))
    }

    // MARK: The incense on the lock screen

    @available(iOS 16.2, *)
    private func light(_ sitting: Kept) async {
        await putOut(after: 0)
        guard ActivityAuthorizationInfo().areActivitiesEnabled, sitting == kept else { return }
        let hung = Self.onTheWay(sitting) + sitting.bells.filter { $0.at == sitting.long }
        let incense = Incense(long: sitting.long, bells: hung.map { 1 - $0.at / sitting.long })
        _ = try? Activity.request(attributes: incense, content: burning(sitting, fallen: 0))
    }

    /// If nothing is there to say that it is out, the phone sees it by the clock.
    @available(iOS 16.2, *)
    private func burning(_ sitting: Kept, fallen: Int) -> ActivityContent<Incense.ContentState> {
        ActivityContent(state: Incense.ContentState(out: sitting.out, isOut: false, fallen: fallen), staleDate: sitting.out)
    }

    @available(iOS 16.2, *)
    private func show(_ sitting: Kept, fallen: Int) async {
        for stick in Activity<Incense>.activities { await stick.update(burning(sitting, fallen: fallen)) }
    }

    @available(iOS 16.2, *)
    private func putOut(after seconds: TimeInterval) async {
        for stick in Activity<Incense>.activities {
            let ashes = ActivityContent(state: Incense.ContentState(out: .now, isOut: true), staleDate: nil)
            await stick.end(ashes, dismissalPolicy: seconds > 0 ? .after(.now.addingTimeInterval(seconds)) : .immediate)
        }
    }
}
