package com.mazbayid.damneditor;

import android.content.ContentResolver;
import android.content.Context;
import android.net.Uri;

import androidx.documentfile.provider.DocumentFile;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.Arrays;
import java.util.Comparator;
import java.util.UUID;

final class SafProjectStorage {
    private static final int MAX_ENTRIES = 300;
    private static final int MAX_DEPTH = 8;
    private static final int MAX_EDITOR_BYTES = 2 * 1024 * 1024;
    private final Context context;
    private final ContentResolver resolver;
    private final DocumentFile projectsDirectory;
    private final DocumentFile projectDirectory;

    static SafProjectStorage open(Context context, Uri treeUri, File seedDirectory) throws Exception {
        DocumentFile root = DocumentFile.fromTreeUri(context, treeUri);
        if (root == null || !root.isDirectory() || !root.canRead() || !root.canWrite()) {
            throw new IllegalStateException("Folder proyek tidak dapat diakses. Pilih folder lain.");
        }
        DocumentFile project = root.findFile("first-project");
        boolean created = false;
        if (project == null) {
            project = root.createDirectory("first-project");
            created = true;
        }
        if (project == null || !project.isDirectory()) {
            throw new IllegalStateException("Tidak dapat membuat folder first-project.");
        }
        SafProjectStorage storage = new SafProjectStorage(context, root, project);
        if (created && seedDirectory != null && seedDirectory.isDirectory()) {
            storage.copySeedDirectory(seedDirectory, project, 0);
        }
        return storage;
    }

    private SafProjectStorage(Context context, DocumentFile projectsDirectory, DocumentFile projectDirectory) {
        this.context = context.getApplicationContext();
        this.resolver = context.getContentResolver();
        this.projectsDirectory = projectsDirectory;
        this.projectDirectory = projectDirectory;
    }

    String getProjectsName() { return projectsDirectory.getName() == null ? "projects" : projectsDirectory.getName(); }
    DocumentFile getProjectDirectory() { return projectDirectory; }

    DocumentFile resolve(String relativePath) throws Exception {
        String[] segments = validatePath(relativePath);
        DocumentFile cursor = projectDirectory;
        for (String segment : segments) {
            cursor = cursor.findFile(segment);
            if (cursor == null) return null;
        }
        return cursor;
    }

    private DocumentFile ensureParent(String[] segments) throws Exception {
        DocumentFile cursor = projectDirectory;
        for (int i = 0; i < segments.length - 1; i++) {
            DocumentFile next = cursor.findFile(segments[i]);
            if (next == null) next = cursor.createDirectory(segments[i]);
            if (next == null || !next.isDirectory()) throw new IllegalStateException("Tidak dapat membuat folder " + segments[i]);
            cursor = next;
        }
        return cursor;
    }

    JSONObject readFile(String path) throws Exception {
        DocumentFile file = resolve(path);
        boolean exists = file != null && file.isFile();
        String content = "";
        if (exists) {
            if (file.length() > MAX_EDITOR_BYTES) throw new IllegalArgumentException("File melebihi batas editor 2 MB");
            try (InputStream input = resolver.openInputStream(file.getUri());
                 ByteArrayOutputStream output = new ByteArrayOutputStream()) {
                if (input == null) throw new IllegalStateException("File tidak dapat dibaca");
                copyLimited(input, output, MAX_EDITOR_BYTES);
                content = output.toString("UTF-8");
            }
        }
        JSONObject result = new JSONObject();
        result.put("exists", exists);
        result.put("content", content);
        return result;
    }

    JSONArray listFiles() throws Exception {
        JSONArray result = new JSONArray();
        listDirectory(projectDirectory, "", result, 0);
        return result;
    }

    private void listDirectory(DocumentFile directory, String relative, JSONArray result, int depth) throws Exception {
        if (depth > MAX_DEPTH || result.length() >= MAX_ENTRIES) return;
        DocumentFile[] children = directory.listFiles();
        Arrays.sort(children, Comparator.comparing(f -> f.getName() == null ? "" : f.getName(), String.CASE_INSENSITIVE_ORDER));
        for (DocumentFile child : children) {
            if (result.length() >= MAX_ENTRIES) break;
            String name = child.getName();
            if (name == null || name.isEmpty() || name.endsWith(".saving")) continue;
            String path = relative.isEmpty() ? name : relative + "/" + name;
            if (child.isDirectory()) {
                JSONObject item = new JSONObject();
                item.put("path", path); item.put("name", name); item.put("type", "folder"); item.put("size", 0);
                result.put(item);
                listDirectory(child, path, result, depth + 1);
            } else if (child.isFile()) {
                JSONObject item = new JSONObject();
                item.put("path", path); item.put("name", name); item.put("size", child.length()); item.put("modified", child.lastModified());
                result.put(item);
            }
        }
    }

