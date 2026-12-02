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
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.Arrays;
import java.util.ArrayList;
import java.util.List;
import java.util.Comparator;
import java.util.UUID;

final class SafProjectStorage {
    private static final int MAX_ENTRIES = 300;
    private static final int MAX_PROJECTS = 100;
    private static final int MAX_DEPTH = 8;
    private static final int MAX_EDITOR_BYTES = 2 * 1024 * 1024;
    private final Context context;
    private final ContentResolver resolver;
    private final DocumentFile projectsDirectory;
    private final String projectsDisplayPath;
    private volatile DocumentFile projectDirectory;

    static SafProjectStorage open(Context context, Uri treeUri, File seedDirectory) throws Exception {
        return open(context, treeUri, seedDirectory, "first-project");
    }

    static SafProjectStorage open(Context context, Uri treeUri, File seedDirectory, String requestedProjectName) throws Exception {
        DocumentFile selectedRoot = DocumentFile.fromTreeUri(context, treeUri);
        if (selectedRoot == null || !selectedRoot.isDirectory() || !selectedRoot.canRead() || !selectedRoot.canWrite()) {
            throw new IllegalStateException("Folder proyek tidak dapat diakses. Pilih folder lain.");
        }
        DocumentFile root = selectedRoot;
        if (!"projects".equalsIgnoreCase(selectedRoot.getName())) {
            root = selectedRoot.findFile("projects");
            if (root == null) root = selectedRoot.createDirectory("projects");
            if (root == null || !root.isDirectory()) throw new IllegalStateException("Tidak dapat membuat folder projects.");
        }
        String projectName = requestedProjectName == null ? "first-project" : validateProjectName(requestedProjectName);
        DocumentFile project = root.findFile(projectName);
        boolean created = false;
        if (project == null && !"first-project".equals(projectName)) {
            project = root.findFile("first-project");
            projectName = "first-project";
        }
        if (project == null) {
            project = root.createDirectory(projectName);
            created = true;
        }
        if (project == null || !project.isDirectory()) {
            throw new IllegalStateException("Tidak dapat membuka folder proyek.");
        }
        String selectedName = selectedRoot.getName() == null ? "DamnEditor" : selectedRoot.getName();
        String displayPath = "projects".equalsIgnoreCase(selectedName) ? "projects" : selectedName + "/projects";
        SafProjectStorage storage = new SafProjectStorage(context, root, project, displayPath);
        if ((created || ("first-project".equals(projectName) && project.listFiles().length == 0)) && seedDirectory != null && seedDirectory.isDirectory()) {
            try {
                storage.copySeedDirectory(seedDirectory, project, 0, new int[]{0}, new long[]{0L});
            } catch (Exception error) {
                storage.deleteTree(project);
                throw error;
            }
        }
        storage.ensureEntryFile();
        return storage;
    }

    private SafProjectStorage(Context context, DocumentFile projectsDirectory, DocumentFile projectDirectory, String projectsDisplayPath) {
        this.context = context.getApplicationContext();
        this.resolver = context.getContentResolver();
        this.projectsDirectory = projectsDirectory;
        this.projectsDisplayPath = projectsDisplayPath;
        this.projectDirectory = projectDirectory;
    }


    private void ensureEntryFile() throws Exception {
        ensureEntryFile(projectDirectory);
    }

    private void ensureEntryFile(DocumentFile directory) throws Exception {
        DocumentFile existing = directory.findFile("index.html");
        if (existing != null) {
            if (existing.isFile()) return;
            throw new IllegalStateException("Nama index.html sudah digunakan oleh folder");
        }
        String starter = "<!doctype html>\n<html lang=\"en\">\n<head>\n  <meta charset=\"utf-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n  <title>My first page</title>\n</head>\n<body>\n  <h1>Hello, web.</h1>\n</body>\n</html>\n";
        writeNewFile(directory, "text/html", "index.html", starter.getBytes(StandardCharsets.UTF_8),
                "Tidak dapat menyiapkan index.html");
    }

