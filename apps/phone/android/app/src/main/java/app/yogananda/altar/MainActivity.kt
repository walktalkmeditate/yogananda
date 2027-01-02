package app.yogananda.altar

import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import com.getcapacitor.Bridge
import com.getcapacitor.BridgeActivity
import com.getcapacitor.BridgeWebViewClient

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        registerPlugin(PhonePlugin::class.java)
        super.onCreate(savedInstanceState)
        val dark = SystemBarStyle.dark(Color.TRANSPARENT)
        enableEdgeToEdge(dark, dark)
        bridge.webViewClient = Pages(bridge)
        /* Android brings the same wish again with an app that it had closed in the meantime. */
        val isOld = savedInstanceState != null || intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0
        if (!isOld) openWhatIsWanted(intent)
    }

    /** Capacitor also calls this each time the app starts, with the intent that it once began with. `onCreate` sees to that one. */
    override fun onNewIntent(intent: Intent) {
        val isNew = intent !== this.intent
        super.onNewIntent(intent)
        if (isNew) openWhatIsWanted(intent)
    }

    /** The page that somebody came for, if they didn't come through the icon. */
    private fun openWhatIsWanted(intent: Intent) {
        val page = intent.getStringExtra(OPENS) ?: return
        intent.removeExtra(OPENS)
        bridge.webView.loadUrl(bridge.localUrl + page)
    }

    companion object {
        const val OPENS = "opens"
    }
}

/** Every address of the site is a page of its own. Capacitor expects an app to have only one. */
private class Pages(private val bridge: Bridge) : BridgeWebViewClient(bridge) {
    override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
        val url = request.url
        val isPage = url.host == bridge.host && url.lastPathSegment?.contains('.') == false
        return super.shouldInterceptRequest(view, if (isPage) Asked(request, url.buildUpon().appendPath("index.html").build()) else request)
    }
}

/** The same request, for another file. */
private class Asked(request: WebResourceRequest, private val file: Uri) : WebResourceRequest by request {
    override fun getUrl(): Uri = file
}
