package com.mazbayid.damneditor

import android.app.Activity
import android.os.Bundle
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.ValueCallback
import android.net.Uri
import android.content.Intent
import android.widget.Toast
import org.json.JSONObject
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewClientCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature

class MainActivity : Activity() {
    private lateinit var webView: WebView
    private var fileChooserCallback: ValueCallback<Array<Uri>>? = null
    private var pendingExportContent: String? = null
    private val fileChooserRequestCode = 1001
    private val exportRequestCode = 1002
    private val appOrigin = "https://appassets.androidplatform.net"

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == fileChooserRequestCode) {
            val callback = fileChooserCallback ?: return
            fileChooserCallback = null
            callback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data))
            return
        }
        if (requestCode == exportRequestCode) {
            val content = pendingExportContent
            pendingExportContent = null
            if (resultCode != Activity.RESULT_OK || data?.data == null || content == null) return
            try {
                contentResolver.openOutputStream(data.data!!)?.use { output ->
                    output.write(content.toByteArray(Charsets.UTF_8))
                } ?: throw IllegalStateException("Unable to open destination")
                Toast.makeText(this, "Project exported", Toast.LENGTH_SHORT).show()
            } catch (_: Exception) {
                Toast.makeText(this, "Export failed", Toast.LENGTH_LONG).show()
            }
        }
    }

    private val assetLoader by lazy {
        WebViewAssetLoader.Builder()
            .addPathHandler(
                "/assets/",
                WebViewAssetLoader.AssetsPathHandler(this)
            )
            .build()
    }

    private fun installExportMessageListener() {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return
        WebViewCompat.addWebMessageListener(
            webView,
            "DamnEditorNative",
            setOf(appOrigin)
        ) { _, message, sourceOrigin, isMainFrame, _ ->
            if (!isMainFrame || sourceOrigin.toString() != appOrigin) return@addWebMessageListener
            try {
                val request = JSONObject(message.data ?: return@addWebMessageListener)
                if (request.optString("type") != "export-project") return@addWebMessageListener
                val content = request.optString("content")
                if (content.isBlank() || content.length > 5_000_000) {
                    Toast.makeText(this, "Project is too large to export", Toast.LENGTH_LONG).show()
                    return@addWebMessageListener
                }
                val requestedName = request.optString("filename", "project.damnproject.json")
                val safeName = requestedName.replace(Regex("[^a-zA-Z0-9._-]"), "_")
                    .take(100).ifBlank { "project.damnproject.json" }
                pendingExportContent = content
                val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = "application/json"
                    putExtra(Intent.EXTRA_TITLE, safeName)
                }
                startActivityForResult(intent, exportRequestCode)
            } catch (_: Exception) {
                pendingExportContent = null
                Toast.makeText(this, "Unable to export project", Toast.LENGTH_LONG).show()
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        webView = WebView(this).apply {
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                allowFileAccess = false
                allowContentAccess = false
                mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            }
            webViewClient = object : WebViewClientCompat() {
                override fun shouldInterceptRequest(
                    view: WebView,
                    request: android.webkit.WebResourceRequest
                ) = assetLoader.shouldInterceptRequest(request.url)
            }
            webChromeClient = object : WebChromeClient() {
                override fun onShowFileChooser(
                    view: WebView,
                    filePathCallback: ValueCallback<Array<Uri>>,
                    fileChooserParams: FileChooserParams
                ): Boolean {
                    fileChooserCallback?.onReceiveValue(null)
                    fileChooserCallback = filePathCallback
                    return try {
                        startActivityForResult(fileChooserParams.createIntent(), fileChooserRequestCode)
                        true
                    } catch (_: Exception) {
                        fileChooserCallback = null
                        filePathCallback.onReceiveValue(null)
                        true
                    }
                }
            }
        }

        installExportMessageListener()
        setContentView(webView)
        webView.loadUrl("$appOrigin/assets/index.html")
    }

    override fun onDestroy() {
        webView.destroy()
        super.onDestroy()
    }
}
