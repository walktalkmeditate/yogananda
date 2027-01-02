import Capacitor
import Combine
import UserNotifications

class AltarViewController: CAPBridgeViewController {
    private var wanted: AnyCancellable?

    override func router() -> Router {
        Pages()
    }

    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(PhonePlugin())
        webView?.allowsBackForwardNavigationGestures = true
        wanted = Screen.shared.$wanted.compactMap { $0 }.sink { [weak self] page in
            guard let self, let site = bridge?.config.serverURL, let url = URL(string: page, relativeTo: site) else { return }
            webView?.load(URLRequest(url: url))
        }
        #if DEBUG
        tryOut()
        #endif
    }

    #if DEBUG
    /// Runs the script that a test started the app with, and keeps what it answers, as JSON, in `tried.json`.
    private func tryOut() {
        let given = ProcessInfo.processInfo.environment
        guard let script = given["ALTAR_TRY"] else { return }
        /* On a simulated phone nobody is there to allow it. Provisional notifications need no one. */
        if given["ALTAR_TELLS"] != nil { UNUserNotificationCenter.current().requestAuthorization(options: [.provisional, .alert, .sound]) { _, _ in } }
        let after = Double(given["ALTAR_TRY_AFTER"] ?? "") ?? 6
        DispatchQueue.main.asyncAfter(deadline: .now() + after) { [weak self] in
            self?.webView?.callAsyncJavaScript(script, in: nil, in: .page) { result in
                let answer = (try? result.get()) as? String ?? "\(result)"
                let file = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("tried.json")
                try? answer.write(to: file, atomically: true, encoding: .utf8)
            }
        }
    }
    #endif
}
