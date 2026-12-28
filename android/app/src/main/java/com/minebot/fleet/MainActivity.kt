package com.minebot.fleet

import android.app.Activity
import android.app.ActivityManager
import android.app.AlertDialog
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.util.Base64
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.webkit.DownloadListener
import android.webkit.JsPromptResult
import android.webkit.JsResult
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import org.fellow99.nodebridge.NodeRuntime
import org.fellow99.nodebridge.NodeRuntimeOptions
import org.fellow99.nodebridge.NodeState
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

class MainActivity : Activity() {

    private lateinit var web: WebView
    private lateinit var overlay: LinearLayout
    private lateinit var statusText: TextView
    private lateinit var retryBtn: Button
    private lateinit var runtime: NodeRuntime
    private val ui = Handler(Looper.getMainLooper())
    private val io = Executors.newSingleThreadExecutor()
    private var filePathCallback: android.webkit.ValueCallback<Array<Uri>>? = null
    private val port = 3000
    private val url = "http://127.0.0.1:$port/"

    companion object {
        private const val REQ_FILE = 4101
        private const val REQ_NOTIF = 4102
        private const val RAM_MIN_MB = 128
        private const val RAM_DEFAULT_MB = 512
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        runtime = NodeRuntime.getInstance(applicationContext)
        buildUi()
        startBotService()
        askNotificationPermission()
        boot()
    }

