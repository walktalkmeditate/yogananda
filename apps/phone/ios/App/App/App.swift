import SwiftUI
import Capacitor

@main
struct AltarApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) var appDelegate
    @ObservedObject private var screen = Screen.shared

    var body: some Scene {
        WindowGroup {
            CapacitorView()
                .ignoresSafeArea()
                .statusBarHidden(screen.isFilled)
                .persistentSystemOverlays(screen.isFilled ? .hidden : .automatic)
                .preferredColorScheme(.dark)
                .onOpenURL { url in
                    if url.scheme == Lamp.way.scheme {
                        screen.wanted = url.path + "#" + (url.fragment ?? "")
                        return
                    }
                    SceneDelegateProxy.shared.handle(openURL: url)
                }
                .onContinueUserActivity(NSUserActivityTypeBrowsingWeb) { activity in
                    SceneDelegateProxy.shared.handle(userActivity: activity)
                }
        }
    }
}
