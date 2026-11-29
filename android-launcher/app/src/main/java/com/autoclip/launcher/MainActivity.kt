package com.autoclip.launcher

import android.annotation.SuppressLint
import android.app.DownloadManager
import android.content.ComponentName
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.view.View
import android.webkit.CookieManager
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

class MainActivity : AppCompatActivity() {

    companion object {
        private const val SERVER_URL = "http://127.0.0.1:3000"
        private const val HEALTH_URL = "$SERVER_URL/api/health"
        private const val TERMUX_PKG = "com.termux"
        private const val TERMUX_SERVICE = "com.termux.app.RunCommandService"
        private const val TERMUX_PERMISSION = "com.termux.permission.RUN_COMMAND"
        private const val REQ_TERMUX_PERM = 1001
        private const val MAX_POLL_ATTEMPTS = 32
    }

    private lateinit var webView: WebView
    private lateinit var loadingOverlay: LinearLayout
    private lateinit var loadingSpinner: ProgressBar
    private lateinit var loadingStatus: TextView
    private lateinit var helpText: TextView
    private lateinit var errorActions: LinearLayout
    private lateinit var statusPill: TextView

    private val mainHandler = Handler(Looper.getMainLooper())
    private val ioExecutor = Executors.newSingleThreadExecutor()
    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private var isBooting = false

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val uris = WebChromeClient.FileChooserParams.parseResult(result.resultCode, result.data)
        filePathCallback?.onReceiveValue(uris)
        filePathCallback = null
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        webView = findViewById(R.id.webView)
        loadingOverlay = findViewById(R.id.loadingOverlay)
        loadingSpinner = findViewById(R.id.loadingSpinner)
        loadingStatus = findViewById(R.id.loadingStatus)
        helpText = findViewById(R.id.helpText)
        errorActions = findViewById(R.id.errorActions)
        statusPill = findViewById(R.id.statusPill)

