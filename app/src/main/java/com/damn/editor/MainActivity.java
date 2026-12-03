package com.damn.editor;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.database.Cursor;
import android.provider.OpenableColumns;
import java.io.OutputStream;
import java.util.UUID;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;
import android.os.Bundle;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebChromeClient;
import android.webkit.JsResult;
import android.webkit.JsPromptResult;
import android.widget.EditText;
import android.webkit.WebResourceResponse;
import android.net.Uri;

import androidx.webkit.WebViewAssetLoader;
import androidx.documentfile.provider.DocumentFile;
import androidx.webkit.WebMessageCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONObject;
import org.json.JSONArray;

import java.io.File;
import java.io.FileOutputStream;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.nio.file.AtomicMoveNotSupportedException;
import java.util.Collections;
import java.util.Arrays;
import java.util.ArrayList;
import java.util.List;
import java.util.Comparator;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class MainActivity extends Activity {
    private volatile WebView webView;
    private volatile File projectDirectory;
    private volatile SafProjectStorage sharedProjectStorage;
    private final ConcurrentHashMap<String, WebViewAssetLoader> projectAssetLoaders = new ConcurrentHashMap<>();
    private final ExecutorService storageExecutor = Executors.newSingleThreadExecutor();
    private static final int REQUEST_IMPORT_PROJECT = 9101;
    private static final int REQUEST_EXPORT_PROJECT = 9102;
    private static final int REQUEST_IMPORT_HTML = 9103;
    private static final int REQUEST_PROJECTS_TREE = 9104;
    private static final long MAX_HTML_IMPORT_BYTES = 2L * 1024L * 1024L;
    private static final long MAX_ARCHIVE_BYTES = 50L * 1024L * 1024L;
    private static final long MAX_ARCHIVE_FILE_BYTES = 10L * 1024L * 1024L;
    private static final int MAX_ARCHIVE_ENTRIES = 300;
    private androidx.webkit.JavaScriptReplyProxy pendingSafReply;
    private String pendingSafRequestId;
    private File pendingExportArchive;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        projectDirectory = new File(getFilesDir(), "projects/first-project");
        if (!projectDirectory.exists() && !projectDirectory.mkdirs()) {
            throw new IllegalStateException("Cannot create the default project directory");
        }
        ensureStarterFile();
        restoreSharedProjectStorage();

        WebViewAssetLoader appAssetLoader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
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

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onJsAlert(WebView view, String url, String message, JsResult result) {
                if (!isEditorDialogOrigin(url)) {
                    result.confirm();
                    return true;
                }
                new AlertDialog.Builder(MainActivity.this)
                        .setTitle("DamnEditor")
                        .setMessage(message)
                        .setPositiveButton("OK", (dialog, which) -> result.confirm())
                        .setOnCancelListener(dialog -> result.confirm())
                        .show();
                return true;
            }

            @Override
            public boolean onJsConfirm(WebView view, String url, String message, JsResult result) {
                if (!isEditorDialogOrigin(url)) {
                    result.cancel();
                    return true;
                }
                new AlertDialog.Builder(MainActivity.this)
                        .setTitle("DamnEditor")
                        .setMessage(message)
                        .setPositiveButton("Lanjutkan", (dialog, which) -> result.confirm())
                        .setNegativeButton("Batal", (dialog, which) -> result.cancel())
                        .setOnCancelListener(dialog -> result.cancel())
                        .show();
                return true;
            }

            @Override
            public boolean onJsPrompt(WebView view, String url, String message,
                                      String defaultValue, JsPromptResult result) {
                if (!isEditorDialogOrigin(url)) {
                    result.cancel();
                    return true;
                }
                EditText input = new EditText(MainActivity.this);
                input.setSingleLine(true);
                input.setText(defaultValue == null ? "" : defaultValue);
                input.setSelection(input.getText().length());
                new AlertDialog.Builder(MainActivity.this)
                        .setTitle("DamnEditor")
                        .setMessage(message)
                        .setView(input)
                        .setPositiveButton("OK", (dialog, which) -> result.confirm(input.getText().toString()))
                        .setNegativeButton("Batal", (dialog, which) -> result.cancel())
                        .setOnCancelListener(dialog -> result.cancel())
                        .show();
                return true;
            }
        });

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, android.webkit.WebResourceRequest request) {
                Uri target = request.getUrl();
                if (request.isForMainFrame()) {
                    // The privileged editor WebView must never navigate to imported or remote pages.
                    return !isTrustedEditorNavigation(target);
                }
                String scheme = target.getScheme();
                if (!"https".equalsIgnoreCase(scheme) && !"http".equalsIgnoreCase(scheme)) {
                    return true;
                }
                // Do not allow the trusted editor origin to be embedded as untrusted frame content.
                return "appassets.androidplatform.net".equalsIgnoreCase(target.getHost());
            }

            @Override
            public android.webkit.WebResourceResponse shouldInterceptRequest(
                    WebView view, android.webkit.WebResourceRequest request) {
                Uri requestUri = request.getUrl();
                String host = requestUri.getHost();
                String projectName = projectNameFromPreviewRequest(requestUri);
                if (projectName != null) {
                    WebViewAssetLoader loader = projectAssetLoaders.computeIfAbsent(host, key ->
                            new WebViewAssetLoader.Builder()
                                    .setDomain(key)
                                    .addPathHandler("/project/", path -> serveProjectFile(projectName, path))
                                    .addPathHandler("/preview/", path -> serveStandalonePreview(projectName, path))
                                    .build());
                    WebResourceResponse projectResponse = loader.shouldInterceptRequest(requestUri);
                    if (projectResponse != null) return projectResponse;
                }
                return appAssetLoader.shouldInterceptRequest(requestUri);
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

    private boolean isTrustedEditorNavigation(Uri uri) {
        if (uri == null || uri.getUserInfo() != null) return false;
        return "https".equalsIgnoreCase(uri.getScheme())
                && "appassets.androidplatform.net".equalsIgnoreCase(uri.getHost())
                && (uri.getPort() == -1 || uri.getPort() == 443);
    }

    private boolean isEditorDialogOrigin(String url) {
        if (url == null) return false;
        return isTrustedEditorNavigation(Uri.parse(url));
    }

    private WebResourceResponse serveStandalonePreview(String projectName, String requestedPath) {
        try {
            String path = stripProjectRoute(projectName, requestedPath);
            if (path == null || path.isEmpty()) return notFoundResponse();
            String fileName = path.substring(path.lastIndexOf('/') + 1);
            if (sharedProjectStorage != null) {
                DocumentFile document = sharedProjectStorage.resolveInProject(projectName, path);
                if (document == null || !document.isFile()
                        || document.length() > 2L * 1024L * 1024L) return notFoundResponse();
                try (InputStream input = getContentResolver().openInputStream(document.getUri())) {
                    if (input == null) return notFoundResponse();
                    ensureStreamWithinLimit(input, 2L * 1024L * 1024L);
                }
            } else {
                File file = resolveSafeFileForProject(projectName, path);
                if (!file.isFile() || file.length() > 2L * 1024L * 1024L) return notFoundResponse();
                try (InputStream input = Files.newInputStream(file.toPath())) {
                    ensureStreamWithinLimit(input, 2L * 1024L * 1024L);
                }
            }
            String lower = fileName.toLowerCase(java.util.Locale.ROOT);
            String baseDirectory = path.contains("/") ? path.substring(0, path.lastIndexOf('/') + 1) : "";
            String origin = projectPreviewOrigin(projectName);
            String projectRoute = encodeProjectPath(projectName) + "/";
            String baseUrl = origin + "/project/" + projectRoute + encodeProjectPath(baseDirectory);
            String resourceUrl = origin + "/project/" + projectRoute + encodeProjectPath(path);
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

    private WebResourceResponse serveProjectFile(String projectName, String requestedPath) {
        try {
            String path = stripProjectRoute(projectName, requestedPath);
            if (path == null || path.isEmpty()) return notFoundResponse();
            String fileName = path.substring(path.lastIndexOf('/') + 1);
            String mime = mimeTypeFor(fileName);
            InputStream stream;
            if (sharedProjectStorage != null) {
                DocumentFile document = sharedProjectStorage.resolveInProject(projectName, path);
                if (document == null || !document.isFile()
                        || document.length() > 10L * 1024L * 1024L) return notFoundResponse();
                InputStream source = getContentResolver().openInputStream(document.getUri());
                if (source == null) return notFoundResponse();
                if ("text/html".equals(mime)) {
                    try (InputStream input = source) {
                        byte[] bytes = readLimitedBytes(input, 10L * 1024L * 1024L);
                        String html = injectPreviewDiagnostics(new String(bytes, StandardCharsets.UTF_8));
                        stream = new ByteArrayInputStream(html.getBytes(StandardCharsets.UTF_8));
                    }
                } else {
                    stream = new LimitedInputStream(source, 10L * 1024L * 1024L);
                }
            } else {
                File file = resolveSafeFileForProject(projectName, path);
                if (!file.isFile() || file.length() > 10L * 1024L * 1024L) return notFoundResponse();
                if ("text/html".equals(mime)) {
                    byte[] bytes;
                    try (InputStream input = Files.newInputStream(file.toPath())) {
                        bytes = readLimitedBytes(input, 10L * 1024L * 1024L);
                    }
                    String html = injectPreviewDiagnostics(new String(bytes, StandardCharsets.UTF_8));
                    stream = new ByteArrayInputStream(html.getBytes(StandardCharsets.UTF_8));
                } else {
                    stream = new LimitedInputStream(Files.newInputStream(file.toPath()),
                            10L * 1024L * 1024L);
                }
            }
            java.util.Map<String, String> headers = new java.util.HashMap<>();
            headers.put("Cache-Control", "no-store, no-cache, must-revalidate");
            headers.put("X-Content-Type-Options", "nosniff");
            return new WebResourceResponse(mime, "UTF-8", 200, "OK", headers, stream);
        } catch (Exception ignored) {
            return notFoundResponse();
        }
    }

    private String previewStorageScope() {
        String storageRoot = sharedProjectStorage == null
                ? "internal"
                : getSharedPreferences("damneditor-storage", MODE_PRIVATE).getString("projects_tree_uri", "shared");
        return UUID.nameUUIDFromBytes(storageRoot.getBytes(StandardCharsets.UTF_8)).toString().replace("-", "");
    }

    private String projectPreviewToken(String projectName) throws Exception {
        String identity = previewStorageScope() + "|" + SafProjectStorage.validateProjectName(projectName);
        return UUID.nameUUIDFromBytes(identity.getBytes(StandardCharsets.UTF_8))
                .toString().replace("-", "").substring(0, 24);
    }

    private String projectPreviewOrigin(String projectName) throws Exception {
        return "https://p-" + previewStorageScope().substring(0, 24) + "-"
                + projectPreviewToken(projectName) + ".damneditor-preview.local";
    }

    private String projectNameFromPreviewRequest(Uri requestUri) {
        String host = requestUri.getHost();
        if (host == null) return null;
        String suffix = ".damneditor-preview.local";
        String normalized = host.toLowerCase(java.util.Locale.ROOT);
        if (!normalized.endsWith(suffix)) return null;
        String label = normalized.substring(0, normalized.length() - suffix.length());
        if (!label.startsWith("p-")) return null;
        String[] hostParts = label.substring(2).split("-", 2);
        if (hostParts.length != 2 || !hostParts[0].equals(previewStorageScope().substring(0, 24))
                || !hostParts[1].matches("[a-f0-9]{24}")) return null;
        String path = requestUri.getPath();
        String routePrefix;
        if (path.startsWith("/project/")) routePrefix = "/project/";
        else if (path.startsWith("/preview/")) routePrefix = "/preview/";
        else return null;
        String route = path.substring(routePrefix.length());
        int slash = route.indexOf('/');
        if (slash <= 0) return null;
        try {
            String projectName = SafProjectStorage.validateProjectName(Uri.decode(route.substring(0, slash)));
            return projectPreviewToken(projectName).equals(hostParts[1]) ? projectName : null;
        } catch (Exception invalid) {
            return null;
        }
    }

    private String stripProjectRoute(String projectName, String requestedPath) {
        String path = Uri.decode(requestedPath);
        if (path.startsWith("/")) path = path.substring(1);
        int slash = path.indexOf('/');
        if (slash <= 0 || !projectName.equals(path.substring(0, slash))) return null;
        return path.substring(slash + 1);
    }

    private File resolveSafeFileForProject(String projectName, String relativePath) throws Exception {
        File root = projectDirectory.getParentFile();
        if (root == null) throw new SecurityException("Project root is unavailable");
        File project = new File(root, SafProjectStorage.validateProjectName(projectName)).getCanonicalFile();
        File canonicalRoot = root.getCanonicalFile();
        if (!project.getParentFile().equals(canonicalRoot) || !project.isDirectory()
                || Files.isSymbolicLink(project.toPath())) throw new SecurityException("Project does not exist");
        if (relativePath == null || relativePath.trim().isEmpty() || relativePath.length() > 240) {
            throw new IllegalArgumentException("Invalid project path");
        }
        String normalized = relativePath.replace('\\', '/');
        if (normalized.startsWith("/") || normalized.endsWith("/")) throw new SecurityException("Invalid project path");
        String[] segments = normalized.split("/", -1);
        if (segments.length > 8) throw new SecurityException("Project path is too deep");
        File cursor = project;
        for (String segment : segments) {
            if (segment.isEmpty() || segment.equals(".") || segment.equals("..")
                    || segment.indexOf(':') >= 0 || segment.indexOf(0) >= 0
                    || !segment.matches("[A-Za-z0-9][A-Za-z0-9._ -]{0,79}")) {
                throw new SecurityException("Invalid project path");
            }
            cursor = new File(cursor, segment);
            if (Files.isSymbolicLink(cursor.toPath())) throw new SecurityException("Symbolic links are not allowed in the project");
        }
        File target = cursor.getCanonicalFile();
        if (!target.getPath().startsWith(project.getCanonicalPath() + File.separator)) {
            throw new SecurityException("Path escapes project");
        }
        return target;
    }

    private static byte[] readLimitedBytes(InputStream input, long maxBytes) throws java.io.IOException {
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        byte[] buffer = new byte[8192];
        long total = 0L;
        int read;
        while ((read = input.read(buffer)) != -1) {
            total += read;
            if (total > maxBytes) {
                throw new java.io.IOException("Stream exceeds the allowed size limit");
            }
            output.write(buffer, 0, read);
        }
        return output.toByteArray();
    }

    private static void ensureStreamWithinLimit(InputStream input, long maxBytes)
            throws java.io.IOException {
        byte[] buffer = new byte[8192];
        long total = 0L;
        int read;
        while ((read = input.read(buffer)) != -1) {
            total += read;
            if (total > maxBytes) {
                throw new java.io.IOException("Stream exceeds the allowed size limit");
            }
        }
    }

    private static final class LimitedInputStream extends java.io.FilterInputStream {
        private final long maxBytes;
        private long bytesRead;

        LimitedInputStream(InputStream input, long maxBytes) {
            super(input);
            if (maxBytes < 0L) throw new IllegalArgumentException("maxBytes must not be negative");
            this.maxBytes = maxBytes;
        }

        @Override
        public int read() throws java.io.IOException {
            if (bytesRead >= maxBytes) {
                int extra = in.read();
                if (extra == -1) return -1;
                throw new java.io.IOException("Stream exceeds the allowed size limit");
            }
            int value = in.read();
            if (value != -1) bytesRead++;
            return value;
        }

        @Override
        public int read(byte[] buffer, int offset, int length) throws java.io.IOException {
            if (length == 0) return 0;
            long remaining = maxBytes - bytesRead;
            if (remaining <= 0L) {
                int extra = in.read();
                if (extra == -1) return -1;
                throw new java.io.IOException("Stream exceeds the allowed size limit");
            }
            int allowed = (int) Math.min((long) length, remaining);
            int read = in.read(buffer, offset, allowed);
            if (read > 0) bytesRead += read;
            return read;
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
        ensureStarterFile(projectDirectory);
    }

    private void ensureStarterFile(File directory) {
        if (!directory.exists() && !directory.mkdirs()) throw new IllegalStateException("Cannot create project directory");
        File entry = new File(directory, "index.html");
        if (entry.exists()) {
            if (!entry.isFile()) throw new IllegalStateException("index.html is not a file");
            return;
        }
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
        if ("import-project".equals(action)) {
            launchImportPicker(id, replyProxy);
            return;
        }
        if ("export-project".equals(action)) {
            prepareExportArchive(id, replyProxy);
            return;
        }
        if ("import-html".equals(action)) {
            launchHtmlImportPicker(id, replyProxy);
            return;
        }
        if ("choose-project-folder".equals(action)) {
            launchProjectsFolderPicker(id, replyProxy);
            return;
        }
        storageExecutor.execute(() -> {
            boolean ok = false;
            JSONObject data = new JSONObject();
            String error = null;
            try {
                if ("project-preview-base".equals(action)) {
                    String path = request.optString("path", "");
                    String activeProject = sharedProjectStorage != null ? sharedProjectStorage.getProjectName() : projectDirectory.getName();
                    if (sharedProjectStorage != null) {
                        DocumentFile page = sharedProjectStorage.resolveInProject(activeProject, path);
                        if (page == null || !page.isFile()) throw new IllegalArgumentException("Active HTML page is not available in the project");
                    } else {
                        File page = resolveSafeFile(path);
                        if (!page.isFile()) throw new IllegalArgumentException("Active HTML page is not available in the project");
                    }
                    String baseDirectory = path.contains("/") ? path.substring(0, path.lastIndexOf('/') + 1) : "";
                    String baseUrl = projectPreviewOrigin(activeProject) + "/project/"
                            + encodeProjectPath(activeProject) + "/" + encodeProjectPath(baseDirectory);
                    data.put("baseUrl", baseUrl);
                    ok = true;
                } else if ("storage-info".equals(action) && sharedProjectStorage == null) {
                    data.put("location", "Internal app storage · private fallback");
                    data.put("projectName", projectDirectory.getName());
                    data.put("previewScope", previewStorageScope());
                    data.put("projectToken", projectPreviewToken(projectDirectory.getName()));
                    ok = true;
                } else if (sharedProjectStorage != null) {
                    ok = handleSharedStorageAction(action, request, data);
                } else if (isProjectManagementAction(action)) {
                    ok = handleInternalProjectAction(action, request, data);
                } else if ("read-file".equals(action)) {
                    String path = request.optString("path", "");
                    File file = resolveSafeFile(path);
                    boolean exists = file.isFile();
                    String content = "";
                    if (exists) {
                        if (file.length() > 2L * 1024L * 1024L) throw new IllegalArgumentException("File exceeds the 2 MB editor limit");
                        try (InputStream input = Files.newInputStream(file.toPath())) {
                            content = new String(readLimitedBytes(input, 2L * 1024L * 1024L),
                                    StandardCharsets.UTF_8);
                        }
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
                    moveInternalEntryAndVerify(source, target, false);
                    data.put("path", targetPath);
                    ok = true;
                } else if ("delete-file".equals(action)) {
                    String path = request.optString("path", "");
                    File file = resolveSafeFile(path);
                    if (!file.isFile()) throw new IllegalArgumentException("Only project files can be deleted");
                    if (!file.delete()) throw new IllegalStateException("Cannot delete project file");
                    data.put("path", path);
                    ok = true;
                } else if ("rename-folder".equals(action)) {
                    String sourcePath = request.optString("path", "");
                    String targetPath = request.optString("newPath", "");
                    File source = resolveSafeFile(sourcePath);
                    File target = resolveSafeFile(targetPath);
                    if (!source.isDirectory()) throw new IllegalArgumentException("Only project folders can be renamed");
                    if (!source.getParentFile().equals(target.getParentFile())) {
                        throw new IllegalArgumentException("Folders can only be renamed in the same parent folder");
                    }
                    if (target.exists()) throw new IllegalArgumentException("A file or folder with that name already exists");
                    moveInternalEntryAndVerify(source, target, true);
                    data.put("path", targetPath);
                    ok = true;
                } else if ("delete-folder".equals(action)) {
                    String path = request.optString("path", "");
                    File folder = resolveSafeFile(path);
                    if (!folder.isDirectory()) throw new IllegalArgumentException("Only project folders can be deleted");
                    JSONArray deletedFiles = deleteProjectFolder(folder);
                    data.put("path", path);
                    data.put("deletedFiles", deletedFiles);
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


    private void moveInternalEntryAndVerify(File source, File target, boolean directory) throws Exception {
        Files.move(source.toPath(), target.toPath());
        boolean targetMatches = directory ? target.isDirectory() : target.isFile();
        if (source.exists() || !targetMatches || Files.isSymbolicLink(target.toPath())) {
            throw new IllegalStateException(
                    "Rename belum dapat diverifikasi. Jangan ulangi operasi sebelum memeriksa folder sumber dan tujuan.");
        }
    }

    private void writeAtomically(File file, String content) throws Exception {
        File parent = file.getParentFile();
        if (parent == null) throw new IllegalArgumentException("Invalid file location");
        File temporary = new File(parent, file.getName() + ".saving");
        Exception failure = null;
        try {
            try (FileOutputStream output = new FileOutputStream(temporary)) {
                output.write(content.getBytes(StandardCharsets.UTF_8));
                output.getFD().sync();
            }
            try {
                Files.move(temporary.toPath(), file.toPath(),
                        StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
            } catch (AtomicMoveNotSupportedException unsupported) {
                throw new IllegalStateException(
                        "Penyimpanan aman tidak didukung oleh lokasi ini. File lama dipertahankan dan perubahan belum disimpan.",
                        unsupported);
            }
        } catch (Exception error) {
            failure = error;
            throw error;
        } finally {
            if (temporary.exists() && !temporary.delete()) {
                IllegalStateException cleanupFailure =
                        new IllegalStateException("Gagal membersihkan file sementara penyimpanan: " + temporary.getName());
                if (failure != null) {
                    failure.addSuppressed(cleanupFailure);
                } else {
                    throw cleanupFailure;
                }
            }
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

    private JSONArray deleteProjectFolder(File folder) throws Exception {
        List<File> entries = new ArrayList<>();
        JSONArray deletedFiles = new JSONArray();
        int[] count = new int[]{0};
        collectFolderEntries(folder, entries, deletedFiles, count);
        for (File entry : entries) {
            if (!entry.delete()) throw new IllegalStateException("Cannot delete project entry: " + entry.getName());
        }
        if (!folder.delete()) throw new IllegalStateException("Cannot delete project folder");
        return deletedFiles;
    }

    private void collectFolderEntries(File directory, List<File> entries,
                                      JSONArray deletedFiles, int[] count) throws Exception {
        String root = projectDirectory.getCanonicalPath() + File.separator;
        File canonicalDirectory = directory.getCanonicalFile();
        if (!canonicalDirectory.getPath().startsWith(root)) {
            throw new SecurityException("Folder escapes project");
        }
        File[] children = directory.listFiles();
        if (children == null) throw new IllegalStateException("Cannot inspect project folder");
        Arrays.sort(children, Comparator.comparing(File::getName, String.CASE_INSENSITIVE_ORDER));
        for (File child : children) {
            if (++count[0] > 300) throw new IllegalArgumentException("Folder contains more than 300 entries");
            if (Files.isSymbolicLink(child.toPath())) {
                throw new SecurityException("Folder contains a symbolic link; deletion was stopped");
            }
            File canonicalChild = child.getCanonicalFile();
            if (!canonicalChild.getPath().startsWith(root)) {
                throw new SecurityException("Folder entry escapes project");
            }
            if (child.isDirectory()) {
                collectFolderEntries(child, entries, deletedFiles, count);
            } else if (child.isFile()) {
                String relative = canonicalChild.getPath().substring(root.length());
                deletedFiles.put(relative);
            } else {
                throw new SecurityException("Unsupported project entry");
            }
            entries.add(child);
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


    private void launchImportPicker(String id, androidx.webkit.JavaScriptReplyProxy replyProxy) {
        if (pendingSafReply != null) {
            replyBridge(replyProxy, id, false, null, "Operasi impor/ekspor lain masih berjalan");
            return;
        }
        try {
            pendingSafReply = replyProxy;
            pendingSafRequestId = id;
            Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType("application/zip");
            intent.putExtra(Intent.EXTRA_MIME_TYPES,
                    new String[]{"application/zip", "application/x-zip-compressed", "application/octet-stream"});
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivityForResult(intent, REQUEST_IMPORT_PROJECT);
        } catch (Exception error) {
            clearPendingSaf();
            replyBridge(replyProxy, id, false, null, "Tidak dapat membuka pemilih arsip: " + safeError(error));
        }
    }


    private void launchHtmlImportPicker(String id, androidx.webkit.JavaScriptReplyProxy replyProxy) {
        if (pendingSafReply != null) {
            replyBridge(replyProxy, id, false, null, "Operasi impor/ekspor lain masih berjalan");
            return;
        }
        try {
            pendingSafReply = replyProxy;
            pendingSafRequestId = id;
            Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType("text/html");
            intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"text/html", "application/xhtml+xml"});
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivityForResult(intent, REQUEST_IMPORT_HTML);
        } catch (Exception error) {
            clearPendingSaf();
            replyBridge(replyProxy, id, false, null, "Tidak dapat membuka pemilih HTML: " + safeError(error));
        }
    }

    private void prepareExportArchive(String id, androidx.webkit.JavaScriptReplyProxy replyProxy) {
        if (pendingSafReply != null) {
            replyBridge(replyProxy, id, false, null, "Operasi impor/ekspor lain masih berjalan");
            return;
        }
        pendingSafReply = replyProxy;
        pendingSafRequestId = id;
        storageExecutor.execute(() -> {
            File archive = null;
            try {
                archive = new File(getCacheDir(), "damneditor-export-" + UUID.randomUUID() + ".zip");
                writeProjectArchive(archive);
                File ready = archive;
                runOnUiThread(() -> launchExportPicker(ready));
            } catch (Exception error) {
                if (archive != null) archive.delete();
                runOnUiThread(() -> finishSafRequest(false, null, "Ekspor gagal: " + safeError(error)));
            }
        });
    }

    private void launchExportPicker(File archive) {
        if (pendingSafReply == null) {
            archive.delete();
            return;
        }
        pendingExportArchive = archive;
        try {
            Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType("application/zip");
            intent.putExtra(Intent.EXTRA_TITLE, "DamnEditor-project.zip");
            intent.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            startActivityForResult(intent, REQUEST_EXPORT_PROJECT);
        } catch (Exception error) {
            archive.delete();
            pendingExportArchive = null;
            finishSafRequest(false, null, "Tidak dapat membuka pemilih lokasi ekspor: " + safeError(error));
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQUEST_PROJECTS_TREE) {
            if (resultCode != RESULT_OK || data == null || data.getData() == null) {
                finishSafRequest(false, null, "Pemilihan folder dibatalkan");
                return;
            }
            Uri treeUri = data.getData();
            int flags = data.getFlags() & (Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            storageExecutor.execute(() -> {
                try {
                    getContentResolver().takePersistableUriPermission(treeUri, flags);
                    File migrationSeed = projectDirectory;
                    File temporarySeed = null;
                    SafProjectStorage selected;
                    try {
                        if (sharedProjectStorage != null) {
                            temporarySeed = new File(getCacheDir(), "damneditor-migration-" + UUID.randomUUID());
                            sharedProjectStorage.copyProjectTo(temporarySeed);
                            migrationSeed = temporarySeed;
                        }
                        selected = SafProjectStorage.open(this, treeUri, migrationSeed);
                    } finally {
                        if (temporarySeed != null) deleteRecursively(temporarySeed);
                    }
                    sharedProjectStorage = selected;
                    getSharedPreferences("damneditor-storage", MODE_PRIVATE).edit().putString("projects_tree_uri", treeUri.toString()).apply();
                    getSharedPreferences("damneditor-storage", MODE_PRIVATE).edit().putString("active_project", selected.getProjectName()).apply();
                    JSONObject result = new JSONObject();
                    result.put("location", selected.getProjectsName() + "/" + selected.getProjectName());
                    result.put("projectName", selected.getProjectName());
                    result.put("previewScope", previewStorageScope());
                    result.put("projectToken", projectPreviewToken(selected.getProjectName()));
                    runOnUiThread(() -> finishSafRequest(true, result, null));
                } catch (Exception error) {
                    runOnUiThread(() -> finishSafRequest(false, null, "Folder proyek tidak dapat digunakan: " + safeError(error)));
                }
            });
            return;
        }
        if (requestCode != REQUEST_IMPORT_PROJECT && requestCode != REQUEST_EXPORT_PROJECT
                && requestCode != REQUEST_IMPORT_HTML) return;
        if (resultCode != RESULT_OK || data == null || data.getData() == null) {
            if (pendingExportArchive != null) pendingExportArchive.delete();
            pendingExportArchive = null;
            finishSafRequest(false, null, "Operasi dibatalkan");
            return;
        }
        Uri selectedUri = data.getData();
        if (requestCode == REQUEST_IMPORT_HTML) {
            storageExecutor.execute(() -> {
                try {
                    importHtmlDocument(selectedUri);
                    JSONObject result = new JSONObject();
                    result.put("entryPath", "index.html");
                    runOnUiThread(() -> finishSafRequest(true, result, null));
                } catch (Exception error) {
                    runOnUiThread(() -> finishSafRequest(false, null, "Impor HTML gagal: " + safeError(error)));
                }
            });
        } else if (requestCode == REQUEST_IMPORT_PROJECT) {
            storageExecutor.execute(() -> {
                try {
                    importProjectArchive(selectedUri);
                    JSONObject result = new JSONObject();
                    result.put("entryPath", "index.html");
                    runOnUiThread(() -> finishSafRequest(true, result, null));
                } catch (Exception error) {
                    runOnUiThread(() -> finishSafRequest(false, null, "Impor gagal: " + safeError(error)));
                }
            });
        } else {
            File archive = pendingExportArchive;
            pendingExportArchive = null;
            storageExecutor.execute(() -> {
                try {
                    if (archive == null || !archive.isFile()) throw new IllegalStateException("Arsip ekspor tidak ditemukan");
                    try (InputStream input = Files.newInputStream(archive.toPath());
                         OutputStream output = getContentResolver().openOutputStream(selectedUri, "w")) {
                        if (output == null) throw new IllegalStateException("Penyedia dokumen tidak dapat menulis file");
                        byte[] buffer = new byte[8192];
                        int read;
                        while ((read = input.read(buffer)) != -1) output.write(buffer, 0, read);
                        output.flush();
                    }
                    archive.delete();
                    JSONObject result = new JSONObject();
                    result.put("fileName", "DamnEditor-project.zip");
                    runOnUiThread(() -> finishSafRequest(true, result, null));
                } catch (Exception error) {
                    if (archive != null) archive.delete();
                    runOnUiThread(() -> finishSafRequest(false, null, "Ekspor gagal: " + safeError(error)));
                }
            });
        }
    }


    private void restoreSharedProjectStorage() {
        android.content.SharedPreferences preferences = getSharedPreferences("damneditor-storage", MODE_PRIVATE);
        String saved = preferences.getString("projects_tree_uri", null);
        if (saved != null) {
            String activeProject = preferences.getString("active_project", "first-project");
            try {
                sharedProjectStorage = SafProjectStorage.open(this, Uri.parse(saved), projectDirectory, activeProject);
                preferences.edit().putString("active_project", sharedProjectStorage.getProjectName()).apply();
                return;
            } catch (Exception ignored) {
                sharedProjectStorage = null;
            }
        }
        String internalName = preferences.getString("internal_active_project", "first-project");
        try {
            File candidate = new File(projectDirectory.getParentFile(), SafProjectStorage.validateProjectName(internalName)).getCanonicalFile();
            File root = projectDirectory.getParentFile().getCanonicalFile();
            if (candidate.getParentFile().equals(root) && candidate.isDirectory() && !Files.isSymbolicLink(candidate.toPath())) {
                projectDirectory = candidate;
                ensureStarterFile();
            }
        } catch (Exception ignored) {
            projectDirectory = new File(getFilesDir(), "projects/first-project");
            ensureStarterFile();
        }
    }

    private void launchProjectsFolderPicker(String id, androidx.webkit.JavaScriptReplyProxy replyProxy) {
        if (pendingSafReply != null) {
            replyBridge(replyProxy, id, false, null, "Operasi penyimpanan lain masih berjalan");
            return;
        }
        try {
            pendingSafReply = replyProxy;
            pendingSafRequestId = id;
            Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION
                    | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                    | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
            startActivityForResult(intent, REQUEST_PROJECTS_TREE);
        } catch (Exception error) {
            clearPendingSaf();
            replyBridge(replyProxy, id, false, null, "Tidak dapat membuka pemilih folder: " + safeError(error));
        }
    }

    private boolean handleSharedStorageAction(String action, JSONObject request, JSONObject data) throws Exception {
        if ("storage-info".equals(action)) {
            data.put("location", sharedProjectStorage.getProjectsName() + "/" + sharedProjectStorage.getProjectName());
            data.put("projectName", sharedProjectStorage.getProjectName());
            data.put("previewScope", previewStorageScope());
            data.put("projectToken", projectPreviewToken(sharedProjectStorage.getProjectName()));
        } else if ("list-projects".equals(action)) {
            data.put("projects", sharedProjectStorage.listProjects());
            data.put("projectName", sharedProjectStorage.getProjectName());
            data.put("previewScope", previewStorageScope());
            data.put("projectToken", projectPreviewToken(sharedProjectStorage.getProjectName()));
        } else if ("create-project".equals(action)) {
            String name = sharedProjectStorage.createProject(request.optString("name", ""));
            sharedProjectStorage.openProject(name);
            getSharedPreferences("damneditor-storage", MODE_PRIVATE).edit().putString("active_project", name).apply();
            data.put("projectName", name);
            data.put("previewScope", previewStorageScope());
            data.put("projectToken", projectPreviewToken(name));
        } else if ("open-project".equals(action)) {
            String name = sharedProjectStorage.openProject(request.optString("name", ""));
            getSharedPreferences("damneditor-storage", MODE_PRIVATE).edit().putString("active_project", name).apply();
            data.put("projectName", name);
            data.put("previewScope", previewStorageScope());
            data.put("projectToken", projectPreviewToken(name));
        } else if ("rename-project".equals(action)) {
            String name = sharedProjectStorage.renameActiveProject(request.optString("name", ""));
            getSharedPreferences("damneditor-storage", MODE_PRIVATE).edit().putString("active_project", name).apply();
            data.put("projectName", name);
            data.put("previewScope", previewStorageScope());
            data.put("projectToken", projectPreviewToken(name));
        } else if ("delete-project".equals(action)) {
            data.put("deletedFiles", sharedProjectStorage.deleteProject(request.optString("name", "")));
            data.put("projectName", sharedProjectStorage.getProjectName());
            data.put("previewScope", previewStorageScope());
        } else if ("read-file".equals(action)) {
            JSONObject read = sharedProjectStorage.readFile(request.optString("path", ""));
            data.put("exists", read.optBoolean("exists"));
            data.put("content", read.optString("content", ""));
        } else if ("list-files".equals(action)) {
            data.put("files", sharedProjectStorage.listFiles());
        } else if ("create-file".equals(action)) {
            sharedProjectStorage.createFile(request.optString("path", ""), request.optString("content", ""));
            data.put("path", request.optString("path", ""));
        } else if ("create-folder".equals(action)) {
            sharedProjectStorage.createFolder(request.optString("path", ""));
            data.put("path", request.optString("path", ""));
        } else if ("rename-file".equals(action)) {
            sharedProjectStorage.rename(request.optString("path", ""), request.optString("newPath", ""), false);
            data.put("path", request.optString("newPath", ""));
        } else if ("rename-folder".equals(action)) {
            sharedProjectStorage.rename(request.optString("path", ""), request.optString("newPath", ""), true);
            data.put("path", request.optString("newPath", ""));
        } else if ("delete-file".equals(action)) {
            data.put("deletedFiles", sharedProjectStorage.deleteFile(request.optString("path", "")));
        } else if ("delete-folder".equals(action)) {
            data.put("deletedFiles", sharedProjectStorage.deleteFolder(request.optString("path", "")));
        } else if ("save-file".equals(action)) {
            int revision = request.optInt("revision", -1);
            if (revision < 0) throw new IllegalArgumentException("Invalid save revision");
            sharedProjectStorage.saveFile(request.optString("path", ""), request.optString("content", ""));
            data.put("revision", revision);
        } else {
            throw new IllegalArgumentException("Aksi penyimpanan tidak didukung");
        }
        return true;
    }

    private boolean isProjectManagementAction(String action) {
        return "list-projects".equals(action) || "create-project".equals(action)
                || "open-project".equals(action) || "rename-project".equals(action)
                || "delete-project".equals(action);
    }

    private boolean handleInternalProjectAction(String action, JSONObject request, JSONObject data) throws Exception {
        File root = projectDirectory.getParentFile();
        if (root == null || (!root.exists() && !root.mkdirs())) throw new IllegalStateException("Folder proyek internal tidak tersedia");
        if ("list-projects".equals(action)) {
            JSONArray projects = new JSONArray();
            File[] children = root.listFiles();
            if (children == null) throw new IllegalStateException("Daftar proyek tidak dapat dibaca");
            Arrays.sort(children, Comparator.comparing(File::getName, String.CASE_INSENSITIVE_ORDER));
            for (File child : children) {
                if (!child.isDirectory() || Files.isSymbolicLink(child.toPath()) || child.getName().startsWith(".")) continue;
                try { SafProjectStorage.validateProjectName(child.getName()); } catch (IllegalArgumentException ignored) { continue; }
                JSONObject item = new JSONObject();
                item.put("name", child.getName());
                item.put("active", child.equals(projectDirectory));
                projects.put(item);
            }
            data.put("projects", projects);
            data.put("projectName", projectDirectory.getName());
            data.put("previewScope", previewStorageScope());
            data.put("projectToken", projectPreviewToken(projectDirectory.getName()));
            return true;
        }
        String requested = request.optString("name", "");
        String name = SafProjectStorage.validateProjectName(requested);
        File target = new File(root, name).getCanonicalFile();
        String rootPath = root.getCanonicalPath() + File.separator;
        if (!target.getPath().startsWith(rootPath)) throw new SecurityException("Path proyek tidak valid");
        if ("create-project".equals(action)) {
            File[] existingProjects = root.listFiles();
            int projectCount = 0;
            if (existingProjects != null) for (File child : existingProjects) {
                if (child.isDirectory() && !Files.isSymbolicLink(child.toPath()) && !child.getName().startsWith(".")) projectCount++;
            }
            if (projectCount >= 100) throw new IllegalStateException("Maksimal 100 proyek dapat dikelola");
            if (target.exists()) throw new IllegalArgumentException("Nama proyek sudah digunakan");
            if (!target.mkdir()) throw new IllegalStateException("Tidak dapat membuat proyek");
            try {
                ensureStarterFile(target);
                projectDirectory = target;
                getSharedPreferences("damneditor-storage", MODE_PRIVATE).edit().putString("internal_active_project", name).apply();
            } catch (Exception error) {
                deleteInternalProjectTree(target, root, new int[]{0}, 0);
                throw error;
            }
            data.put("projectName", name);
            data.put("previewScope", previewStorageScope());
            data.put("projectToken", projectPreviewToken(name));
            return true;
        }
        if ("open-project".equals(action)) {
            if (!target.isDirectory() || Files.isSymbolicLink(target.toPath())) throw new IllegalArgumentException("Proyek tidak ditemukan");
            projectDirectory = target;
            ensureStarterFile();
            getSharedPreferences("damneditor-storage", MODE_PRIVATE).edit().putString("internal_active_project", name).apply();
            data.put("projectName", name);
            data.put("previewScope", previewStorageScope());
            data.put("projectToken", projectPreviewToken(name));
            return true;
        }
        if ("rename-project".equals(action)) {
            File source = projectDirectory;
            if (source.getName().equals(name)) {
                data.put("projectName", name);
                return true;
            }
            if (target.exists()) throw new IllegalArgumentException("Nama proyek sudah digunakan");
            moveInternalEntryAndVerify(source, target, true);
            projectDirectory = target;
            getSharedPreferences("damneditor-storage", MODE_PRIVATE).edit().putString("internal_active_project", name).apply();
            data.put("projectName", name);
            data.put("previewScope", previewStorageScope());
            data.put("projectToken", projectPreviewToken(name));
            return true;
        }
        if ("delete-project".equals(action)) {
            if (target.equals(projectDirectory)) throw new IllegalArgumentException("Buka proyek lain sebelum menghapus proyek aktif");
            if (!target.isDirectory() || Files.isSymbolicLink(target.toPath())) throw new IllegalArgumentException("Proyek tidak ditemukan");
            File[] children = root.listFiles();
            int projectCount = 0;
            if (children != null) for (File child : children) {
                if (child.isDirectory() && !Files.isSymbolicLink(child.toPath()) && !child.getName().startsWith(".")) projectCount++;
            }
            if (projectCount <= 1) throw new IllegalArgumentException("Minimal satu proyek harus tetap tersedia");
            deleteInternalProjectTree(target, root, new int[]{0}, 0);
            data.put("projectName", projectDirectory.getName());
            return true;
        }
        throw new IllegalArgumentException("Aksi proyek tidak didukung");
    }

    private void deleteInternalProjectTree(File target, File root, int[] count, int depth) throws Exception {
        List<File> entries = new ArrayList<>();
        collectInternalProjectEntries(target, root, entries, count, depth);
        int deletedCount = 0;
        for (File entry : entries) {
            if (!entry.delete()) {
                String entryPath;
                try {
                    entryPath = root.toPath().relativize(entry.toPath()).toString()
                            .replace(File.separatorChar, '/');
                } catch (Exception ignored) {
                    entryPath = entry.getName();
                }
                throw new IllegalStateException(
                        "Penghapusan terhenti: " + deletedCount + " dari " + entries.size()
                                + " entri berhasil dihapus. Entri bermasalah: " + entryPath
                                + ". Periksa sisa isi proyek sebelum mencoba lagi.");
            }
            deletedCount++;
        }
    }

    private void collectInternalProjectEntries(File target, File root, List<File> entries, int[] count, int depth) throws Exception {
        if (depth > 8 || ++count[0] > 300) throw new IllegalArgumentException("Proyek melebihi batas penghapusan");
        if (Files.isSymbolicLink(target.toPath())) throw new SecurityException("Symbolic link tidak boleh dihapus melalui pengelola proyek");
        String canonicalRoot = root.getCanonicalPath() + File.separator;
        if (!target.getCanonicalPath().startsWith(canonicalRoot)) throw new SecurityException("Path proyek keluar dari direktori");
        if (target.isDirectory()) {
            File[] children = target.listFiles();
            if (children == null) throw new IllegalStateException("Isi folder proyek tidak dapat dibaca");
            for (File child : children) collectInternalProjectEntries(child, root, entries, count, depth + 1);
        }
        entries.add(target);
    }

    private void finishSafRequest(boolean ok, JSONObject data, String error) {
        androidx.webkit.JavaScriptReplyProxy reply = pendingSafReply;
        String id = pendingSafRequestId == null ? "" : pendingSafRequestId;
        clearPendingSaf();
        if (reply != null) replyBridge(reply, id, ok, data, error);
    }

    private void clearPendingSaf() {
        pendingSafReply = null;
        pendingSafRequestId = null;
    }

    private String safeError(Exception error) {
        return error.getMessage() == null ? "Kesalahan penyimpanan" : error.getMessage();
    }

    private void writeProjectArchive(File archive) throws Exception {
        if (sharedProjectStorage != null) {
            sharedProjectStorage.writeArchive(archive);
            return;
        }
        long[] total = {0L};
        int[] count = {0};
        try (ZipOutputStream zip = new ZipOutputStream(new java.io.BufferedOutputStream(
                Files.newOutputStream(archive.toPath())))) {
            zipDirectory(projectDirectory, "", zip, total, count);
        }
        if (archive.length() > MAX_ARCHIVE_BYTES) {
            archive.delete();
            throw new IllegalArgumentException("Arsip proyek melebihi batas 50 MB");
        }
    }

    private void zipDirectory(File directory, String relative, ZipOutputStream zip,
                              long[] total, int[] count) throws Exception {
        File[] children = directory.listFiles();
        if (children == null) throw new IllegalStateException("Tidak dapat membaca folder proyek");
        Arrays.sort(children, Comparator.comparing(File::getName, String.CASE_INSENSITIVE_ORDER));
        for (File child : children) {
            if (child.getName().endsWith(".saving") || Files.isSymbolicLink(child.toPath())) continue;
            if (++count[0] > MAX_ARCHIVE_ENTRIES) throw new IllegalArgumentException("Proyek memiliki lebih dari 300 entri");
            String path = relative.isEmpty() ? child.getName() : relative + "/" + child.getName();
            validateArchivePath(path);
            if (child.isDirectory()) {
                zipDirectory(child, path, zip, total, count);
            } else if (child.isFile()) {
                if (child.length() > MAX_ARCHIVE_FILE_BYTES) throw new IllegalArgumentException("File terlalu besar untuk diekspor: " + path);
                total[0] += child.length();
                if (total[0] > MAX_ARCHIVE_BYTES) throw new IllegalArgumentException("Ukuran proyek melebihi 50 MB");
                zip.putNextEntry(new ZipEntry(path));
                try (InputStream input = Files.newInputStream(child.toPath())) {
                    byte[] buffer = new byte[8192];
                    int read;
                    while ((read = input.read(buffer)) != -1) zip.write(buffer, 0, read);
                }
                zip.closeEntry();
            }
        }
    }


    private void importHtmlDocument(Uri htmlUri) throws Exception {
        String mimeType = getContentResolver().getType(htmlUri);
        String displayName = null;
        try (Cursor cursor = getContentResolver().query(htmlUri,
                new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                int nameIndex = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (nameIndex >= 0) displayName = cursor.getString(nameIndex);
            }
        }
        String lowerName = displayName == null ? "" : displayName.toLowerCase(java.util.Locale.ROOT);
        boolean htmlExtension = lowerName.endsWith(".html") || lowerName.endsWith(".htm");
        boolean htmlMime = "text/html".equalsIgnoreCase(mimeType)
                || "application/xhtml+xml".equalsIgnoreCase(mimeType);
        if (!htmlExtension && !htmlMime) {
            throw new IllegalArgumentException("Pilih file HTML (.html atau .htm)");
        }
        if (sharedProjectStorage != null) {
            sharedProjectStorage.importHtml(htmlUri);
            return;
        }

        File projectsRoot = projectDirectory.getParentFile();
        if (projectsRoot == null || (!projectsRoot.exists() && !projectsRoot.mkdirs())) {
            throw new IllegalStateException("Folder penyimpanan proyek tidak tersedia");
        }
        File staging = new File(projectsRoot, ".html-import-" + UUID.randomUUID());
        if (!staging.mkdir()) throw new IllegalStateException("Tidak dapat menyiapkan impor HTML");
        boolean installed = false;
        try {
            File entry = new File(staging, "index.html");
            long copied = 0L;
            try (InputStream input = getContentResolver().openInputStream(htmlUri);
                 FileOutputStream output = new FileOutputStream(entry)) {
                if (input == null) throw new IllegalArgumentException("File HTML tidak dapat dibaca");
                byte[] buffer = new byte[8192];
                int read;
                while ((read = input.read(buffer)) != -1) {
                    copied += read;
                    if (copied > MAX_HTML_IMPORT_BYTES) {
                        throw new IllegalArgumentException("File HTML melebihi batas 2 MB");
                    }
                    output.write(buffer, 0, read);
                }
                output.getFD().sync();
            }
            File backup = new File(projectsRoot, ".backup-" + UUID.randomUUID());
            Files.move(projectDirectory.toPath(), backup.toPath());
            try {
                Files.move(staging.toPath(), projectDirectory.toPath());
                installed = true;
            } catch (Exception installFailure) {
                Files.move(backup.toPath(), projectDirectory.toPath());
                throw installFailure;
            }
            deleteRecursively(backup);
        } finally {
            if (!installed) deleteRecursively(staging);
        }
    }

    private void importProjectArchive(Uri archiveUri) throws Exception {
        if (sharedProjectStorage != null) {
            sharedProjectStorage.importArchive(archiveUri);
            return;
        }
        File projectsRoot = projectDirectory.getParentFile();
        if (projectsRoot == null || (!projectsRoot.exists() && !projectsRoot.mkdirs())) {
            throw new IllegalStateException("Folder penyimpanan proyek tidak tersedia");
        }
        File staging = new File(projectsRoot, ".import-" + UUID.randomUUID());
        if (!staging.mkdir()) throw new IllegalStateException("Tidak dapat menyiapkan impor proyek");
        boolean installed = false;
        try {
            long total = 0L;
            int count = 0;
            try (InputStream raw = getContentResolver().openInputStream(archiveUri);
                 ZipInputStream zip = new ZipInputStream(new java.io.BufferedInputStream(raw))) {
                if (raw == null) throw new IllegalArgumentException("Arsip tidak dapat dibaca");
                ZipEntry entry;
                byte[] buffer = new byte[8192];
                while ((entry = zip.getNextEntry()) != null) {
                    if (++count > MAX_ARCHIVE_ENTRIES) throw new IllegalArgumentException("Arsip memiliki lebih dari 300 entri");
                    String path = entry.getName();
                    while (path.endsWith("/")) path = path.substring(0, path.length() - 1);
                    validateArchivePath(path);
                    File target = new File(staging, path).getCanonicalFile();
                    String root = staging.getCanonicalPath() + File.separator;
                    if (!target.getPath().startsWith(root)) throw new SecurityException("Path arsip keluar dari folder proyek");
                    if (entry.isDirectory()) {
                        if (!target.exists() && !target.mkdirs()) throw new IllegalStateException("Tidak dapat membuat folder " + path);
                    } else {
                        File parent = target.getParentFile();
                        if (parent == null || (!parent.exists() && !parent.mkdirs())) {
                            throw new IllegalStateException("Tidak dapat membuat folder untuk " + path);
                        }
                        if (target.exists()) throw new IllegalArgumentException("Entri arsip duplikat: " + path);
                        long fileBytes = 0L;
                        try (FileOutputStream output = new FileOutputStream(target)) {
                            int read;
                            while ((read = zip.read(buffer)) != -1) {
                                fileBytes += read;
                                total += read;
                                if (fileBytes > MAX_ARCHIVE_FILE_BYTES || total > MAX_ARCHIVE_BYTES) {
                                    throw new IllegalArgumentException("Arsip melebihi batas ukuran yang diizinkan");
                                }
                                output.write(buffer, 0, read);
                            }
                            output.getFD().sync();
                        }
                    }
                    zip.closeEntry();
                }
            }
            if (count == 0) throw new IllegalArgumentException("Arsip ZIP kosong atau tidak valid");
            File entry = new File(staging, "index.html");
            if (!entry.isFile()) {
                try (FileOutputStream output = new FileOutputStream(entry)) {
                    output.write("<!doctype html><html><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Imported project</title></head><body><h1>Imported project</h1></body></html>".getBytes(StandardCharsets.UTF_8));
                }
            }
            File backup = new File(projectsRoot, ".backup-" + UUID.randomUUID());
            Files.move(projectDirectory.toPath(), backup.toPath());
            try {
                Files.move(staging.toPath(), projectDirectory.toPath());
                installed = true;
            } catch (Exception installFailure) {
                Files.move(backup.toPath(), projectDirectory.toPath());
                throw installFailure;
            }
            deleteRecursively(backup);
        } finally {
            if (!installed) deleteRecursively(staging);
        }
    }

    private void validateArchivePath(String path) {
        if (path == null || path.isEmpty() || path.length() > 240 || path.startsWith("/") || path.indexOf('\\') >= 0) {
            throw new SecurityException("Path file dalam arsip tidak valid");
        }
        String[] segments = path.split("/", -1);
        if (segments.length > 8) throw new SecurityException("Folder arsip terlalu dalam");
        for (String segment : segments) {
            if (segment.isEmpty() || segment.equals(".") || segment.equals("..")
                    || !segment.matches("[A-Za-z0-9][A-Za-z0-9._ -]{0,79}")) {
                throw new SecurityException("Nama file dalam arsip tidak valid");
            }
        }
    }

    private void deleteRecursively(File file) {
        if (file.isDirectory()) {
            File[] children = file.listFiles();
            if (children != null) for (File child : children) deleteRecursively(child);
        }
        file.delete();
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
