import UIKit

/// How the site wants the screen to be.
@MainActor
final class Screen: ObservableObject {
    static let shared = Screen()

    /// Whether only the altar is seen, without the clock over it.
    @Published var isFilled = false
    /// The page that somebody came for, if they didn't come through the icon.
    @Published var wanted: String?
    /// Which ways it may be turned. An altar can be laid on its side in a phone that is kept upright.
    private(set) var ways = UIInterfaceOrientationMask.allButUpsideDown

    func turn(onItsSide: Bool) {
        ways = onItsSide ? .landscape : .allButUpsideDown
        guard let scene = UIApplication.shared.connectedScenes.first as? UIWindowScene else { return }
        scene.keyWindow?.rootViewController?.setNeedsUpdateOfSupportedInterfaceOrientations()
        scene.requestGeometryUpdate(.iOS(interfaceOrientations: onItsSide ? .landscapeRight : .portrait))
    }
}
