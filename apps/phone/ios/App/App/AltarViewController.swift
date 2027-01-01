import Capacitor

class AltarViewController: CAPBridgeViewController {
    override func router() -> Router {
        Pages()
    }

    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(PhonePlugin())
        webView?.allowsBackForwardNavigationGestures = true
    }
}