    String getProjectsName() { return projectsDisplayPath; }
    String getProjectName() { return projectDirectory.getName() == null ? "first-project" : projectDirectory.getName(); }
    DocumentFile getProjectDirectory() { return projectDirectory; }

    static String validateProjectName(String value) {
        String name = value == null ? "" : value.trim();
        if (!name.matches("[A-Za-z0-9][A-Za-z0-9._ -]{0,79}") || name.equals(".") || name.equals("..") || name.startsWith(".de-")) {
            throw new IllegalArgumentException("Nama proyek tidak valid. Gunakan 1–80 karakter huruf, angka, spasi, titik, garis bawah, atau tanda hubung.");
        }
        return name;
    }

    JSONArray listProjects() throws Exception {
        JSONArray result = new JSONArray();
        DocumentFile[] children = projectsDirectory.listFiles();
        Arrays.sort(children, Comparator.comparing(file -> file.getName() == null ? "" : file.getName(), String.CASE_INSENSITIVE_ORDER));
        for (DocumentFile child : children) {
            String name = child.getName();
            if (!child.isDirectory() || name == null || name.startsWith(".de-")) continue;
            try { validateProjectName(name); } catch (IllegalArgumentException ignored) { continue; }
            JSONObject item = new JSONObject();
            item.put("name", name);
            item.put("active", name.equals(getProjectName()));
            result.put(item);
        }
        return result;
    }

    String createProject(String requestedName) throws Exception {
        String name = validateProjectName(requestedName);
        if (listProjects().length() >= MAX_PROJECTS) throw new IllegalStateException("Maksimal 100 proyek dapat dikelola");
        if (projectsDirectory.findFile(name) != null) throw new IllegalArgumentException("Nama proyek sudah digunakan");
        DocumentFile project = projectsDirectory.createDirectory(name);
        if (project == null) throw new IllegalStateException("Tidak dapat membuat proyek");
        try {
            ensureEntryFile(project);
            return name;
        } catch (Exception error) {
            try { deleteTree(project); } catch (Exception ignored) { }
            throw error;
        }
    }

    String openProject(String requestedName) throws Exception {
        String name = validateProjectName(requestedName);
        DocumentFile project = projectsDirectory.findFile(name);
        if (project == null || !project.isDirectory() || name.startsWith(".de-")) {
            throw new IllegalArgumentException("Proyek tidak ditemukan");
        }
        ensureEntryFile(project);
        projectDirectory = project;
        return name;
    }

    String renameActiveProject(String requestedName) throws Exception {
        String name = validateProjectName(requestedName);
        String oldName = getProjectName();
        if (oldName.equals(name)) return name;
        if (projectsDirectory.findFile(name) != null) throw new IllegalArgumentException("Nama proyek sudah digunakan");
        projectDirectory = renameAndResolve(projectsDirectory, projectDirectory, name, true);
        return name;
    }

    JSONArray deleteProject(String requestedName) throws Exception {
        String name = validateProjectName(requestedName);
        if (name.equals(getProjectName())) throw new IllegalArgumentException("Buka proyek lain sebelum menghapus proyek aktif");
        DocumentFile project = projectsDirectory.findFile(name);
        if (project == null || !project.isDirectory()) throw new IllegalArgumentException("Proyek tidak ditemukan");
        if (listProjects().length() <= 1) throw new IllegalArgumentException("Minimal satu proyek harus tetap tersedia");
        JSONArray deleted = new JSONArray();
        List<DocumentFile> entries = new ArrayList<>();
        int[] count = {0};
        collectDelete(project, name, deleted, entries, count, 0);
        deleteCollectedEntries(entries, "proyek " + name);
        if (!project.delete()) {
            throw new IllegalStateException("Isi proyek sudah dihapus, tetapi folder proyek masih tersisa: " + name);
        }
        return deleted;
    }

    DocumentFile resolve(String relativePath) throws Exception {
        String[] segments = validatePath(relativePath);
        DocumentFile cursor = projectDirectory;
        for (String segment : segments) {
            cursor = cursor.findFile(segment);
            if (cursor == null) return null;
        }
        return cursor;
    }

