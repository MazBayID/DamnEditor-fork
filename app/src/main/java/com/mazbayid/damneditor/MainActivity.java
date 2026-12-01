package com.mazbayid.damneditor;

import android.app.Activity;
import android.os.Bundle;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebMessageCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.nio.file.AtomicMoveNotSupportedException;
import java.util.Collections;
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

        WebViewAssetLoader assetLoader = new WebViewAssetLoader.Builder()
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

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public android.webkit.WebResourceResponse shouldInterceptRequest(
                    WebView view, android.webkit.WebResourceRequest request) {
                return assetLoader.shouldInterceptRequest(request.getUrl());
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
                    String content = "";
                    if (file.isFile()) {
                        if (file.length() > 2 * 1024 * 1024) throw new IllegalArgumentException("File exceeds the 2 MB editor limit");
                        content = new String(Files.readAllBytes(file.toPath()), StandardCharsets.UTF_8);
                    }
                    data.put("content", content);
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

    private File resolveSafeFile(String relativePath) throws Exception {
        if (relativePath == null || relativePath.trim().isEmpty()) {
            throw new IllegalArgumentException("Empty file path");
        }
        String normalized = relativePath.replace('\\', '/');
        if (normalized.startsWith("/") || normalized.contains("../") || normalized.equals("..")) {
            throw new SecurityException("Invalid project path");
        }
        File target = new File(projectDirectory, normalized).getCanonicalFile();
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