    private fun dp(v: Int): Int = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v.toFloat(), resources.displayMetrics).toInt()

    private fun buildUi() {
        val root = FrameLayout(this)
        root.setBackgroundColor(Color.parseColor("#0b0f14"))

        web = WebView(this)
        web.setBackgroundColor(Color.parseColor("#0b0f14"))
        root.addView(web, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))

        overlay = LinearLayout(this)
        overlay.orientation = LinearLayout.VERTICAL
        overlay.gravity = Gravity.CENTER
        overlay.setBackgroundColor(Color.parseColor("#0b0f14"))
        overlay.setPadding(dp(24), dp(24), dp(24), dp(24))

        val img = ImageView(this)
        img.setImageResource(R.drawable.splash_cat)
        overlay.addView(img, LinearLayout.LayoutParams(dp(168), dp(168)))

        val title = TextView(this)
        title.text = "🤖 أسطول بوتات ماين كرافت"
        title.setTextColor(Color.parseColor("#e9eef4"))
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 19f)
        title.gravity = Gravity.CENTER
        val lpTitle = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        lpTitle.topMargin = dp(16)
        overlay.addView(title, lpTitle)

        statusText = TextView(this)
        statusText.text = "جاري تجهيز الملفات..."
        statusText.setTextColor(Color.parseColor("#8795a5"))
        statusText.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
        statusText.gravity = Gravity.CENTER
        val lpStatus = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        lpStatus.topMargin = dp(10)
        overlay.addView(statusText, lpStatus)

        retryBtn = Button(this)
        retryBtn.text = "🔄 إعادة المحاولة"
        retryBtn.visibility = View.GONE
        retryBtn.setOnClickListener { boot() }
        val lpBtn = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        lpBtn.topMargin = dp(14)
        overlay.addView(retryBtn, lpBtn)

        root.addView(overlay, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        setContentView(root)

        configureWebView()
    }

    private fun configureWebView() {
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = true
            allowContentAccess = true
            loadWithOverviewMode = true
            useWideViewPort = true
            builtInZoomControls = false
            displayZoomControls = false
            mediaPlaybackRequiresUserGesture = false
            mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
            cacheMode = WebSettings.LOAD_DEFAULT
        }
        web.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView?, u: String?) {
                if (u != null && u.startsWith("http://127.0.0.1:$port")) {
                    overlay.visibility = View.GONE
                }
            }
            override fun onReceivedError(view: WebView?, request: WebResourceRequest?, error: WebResourceError?) {
                if (request != null && request.isForMainFrame) {
                    showError("تعذر تحميل الواجهة: ${error?.description ?: ""}")
                }
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onJsAlert(view: WebView?, u: String?, message: String?, result: JsResult?): Boolean {
                AlertDialog.Builder(this@MainActivity, android.R.style.Theme_Material_Dialog_Alert)
                    .setMessage(message ?: "")
                    .setPositiveButton("حسناً") { _, _ -> result?.confirm() }
                    .setOnCancelListener { result?.cancel() }
                    .show()
                return true
            }

            override fun onJsConfirm(view: WebView?, u: String?, message: String?, result: JsResult?): Boolean {
                AlertDialog.Builder(this@MainActivity, android.R.style.Theme_Material_Dialog_Alert)
                    .setMessage(message ?: "")
                    .setPositiveButton("موافق") { _, _ -> result?.confirm() }
                    .setNegativeButton("إلغاء") { _, _ -> result?.cancel() }
                    .setOnCancelListener { result?.cancel() }
                    .show()
                return true
            }

            override fun onJsPrompt(view: WebView?, u: String?, message: String?, defaultValue: String?, result: JsPromptResult?): Boolean {
                val input = EditText(this@MainActivity)
                input.setText(defaultValue ?: "")
                input.setSelection(input.text.length)
                val wrap = LinearLayout(this@MainActivity)
                wrap.orientation = LinearLayout.VERTICAL
                wrap.setPadding(dp(20), dp(8), dp(20), 0)
                wrap.addView(input, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
                AlertDialog.Builder(this@MainActivity, android.R.style.Theme_Material_Dialog_Alert)
                    .setTitle(message ?: "")
                    .setView(wrap)
                    .setPositiveButton("موافق") { _, _ -> result?.confirm(input.text.toString()) }
                    .setNegativeButton("إلغاء") { _, _ -> result?.cancel() }
                    .setOnCancelListener { result?.cancel() }
                    .show()
                return true
            }

            override fun onShowFileChooser(
                webView: WebView?,
                callback: android.webkit.ValueCallback<Array<Uri>>?,
                params: FileChooserParams?
            ): Boolean {
                filePathCallback?.onReceiveValue(null)
                filePathCallback = callback
                return try {
                    val intent = params?.createIntent() ?: Intent(Intent.ACTION_GET_CONTENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = "*/*"
                    }
                    startActivityForResult(Intent.createChooser(intent, "اختر الملف"), REQ_FILE)
                    true
                } catch (e: Exception) {
                    filePathCallback = null
                    Toast.makeText(this@MainActivity, "تعذر فتح مستعرض الملفات", Toast.LENGTH_SHORT).show()
                    false
                }
            }
        }
        web.setDownloadListener(DownloadListener { u, _, _, _, _ ->
            if (u != null && u.startsWith("data:")) saveDataUrl(u) else toast("تم بدء التنزيل")
        })
    }

    private fun saveDataUrl(dataUrl: String) {
        try {
            val comma = dataUrl.indexOf(',')
            if (comma < 0) return
            val meta = dataUrl.substring(5, comma)
            val isBase64 = meta.contains("base64")
            val bytes = if (isBase64) Base64.decode(dataUrl.substring(comma + 1), Base64.DEFAULT)
            else dataUrl.substring(comma + 1).toByteArray()
            val dir = File(getExternalFilesDir(Environment.DIRECTORY_PICTURES) ?: filesDir, "snapshots")
            dir.mkdirs()
            val f = File(dir, "snapshot-${System.currentTimeMillis()}.png")
            f.writeBytes(bytes)
            toast("تم حفظ الصورة: ${f.absolutePath}")
        } catch (e: Exception) {
            toast("تعذر حفظ الصورة: ${e.message}")
        }
    }

    private fun toast(msg: String) {
        ui.post { Toast.makeText(this@MainActivity, msg, Toast.LENGTH_SHORT).show() }
    }

    private fun startBotService() {
        try {
            val i = Intent(this, BotService::class.java)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) startForegroundService(i) else startService(i)
        } catch (e: Exception) {
            // الخدمة تحافظ على العمل في الخلفية؛ فشلها لا يمنع تشغيل الواجهة
        }
    }

    private fun askNotificationPermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (checkSelfPermission("android.permission.POST_NOTIFICATIONS") != android.content.pm.PackageManager.PERMISSION_GRANTED) {
                try { requestPermissions(arrayOf("android.permission.POST_NOTIFICATIONS"), REQ_NOTIF) } catch (_: Exception) { }
            }
        }
    }

    private fun setStatus(text: String) {
        ui.post { statusText.text = text }
    }

    private fun showError(msg: String) {
        ui.post {
            overlay.visibility = View.VISIBLE
            retryBtn.visibility = View.VISIBLE
            statusText.text = msg
        }
    }

    private fun versionName(): String {
        return try {
            packageManager.getPackageInfo(packageName, 0).versionName ?: "0"
        } catch (e: Exception) { "0" }
    }

    private fun prepareProject(status: (String) -> Unit): File {
        val projDir = File(filesDir, "nodejs-project")
        val marker = File(filesDir, ".node_project_version")
        val want = versionName()
        val ok = marker.exists() && marker.readText().trim() == want && File(projDir, "server.js").isFile && File(projDir, "node_modules").isDirectory
        if (!ok) {
            status("جاري تجهيز ملفات البوت (أول تشغيل فقط)...")
            if (projDir.exists()) projDir.deleteRecursively()
            projDir.mkdirs()
            copyAssets("nodejs-project", projDir)
            marker.writeText(want)
        }
        return projDir
    }

    private fun copyAssets(assetPath: String, dest: File) {
        val names = assets.list(assetPath)
        if (names == null || names.isEmpty()) {
            dest.parentFile?.mkdirs()
            assets.open(assetPath).use { inp -> dest.outputStream().use { out -> inp.copyTo(out, 64 * 1024) } }
            return
        }
        dest.mkdirs()
        for (n in names) copyAssets("$assetPath/$n", File(dest, n))
    }

    private fun ramLimits(): Triple<Int, Int, Int> {
        var totalMb = 4096
        try {
            val am = getSystemService(ActivityManager::class.java)
            val mi = ActivityManager.MemoryInfo()
            am.getMemoryInfo(mi)
            totalMb = (mi.totalMem / (1024L * 1024L)).toInt().coerceAtLeast(512)
        } catch (_: Exception) { }
        val maxMb = Math.min(4096, Math.max(512, totalMb / 2))
        val minMb = RAM_MIN_MB
        var defMb = Math.min(RAM_DEFAULT_MB, maxMb)
        val ramFile = File(filesDir, ".minebot_ram.json")
        try {
            if (ramFile.isFile) {
                val j = JSONObject(ramFile.readText())
                if (j.has("limitMb")) defMb = j.getInt("limitMb")
            }
        } catch (_: Exception) { }
        defMb = defMb.coerceIn(minMb, maxMb)
        return Triple(totalMb, maxMb, defMb)
    }

    private fun httpReady(): Boolean {
        return try {
            val c = URL("http://127.0.0.1:$port/").openConnection() as HttpURLConnection
            c.connectTimeout = 1200
            c.readTimeout = 1500
            c.requestMethod = "GET"
            val code = c.responseCode
            c.disconnect()
            code == 200
        } catch (e: Exception) { false }
    }

    private fun boot() {
        ui.post {
            overlay.visibility = View.VISIBLE
            retryBtn.visibility = View.GONE
            statusText.text = "جاري تجهيز الملفات..."
        }
        io.execute {
            try {
                val projDir = prepareProject { setStatus(it) }
                setStatus("جاري تشغيل محرك Node.js...")

                val state = runtime.state.value
                if (state is NodeState.Idle) {
                    if (!runtime.nativeAvailable) {
                        showError("هذا الإصدار يعمل على أجهزة ARM64 فقط.\n${runtime.nativeLoadError ?: ""}")
                        return@execute
                    }
                    val (totalMb, maxMb, limitMb) = ramLimits()
                    val oldSpace = Math.max(96, Math.min(16384, limitMb - 48))
                    val env = mutableMapOf(
                        "MINEBOT_ANDROID" to "1",
                        "WEB_HOST" to "127.0.0.1",
                        "WEB_PORT" to port.toString(),
                        "HOME" to filesDir.absolutePath,
                        "MINEBOT_DEVICE_TOTAL_MB" to totalMb.toString(),
                        "MINEBOT_RAM_MIN" to RAM_MIN_MB.toString(),
                        "MINEBOT_RAM_MAX" to maxMb.toString(),
                        "MINEBOT_RAM_DEFAULT" to limitMb.toString(),
                        "MINEBOT_V8_OLD_SPACE_MB" to oldSpace.toString()
                    )
                    val opts = NodeRuntimeOptions(
                        entry = "bootstrap.js",
                        appEntry = File(projDir, "server.js").absolutePath,
                        cwd = projDir.absolutePath,
                        env = env,
                        execArgv = listOf("--expose-gc", "--max-old-space-size=$oldSpace")
                    )
                    val res = runtime.start(opts)
                    if (!res.ok) {
                        val logs = runCatching { runtime.logs(12).joinToString("\n") { it.toString() } }.getOrDefault("")
                        showError("فشل تشغيل المحرك: ${res.message}\nالمرحلة: ${runtime.stage}\n${runtime.lastError}\n$logs")
                        return@execute
                    }
                }

                setStatus("جاري تشغيل البوت... (قد يستغرق حتى دقيقة)")
                val deadline = System.currentTimeMillis() + 90_000
                while (System.currentTimeMillis() < deadline) {
                    val st = runtime.state.value
                    if (st is NodeState.Failed) {
                        val logs = runCatching { runtime.logs(15).joinToString("\n") { it.toString() } }.getOrDefault("")
                        showError("فشل تشغيل Node: ${st.stage} - ${st.message}\n$logs")
                        return@execute
                    }
                    if (st is NodeState.Exited) {
                        showError("توقف محرك Node (${st.code}). أعد فتح التطبيق.")
                        return@execute
                    }
                    if (httpReady()) {
                        ui.post {
                            overlay.visibility = View.GONE
                            web.loadUrl(url)
                        }
                        return@execute
                    }
                    Thread.sleep(600)
                }
                val logs = runCatching { runtime.logs(15).joinToString("\n") { it.toString() } }.getOrDefault("")
                showError("انتهت مهلة تشغيل الخادم المحلي.\nالمرحلة: ${runtime.stage}\n${runtime.lastError}\n$logs")
            } catch (t: Throwable) {
                showError("خطأ غير متوقع: ${t.javaClass.simpleName}: ${t.message}")
            }
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        if (requestCode == REQ_FILE) {
            filePathCallback?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data))
            filePathCallback = null
            return
        }
        @Suppress("DEPRECATION")
        super.onActivityResult(requestCode, resultCode, data)
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (::web.isInitialized && web.canGoBack()) web.goBack() else {
            @Suppress("DEPRECATION")
            super.onBackPressed()
        }
    }

    override fun onDestroy() {
        try { filePathCallback?.onReceiveValue(null) } catch (_: Exception) { }
        super.onDestroy()
    }
}