    DocumentFile resolveInProject(String requestedProjectName, String relativePath) throws Exception {
        String name = validateProjectName(requestedProjectName);
        DocumentFile project = projectsDirectory.findFile(name);
        if (project == null || !project.isDirectory()) return null;
        String[] segments = validatePath(relativePath);
        DocumentFile cursor = project;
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
            if (name == null || name.isEmpty() || name.endsWith(".saving") || name.startsWith(".de-")) continue;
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
        writeNewFile(parent, mimeType(segments[segments.length - 1]),
                segments[segments.length - 1], bytes, "Tidak dapat membuat file");
    }

    private DocumentFile writeNewFile(DocumentFile parent, String mimeType, String name,
                                       byte[] bytes, String createError) throws Exception {
        DocumentFile created = parent.createFile(mimeType, name);
        if (created == null) throw new IllegalStateException(createError);
        try {
            try (OutputStream output = resolver.openOutputStream(created.getUri(), "wt")) {
                if (output == null) throw new IllegalStateException("Penyedia penyimpanan tidak dapat menulis " + name);
                output.write(bytes);
                output.flush();
            }
            return created;
        } catch (Exception error) {
            try {
                if (created.exists() && !created.delete() && created.exists()) {
                    error.addSuppressed(new IllegalStateException(
                            "File gagal tulis tidak dapat dibersihkan: " + name));
                }
            } catch (Exception cleanupError) {
                error.addSuppressed(cleanupError);
            }
            throw error;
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
        String backupName = null;
        try {
            try (OutputStream output = resolver.openOutputStream(temporary.getUri(), "wt")) {
                if (output == null) throw new IllegalStateException("Penyedia penyimpanan tidak dapat menulis file");
                output.write(bytes);
                output.flush();
            }
            if (current != null) {
                backupName = ".de-backup-" + UUID.randomUUID();
                if (!current.renameTo(backupName)) {
                    throw new IllegalStateException("Penyimpanan aman gagal: penyedia tidak mendukung penggantian file");
                }
                DocumentFile backup = parent.findFile(backupName);
                if (backup == null || !backup.isFile()) {
                    throw new IllegalStateException("File lama telah dipindahkan, tetapi cadangannya tidak dapat diverifikasi. Jangan hapus file tersembunyi .de-backup secara manual.");
                }
            }
            if (!temporary.renameTo(name)) {
                if (backupName != null) {
                    if (!restoreBackup(parent, backupName, name)) {
                        throw new IllegalStateException("File baru gagal dipasang dan file lama belum dapat dipulihkan. Cadangan tetap disimpan sebagai " + backupName + ".");
                    }
                    backupName = null;
                }
                throw new IllegalStateException("Tidak dapat menyelesaikan penyimpanan file. File lama berhasil dipulihkan jika sebelumnya ada.");
            }
            DocumentFile installed = parent.findFile(name);
            if (installed == null || !installed.isFile()) {
                throw new IllegalStateException("Penyedia melaporkan penyimpanan berhasil, tetapi file hasil tidak dapat diverifikasi. Cadangan lama dipertahankan bila tersedia.");
            }
            if (backupName != null) {
                DocumentFile backup = parent.findFile(backupName);
                if (backup != null) backup.delete();
                backupName = null;
            }
        } catch (Exception error) {
            try {
                if (temporary.exists() && !temporary.delete() && temporary.exists()) {
                    error.addSuppressed(new IllegalStateException("File sementara gagal dibersihkan: " + temporary.getName()));
                }
            } catch (Exception cleanupError) {
                error.addSuppressed(cleanupError);
            }
            if (backupName != null) {
                try {
                    if (parent.findFile(name) == null && !restoreBackup(parent, backupName, name)) {
                        error.addSuppressed(new IllegalStateException(
                                "Pemulihan file lama belum berhasil diverifikasi. Cadangan masih mungkin tersedia sebagai " + backupName + "."));
                    }
                } catch (Exception restoreError) {
                    error.addSuppressed(restoreError);
                }
            }
            throw error;
        }
    }

    private boolean restoreBackup(DocumentFile parent, String backupName, String originalName) {
        if (parent.findFile(originalName) != null) return false;
        DocumentFile backup = parent.findFile(backupName);
        if (backup == null || !backup.isFile() || !backup.renameTo(originalName)) return false;
        DocumentFile restored = parent.findFile(originalName);
        return restored != null && restored.isFile();
    }

    private DocumentFile resolveParent(String[] segments) throws Exception {
        DocumentFile cursor = projectDirectory;
        for (int i = 0; i < segments.length - 1; i++) {
            DocumentFile next = cursor.findFile(segments[i]);
            if (next == null || !next.isDirectory()) {
                throw new IllegalStateException("Folder induk tidak dapat ditemukan saat mengubah nama");
            }
            cursor = next;
        }
        return cursor;
    }

    private DocumentFile renameAndResolve(DocumentFile parent, DocumentFile source,
                                          String newName, boolean directory) throws Exception {
        if (!source.renameTo(newName)) {
            throw new IllegalStateException("Penyedia penyimpanan gagal mengubah nama");
        }
        DocumentFile renamed = parent.findFile(newName);
        if (renamed == null || (directory ? !renamed.isDirectory() : !renamed.isFile())) {
            throw new IllegalStateException(
                    "Penyedia melaporkan perubahan nama berhasil, tetapi hasilnya tidak dapat diverifikasi. "
                            + "Periksa isi folder sebelum mencoba rename lagi.");
        }
        return renamed;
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
        DocumentFile parent = resolveParent(sourceParts);
        String targetName = targetParts[targetParts.length - 1];
        if (parent.findFile(targetName) != null) throw new IllegalArgumentException("Nama tujuan sudah digunakan");
        renameAndResolve(parent, source, targetName, folder);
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
        List<DocumentFile> entries = new ArrayList<>();
        int[] count = {0};
        collectDelete(folder, path, deleted, entries, count, 0);
        deleteCollectedEntries(entries, "folder " + path);
        if (!folder.delete()) {
            throw new IllegalStateException("Isi folder sudah dihapus, tetapi folder masih tersisa: " + path);
        }
        return deleted;
    }

    private void deleteCollectedEntries(List<DocumentFile> entries, String description) throws Exception {
        int deletedCount = 0;
        for (DocumentFile entry : entries) {
            String entryName = entry.getName() == null ? "(nama tidak diketahui)" : entry.getName();
            if (!entry.delete()) {
                throw new IllegalStateException(
                        "Penghapusan " + description + " terhenti: " + deletedCount + " dari "
                                + entries.size() + " entri berhasil dihapus. Entri bermasalah: "
                                + entryName + ". Periksa sisa isi folder sebelum mencoba lagi.");
            }
            deletedCount++;
        }
    }

    private void collectDelete(DocumentFile directory, String path, JSONArray deleted,
                               List<DocumentFile> entries, int[] count, int depth) throws Exception {
        if (depth > MAX_DEPTH) throw new IllegalArgumentException("Folder terlalu dalam");
        DocumentFile[] children = directory.listFiles();
        for (DocumentFile child : children) {
            if (++count[0] > MAX_ENTRIES) throw new IllegalArgumentException("Folder memiliki lebih dari 300 entri");
            String name = child.getName();
            if (name == null) throw new IllegalStateException("Nama entri tidak valid");
            String childPath = path + "/" + name;
            if (child.isDirectory()) collectDelete(child, childPath, deleted, entries, count, depth + 1);
            else if (child.isFile()) deleted.put(childPath);
            else throw new IllegalArgumentException("Jenis entri tidak didukung");
            entries.add(child);
        }
    }

    private void copySeedDirectory(File source, DocumentFile target, int depth, int[] count, long[] total) throws Exception {
        if (depth > MAX_DEPTH) throw new IllegalArgumentException("Folder proyek terlalu dalam");
        File[] children = source.listFiles();
        if (children == null) return;
        for (File child : children) {
            if (Files.isSymbolicLink(child.toPath()) || child.getName().endsWith(".saving") || child.getName().startsWith(".de-")) continue;
            if (++count[0] > MAX_ENTRIES) throw new IllegalArgumentException("Proyek memiliki lebih dari 300 entri");
            if (child.isDirectory()) {
                DocumentFile directory = target.createDirectory(child.getName());
                if (directory == null) throw new IllegalStateException("Tidak dapat menyalin folder " + child.getName());
                copySeedDirectory(child, directory, depth + 1, count, total);
            } else if (child.isFile()) {
                DocumentFile file = target.createFile(mimeType(child.getName()), child.getName());
                if (file == null) throw new IllegalStateException("Tidak dapat menyalin file " + child.getName());
                try (InputStream input = new FileInputStream(child);
                     OutputStream output = resolver.openOutputStream(file.getUri(), "wt")) {
                    if (output == null) throw new IllegalStateException("Penyedia penyimpanan tidak dapat menulis file");
                    byte[] buffer = new byte[8192]; int read; long fileBytes = 0L;
                    while ((read = input.read(buffer)) != -1) {
                        fileBytes += read;
                        total[0] += read;
                        if (fileBytes > 10L * 1024L * 1024L) throw new IllegalArgumentException("File terlalu besar untuk dipindahkan");
                        if (total[0] > 50L * 1024L * 1024L) throw new IllegalArgumentException("Ukuran proyek melebihi 50 MB");
                        output.write(buffer, 0, read);
                    }
                }
            }
        }
    }


    void writeArchive(File archive) throws Exception {
        long[] total = {0L};
        int[] count = {0};
        try (ZipOutputStream zip = new ZipOutputStream(new java.io.BufferedOutputStream(new java.io.FileOutputStream(archive)))) {
            zipDirectory(projectDirectory, "", zip, total, count, 0);
        }
        if (archive.length() > 50L * 1024L * 1024L) {
            archive.delete();
            throw new IllegalArgumentException("Arsip proyek melebihi batas 50 MB");
        }
    }

    private void zipDirectory(DocumentFile directory, String relative, ZipOutputStream zip,
                              long[] total, int[] count, int depth) throws Exception {
        if (depth > MAX_DEPTH) throw new IllegalArgumentException("Folder proyek terlalu dalam");
        DocumentFile[] children = directory.listFiles();
        Arrays.sort(children, Comparator.comparing(f -> f.getName() == null ? "" : f.getName(), String.CASE_INSENSITIVE_ORDER));
        for (DocumentFile child : children) {
            String name = child.getName();
            if (name == null || name.startsWith(".de-") || name.endsWith(".saving")) continue;
            if (++count[0] > MAX_ENTRIES) throw new IllegalArgumentException("Proyek memiliki lebih dari 300 entri");
            String path = relative.isEmpty() ? name : relative + "/" + name;
            validatePath(path);
            if (child.isDirectory()) {
                zip.putNextEntry(new ZipEntry(path + "/"));
                zip.closeEntry();
                zipDirectory(child, path, zip, total, count, depth + 1);
            } else if (child.isFile()) {
                if (child.length() > 10L * 1024L * 1024L) throw new IllegalArgumentException("File terlalu besar untuk diekspor: " + path);
                total[0] += child.length();
                if (total[0] > 50L * 1024L * 1024L) throw new IllegalArgumentException("Ukuran proyek melebihi 50 MB");
                zip.putNextEntry(new ZipEntry(path));
                try (InputStream input = resolver.openInputStream(child.getUri())) {
                    if (input == null) throw new IllegalStateException("Tidak dapat membaca " + path);
                    byte[] buffer = new byte[8192]; int read;
                    while ((read = input.read(buffer)) != -1) zip.write(buffer, 0, read);
                }
                zip.closeEntry();
            }
        }
    }

    void importArchive(Uri archiveUri) throws Exception {
        DocumentFile staging = projectsDirectory.createDirectory(".de-import-" + UUID.randomUUID());
        if (staging == null) throw new IllegalStateException("Tidak dapat menyiapkan impor proyek");
        boolean installed = false;
        try {
            long total = 0L; int count = 0;
            InputStream raw = resolver.openInputStream(archiveUri);
            if (raw == null) throw new IllegalArgumentException("Arsip tidak dapat dibaca");
            try (InputStream source = raw;
                 ZipInputStream zip = new ZipInputStream(new java.io.BufferedInputStream(source))) {
                ZipEntry entry; byte[] buffer = new byte[8192];
                while ((entry = zip.getNextEntry()) != null) {
                    if (++count > MAX_ENTRIES) throw new IllegalArgumentException("Arsip memiliki lebih dari 300 entri");
                    String path = entry.getName();
                    while (path.endsWith("/")) path = path.substring(0, path.length() - 1);
                    if (path.isEmpty()) { zip.closeEntry(); continue; }
                    String[] parts = validatePath(path);
                    DocumentFile parent = staging;
                    for (int i = 0; i < parts.length - 1; i++) {
                        DocumentFile next = parent.findFile(parts[i]);
                        if (next == null) next = parent.createDirectory(parts[i]);
                        if (next == null || !next.isDirectory()) throw new IllegalArgumentException("Path arsip duplikat atau tidak valid");
                        parent = next;
                    }
                    if (entry.isDirectory()) {
                        if (parent.findFile(parts[parts.length - 1]) == null
                                && parent.createDirectory(parts[parts.length - 1]) == null) {
                            throw new IllegalStateException("Tidak dapat membuat folder dari arsip");
                        }
                    } else {
                        if (parent.findFile(parts[parts.length - 1]) != null) throw new IllegalArgumentException("Entri arsip duplikat");
                        DocumentFile target = parent.createFile(mimeType(parts[parts.length - 1]), parts[parts.length - 1]);
                        if (target == null) throw new IllegalStateException("Tidak dapat membuat file dari arsip");
                        long fileBytes = 0;
                        try (OutputStream output = resolver.openOutputStream(target.getUri(), "wt")) {
                            if (output == null) throw new IllegalStateException("Tidak dapat menulis file dari arsip");
                            int read;
                            while ((read = zip.read(buffer)) != -1) {
                                fileBytes += read; total += read;
                                if (fileBytes > 10L * 1024L * 1024L || total > 50L * 1024L * 1024L) {
                                    throw new IllegalArgumentException("Arsip melebihi batas ukuran");
                                }
                                output.write(buffer, 0, read);
                            }
                        }
                    }
                    zip.closeEntry();
                }
            }
            if (count == 0) throw new IllegalArgumentException("Arsip ZIP kosong atau tidak valid");
            if (staging.findFile("index.html") == null) {
                DocumentFile entry = staging.createFile("text/html", "index.html");
                try (OutputStream output = entry == null ? null : resolver.openOutputStream(entry.getUri(), "wt")) {
                    if (output == null) throw new IllegalStateException("Tidak dapat membuat index.html");
                    output.write("<!doctype html><html><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Imported project</title></head><body><h1>Imported project</h1></body></html>".getBytes(StandardCharsets.UTF_8));
                }
            }
            replaceProject(staging);
            installed = true;
        } finally {
            if (!installed && staging.exists()) deleteTree(staging);
        }
    }

    void importHtml(Uri htmlUri) throws Exception {
        DocumentFile staging = projectsDirectory.createDirectory(".de-html-" + UUID.randomUUID());
        if (staging == null) throw new IllegalStateException("Tidak dapat menyiapkan impor HTML");
        boolean installed = false;
        try {
            DocumentFile entry = staging.createFile("text/html", "index.html");
            if (entry == null) throw new IllegalStateException("Tidak dapat membuat index.html");
            try (InputStream input = resolver.openInputStream(htmlUri);
                 OutputStream output = resolver.openOutputStream(entry.getUri(), "wt")) {
                if (input == null || output == null) throw new IllegalArgumentException("File HTML tidak dapat dibaca");
                byte[] buffer = new byte[8192]; int read; long total = 0;
                while ((read = input.read(buffer)) != -1) {
                    total += read;
                    if (total > 2L * 1024L * 1024L) throw new IllegalArgumentException("File HTML melebihi batas 2 MB");
                    output.write(buffer, 0, read);
                }
            }
            replaceProject(staging);
            installed = true;
        } finally {
            if (!installed && staging.exists()) deleteTree(staging);
        }
    }

    private void replaceProject(DocumentFile staging) throws Exception {
        String activeName = getProjectName();
        String backupName = ".de-backup-" + UUID.randomUUID();
        if (!projectDirectory.renameTo(backupName)) throw new IllegalStateException("Penyedia penyimpanan tidak mendukung penggantian proyek dengan aman");
        DocumentFile backup = projectsDirectory.findFile(backupName);
        if (backup == null) {
            projectDirectory.renameTo(activeName);
            throw new IllegalStateException("Folder cadangan tidak dapat ditemukan; pemulihan otomatis dicoba");
        }
        if (!staging.renameTo(activeName)) {
            backup.renameTo(activeName);
            projectDirectory = projectsDirectory.findFile(activeName);
            throw new IllegalStateException("Tidak dapat memasang proyek baru; proyek lama dipulihkan");
        }
        projectDirectory = projectsDirectory.findFile(activeName);
        if (projectDirectory == null) {
            backup.renameTo(activeName);
            projectDirectory = projectsDirectory.findFile(activeName);
            throw new IllegalStateException("Proyek baru tidak dapat dibuka; proyek lama dipulihkan");
        }
        try { deleteTree(backup); } catch (Exception ignored) { }
    }

    void copyProjectTo(File destination) throws Exception {
        if (!destination.exists() && !destination.mkdirs()) {
            throw new IllegalStateException("Tidak dapat menyiapkan salinan proyek");
        }
        copyDocumentDirectory(projectDirectory, destination, 0, new int[]{0}, new long[]{0L});
    }

    private void copyDocumentDirectory(DocumentFile source, File destination, int depth, int[] count, long[] total) throws Exception {
        if (depth > MAX_DEPTH) throw new IllegalArgumentException("Folder proyek terlalu dalam");
        DocumentFile[] children = source.listFiles();
        for (DocumentFile child : children) {
            if (++count[0] > MAX_ENTRIES) throw new IllegalArgumentException("Proyek memiliki lebih dari 300 entri");
            String name = child.getName();
            if (name == null || name.startsWith(".de-")) continue;
            File target = new File(destination, name);
            if (child.isDirectory()) {
                if (!target.mkdir() && !target.isDirectory()) throw new IllegalStateException("Tidak dapat menyalin folder proyek");
                copyDocumentDirectory(child, target, depth + 1, count, total);
            } else if (child.isFile()) {
                try (InputStream input = resolver.openInputStream(child.getUri());
                     OutputStream output = new java.io.FileOutputStream(target)) {
                    if (input == null) throw new IllegalStateException("Tidak dapat membaca file proyek");
                    byte[] buffer = new byte[8192]; int read; long fileBytes = 0L;
                    while ((read = input.read(buffer)) != -1) {
                        fileBytes += read;
                        total[0] += read;
                        if (fileBytes > 10L * 1024L * 1024L) throw new IllegalArgumentException("File terlalu besar untuk dipindahkan");
                        if (total[0] > 50L * 1024L * 1024L) throw new IllegalArgumentException("Ukuran proyek melebihi 50 MB");
                        output.write(buffer, 0, read);
                    }
                }
            }
        }
    }

    private void deleteTree(DocumentFile file) throws Exception {
        if (file.isDirectory()) {
            for (DocumentFile child : file.listFiles()) deleteTree(child);
        }
        if (file.exists() && !file.delete()) throw new IllegalStateException("Tidak dapat membersihkan data sementara");
    }

    private String[] validatePath(String path) {
        if (path == null || path.trim().isEmpty() || path.length() > 240 || path.startsWith("/") || path.endsWith("/") || path.contains("\\")) {
            throw new SecurityException("Path proyek tidak valid");
        }
        String[] parts = path.split("/", -1);
        if (parts.length > MAX_DEPTH) throw new SecurityException("Folder proyek terlalu dalam");
        for (String part : parts) {
            if (part.isEmpty() || part.equals(".") || part.equals("..") || part.indexOf(':') >= 0 || part.indexOf(0) >= 0 || !part.matches("[A-Za-z0-9][A-Za-z0-9._ -]{0,79}")) {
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
