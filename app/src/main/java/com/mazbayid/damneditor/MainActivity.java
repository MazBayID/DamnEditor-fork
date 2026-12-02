package com.mazbayid.damneditor;

import android.app.Activity;
import android.os.Bundle;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebResourceResponse;
import android.net.Uri;

import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebMessageCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONObject;
import org.json.JSONArray;

import java.io.File;
import java.io.FileOutputStream;
import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.nio.file.AtomicMoveNotSupportedException;
import java.util.Collections;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class MainActivity extends Activity {
    private volatile WebView webView;
    private File projectDirectory;
    private final ExecutorService storageExecutor = Executors.newSingleThreadExecutor();

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        projectDirectory = new File(getFilesDir(), "projects/first-project");
        if (!projectDirectory.exists() && !projectDirectory.mkdirs()) {
            throw new IllegalStateException("Cannot create the default project directory");
        }
        ensureStarterFile();

        WebViewAssetLoader appAssetLoader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();
        WebViewAssetLoader projectAssetLoader = new WebViewAssetLoader.Builder()
                .setDomain("damneditor-preview.local")
                .addPathHandler("/project/", path -> serveProjectFile(path))
                .addPathHandler("/preview/", path -> serveStandalonePreview(path))
                .build();

        webView = new WebView(this);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, android.webkit.WebResourceRequest request) {
                if (!request.isForMainFrame()
                        && "appassets.androidplatform.net".equals(request.getUrl().getHost())) {
                    return true;
                }
                return false;
            }

            @Override
            public android.webkit.WebResourceResponse shouldInterceptRequest(
                    WebView view, android.webkit.WebResourceRequest request) {
                WebResourceResponse projectResponse = projectAssetLoader.shouldInterceptRequest(request.getUrl());
                if (projectResponse != null) return projectResponse;
                return appAssetLoader.shouldInterceptRequest(request.getUrl());
            }
        });

        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            throw new IllegalStateException("This Android System WebView does not support the secure editor bridge");
        }
        WebViewCompat.addWebMessageListener(
                webView,
                "DamnEditorNative",
                Collections.singleton("https://appassets.androidplatform.net"),
                (view, message, sourceOrigin, isMainFrame, replyProxy) -> {
                    if (!isMainFrame) return;
                    handleBridgeMessage(message, replyProxy);
                });

        setContentView(webView);
        webView.loadUrl("https://appassets.androidplatform.net/assets/index.html");
    }

    private WebResourceResponse serveStandalonePreview(String requestedPath) {
        try {
            String path = Uri.decode(requestedPath);
            if (path.startsWith("/")) path = path.substring(1);
            File file = resolveSafeFile(path);
            if (!file.isFile() || file.length() > 2 * 1024 * 1024) return notFoundResponse();
            String lower = file.getName().toLowerCase(java.util.Locale.ROOT);
            String baseDirectory = path.contains("/") ? path.substring(0, path.lastIndexOf('/') + 1) : "";
            String baseUrl = "https://damneditor-preview.local/project/" + encodeProjectPath(baseDirectory);
            String resourceUrl = "https://damneditor-preview.local/project/" + encodeProjectPath(path);
            String html = "<!doctype html><html><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><base href='" + baseUrl + "'>" + previewDiagnosticsScript();
            if (lower.endsWith(".css")) {
                html += "<link rel='stylesheet' href='" + resourceUrl + "'></head><body><main style='font:14px system-ui;padding:20px'><h2>CSS preview</h2><p>Style diterapkan pada halaman demonstrasi.</p><button>Button</button></main></body></html>";
            } else if (lower.endsWith(".js") || lower.endsWith(".mjs")) {
                String type = lower.endsWith(".mjs") ? " type='module'" : "";
                html += "</head><body><main style='font:14px system-ui;padding:20px'><h2>JavaScript preview</h2><p>Script berjalan pada halaman demonstrasi.</p><button id='demo-button'>Button</button></main><script" + type + " src='" + resourceUrl + "'></script></body></html>";
            } else {
                return notFoundResponse();
            }
            return new WebResourceResponse("text/html", "UTF-8", 200, "OK",
                    Collections.singletonMap("Cache-Control", "no-store"), new ByteArrayInputStream(html.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception ignored) {
            return notFoundResponse();
        }
    }

    private String encodeProjectPath(String path) {
        String[] parts = path.split("/", -1);
        StringBuilder encoded = new StringBuilder();
        for (int i = 0; i < parts.length; i++) {
            if (i > 0) encoded.append('/');
            encoded.append(Uri.encode(parts[i]));
        }
        return encoded.toString();
    }

    private String previewDiagnosticsScript() {
        return "<script>(function(){function send(level,args){var msg=Array.prototype.map.call(args,function(v){try{return typeof v==='string'?v:JSON.stringify(v)}catch(e){return String(v)}}).join(' ').slice(0,4000);parent.postMessage({type:'damneditor-console',level:level,message:msg,timestamp:Date.now()},'*')}['log','info','warn','error'].forEach(function(level){var original=console[level];console[level]=function(){send(level,arguments);if(original)original.apply(console,arguments)}});window.addEventListener('error',function(e){var m=e.message||'Script error';send('error',[m]);parent.postMessage({type:'damneditor-preview-error',message:m},'*')});window.addEventListener('unhandledrejection',function(e){var m=String(e.reason);send('error',['Unhandled promise rejection: '+m]);parent.postMessage({type:'damneditor-preview-error',message:m},'*')})})();</script>";
    }

    private WebResourceResponse serveProjectFile(String requestedPath) {
        try {
            String path = Uri.decode(requestedPath);
            if (path.startsWith("/")) path = path.substring(1);
            File file = resolveSafeFile(path);
            if (!file.isFile()) return notFoundResponse();
            if (file.length() > 10 * 1024 * 1024) return notFoundResponse();
            String mime = mimeTypeFor(file.getName());
            InputStream stream;
            if ("text/html".equals(mime)) {
                String html = new String(Files.readAllBytes(file.toPath()), StandardCharsets.UTF_8);
                html = injectPreviewDiagnostics(html);
                stream = new ByteArrayInputStream(html.getBytes(StandardCharsets.UTF_8));
            } else {
                stream = Files.newInputStream(file.toPath());
            }
            java.util.Map<String, String> headers = new java.util.HashMap<>();
            headers.put("Cache-Control", "no-store, no-cache, must-revalidate");
            headers.put("X-Content-Type-Options", "nosniff");
            return new WebResourceResponse(mime, "UTF-8", 200, "OK", headers, stream);
        } catch (Exception ignored) {
            return notFoundResponse();
        }
    }

    private WebResourceResponse notFoundResponse() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                Collections.singletonMap("Cache-Control", "no-store"),
                new ByteArrayInputStream(new byte[0]));
    }

    private String mimeTypeFor(String filename) {
        String lower = filename.toLowerCase(java.util.Locale.ROOT);
        if (lower.endsWith(".html") || lower.endsWith(".htm")) return "text/html";
        if (lower.endsWith(".css")) return "text/css";
        if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "application/javascript";
        if (lower.endsWith(".json")) return "application/json";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".gif")) return "image/gif";
        if (lower.endsWith(".webp")) return "image/webp";
        if (lower.endsWith(".ico")) return "image/x-icon";
        if (lower.endsWith(".woff")) return "font/woff";
        if (lower.endsWith(".woff2")) return "font/woff2";
        if (lower.endsWith(".ttf")) return "font/ttf";
        if (lower.endsWith(".otf")) return "font/otf";
        if (lower.endsWith(".xml")) return "application/xml";
        if (lower.endsWith(".txt")) return "text/plain";
        return "application/octet-stream";
    }

    private String injectPreviewDiagnostics(String html) {
        String script = "<script>(function(){function send(level,args){var msg=Array.prototype.map.call(args,function(v){try{return typeof v==='string'?v:JSON.stringify(v)}catch(e){return String(v)}}).join(' ').slice(0,4000);parent.postMessage({type:'damneditor-console',level:level,message:msg,timestamp:Date.now()},'*')}['log','info','warn','error'].forEach(function(level){var original=console[level];console[level]=function(){send(level,arguments);if(original)original.apply(console,arguments)}});window.addEventListener('error',function(e){var m=e.message||'Script error';send('error',[m]);parent.postMessage({type:'damneditor-preview-error',message:m},'*')});window.addEventListener('unhandledrejection',function(e){var m=String(e.reason);send('error',['Unhandled promise rejection: '+m]);parent.postMessage({type:'damneditor-preview-error',message:m},'*')})})();</script>";
        java.util.regex.Pattern head = java.util.regex.Pattern.compile("<head(?:\\s[^>]*)?>", java.util.regex.Pattern.CASE_INSENSITIVE);
        java.util.regex.Matcher matcher = head.matcher(html);
        if (matcher.find()) return matcher.replaceFirst(java.util.regex.Matcher.quoteReplacement(matcher.group() + script));
        int doctype = html.toLowerCase(java.util.Locale.ROOT).indexOf("<!doctype");
        if (doctype >= 0) {
            int end = html.indexOf('>', doctype);
            if (end >= 0) return html.substring(0, end + 1) + "<head>" + script + "</head>" + html.substring(end + 1);
        }
        return "<head>" + script + "</head>" + html;
    }

    private void ensureStarterFile() {
        File entry = new File(projectDirectory, "index.html");
        if (entry.exists()) return;
        String starter = "<!doctype html>\n<html lang=\"en\">\n<head>\n  <meta charset=\"utf-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n  <title>My first page</title>\n</head>\n<body>\n  <h1>Hello, web.</h1>\n  <p>Start editing this page.</p>\n</body>\n</html>\n";
        try (FileOutputStream output = new FileOutputStream(entry)) {
            output.write(starter.getBytes(StandardCharsets.UTF_8));
        } catch (Exception error) {
            throw new IllegalStateException("Cannot create starter document", error);
        }
    }

    private void handleBridgeMessage(WebMessageCompat message, androidx.webkit.JavaScriptReplyProxy replyProxy) {
        final JSONObject request;
        try {
            request = new JSONObject(message.getData());
        } catch (Exception invalid) {
            replyBridge(replyProxy, "", false, null, "Invalid editor request");
            return;
        }
        final String id = request.optString("id", "");
        final String action = request.optString("action", "");
        storageExecutor.execute(() -> {
            boolean ok = false;
            JSONObject data = new JSONObject();
            String error = null;
            try {
                if ("read-file".equals(action)) {
                    String path = request.optString("path", "");
                    File file = resolveSafeFile(path);
                    boolean exists = file.isFile();
                    String content = "";
                    if (exists) {
                        if (file.length() > 2 * 1024 * 1024) throw new IllegalArgumentException("File exceeds the 2 MB editor limit");
                        content = new String(Files.readAllBytes(file.toPath()), StandardCharsets.UTF_8);
                    }
                    data.put("exists", exists);
                    data.put("content", content);
                    ok = true;
                } else if ("list-files".equals(action)) {
                    data.put("files", listProjectFiles());
                    ok = true;
                } else if ("create-file".equals(action)) {
                    String path = request.optString("path", "");
                    String content = request.optString("content", "");
                    if (content.getBytes(StandardCharsets.UTF_8).length > 2 * 1024 * 1024) {
                        throw new IllegalArgumentException("File exceeds the 2 MB editor limit");
                    }
                    File file = resolveSafeFile(path);
                    if (file.exists()) throw new IllegalArgumentException("A file with that name already exists");
                    File parent = file.getParentFile();
                    if (parent == null || (!parent.exists() && !parent.mkdirs())) {
                        throw new IllegalStateException("Cannot create project folder");
                    }
                    writeAtomically(file, content);
                    data.put("path", path);
                    ok = true;
                } else if ("create-folder".equals(action)) {
                    String path = request.optString("path", "");
                    File folder = resolveSafeFile(path);
                    if (folder.exists()) throw new IllegalArgumentException("A file or folder with that name already exists");
                    File parent = folder.getParentFile();
                    if (parent == null || (!parent.exists() && !parent.mkdirs())) {
                        throw new IllegalStateException("Cannot create parent folder");
                    }
                    if (!folder.mkdir()) throw new IllegalStateException("Cannot create project folder");
                    data.put("path", path);
                    ok = true;
                } else if ("rename-file".equals(action)) {
                    String sourcePath = request.optString("path", "");
                    String targetPath = request.optString("newPath", "");
                    File source = resolveSafeFile(sourcePath);
                    File target = resolveSafeFile(targetPath);
                    if (!source.isFile()) throw new IllegalArgumentException("Only project files can be renamed");
                    if (!source.getParentFile().equals(target.getParentFile())) {
                        throw new IllegalArgumentException("Files can only be renamed in the same folder");
                    }
                    if (target.exists()) throw new IllegalArgumentException("A file with that name already exists");
                    Files.move(source.toPath(), target.toPath());
                    data.put("path", targetPath);
                    ok = true;
                } else if ("delete-file".equals(action)) {
                    String path = request.optString("path", "");
                    File file = resolveSafeFile(path);
                    if (!file.isFile()) throw new IllegalArgumentException("Only project files can be deleted");
                    if (!file.delete()) throw new IllegalStateException("Cannot delete project file");
                    data.put("path", path);
                    ok = true;
                } else if ("save-file".equals(action)) {
                    String path = request.optString("path", "");
                    String content = request.optString("content", "");
                    int revision = request.optInt("revision", -1);
                    if (revision < 0 || content.getBytes(StandardCharsets.UTF_8).length > 2 * 1024 * 1024) {
                        throw new IllegalArgumentException("Invalid revision or file size");
                    }
                    File file = resolveSafeFile(path);
                    File parent = file.getParentFile();
                    if (parent == null || (!parent.exists() && !parent.mkdirs())) {
                        throw new IllegalStateException("Cannot create project folder");
                    }
                    writeAtomically(file, content);
                    data.put("revision", revision);
                    ok = true;
                } else {
                    throw new IllegalArgumentException("Unsupported editor action");
                }
            } catch (Exception failure) {
                error = failure.getMessage() == null ? "Storage operation failed" : failure.getMessage();
            }
            replyBridge(replyProxy, id, ok, data, error);
        });
    }

    private void replyBridge(androidx.webkit.JavaScriptReplyProxy replyProxy, String id,
                             boolean ok, JSONObject data, String error) {
        JSONObject response = new JSONObject();
        try {
            response.put("id", id);
            response.put("ok", ok);
            if (data != null) response.put("data", data);
            if (error != null) response.put("error", error);
        } catch (Exception ignored) {
            return;
        }
        WebView target = webView;
        if (target != null) {
            String payload = response.toString();
            target.post(() -> replyProxy.postMessage(payload));
        }
    }


    private void writeAtomically(File file, String content) throws Exception {
        File parent = file.getParentFile();
        if (parent == null) throw new IllegalArgumentException("Invalid file location");
        File temporary = new File(parent, file.getName() + ".saving");
        try (FileOutputStream output = new FileOutputStream(temporary)) {
            output.write(content.getBytes(StandardCharsets.UTF_8));
            output.getFD().sync();
        }
        try {
            Files.move(temporary.toPath(), file.toPath(),
                    StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
        } catch (AtomicMoveNotSupportedException unsupported) {
            Files.move(temporary.toPath(), file.toPath(), StandardCopyOption.REPLACE_EXISTING);
        }
    }

    private JSONArray listProjectFiles() throws Exception {
        JSONArray result = new JSONArray();
        Set<String> visitedDirectories = new HashSet<>();
        collectProjectFiles(projectDirectory, "", result, visitedDirectories, 0);
        return result;
    }

    private void collectProjectFiles(File directory, String relativePath, JSONArray result,
                                     Set<String> visitedDirectories, int depth) throws Exception {
        if (depth > 8 || result.length() >= 300) return;
        File canonicalDirectory = directory.getCanonicalFile();
        String root = projectDirectory.getCanonicalPath() + File.separator;
        String canonicalPath = canonicalDirectory.getCanonicalPath();
        if (!canonicalPath.equals(projectDirectory.getCanonicalPath())
                && !canonicalPath.startsWith(root)) return;
        if (!visitedDirectories.add(canonicalPath)) return;

        File[] children = directory.listFiles();
        if (children == null) return;
        Arrays.sort(children, Comparator.comparing(File::getName, String.CASE_INSENSITIVE_ORDER));
        for (File child : children) {
            if (result.length() >= 300) break;
            if (Files.isSymbolicLink(child.toPath()) || child.getName().endsWith(".saving")) continue;
            String childPath = relativePath.isEmpty()
                    ? child.getName()
                    : relativePath + "/" + child.getName();
            File canonicalChild = child.getCanonicalFile();
            if (!canonicalChild.getPath().startsWith(root)) continue;
            if (child.isDirectory()) {
                JSONObject folder = new JSONObject();
                folder.put("path", childPath);
                folder.put("name", child.getName());
                folder.put("type", "folder");
                folder.put("size", 0);
                result.put(folder);
                collectProjectFiles(child, childPath, result, visitedDirectories, depth + 1);
            } else if (child.isFile()) {
                JSONObject item = new JSONObject();
                item.put("path", childPath);
                item.put("name", child.getName());
                item.put("size", child.length());
                item.put("modified", child.lastModified());
                result.put(item);
            }
        }
    }

    private File resolveSafeFile(String relativePath) throws Exception {
        if (relativePath == null || relativePath.trim().isEmpty()) {
            throw new IllegalArgumentException("Empty file path");
        }
        if (relativePath.length() > 240) throw new IllegalArgumentException("File path is too long");
        String normalized = relativePath.replace('\\', '/');
        if (normalized.startsWith("/") || normalized.endsWith("/")) {
            throw new SecurityException("Invalid project path");
        }
        String[] segments = normalized.split("/", -1);
        File cursor = projectDirectory;
        for (String segment : segments) {
            if (segment.isEmpty() || segment.equals(".") || segment.equals("..")
                    || segment.indexOf(':') >= 0 || segment.indexOf(0) >= 0) {
                throw new SecurityException("Invalid project path");
            }
            cursor = new File(cursor, segment);
            if (Files.isSymbolicLink(cursor.toPath())) {
                throw new SecurityException("Symbolic links are not allowed in the project");
            }
        }
        File target = cursor.getCanonicalFile();
        String root = projectDirectory.getCanonicalPath() + File.separator;
        if (!target.getPath().startsWith(root)) throw new SecurityException("Path escapes project");
        return target;
    }

    @Override
    protected void onDestroy() {
        storageExecutor.shutdown();
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
