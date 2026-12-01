package com.mazbayid.damneditor

import android.app.Activity
import android.os.Bundle
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.RenderProcessGoneDetail
import android.view.ViewGroup
import android.webkit.ValueCallback
import android.net.Uri
import android.content.Intent
import android.provider.DocumentsContract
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
import java.io.ByteArrayOutputStream
import java.net.URLConnection
import android.webkit.WebResourceResponse
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream
import java.util.zip.ZipInputStream
import java.util.concurrent.Executors

class MainActivity : Activity() {
    private lateinit var webView: WebView
    private var fileChooserCallback: ValueCallback<Array<Uri>>? = null
        private var pendingExportBytes: ByteArray? = null
    private var pendingImportReply: JavaScriptReplyProxy? = null
    private var pendingImportRequestId: String? = null
    private var pendingFolderReply: JavaScriptReplyProxy? = null
    private var pendingFolderRequestId: String? = null
    private val fileChooserRequestCode = 1001
    private val exportRequestCode = 1002
    private val importRequestCode = 1004
    private val folderRequestCode = 1003
    private val appOrigin = "https://appassets.androidplatform.net"
    private val prefs by lazy { getSharedPreferences("damn-editor-storage", MODE_PRIVATE) }
    private val treeUriKey = "project_tree_uri"
    private val storageExecutor = Executors.newSingleThreadExecutor()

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
        if (requestCode == importRequestCode) {
            val reply = pendingImportReply
            val id = pendingImportRequestId
            pendingImportReply = null
            pendingImportRequestId = null
            val zipUri = data?.data
            if (resultCode != Activity.RESULT_OK || zipUri == null) {
                if (reply != null) replyProject(reply, id, false, error = "Import dibatalkan.")
                return
            }
            storageExecutor.execute {
                var createdProject: DocumentFile? = null
                try {
                    val root = projectRoot() ?: throw IllegalStateException("Folder proyek belum dipilih.")
                    val targetId = nextAvailableProjectId(root) ?: throw IllegalStateException("Slot proyek sudah penuh.")
                    val target = root.createDirectory(targetId) ?: throw IllegalStateException("Gagal membuat proyek.")
                    createdProject = target
                    contentResolver.openInputStream(zipUri)?.use { input ->
                        ZipInputStream(input).use { zip ->
                            var entry: ZipEntry?; var count = 0; var total = 0L
                            while (zip.nextEntry.also { entry = it } != null) {
                                val item = entry!!
                                count++
                                require(count <= 1500) { "ZIP berisi terlalu banyak item." }
                                val raw = item.name.replace(92.toChar(), '/')
                                require(!raw.startsWith("/") && raw.split('/').none { it == ".." || it.isBlank() && !raw.endsWith("/") }) { "ZIP memiliki path tidak aman." }
                                if (item.isDirectory) {
                                    val directoryParts = raw.trimEnd('/').split('/')
                                    directoryParts.forEach { validateEntryName(it) }
                                    ensureDirectoryPath(target, raw.trimEnd('/'))
                                } else {
                                    val parts = raw.split('/')
                                    require(parts.none { it.isBlank() || it == "." || it == ".." }) { "Nama file ZIP tidak valid." }
                                    parts.forEach { validateEntryName(it) }
                                    val parentPath = parts.dropLast(1).joinToString("/")
                                    val parent = if (parentPath.isBlank()) target else ensureDirectoryPath(target, parentPath)
                                    val file = parent.createFile(mimeTypeForFileName(parts.last()), parts.last())
                                        ?: throw IllegalStateException("Gagal membuat file di ZIP.")
                                    contentResolver.openOutputStream(file.uri)?.use { output ->
                                        val buffer = ByteArray(8192)
                                        var read: Int
                                        while (zip.read(buffer).also { read = it } != -1) {
                                            total += read
                                            require(total <= 25L * 1024 * 1024) { "ZIP terlalu besar (maksimum 25 MB)." }
                                            output.write(buffer, 0, read)
                                        }
                                    } ?: throw IllegalStateException("Tidak dapat menulis file.")
                                }
                                zip.closeEntry()
                            }
                        }
                    } ?: throw IllegalStateException("File ZIP tidak dapat dibaca.")
                    if (reply != null) replyProject(reply, id, true, JSONObject().put("projectId", targetId))
                    runOnUiThread { Toast.makeText(this, "Project imported: $targetId", Toast.LENGTH_SHORT).show() }
                } catch (error: Exception) {
                    createdProject?.delete()
                    if (reply != null) replyProject(reply, id, false, error = error.message ?: "Import ZIP gagal.")
                    runOnUiThread { Toast.makeText(this, "Import ZIP gagal", Toast.LENGTH_LONG).show() }
                }
            }
            return
        }
        if (requestCode == exportRequestCode) {
            val bytes = pendingExportBytes
            pendingExportBytes = null
            val destination = data?.data
            if (resultCode != Activity.RESULT_OK || destination == null || bytes == null) return
            storageExecutor.execute {
                try {
                    contentResolver.openOutputStream(destination)?.use { output ->
                        output.write(bytes)
                    } ?: throw IllegalStateException("Unable to open destination")
                    runOnUiThread { Toast.makeText(this, "Project ZIP exported", Toast.LENGTH_SHORT).show() }
                } catch (_: Exception) {
                    runOnUiThread { Toast.makeText(this, "Export failed", Toast.LENGTH_LONG).show() }
                }
            }
        }
    }

    private val assetLoader by lazy {
        WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()
    }

    private fun replyProject(reply: JavaScriptReplyProxy, id: String?, ok: Boolean, data: JSONObject = JSONObject(), error: String? = null) {
        val response = JSONObject().put("id", id ?: "").put("ok", ok).put("data", data).toString()
        // JavaScriptReplyProxy is UI-thread scoped. Storage work runs on storageExecutor.
        runOnUiThread {
            try { reply.postMessage(response) } catch (_: Exception) {
                // The WebView may have navigated or been recreated while storage was running.
            }
        }
    }

    private fun projectRoot(): DocumentFile? {
        val raw = prefs.getString(treeUriKey, null) ?: return null
        return try { DocumentFile.fromTreeUri(this, Uri.parse(raw)) } catch (_: Exception) { null }
    }

    private fun validProjectId(id: String): Boolean = Regex("project-(0[1-9]|[1-9][0-9])").matches(id)

    private fun listProjectIds(root: DocumentFile): JSONArray {
        val names = mutableListOf<String>()
        val childrenUri = DocumentsContract.buildChildDocumentsUriUsingTree(
            root.uri,
            DocumentsContract.getTreeDocumentId(root.uri)
        )
        val projection = arrayOf(
            DocumentsContract.Document.COLUMN_DISPLAY_NAME,
            DocumentsContract.Document.COLUMN_MIME_TYPE
        )
        val cursor = contentResolver.query(childrenUri, projection, null, null, null)
            ?: throw IllegalStateException("Daftar proyek tidak dapat dibaca dari penyedia penyimpanan.")
        cursor.use {
            val nameColumn = it.getColumnIndexOrThrow(DocumentsContract.Document.COLUMN_DISPLAY_NAME)
            val mimeColumn = it.getColumnIndexOrThrow(DocumentsContract.Document.COLUMN_MIME_TYPE)
            while (it.moveToNext()) {
                val name = it.getString(nameColumn) ?: continue
                val mime = it.getString(mimeColumn)
                if (mime == DocumentsContract.Document.MIME_TYPE_DIR && validProjectId(name)) {
                    names.add(name)
                }
            }
        }
        val result = JSONArray()
        names.sorted().forEach { result.put(it) }
        return result
    }

    private fun requireProject(root: DocumentFile, id: String): DocumentFile {
        require(validProjectId(id)) { "Nama proyek tidak valid." }
        return root.findFile(id)?.takeIf { it.isDirectory } ?: throw FileNotFoundException("Proyek tidak ditemukan.")
    }

    private fun readText(folder: DocumentFile, name: String): String {
        val file = folder.findFile(name) ?: return ""
        return contentResolver.openInputStream(file.uri)?.bufferedReader(Charsets.UTF_8)?.use { it.readText() } ?: ""
    }

    private fun readTextLimited(file: DocumentFile, maxBytes: Int): String {
        val input = contentResolver.openInputStream(file.uri)
            ?: throw IllegalStateException("File tidak dapat dibaca.")
        val output = ByteArrayOutputStream()
        input.use { stream ->
            val buffer = ByteArray(8192)
            var total = 0
            while (true) {
                val count = stream.read(buffer)
                if (count < 0) break
                total += count
                require(total <= maxBytes) { "File lebih besar dari 2 MB. Untuk menjaga performa, file ini tidak dibuka di editor." }
                output.write(buffer, 0, count)
            }
        }
        return String(output.toByteArray(), Charsets.UTF_8)
    }

    private fun mimeTypeForFileName(name: String, fallback: String? = null): String {
        return when (name.substringAfterLast('.', "").lowercase()) {
            "html", "htm" -> "text/html"
            "css" -> "text/css"
            "js", "mjs" -> "application/javascript"
            "json" -> "application/json"
            "svg" -> "image/svg+xml"
            "txt", "md", "xml", "csv", "yaml", "yml", "toml", "sql", "sh" -> "text/plain"
            "png" -> "image/png"
            "jpg", "jpeg" -> "image/jpeg"
            "gif" -> "image/gif"
            "webp" -> "image/webp"
            else -> fallback ?: "application/octet-stream"
        }
    }

    private fun readCoreText(folder: DocumentFile, name: String): String {
        val canonical = folder.findFile(name)?.takeIf { !it.isDirectory }
        val legacy = folder.findFile("$name.txt")?.takeIf { !it.isDirectory }
        val source = canonical ?: legacy
        return source?.let { readTextLimited(it, 2 * 1024 * 1024) } ?: ""
    }

    private fun writeText(folder: DocumentFile, name: String, value: String) {
        require(value.length <= 5_000_000) { "File terlalu besar." }
        val file = folder.findFile(name) ?: folder.createFile(mimeTypeForFileName(name), name)
            ?: throw IllegalStateException("Tidak dapat membuat $name")
        contentResolver.openOutputStream(file.uri, "wt")?.bufferedWriter(Charsets.UTF_8)?.use { it.write(value) }
            ?: throw IllegalStateException("Tidak dapat menulis $name")
    }

    private fun copyDirectory(source: DocumentFile, destination: DocumentFile) {
        try {
            source.listFiles().forEach { child ->
                if (child.isDirectory) {
                    val target = destination.createDirectory(child.name ?: "assets")
                        ?: throw IllegalStateException("Gagal menyalin folder.")
                    copyDirectory(child, target)
                } else {
                    val name = child.name ?: return@forEach
                    val target = destination.createFile(mimeTypeForFileName(name, child.type), name)
                        ?: throw IllegalStateException("Gagal menyalin file.")
                    contentResolver.openInputStream(child.uri)?.use { sourceStream ->
                        val output = contentResolver.openOutputStream(target.uri, "wt")
                            ?: throw IllegalStateException("Gagal menulis file salinan.")
                        output.use { targetStream -> sourceStream.copyTo(targetStream) }
                    } ?: throw IllegalStateException("Gagal membaca file sumber.")
                }
            }
        } catch (error: Exception) {
            destination.listFiles().forEach { it.delete() }
            throw error
        }
    }

    private fun safeRelativePath(raw: String): List<String> {
        val parts = raw.replace('\\', '/').trim('/').split('/')
        require(parts.isNotEmpty() && parts.none { it.isBlank() || it == "." || it == ".." || it.contains(':') }) { "Path tidak valid." }
        return parts
    }

    private fun resolveEntry(project: DocumentFile, relative: String): DocumentFile {
        val parts = safeRelativePath(relative)
        var current = project
        parts.forEachIndexed { index, part ->
            current = current.findFile(part) ?: throw FileNotFoundException("Tidak ditemukan: $part")
            if (index < parts.lastIndex) require(current.isDirectory) { "Bukan folder: $part" }
        }
        return current
    }

    private fun interceptProjectAsset(uri: Uri): WebResourceResponse? {
        val parts=uri.pathSegments
        if(parts.size<3 || parts[0]!="project-assets") return null
        return try {
            val projectId=parts[1]
            val relative=parts.drop(2).joinToString("/")
            val root=projectRoot() ?: return null
            val file=resolveEntry(requireProject(root,projectId),relative)
            if(file.isDirectory) return null
            val fileName = file.name ?: relative
            val extension = fileName.substringAfterLast('.', "").lowercase()
            val knownMime = mapOf(
                "html" to "text/html", "htm" to "text/html", "css" to "text/css",
                "js" to "application/javascript", "mjs" to "application/javascript",
                "json" to "application/json", "xml" to "application/xml", "svg" to "image/svg+xml",
                "png" to "image/png", "jpg" to "image/jpeg", "jpeg" to "image/jpeg",
                "gif" to "image/gif", "webp" to "image/webp", "ico" to "image/x-icon",
                "txt" to "text/plain", "md" to "text/markdown", "wasm" to "application/wasm",
                "woff" to "font/woff", "woff2" to "font/woff2", "ttf" to "font/ttf",
                "otf" to "font/otf"
            )
            val mime = knownMime[extension] ?: file.type
                ?: URLConnection.guessContentTypeFromName(fileName) ?: "application/octet-stream"
            val stream=contentResolver.openInputStream(file.uri) ?: return null
            WebResourceResponse(mime, if(mime.startsWith("text/") || mime.contains("javascript") || mime.contains("json") || mime.contains("xml")) "UTF-8" else null, stream)
        } catch(_:Exception) { null }
    }

    private data class StorageEntry(
        val name: String,
        val uri: Uri,
        val mimeType: String,
        val size: Long
    ) {
        val isDirectory: Boolean
            get() = mimeType == DocumentsContract.Document.MIME_TYPE_DIR
    }

    private data class StorageListing(
        val entries: List<StorageEntry>,
        val hasMore: Boolean
    )

    /**
     * Read only the requested number of SAF child rows. DocumentFile.listFiles()
     * materializes every child before callers can apply their own limits.
     */
    private fun queryStorageEntries(folderUri: Uri, limit: Int): StorageListing {
        val childrenUri = DocumentsContract.buildChildDocumentsUriUsingTree(
            folderUri,
            DocumentsContract.getDocumentId(folderUri)
        )
        val projection = arrayOf(
            DocumentsContract.Document.COLUMN_DOCUMENT_ID,
            DocumentsContract.Document.COLUMN_DISPLAY_NAME,
            DocumentsContract.Document.COLUMN_MIME_TYPE,
            DocumentsContract.Document.COLUMN_SIZE
        )
        val cursor = contentResolver.query(childrenUri, projection, null, null, null)
            ?: throw IllegalStateException("Isi folder tidak dapat dibaca dari penyedia penyimpanan.")
        val entries = ArrayList<StorageEntry>(minOf(limit, 256))
        var hasMore = false
        cursor.use {
            val idColumn = it.getColumnIndexOrThrow(DocumentsContract.Document.COLUMN_DOCUMENT_ID)
            val nameColumn = it.getColumnIndexOrThrow(DocumentsContract.Document.COLUMN_DISPLAY_NAME)
            val mimeColumn = it.getColumnIndexOrThrow(DocumentsContract.Document.COLUMN_MIME_TYPE)
            val sizeColumn = it.getColumnIndex(DocumentsContract.Document.COLUMN_SIZE)
            while (it.moveToNext()) {
                if (entries.size >= limit) {
                    hasMore = true
                    break
                }
                val documentId = it.getString(idColumn) ?: continue
                val name = it.getString(nameColumn) ?: continue
                val mimeType = it.getString(mimeColumn) ?: "application/octet-stream"
                val size = if (sizeColumn >= 0 && !it.isNull(sizeColumn)) it.getLong(sizeColumn) else 0L
                val childUri = DocumentsContract.buildDocumentUriUsingTree(folderUri, documentId)
                entries.add(StorageEntry(name, childUri, mimeType, size))
            }
        }
        return StorageListing(entries, hasMore)
    }

    private fun listDirectory(folderUri: Uri, prefix: String = ""): JSONArray {
        val result = JSONArray()
        // One extra row tells us whether the 250-item display cap was reached.
        val listing = queryStorageEntries(folderUri, 251)
        val entries = listing.entries.take(250)
            .sortedWith(compareBy<StorageEntry>({ !it.isDirectory }, { it.name.lowercase() }))
        entries.forEach { entry ->
            val path = if (prefix.isEmpty()) entry.name else "$prefix/${entry.name}"
            val node = JSONObject().put("name", entry.name).put("path", path).put("directory", entry.isDirectory)
            if (entry.isDirectory) {
                node.put("loaded", false).put("children", JSONArray())
            } else {
                node.put("size", entry.size).put("mime", entry.mimeType)
            }
            result.put(node)
        }
        if (listing.entries.size > 250 || listing.hasMore) {
            result.put(JSONObject().put("name", "More than 250 items — use search").put("path", "")
                .put("directory", false).put("notice", true))
        }
        return result
    }

    private fun searchDirectory(
        folderUri: Uri,
        prefix: String,
        query: String,
        depth: Int = 0,
        visited: IntArray = intArrayOf(0),
        truncated: BooleanArray = booleanArrayOf(false)
    ): JSONArray {
        require(depth <= 24) { "Struktur folder terlalu dalam untuk pencarian." }
        val result = JSONArray()
        val remaining = 3000 - visited[0]
        if (remaining <= 0) {
            truncated[0] = true
            return result
        }
        // Request one sentinel row beyond the remaining budget to detect truncation.
        val listing = queryStorageEntries(folderUri, remaining + 1)
        if (listing.entries.size > remaining || listing.hasMore) truncated[0] = true
        listing.entries.take(remaining).forEachIndexed { index, entry ->
            if (visited[0] >= 3000) {
                if (index < minOf(remaining, listing.entries.size)) truncated[0] = true
                return@forEachIndexed
            }
            visited[0]++
            val path = if (prefix.isEmpty()) entry.name else "$prefix/${entry.name}"
            val matches = entry.name.contains(query, ignoreCase = true) || path.contains(query, ignoreCase = true)
            if (entry.isDirectory) {
                val children = searchDirectory(entry.uri, path, query, depth + 1, visited, truncated)
                if (matches || children.length() > 0) {
                    result.put(JSONObject().put("name", entry.name).put("path", path)
                        .put("directory", true).put("loaded", true).put("children", children))
                }
            } else if (matches) {
                result.put(JSONObject().put("name", entry.name).put("path", path).put("directory", false)
                    .put("size", entry.size).put("mime", entry.mimeType))
            }
        }
        if (depth == 0 && truncated[0]) {
            result.put(JSONObject().put("name", "Search limited to first 3,000 items").put("path", "")
                .put("directory", false).put("notice", true))
        }
        return result
    }

    private fun validateEntryName(name: String) {
        require(name.isNotBlank() && name.length <= 128 && name != "." && name != ".." &&
            !name.contains('/') && !name.contains('\\') && !name.contains(':')) {
            "Nama item tidak valid."
        }
    }

    private fun copyEntry(source: DocumentFile, parent: DocumentFile, name: String) {
        validateEntryName(name)
        require(parent.findFile(name) == null) { "Nama tujuan sudah digunakan." }
        val destination = (if (source.isDirectory) parent.createDirectory(name)
            else parent.createFile(mimeTypeForFileName(name, source.type), name))
            ?: throw IllegalStateException("Gagal membuat salinan.")
        try {
            if (source.isDirectory) {
                source.listFiles().forEach { child -> child.name?.let { copyEntry(child, destination, it) } }
            } else {
                contentResolver.openInputStream(source.uri)?.use { input ->
                    contentResolver.openOutputStream(destination.uri, "wt")?.use { output -> input.copyTo(output) }
                        ?: throw IllegalStateException("Gagal menulis salinan.")
                } ?: throw IllegalStateException("Gagal membaca sumber.")
            }
        } catch (error: Exception) {
            destination.delete()
            throw error
        }
    }

    private fun isCoreProjectFile(path: String): Boolean =
        path == "index.html" || path == "style.css" || path == "script.js"

    private fun nextAvailableProjectId(root: DocumentFile): String? {
        for(number in 1..99) { val id="project-"+number.toString().padStart(2,'0'); if(root.findFile(id)==null)return id }
        return null
    }

    private fun ensureDirectoryPath(root: DocumentFile, relative: String): DocumentFile {
        var current=root
        relative.split('/').forEach { name ->
            require(name.isNotBlank() && name!="." && name!="..") { "Path ZIP tidak aman." }
            current=current.findFile(name) ?: current.createDirectory(name) ?: throw IllegalStateException("Gagal membuat folder.")
            require(current.isDirectory) { "Path ZIP bertabrakan dengan file." }
        }
        return current
    }

    private fun zipProject(project: DocumentFile): ByteArray {
        val maxZipBytes = 25L * 1024 * 1024
        val output = object : ByteArrayOutputStream() {
            override fun write(value: Int) {
                require(size().toLong() + 1 <= maxZipBytes) { "Project ZIP melebihi 25 MB." }
                super.write(value)
            }
            override fun write(buffer: ByteArray, offset: Int, length: Int) {
                require(size().toLong() + length <= maxZipBytes) { "Project ZIP melebihi 25 MB." }
                super.write(buffer, offset, length)
            }
        }
        ZipOutputStream(output).use { zip ->
            fun add(folder:DocumentFile,prefix:String) {
                folder.listFiles().forEach { entry ->
                    val name=entry.name ?: return@forEach
                    val path=if(prefix.isBlank())name else "$prefix/$name"
                    if(entry.isDirectory) { zip.putNextEntry(ZipEntry("$path/"));zip.closeEntry();add(entry,path) }
                    else {
                        zip.putNextEntry(ZipEntry(path))
                        contentResolver.openInputStream(entry.uri)?.use { it.copyTo(zip) } ?: throw IllegalStateException("File tidak terbaca: $path")
                        zip.closeEntry()
                    }
                }
            }
            add(project,"")
        }
        return output.toByteArray()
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
                "export-zip" -> {
                    val project = requireProject(root, request.optString("projectId"))
                    val bytes = zipProject(project)
                    runOnUiThread {
                        pendingExportBytes = bytes
                        val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                            addCategory(Intent.CATEGORY_OPENABLE)
                            type = "application/zip"
                            putExtra(Intent.EXTRA_TITLE, (project.name ?: "project") + "-backup.zip")
                        }
                        startActivityForResult(intent, exportRequestCode)
                        replyProject(reply, id, true, JSONObject().put("bytes", bytes.size))
                    }
                }
                "import-zip" -> {
                    if(pendingImportReply!=null)throw IllegalStateException("Picker import sedang terbuka.")
                    pendingImportReply=reply;pendingImportRequestId=id
                    val intent=Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE);type="application/zip"
                        putExtra(Intent.EXTRA_MIME_TYPES,arrayOf("application/zip","application/x-zip-compressed"))
                    }
                    startActivityForResult(intent,importRequestCode)
                    return
                }
                "list-tree" -> {
                    val project = requireProject(root, request.optString("projectId"))
                    replyProject(reply, id, true, JSONObject().put("tree", listDirectory(project.uri)))
                }
                "list-directory" -> {
                    val project = requireProject(root, request.optString("projectId"))
                    val path = request.optString("path")
                    val folder = if (path.isBlank()) project else resolveEntry(project, path)
                    require(folder.isDirectory) { "Path bukan folder." }
                    replyProject(reply, id, true, JSONObject().put("tree", listDirectory(folder.uri, path)))
                }
                "search-tree" -> {
                    val project = requireProject(root, request.optString("projectId"))
                    val query = request.optString("query").trim()
                    require(query.length in 1..80) { "Kata pencarian harus 1–80 karakter." }
                    replyProject(reply, id, true, JSONObject().put("tree", searchDirectory(project.uri, "", query)))
                }
                "read-file" -> {
                    val project = requireProject(root, request.optString("projectId"))
                    val file = resolveEntry(project, request.optString("path"))
                    require(!file.isDirectory) { "Path adalah folder." }
                    val content = readTextLimited(file, 2 * 1024 * 1024)
                    replyProject(reply, id, true, JSONObject().put("content", content).put("name", file.name))
                }
                "write-file" -> {
                    val project = requireProject(root, request.optString("projectId"))
                    val file = resolveEntry(project, request.optString("path"))
                    require(!file.isDirectory) { "Path adalah folder." }
                    val content = request.optString("content")
                    require(content.length <= 5_000_000) { "File terlalu besar." }
                    contentResolver.openOutputStream(file.uri, "wt")?.bufferedWriter(Charsets.UTF_8)?.use { it.write(content) }
                        ?: throw IllegalStateException("Gagal menyimpan file.")
                    replyProject(reply, id, true)
                }
                "create-entry" -> {
                    val project = requireProject(root, request.optString("projectId"))
                    val parentPath = request.optString("parentPath")
                    val parent = if (parentPath.isBlank()) project else resolveEntry(project, parentPath)
                    require(parent.isDirectory) { "Tujuan bukan folder." }
                    val name = request.optString("name")
                    validateEntryName(name)
                    require(parent.findFile(name) == null) { "Nama sudah digunakan." }
                    val item = if (request.optBoolean("directory")) parent.createDirectory(name) else parent.createFile(mimeTypeForFileName(name), name)
                    if (item == null) throw IllegalStateException("Gagal membuat item.")
                    replyProject(reply, id, true, JSONObject().put("path", if (parentPath.isBlank()) name else "$parentPath/$name"))
                }
                "rename-entry" -> {
                    val project = requireProject(root, request.optString("projectId"))
                    val path = safeRelativePath(request.optString("path")).joinToString("/")
                    require(!isCoreProjectFile(path)) { "File utama editor dilindungi dari rename." }
                    val entry = resolveEntry(project, path)
                    val name = request.optString("newName")
                    validateEntryName(name)
                    val parentPath = path.substringBeforeLast('/', "")
                    val parent = if (parentPath.isBlank()) project else resolveEntry(project, parentPath)
                    require(parent.findFile(name) == null) { "Nama sudah digunakan." }
                    if (!entry.renameTo(name)) throw IllegalStateException("Rename gagal.")
                    replyProject(reply, id, true)
                }
                "delete-entry" -> {
                    val project = requireProject(root, request.optString("projectId"))
                    val path = safeRelativePath(request.optString("path")).joinToString("/")
                    require(!isCoreProjectFile(path)) { "File utama editor dilindungi dari penghapusan." }
                    val entry = resolveEntry(project, path)
                    if (!entry.delete()) throw IllegalStateException("Gagal menghapus.")
                    replyProject(reply, id, true)
                }
                "copy-entry" -> {
                    val project = requireProject(root, request.optString("projectId"))
                    val source = resolveEntry(project, request.optString("path"))
                    val rawDestPath = request.optString("targetPath")
                    val destPath = if (rawDestPath.isBlank()) "" else safeRelativePath(rawDestPath).joinToString("/")
                    val parent = if (destPath.isBlank()) project else resolveEntry(project, destPath)
                    require(parent.isDirectory) { "Tujuan bukan folder." }
                    val targetName = request.optString("targetName", source.name ?: "copy")
                    validateEntryName(targetName)
                    val sourcePath = safeRelativePath(request.optString("path")).joinToString("/")
                    require(!source.isDirectory || (destPath != sourcePath && !destPath.startsWith(sourcePath + "/"))) { "Tidak dapat menyalin folder ke dalam dirinya." }
                    copyEntry(source, parent, targetName)
                    replyProject(reply, id, true)
                }
                "move-entry" -> {
                    val project = requireProject(root, request.optString("projectId"))
                    val sourcePath = safeRelativePath(request.optString("path")).joinToString("/")
                    require(!isCoreProjectFile(sourcePath)) { "File utama editor tidak dapat dipindahkan." }
                    val source = resolveEntry(project, sourcePath)
                    val rawDestPath = request.optString("targetPath")
                    val destPath = if (rawDestPath.isBlank()) "" else safeRelativePath(rawDestPath).joinToString("/")
                    val parent = if (destPath.isBlank()) project else resolveEntry(project, destPath)
                    require(parent.isDirectory) { "Tujuan bukan folder." }
                    require(!source.isDirectory || (destPath != sourcePath && !destPath.startsWith(sourcePath + "/"))) { "Tidak dapat memindahkan folder ke dalam dirinya." }
                    val name = request.optString("targetName", source.name ?: "item")
                    validateEntryName(name)
                    copyEntry(source, parent, name)
                    if (!source.delete()) {
                        parent.findFile(name)?.delete()
                        throw IllegalStateException("Salinan dibuat tetapi sumber gagal dihapus.")
                    }
                    replyProject(reply, id, true)
                }
                "list-projects" -> {
                    val items = listProjectIds(root)
                    replyProject(reply, id, true, JSONObject().put("projects", items).put("folderName", root.name ?: "DamnEditor"))
                }
                "create-project" -> {
                    val projectId = request.optString("projectId")
                    require(validProjectId(projectId)) { "Slot proyek tidak valid." }
                    require(root.findFile(projectId) == null) { "Slot proyek sudah digunakan." }
                    val folder = root.createDirectory(projectId) ?: throw IllegalStateException("Gagal membuat folder proyek.")
                    try {
                        writeText(folder, "index.html", request.optString("html"))
                        writeText(folder, "style.css", request.optString("css"))
                        writeText(folder, "script.js", request.optString("javascript"))
                    } catch (error: Exception) {
                        folder.delete()
                        throw error
                    }
                    replyProject(reply, id, true, JSONObject().put("projectId", projectId))
                }
                "read-project" -> {
                    val folder = requireProject(root, request.optString("projectId"))
                    val files = JSONObject()
                        .put("html", readCoreText(folder, "index.html"))
                        .put("css", readCoreText(folder, "style.css"))
                        .put("javascript", readCoreText(folder, "script.js"))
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
                    if (!requireProject(root, request.optString("projectId")).delete()) {
                        throw IllegalStateException("Gagal menghapus proyek.")
                    }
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
                    try {
                        copyDirectory(source, target)
                    } catch (error: Exception) {
                        target.delete()
                        throw error
                    }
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
            val request = try {
                JSONObject(message.data ?: throw IllegalArgumentException("Permintaan editor kosong."))
            } catch (error: Exception) {
                replyProject(replyProxy, "", false, error = error.message ?: "Permintaan editor tidak valid.")
                return@addWebMessageListener
            }
            val requestId = request.optString("id")
            if (request.optString("type") != "storage") {
                replyProject(replyProxy, requestId, false, error = "Jenis permintaan editor tidak didukung.")
                return@addWebMessageListener
            }
            try {
                val action = request.optString("action")
                if (action == "choose-folder" || action == "import-zip") {
                    handleStorageMessage(request, replyProxy)
                } else {
                    storageExecutor.execute { handleStorageMessage(request, replyProxy) }
                }
            } catch (error: Exception) {
                replyProject(replyProxy, requestId, false, error = error.message ?: "Permintaan penyimpanan gagal.")
            }
        }
    }

    private fun createEditorWebView(): WebView {
        return WebView(this).apply {
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                allowFileAccess = false
                allowContentAccess = false
                mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                javaScriptCanOpenWindowsAutomatically = false
                setSupportMultipleWindows(false)
            }
            webViewClient = object : WebViewClientCompat() {
                override fun shouldInterceptRequest(view: WebView, request: android.webkit.WebResourceRequest): WebResourceResponse? {
                    val projectAsset = interceptProjectAsset(request.url)
                    return projectAsset ?: assetLoader.shouldInterceptRequest(request.url)
                }

                override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                    if (view !== webView) {
                        view.destroy()
                        return true
                    }
                    val parent = view.parent as? ViewGroup
                    parent?.removeView(view)
                    view.stopLoading()
                    view.destroy()
                    fileChooserCallback?.onReceiveValue(null)
                    fileChooserCallback = null
                    webView = createEditorWebView()
                    installNativeMessageListener()
                    setContentView(webView)
                    webView.loadUrl("$appOrigin/assets/index.html")
                    Toast.makeText(this@MainActivity, "Editor dipulihkan setelah WebView berhenti.", Toast.LENGTH_LONG).show()
                    return true
                }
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
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        webView = createEditorWebView()
        installNativeMessageListener()
        setContentView(webView)
        webView.loadUrl("$appOrigin/assets/index.html")
    }

    override fun onPause() {
        if (::webView.isInitialized) webView.onPause()
        super.onPause()
    }

    override fun onResume() {
        super.onResume()
        if (::webView.isInitialized) webView.onResume()
    }

    override fun onDestroy() {
        storageExecutor.shutdown()
        if (::webView.isInitialized) {
            (webView.parent as? ViewGroup)?.removeView(webView)
            webView.stopLoading()
            webView.destroy()
        }
        super.onDestroy()
    }
}
