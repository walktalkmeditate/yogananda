import Capacitor
import SwiftUI

struct CapacitorView: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> CAPBridgeViewController {
        AltarViewController()
    }

    func updateUIViewController(_ controller: CAPBridgeViewController, context: Context) {}
}
