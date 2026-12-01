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
import org.json.JSONArray
import androidx.documentfile.provider.DocumentFile
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewClientCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import java.io.FileNotFoundException

class MainActivity : Activity() {
    private lateinit var webView: WebView
    private var fileChooserCallback: ValueCallback<Array<Uri>>? = null
    private var pendingExportContent: String? = null
    private var pendingFolderReply: JavaScriptReplyProxy? = null
    private var pendingFolderRequestId: String? = null
    private val fileChooserRequestCode = 1001
    private val exportRequestCode = 1002
    private val folderRequestCode = 1003
    private val appOrigin = "https://appassets.androidplatform.net"
    private val prefs by lazy { getSharedPreferences("damn-editor-storage", MODE_PRIVATE) }
    private val treeUriKey = "project_tree_uri"

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == fileChooserRequestCode) {
            val callback = fileChooserCallback ?: return
            fileChooserCallback = null
            callback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data))
            return
        }
        if (requestCode == folderRequestCode) {
            val reply = pendingFolderReply
            val requestId = pendingFolderRequestId
            pendingFolderReply = null
            pendingFolderRequestId = null
            val resultData = data
            val uri = resultData?.data
            if (resultCode == Activity.RESULT_OK && resultData != null && uri != null && reply != null) {
                try {
                    val flags = resultData.flags and (Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
                    contentResolver.takePersistableUriPermission(uri, flags)
                    prefs.edit().putString(treeUriKey, uri.toString()).apply()
                    replyProject(reply, requestId, true, JSONObject().put("treeUri", uri.toString()))
                } catch (error: Exception) {
                    replyProject(reply, requestId, false, error = "Tidak dapat menyimpan izin folder.")
                }
            } else if (reply != null) {
                replyProject(reply, requestId, false, error = "Pemilihan folder dibatalkan.")
            }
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
                Toast.makeText(this, "Project backup exported", Toast.LENGTH_SHORT).show()
            } catch (_: Exception) {
                Toast.makeText(this, "Export failed", Toast.LENGTH_LONG).show()
            }
        }
    }

    private val assetLoader by lazy {
        WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()
    }

    private fun replyProject(reply: JavaScriptReplyProxy, id: String?, ok: Boolean, data: JSONObject = JSONObject(), error: String? = null) {
        val response = JSONObject().put("id", id ?: "").put("ok", ok).put("data", data)
        if (error != null) response.put("error", error)
        reply.postMessage(response.toString())
    }

    private fun projectRoot(): DocumentFile? {
        val raw = prefs.getString(treeUriKey, null) ?: return null
        return try { DocumentFile.fromTreeUri(this, Uri.parse(raw)) } catch (_: Exception) { null }
    }

    private fun validProjectId(id: String): Boolean = Regex("project-(0[1-9]|[1-9][0-9])").matches(id)

    private fun requireProject(root: DocumentFile, id: String): DocumentFile {
        require(validProjectId(id)) { "Nama proyek tidak valid." }
        return root.findFile(id)?.takeIf { it.isDirectory } ?: throw FileNotFoundException("Proyek tidak ditemukan.")
    }

    private fun readText(folder: DocumentFile, name: String): String {
        val file = folder.findFile(name) ?: return ""
        return contentResolver.openInputStream(file.uri)?.bufferedReader(Charsets.UTF_8)?.use { it.readText() } ?: ""
    }

    private fun writeText(folder: DocumentFile, name: String, value: String) {
        require(value.length <= 5_000_000) { "File terlalu besar." }
        val file = folder.findFile(name) ?: folder.createFile("text/plain", name)
            ?: throw IllegalStateException("Tidak dapat membuat $name")
        contentResolver.openOutputStream(file.uri, "wt")?.bufferedWriter(Charsets.UTF_8)?.use { it.write(value) }
            ?: throw IllegalStateException("Tidak dapat menulis $name")
    }

    private fun copyDirectory(source: DocumentFile, destination: DocumentFile) {
        source.listFiles().forEach { child ->
            if (child.isDirectory) {
                val target = destination.createDirectory(child.name ?: "assets")
                    ?: throw IllegalStateException("Gagal menyalin folder.")
                copyDirectory(child, target)
            } else {
                val name = child.name ?: return@forEach
                val target = destination.createFile(child.type ?: "application/octet-stream", name)
                    ?: throw IllegalStateException("Gagal menyalin file.")
                contentResolver.openInputStream(child.uri)?.use { input ->
                    contentResolver.openOutputStream(target.uri, "wt")?.use { output -> input.copyTo(output) }
                }
            }
        }
    }

    private fun handleStorageMessage(request: JSONObject, reply: JavaScriptReplyProxy) {
        val id = request.optString("id")
        val action = request.optString("action")
        try {
            if (action == "choose-folder") {
                if (pendingFolderReply != null) throw IllegalStateException("Pemilih folder sedang terbuka.")
                pendingFolderReply = reply
                pendingFolderRequestId = id
                val intent = Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).apply {
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION)
                }
                startActivityForResult(intent, folderRequestCode)
                return
            }
            if (action == "storage-status") {
                val root = projectRoot()
                val configured = root != null && root.canRead() && root.canWrite()
                replyProject(reply, id, true, JSONObject().put("configured", configured).put("folderName", root?.name ?: ""))
                return
            }
            val root = projectRoot() ?: throw IllegalStateException("Pilih folder penyimpanan DamnEditor terlebih dahulu.")
            when (action) {
                "list-projects" -> {
                    val items = JSONArray()
                    root.listFiles().filter { it.isDirectory && validProjectId(it.name ?: "") }
                        .sortedBy { it.name }.forEach { items.put(it.name) }
                    replyProject(reply, id, true, JSONObject().put("projects", items).put("folderName", root.name ?: "DamnEditor"))
                }
                "create-project" -> {
                    val projectId = request.optString("projectId")
                    require(validProjectId(projectId)) { "Slot proyek tidak valid." }
                    require(root.findFile(projectId) == null) { "Slot proyek sudah digunakan." }
                    val folder = root.createDirectory(projectId) ?: throw IllegalStateException("Gagal membuat folder proyek.")
                    writeText(folder, "index.html", request.optString("html"))
                    writeText(folder, "style.css", request.optString("css"))
                    writeText(folder, "script.js", request.optString("javascript"))
                    replyProject(reply, id, true, JSONObject().put("projectId", projectId))
                }
                "read-project" -> {
                    val folder = requireProject(root, request.optString("projectId"))
                    val files = JSONObject()
                        .put("html", readText(folder, "index.html"))
                        .put("css", readText(folder, "style.css"))
                        .put("javascript", readText(folder, "script.js"))
                    replyProject(reply, id, true, JSONObject().put("projectId", folder.name).put("files", files))
                }
                "write-project" -> {
                    val folder = requireProject(root, request.optString("projectId"))
                    val files = request.optJSONObject("files") ?: throw IllegalArgumentException("Isi proyek tidak valid.")
                    writeText(folder, "index.html", files.optString("html"))
                    writeText(folder, "style.css", files.optString("css"))
                    writeText(folder, "script.js", files.optString("javascript"))
                    replyProject(reply, id, true)
                }
                "delete-project" -> {
                    requireProject(root, request.optString("projectId")).delete()
                    replyProject(reply, id, true)
                }
                "rename-project", "move-project" -> {
                    val sourceId = request.optString("projectId")
                    val targetId = request.optString("targetId")
                    require(validProjectId(targetId)) { "Tujuan proyek tidak valid." }
                    val source = requireProject(root, sourceId)
                    require(root.findFile(targetId) == null) { "Folder tujuan sudah digunakan." }
                    if (!source.renameTo(targetId)) throw IllegalStateException("Gagal memindahkan folder proyek.")
                    replyProject(reply, id, true, JSONObject().put("projectId", targetId))
                }
                "duplicate-project" -> {
                    val source = requireProject(root, request.optString("projectId"))
                    val targetId = request.optString("targetId")
                    require(validProjectId(targetId)) { "Tujuan proyek tidak valid." }
                    require(root.findFile(targetId) == null) { "Folder tujuan sudah digunakan." }
                    val target = root.createDirectory(targetId) ?: throw IllegalStateException("Gagal membuat salinan proyek.")
                    copyDirectory(source, target)
                    replyProject(reply, id, true, JSONObject().put("projectId", targetId))
                }
                else -> throw IllegalArgumentException("Perintah penyimpanan tidak dikenal.")
            }
        } catch (error: Exception) {
            replyProject(reply, id, false, error = error.message ?: "Operasi penyimpanan gagal.")
        }
    }

    private fun installNativeMessageListener() {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return
        WebViewCompat.addWebMessageListener(webView, "DamnEditorNative", setOf(appOrigin)) { _, message, sourceOrigin, isMainFrame, replyProxy ->
            if (!isMainFrame || sourceOrigin.toString() != appOrigin) return@addWebMessageListener
            try {
                val request = JSONObject(message.data ?: return@addWebMessageListener)
                when (request.optString("type")) {
                    "storage" -> handleStorageMessage(request, replyProxy)
                    "export-project" -> {
                        val content = request.optString("content")
                        if (content.isBlank() || content.length > 5_000_000) {
                            Toast.makeText(this, "Project is too large to export", Toast.LENGTH_LONG).show()
                            return@addWebMessageListener
                        }
                        val requestedName = request.optString("filename", "damn-editor-backup.json")
                        val safeName = requestedName.replace(Regex("[^a-zA-Z0-9._-]"), "_").take(100).ifBlank { "damn-editor-backup.json" }
                        pendingExportContent = content
                        val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                            addCategory(Intent.CATEGORY_OPENABLE)
                            type = "application/json"
                            putExtra(Intent.EXTRA_TITLE, safeName)
                        }
                        startActivityForResult(intent, exportRequestCode)
                    }
                }
            } catch (_: Exception) {
                Toast.makeText(this, "Native request failed", Toast.LENGTH_LONG).show()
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
                override fun shouldInterceptRequest(view: WebView, request: android.webkit.WebResourceRequest) =
                    assetLoader.shouldInterceptRequest(request.url)
            }
            webChromeClient = object : WebChromeClient() {
                override fun onShowFileChooser(view: WebView, filePathCallback: ValueCallback<Array<Uri>>, fileChooserParams: FileChooserParams): Boolean {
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
        installNativeMessageListener()
        setContentView(webView)
        webView.loadUrl("$appOrigin/assets/index.html")
    }

    override fun onDestroy() {
        webView.destroy()
        super.onDestroy()
    }
}