    void createFile(String path, String content) throws Exception {
        byte[] bytes = content.getBytes(StandardCharsets.UTF_8);
        if (bytes.length > MAX_EDITOR_BYTES) throw new IllegalArgumentException("File melebihi batas editor 2 MB");
        String[] segments = validatePath(path);
        DocumentFile parent = ensureParent(segments);
        if (parent.findFile(segments[segments.length - 1]) != null) throw new IllegalArgumentException("Nama file sudah digunakan");
        DocumentFile created = parent.createFile(mimeType(segments[segments.length - 1]), segments[segments.length - 1]);
        if (created == null) throw new IllegalStateException("Tidak dapat membuat file");
        try (OutputStream output = resolver.openOutputStream(created.getUri(), "wt")) {
            if (output == null) throw new IllegalStateException("Penyedia penyimpanan tidak dapat menulis file");
            output.write(bytes); output.flush();
        }
    }

    void createFolder(String path) throws Exception {
        String[] segments = validatePath(path);
        DocumentFile parent = ensureParent(segments);
        if (parent.findFile(segments[segments.length - 1]) != null) throw new IllegalArgumentException("Nama folder sudah digunakan");
        if (parent.createDirectory(segments[segments.length - 1]) == null) throw new IllegalStateException("Tidak dapat membuat folder");
    }

    void saveFile(String path, String content) throws Exception {
        byte[] bytes = content.getBytes(StandardCharsets.UTF_8);
        if (bytes.length > MAX_EDITOR_BYTES) throw new IllegalArgumentException("File melebihi batas editor 2 MB");
        String[] segments = validatePath(path);
        DocumentFile parent = ensureParent(segments);
        String name = segments[segments.length - 1];
        DocumentFile current = parent.findFile(name);
        if (current != null && !current.isFile()) throw new IllegalArgumentException("Path bukan file");
        DocumentFile temporary = parent.createFile(mimeType(name), ".de-saving-" + UUID.randomUUID());
        if (temporary == null) throw new IllegalStateException("Tidak dapat menyiapkan penyimpanan sementara");
        DocumentFile backup = null;
        try {
            try (OutputStream output = resolver.openOutputStream(temporary.getUri(), "wt")) {
                if (output == null) throw new IllegalStateException("Penyedia penyimpanan tidak dapat menulis file");
                output.write(bytes); output.flush();
            }
            if (current != null) {
                String backupName = ".de-backup-" + UUID.randomUUID();
                if (!current.renameTo(backupName)) throw new IllegalStateException("Penyimpanan aman gagal: penyedia tidak mendukung penggantian file");
                backup = parent.findFile(backupName);
                if (backup == null) throw new IllegalStateException("File cadangan tidak ditemukan");
            }
            if (!temporary.renameTo(name)) {
                if (backup != null) backup.renameTo(name);
                throw new IllegalStateException("Tidak dapat menyelesaikan penyimpanan file");
            }
            if (backup != null && !backup.delete()) {
                // The new file is already safely installed; stale backup is harmless and hidden from the explorer.
            }
        } catch (Exception error) {
            if (temporary.exists()) temporary.delete();
            if (backup != null && backup.exists() && parent.findFile(name) == null) backup.renameTo(name);
            throw error;
        }
    }

    void rename(String path, String newPath, boolean folder) throws Exception {
        String[] sourceParts = validatePath(path);
        String[] targetParts = validatePath(newPath);
        if (sourceParts.length != targetParts.length) throw new IllegalArgumentException("Hanya nama dalam folder yang sama yang boleh diubah");
        for (int i = 0; i < sourceParts.length - 1; i++) {
            if (!sourceParts[i].equals(targetParts[i])) throw new IllegalArgumentException("Pemindahan lintas folder belum didukung");
        }
        DocumentFile source = resolve(path);
        if (source == null || (folder ? !source.isDirectory() : !source.isFile())) throw new IllegalArgumentException(folder ? "Folder tidak ditemukan" : "File tidak ditemukan");
        DocumentFile parent = source.getParentFile();
        if (parent == null || parent.findFile(targetParts[targetParts.length - 1]) != null) throw new IllegalArgumentException("Nama tujuan sudah digunakan");
        if (!source.renameTo(targetParts[targetParts.length - 1])) throw new IllegalStateException("Penyedia penyimpanan gagal mengubah nama");
    }

