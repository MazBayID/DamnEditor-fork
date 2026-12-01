package com.mazbayid.damneditor;

import android.app.Activity;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.webkit.WebViewAssetLoader;

import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.nio.file.AtomicMoveNotSupportedException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class MainActivity extends Activity {
    private WebView webView;
    private File projectDirectory;
    private final ExecutorService saveExecutor = Executors.newSingleThreadExecutor();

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
        webView.addJavascriptInterface(new ProjectBridge(), "DamnEditorNative");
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

    private final class ProjectBridge {
        @JavascriptInterface
        public String readFile(String relativePath) {
            try {
                File file = resolveSafeFile(relativePath);
                if (!file.isFile() || file.length() > 2 * 1024 * 1024) return "";
                return new String(Files.readAllBytes(file.toPath()), StandardCharsets.UTF_8);
            } catch (Exception ignored) {
                return "";
            }
        }

        @JavascriptInterface
        public void saveFile(String relativePath, String content, int revision) {
            saveExecutor.execute(() -> {
                boolean success = false;
                try {
                    if (content != null && content.getBytes(StandardCharsets.UTF_8).length <= 2 * 1024 * 1024) {
                        File file = resolveSafeFile(relativePath);
                        File parent = file.getParentFile();
                        if (parent != null && (parent.exists() || parent.mkdirs())) {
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
                            success = true;
                        }
                    }
                } catch (Exception ignored) {
                    success = false;
                }
                final boolean result = success;
                WebView target = webView;
                if (target != null) {
                    target.post(() -> target.evaluateJavascript(
                            "window.onNativeSaveResult && window.onNativeSaveResult(" + revision + "," + result + ")",
                            null));
                }
            });
        }

        @JavascriptInterface
        public String projectName() {
            return "My first project";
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
        saveExecutor.shutdown();
        if (webView != null) {
            webView.removeJavascriptInterface("DamnEditorNative");
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