        setupWebView()
        setupButtons()
        setupBackNavigation()
        bootAndConnect()
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun setupWebView() {
        val settings: WebSettings = webView.settings
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.databaseEnabled = true
        settings.allowFileAccess = true
        settings.allowContentAccess = true
        settings.mediaPlaybackRequiresUserGesture = false
        settings.mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
        CookieManager.getInstance().setAcceptCookie(true)

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                val url = request?.url?.toString() ?: return false
                if (url.startsWith(SERVER_URL) || url.startsWith("http://localhost:3000")) {
                    return false
                }
                startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                return true
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                this@MainActivity.filePathCallback?.onReceiveValue(null)
                this@MainActivity.filePathCallback = filePathCallback
                return try {
                    val intent = fileChooserParams?.createIntent() ?: Intent(Intent.ACTION_GET_CONTENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = "*/*"
                    }
                    fileChooserLauncher.launch(intent)
                    true
                } catch (e: Exception) {
                    this@MainActivity.filePathCallback = null
                    Toast.makeText(this@MainActivity, "Gagal membuka pemilih file.", Toast.LENGTH_SHORT).show()
                    false
                }
            }
        }

        webView.setDownloadListener { url, userAgent, contentDisposition, mimeType, _ ->
            try {
                val request = DownloadManager.Request(Uri.parse(url))
                val fileName = URLUtil.guessFileName(url, contentDisposition, mimeType)
                request.setMimeType(mimeType)
                request.addRequestHeader("User-Agent", userAgent)
                request.setTitle(fileName)
                request.setDescription("Mengunduh klip AutoClip Studio...")
                request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName)
                val dm = getSystemService(DOWNLOAD_SERVICE) as DownloadManager
                dm.enqueue(request)
                Toast.makeText(this, "Mengunduh $fileName ke Downloads...", Toast.LENGTH_SHORT).show()
            } catch (e: Exception) {
                Toast.makeText(this, "Gagal mengunduh: ${e.message}", Toast.LENGTH_LONG).show()
            }
        }
    }

    private fun setupButtons() {
        findViewById<Button>(R.id.btnReload).setOnClickListener {
            if (webView.visibility == View.VISIBLE) {
                webView.reload()
            } else {
                bootAndConnect()
            }
        }

        findViewById<Button>(R.id.btnStopServer).setOnClickListener {
            stopTermuxServer()
            statusPill.text = "○ SERVER DIMATIKAN"
            Toast.makeText(this, "Perintah matikan server dikirim ke Termux.", Toast.LENGTH_SHORT).show()
            webView.visibility = View.GONE
            showError(
                "Server AutoClip dimatikan.",
                "Tekan 'Coba Lagi' kapan saja untuk menyalakan kembali server di background Termux."
            )
        }

        findViewById<Button>(R.id.btnRetry).setOnClickListener {
            bootAndConnect()
        }

        findViewById<Button>(R.id.btnAppSettings).setOnClickListener {
            val intent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                data = Uri.fromParts("package", packageName, null)
            }
            startActivity(intent)
        }
    }

    private fun setupBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.visibility == View.VISIBLE && webView.canGoBack()) {
                    webView.goBack()
                    return
                }
                AlertDialog.Builder(this@MainActivity)
                    .setTitle("Keluar dari AutoClip Studio?")
                    .setMessage("Pilih apakah server lokal di background Termux tetap dibiarkan menyala atau dimatikan.")
                    .setPositiveButton("Matikan Server & Keluar") { _, _ ->
                        stopTermuxServer()
                        finish()
                    }
                    .setNeutralButton("Keluar (Server Tetap Jalan)") { _, _ ->
                        finish()
                    }
                    .setNegativeButton("Batal", null)
                    .show()
            }
        })
    }

    private fun bootAndConnect() {
        if (isBooting) return
        isBooting = true
        showLoading("Mengecek server lokal...")

        ioExecutor.execute {
            if (isServerHealthy()) {
                mainHandler.post { openStudioUi() }
                return@execute
            }

            if (!isTermuxInstalled()) {
                mainHandler.post {
                    showError(
                        "Termux belum terpasang di HP ini.",
                        "Install Termux dari F-Droid / GitHub, clone repo autoclip-studio, lalu jalankan:\n\nchmod +x setup-termux.sh && ./setup-termux.sh"
                    )
                }
                return@execute
            }

            if (ContextCompat.checkSelfPermission(this, TERMUX_PERMISSION) != PackageManager.PERMISSION_GRANTED) {
                mainHandler.post {
                    isBooting = false
                    ActivityCompat.requestPermissions(this, arrayOf(TERMUX_PERMISSION), REQ_TERMUX_PERM)
                }
                return@execute
            }

            mainHandler.post {
                showLoading("Menyalakan server di background Termux...")
            }

            val launched = startTermuxServer()
            if (!launched) {
                mainHandler.post {
                    showError(
                        "Gagal mengirim perintah background ke Termux.",
                        "Pastikan langkah 1x ini sudah dilakukan di Termux:\n1. Jalankan: ./setup-termux.sh\n   (otomatis aktifkan allow-external-apps = true)\n2. Izinkan 'Run commands in Termux' di Izin Aplikasi."
                    )
                }
                return@execute
            }

            for (attempt in 1..MAX_POLL_ATTEMPTS) {
                try {
                    Thread.sleep(450)
                } catch (_: InterruptedException) {
                    break
                }
                if (isServerHealthy()) {
                    mainHandler.post { openStudioUi() }
                    return@execute
                }
                if (attempt == 8) {
                    mainHandler.post { showLoading("Menunggu Node.js siap (tanpa buka Termux)...") }
                }
            }

            mainHandler.post {
                showError(
                    "Server belum merespons di port 3000.",
                    "Cek 2 hal ini (cukup 1x di Termux):\n1. Jalankan di folder repo:\n   ./setup-termux.sh\n2. Pastikan baterai Termux disetel 'Tidak Dibatasi' (Unrestricted).\n3. Cek log: cat ~/.termux/autoclip-server.log"
                )
            }
        }
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == REQ_TERMUX_PERM) {
            if (grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
                bootAndConnect()
            } else {
                showError(
                    "Izin Termux RUN_COMMAND ditolak.",
                    "Buka 'Izin Aplikasi' lalu aktifkan izin 'Run commands in Termux environment' agar APK bisa menyalakan server otomatis di background."
                )
            }
        }
    }

    private fun isTermuxInstalled(): Boolean {
        return try {
            packageManager.getPackageInfo(TERMUX_PKG, 0)
            true
        } catch (_: Exception) {
            false
        }
    }

    private fun sendTermuxBackgroundCommand(bashCmd: String): Boolean {
        return try {
            val intent = Intent("com.termux.RUN_COMMAND").apply {
                component = ComponentName(TERMUX_PKG, TERMUX_SERVICE)
                putExtra("com.termux.RUN_COMMAND_PATH", "/data/data/com.termux/files/usr/bin/bash")
                putExtra("com.termux.RUN_COMMAND_ARGUMENTS", arrayOf("-lc", bashCmd))
                putExtra("com.termux.RUN_COMMAND_WORKDIR", "/data/data/com.termux/files/home")
                putExtra("com.termux.RUN_COMMAND_BACKGROUND", true)
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                startForegroundService(intent)
            } else {
                startService(intent)
            }
            true
        } catch (_: Exception) {
            false
        }
    }

    private fun startTermuxServer(): Boolean {
        val cmd =
            "if [ -x \"\$HOME/.termux/autoclip-start.sh\" ]; then \"\$HOME/.termux/autoclip-start.sh\"; " +
                "else termux-wake-lock >/dev/null 2>&1 || true; " +
                "cd \"\$HOME/autoclip-studio\" 2>/dev/null || cd \"\$HOME/PRJ\" 2>/dev/null || exit 1; " +
                "nohup node server.js > \"\$HOME/.termux/autoclip-server.log\" 2>&1 & fi"
        return sendTermuxBackgroundCommand(cmd)
    }

    private fun stopTermuxServer() {
        val cmd =
            "if [ -x \"\$HOME/.termux/autoclip-stop.sh\" ]; then \"\$HOME/.termux/autoclip-stop.sh\"; " +
                "else pkill -f 'node server.js' >/dev/null 2>&1 || true; termux-wake-unlock >/dev/null 2>&1 || true; fi"
        sendTermuxBackgroundCommand(cmd)
    }

    private fun isServerHealthy(): Boolean {
        return try {
            val conn = (URL(HEALTH_URL).openConnection() as HttpURLConnection).apply {
                connectTimeout = 2500
                readTimeout = 2500
                requestMethod = "GET"
            }
            val code = conn.responseCode
            conn.disconnect()
            code in 200..299
        } catch (_: Exception) {
            false
        }
    }

    private fun showLoading(message: String) {
        loadingOverlay.visibility = View.VISIBLE
        loadingSpinner.visibility = View.VISIBLE
        loadingStatus.text = message
        helpText.visibility = View.GONE
        errorActions.visibility = View.GONE
        statusPill.text = "◌ MENYALAKAN ENGINE..."
    }

    private fun showError(title: String, details: String) {
        isBooting = false
        loadingOverlay.visibility = View.VISIBLE
        loadingSpinner.visibility = View.GONE
        loadingStatus.text = title
        helpText.text = details
        helpText.visibility = View.VISIBLE
        errorActions.visibility = View.VISIBLE
        statusPill.text = "○ SERVER OFFLINE"
    }

    private fun openStudioUi() {
        isBooting = false
        loadingOverlay.visibility = View.GONE
        webView.visibility = View.VISIBLE
        statusPill.text = "● AUTOCLIP AKTIF (LOCAL)"
        webView.loadUrl(SERVER_URL)
    }

    override fun onDestroy() {
        super.onDestroy()
        ioExecutor.shutdownNow()
    }
}