    JSONArray deleteFile(String path) throws Exception {
        DocumentFile file = resolve(path);
        if (file == null || !file.isFile()) throw new IllegalArgumentException("File tidak ditemukan");
        if (!file.delete()) throw new IllegalStateException("Tidak dapat menghapus file");
        JSONArray result = new JSONArray(); result.put(path); return result;
    }

    JSONArray deleteFolder(String path) throws Exception {
        DocumentFile folder = resolve(path);
        if (folder == null || !folder.isDirectory()) throw new IllegalArgumentException("Folder tidak ditemukan");
        JSONArray deleted = new JSONArray();
        int[] count = {0};
        collectDelete(folder, path, deleted, count, 0);
        if (!folder.delete()) throw new IllegalStateException("Tidak dapat menghapus folder");
        return deleted;
    }

    private void collectDelete(DocumentFile directory, String path, JSONArray deleted, int[] count, int depth) throws Exception {
        if (depth > MAX_DEPTH) throw new IllegalArgumentException("Folder terlalu dalam");
        DocumentFile[] children = directory.listFiles();
        for (DocumentFile child : children) {
            if (++count[0] > MAX_ENTRIES) throw new IllegalArgumentException("Folder memiliki lebih dari 300 entri");
            String name = child.getName();
            if (name == null) throw new IllegalStateException("Nama entri tidak valid");
            String childPath = path + "/" + name;
            if (child.isDirectory()) collectDelete(child, childPath, deleted, count, depth + 1);
            else if (child.isFile()) deleted.put(childPath);
            else throw new IllegalArgumentException("Jenis entri tidak didukung");
            if (!child.delete()) throw new IllegalStateException("Tidak dapat menghapus " + childPath);
        }
    }

    private void copySeedDirectory(File source, DocumentFile target, int depth) throws Exception {
        if (depth > MAX_DEPTH) return;
        File[] children = source.listFiles();
        if (children == null) return;
        for (File child : children) {
            if (Files.isSymbolicLink(child.toPath()) || child.getName().endsWith(".saving") || child.getName().startsWith(".de-")) continue;
            if (child.isDirectory()) {
                DocumentFile directory = target.createDirectory(child.getName());
                if (directory != null) copySeedDirectory(child, directory, depth + 1);
            } else if (child.isFile() && child.length() <= 10 * 1024 * 1024) {
                DocumentFile file = target.createFile(mimeType(child.getName()), child.getName());
                if (file != null) try (InputStream input = new FileInputStream(child); OutputStream output = resolver.openOutputStream(file.getUri(), "wt")) {
                    if (output != null) { byte[] buffer = new byte[8192]; int read; while ((read = input.read(buffer)) != -1) output.write(buffer, 0, read); }
                }
            }
        }
    }

    private String[] validatePath(String path) {
        if (path == null || path.trim().isEmpty() || path.length() > 240 || path.startsWith("/") || path.endsWith("/") || path.contains("\\\\")) {
            throw new SecurityException("Path proyek tidak valid");
        }
        String[] parts = path.split("/", -1);
        if (parts.length > MAX_DEPTH) throw new SecurityException("Folder proyek terlalu dalam");
        for (String part : parts) {
            if (part.isEmpty() || part.equals(".") || part.equals("..") || part.indexOf(':') >= 0 || part.indexOf(0) >= 0) {
                throw new SecurityException("Path proyek tidak valid");
            }
        }
        return parts;
    }

    private void copyLimited(InputStream input, OutputStream output, int limit) throws Exception {
        byte[] buffer = new byte[8192]; int total = 0; int read;
        while ((read = input.read(buffer)) != -1) {
            total += read;
            if (total > limit) throw new IllegalArgumentException("File melebihi batas 2 MB");
            output.write(buffer, 0, read);
        }
    }

    static String mimeType(String filename) {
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
}
