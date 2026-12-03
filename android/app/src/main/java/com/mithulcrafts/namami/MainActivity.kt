package com.mithulcrafts.namami

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.health.connect.client.PermissionController
import androidx.webkit.WebViewAssetLoader
import com.mithulcrafts.namami.bridge.NamamiBridge
import com.mithulcrafts.namami.data.NamamiDatabase
import com.mithulcrafts.namami.notifications.NotificationScheduler
import com.mithulcrafts.namami.tracking.HealthConnectTracker
import com.mithulcrafts.namami.tracking.ScreenTimeTracker
import com.mithulcrafts.namami.widget.NamamiWidgetProvider
import com.mithulcrafts.namami.worker.VerificationSyncWorker
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var bridge: NamamiBridge
    private lateinit var screenTimeTracker: ScreenTimeTracker
    private lateinit var healthConnectTracker: HealthConnectTracker
    private lateinit var notificationScheduler: NotificationScheduler
    private lateinit var database: NamamiDatabase

    private var pendingHealthDeferred: CompletableDeferred<Boolean>? = null
    private var pendingNotificationDeferred: CompletableDeferred<Boolean>? = null

    private lateinit var healthPermissionLauncher: ActivityResultLauncher<Set<String>>
    private lateinit var notificationPermissionLauncher: ActivityResultLauncher<String>

    companion object {
        const val TRUSTED_HOST = "appassets.androidplatform.net"
        const val ENTRY_URL = "https://$TRUSTED_HOST/index.html"
        const val EXTRA_TARGET_MODE = "namami_mode"
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        database = NamamiDatabase.getInstance(this)
        val dao = database.dao()
        screenTimeTracker = ScreenTimeTracker(this, dao)
        healthConnectTracker = HealthConnectTracker(this, dao)
        notificationScheduler = NotificationScheduler(this, dao)

        healthPermissionLauncher = registerForActivityResult(
            PermissionController.createRequestPermissionResultContract(),
        ) { granted ->
            val ok = granted.containsAll(healthConnectTracker.requiredPermissions)
            pendingHealthDeferred?.complete(ok)
            pendingHealthDeferred = null
        }

        notificationPermissionLauncher = registerForActivityResult(
            ActivityResultContracts.RequestPermission(),
        ) { granted ->
            pendingNotificationDeferred?.complete(granted)
            pendingNotificationDeferred = null
        }

        webView = findViewById(R.id.namamiWebView)

        val assetsHandler = WebViewAssetLoader.AssetsPathHandler(this)
        val assetLoader = WebViewAssetLoader.Builder()
            .setDomain(TRUSTED_HOST)
            .addPathHandler("/") { path ->
                val clean = path.trimStart('/')
                val resolved = if (clean.isEmpty()) "www/index.html" else "www/$clean"
                assetsHandler.handle(resolved)
            }
            .build()

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            @Suppress("DEPRECATION")
            databaseEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            mediaPlaybackRequiresUserGesture = false
        }

        bridge = NamamiBridge(
            context = this,
            webView = webView,
            database = database,
            onCapabilities = {
                JSONObject()
                    .put("platform", "android")
                    .put("native", true)
                    .put("screenTime", true)
                    .put("usagePermissionGranted", screenTimeTracker.hasUsagePermission())
                    .put("healthConnectAvailable", healthConnectTracker.isAvailable())
                    .put("healthPermissionGranted", healthConnectTracker.hasPermissions())
                    .put("steps", healthConnectTracker.isAvailable())
                    .put("sleep", healthConnectTracker.isAvailable())
                    .put("notifications", true)
                    .put("notificationPermissionGranted", notificationScheduler.hasNotificationPermission())
                    .put("widget", true)
            },
            onRequestPermission = { type ->
                when (type) {
                    "usage_stats" -> {
                        if (!screenTimeTracker.hasUsagePermission()) {
                            withContext(Dispatchers.Main) {
                                screenTimeTracker.openUsageAccessSettings()
                            }
                        }
                        JSONObject()
                            .put("permission", type)
                            .put("granted", screenTimeTracker.hasUsagePermission())
                            .put("openedSettings", !screenTimeTracker.hasUsagePermission())
                    }
                    "health_connect" -> {
                        if (!healthConnectTracker.isAvailable()) {
                            JSONObject()
                                .put("permission", type)
                                .put("available", false)
                                .put("granted", false)
                        } else if (healthConnectTracker.hasPermissions()) {
                            JSONObject()
                                .put("permission", type)
                                .put("available", true)
                                .put("granted", true)
                        } else {
                            val deferred = CompletableDeferred<Boolean>()
                            pendingHealthDeferred = deferred
                            withContext(Dispatchers.Main) {
                                healthPermissionLauncher.launch(healthConnectTracker.requiredPermissions)
                            }
                            val granted = deferred.await()
                            JSONObject()
                                .put("permission", type)
                                .put("available", true)
                                .put("granted", granted)
                        }
                    }
                    "notifications" -> {
                        if (notificationScheduler.hasNotificationPermission()) {
                            JSONObject()
                                .put("permission", type)
                                .put("granted", true)
                        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                            val deferred = CompletableDeferred<Boolean>()
                            pendingNotificationDeferred = deferred
                            withContext(Dispatchers.Main) {
                                notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                            }
                            val granted = deferred.await()
                            JSONObject()
                                .put("permission", type)
                                .put("granted", granted)
                        } else {
                            JSONObject()
                                .put("permission", type)
                                .put("granted", true)
                        }
                    }
                    else -> JSONObject().put("permission", type).put("granted", false)
                }
            },
            onGetScreenTime = { date, endDate, cutoffTime -> screenTimeTracker.getScreenTime(date, endDate, cutoffTime) },
            onGetSteps = { date -> healthConnectTracker.getSteps(date) },
            onGetSleepData = { date -> healthConnectTracker.getSleepData(date) },
            onScheduleReminder = { config -> notificationScheduler.scheduleReminder(config) },
            onSyncWidget = { summary ->
                dao.upsertWidgetSummary(summary)
                NamamiWidgetProvider.notifyDataChanged(this)
                JSONObject().put("synced", true)
            },
        )

        webView.addJavascriptInterface(bridge, "__NAMAMI_NATIVE__")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView,
                request: WebResourceRequest,
            ): WebResourceResponse? {
                return assetLoader.shouldInterceptRequest(request.url)
            }

            override fun shouldOverrideUrlLoading(
                view: WebView,
                request: WebResourceRequest,
            ): Boolean {
                val url = request.url
                if (url.scheme == "https" && url.host == TRUSTED_HOST) {
                    return false
                }
                if (url.scheme == "https" || url.scheme == "http") {
                    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url.toString())))
                }
                return true
            }
        }

        onBackPressedDispatcher.addCallback(
            this,
            object : OnBackPressedCallback(true) {
                override fun handleOnBackPressed() {
                    if (webView.canGoBack()) {
                        webView.goBack()
                    } else {
                        isEnabled = false
                        onBackPressedDispatcher.onBackPressed()
                    }
                }
            },
        )

        VerificationSyncWorker.schedule(this)

        val mode = intent?.getStringExtra(EXTRA_TARGET_MODE)
        val initialUrl = if (!mode.isNullOrBlank()) "$ENTRY_URL?mode=$mode" else ENTRY_URL
        if (savedInstanceState == null) {
            webView.loadUrl(initialUrl)
        } else {
            webView.restoreState(savedInstanceState)
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val mode = intent.getStringExtra(EXTRA_TARGET_MODE)
        if (!mode.isNullOrBlank()) {
            webView.loadUrl("$ENTRY_URL?mode=$mode")
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onDestroy() {
        bridge.destroy()
        webView.destroy()
        super.onDestroy()
    }
}
