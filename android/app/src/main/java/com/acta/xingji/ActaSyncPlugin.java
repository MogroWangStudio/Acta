package com.mws.acta;

import android.app.Activity;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.DocumentsContract;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import androidx.documentfile.provider.DocumentFile;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.ArrayDeque;
import java.util.HashSet;
import java.util.Iterator;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TimeZone;
import java.util.concurrent.ConcurrentHashMap;
import org.json.JSONArray;
import org.json.JSONObject;

@CapacitorPlugin(name = "ActaSync")
public class ActaSyncPlugin extends Plugin {
    private static final String SYNC_FILE = "acta-library.json";
    private static final String DATA_MANIFEST_FILE = "acta-manifest.json";
    private static final String CLASSIFICATIONS_FILE = "classifications.json";
    // 计划板：v5 起每个计划板单独一个文件（board-<id>.json）存放在
    // boards/ 目录，与桌面端、WebDAV 共用同一份格式；boards.json 是 v4
    // 及更早档案的旧位置，读取时仍兼容，由随后的保存自动迁移到目录。
    private static final String BOARDS_FILE = "boards.json";
    private static final String BOARDS_DIRECTORY = "boards";
    // 历史记录（可选附加文件）：旧档案没有它时读写都跳过，历史不丢。
    private static final String HISTORY_FILE = "history.json";
    private static final int DATA_FOLDER_VERSION = 5;
    private static final String NOTES_DIRECTORY = "notes";
    private static final String TODOS_DIRECTORY = "todos";
    private static final int MAX_NOTE_BYTES = 5 * 1024 * 1024;
    private static final int MAX_EXPORT_ASSET_BYTES = 64 * 1024 * 1024;
    private static final int MAX_SYNC_FILE_BYTES = 32 * 1024 * 1024;
    private static final String FOLDER_PREFERENCES = "acta.folder.preferences";
    private static final String LAST_FOLDER_URI = "lastFolderUri";
    private static final int EXPORT_BASE64_CHUNK_CHARS = 256 * 1024; // 4 的倍数，保证分块可独立解码
    private static final int EXPORT_COPY_BUFFER_BYTES = 64 * 1024;
    private static final String[] APP_ICON_ALIASES = {
        "LauncherDefault",
        "LauncherPositive",
        "LauncherOutline",
        "LauncherOriginal"
    };

    // 导出暂存：大体积载荷（PDF / 图片的 data URL、Markdown 正文）不进
    // PluginCall —— Capacitor 在 startActivityForResult 后会把待决调用的
    // 全部参数写进 Activity 的 savedInstanceState（同一份 JSON 还写两份），
    // 系统文件选择器打开、Activity 进入 onStop 时随 Binder 回传系统；超过
    // 每进程约 1 MB 的事务上限会抛出 TransactionTooLargeException，进程在
    // 后台直接闪退（用户感知为「点保存回到桌面」）。现在拉起选择器前把大
    // 字段从调用参数中摘除并流式落盘到 cacheDir 临时文件，选择器返回后再
    // 由后台线程流式写入目标 URI，完成后立即清理。
    private final Map<String, File> stagedExports = new ConcurrentHashMap<>();

    @PluginMethod
    public void clearAppCache(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            getBridge().getWebView().clearCache(true);
            call.resolve();
        });
    }

    // 外部链接（关于页工作室字标等）：WebView 不处理 target="_blank"，
    // 用系统浏览器打开。仅放行 https，避免任意 scheme 注入。
    @PluginMethod
    public void openExternal(PluginCall call) {
        String url = call.getString("url");
        if (url == null || !url.startsWith("https://")) {
            call.reject("https url required");
            return;
        }
        getActivity().runOnUiThread(() -> {
            try {
                Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getActivity().startActivity(intent);
                call.resolve();
            } catch (Exception error) {
                call.reject("no handler for url", error);
            }
        });
    }

    // 预见式返回开关（仅 Android 13+ 生效）：把常规设置的开关落到
    // MainActivity 的系统级 OnBackInvokedCallback 注册 / 反注册上。
    // 数据档案统计（文件总大小与文件数）：行记数据设置页的数据统计块。
    // SAF 遍历可能涉及网盘延迟，放后台线程执行后再回主线程 resolve。
    @PluginMethod
    public void dataFolderStats(PluginCall call) {
        String folder = call.getString("folder");
        if (folder == null || folder.isEmpty()) {
            call.reject("folder is required");
            return;
        }
        new Thread(() -> {
            try {
                Context context = getContext();
                DocumentFile root = DocumentFile.fromTreeUri(context, Uri.parse(folder));
                if (root == null || !root.canRead()) {
                    call.reject("folder is not readable");
                    return;
                }
                long totalBytes = 0;
                long fileCount = 0;
                ArrayDeque<DocumentFile> stack = new ArrayDeque<>();
                stack.push(root);
                while (!stack.isEmpty()) {
                    DocumentFile dir = stack.pop();
                    for (DocumentFile entry : dir.listFiles()) {
                        if (entry.isDirectory()) {
                            stack.push(entry);
                        } else {
                            totalBytes += entry.length();
                            fileCount += 1;
                        }
                    }
                }
                JSObject data = new JSObject();
                data.put("totalBytes", totalBytes);
                data.put("fileCount", fileCount);
                getActivity().runOnUiThread(() -> call.resolve(data));
            } catch (Exception error) {
                getActivity().runOnUiThread(() -> call.reject(String.valueOf(error.getMessage()), error));
            }
        }).start();
    }

    @PluginMethod
    public void setPredictiveBack(PluginCall call) {
        Boolean enabled = call.getBoolean("enabled", true);
        // atRoot：页面处于根层级（收集箱且无浮层）时注销应用侧回调，
        // 根层级返回交给系统（收起动画 + 两段式退出提示），旧 JS 不传
        // 时保持 false（全拦截，与既有行为兼容）。
        Boolean atRoot = call.getBoolean("atRoot", false);
        getActivity().runOnUiThread(() -> {
            Activity activity = getActivity();
            if (activity instanceof com.mws.acta.MainActivity) {
                ((com.mws.acta.MainActivity) activity).applyPredictiveBack(enabled, atRoot);
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void setAppIcon(PluginCall call) {
        String preset = call.getString("preset", "default");
        String selectedAlias = appIconAlias(preset);
        if (selectedAlias == null) {
            call.reject("不支持的应用图标");
            return;
        }
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("应用窗口尚未准备好");
            return;
        }
        activity.runOnUiThread(() -> {
            try {
                PackageManager packageManager = getContext().getPackageManager();
                String packageName = getContext().getPackageName();
                ComponentName selectedComponent = new ComponentName(packageName, packageName + "." + selectedAlias);
                packageManager.setComponentEnabledSetting(
                    selectedComponent,
                    PackageManager.COMPONENT_ENABLED_STATE_ENABLED,
                    PackageManager.DONT_KILL_APP
                );
                for (String alias : APP_ICON_ALIASES) {
                    if (alias.equals(selectedAlias)) continue;
                    packageManager.setComponentEnabledSetting(
                        new ComponentName(packageName, packageName + "." + alias),
                        PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
                        PackageManager.DONT_KILL_APP
                    );
                }
                JSObject response = new JSObject();
                response.put("preset", preset);
                call.resolve(response);
            } catch (Exception error) {
                call.reject("无法切换应用图标", error);
            }
        });
    }

    private String appIconAlias(String preset) {
        switch (preset) {
            case "default": return "LauncherDefault";
            case "positive": return "LauncherPositive";
            case "outline": return "LauncherOutline";
            case "original": return "LauncherOriginal";
            default: return null;
        }
    }

    @PluginMethod
    public void chooseSyncFolder(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        intent.addCategory(Intent.CATEGORY_DEFAULT);
        intent.addFlags(
            Intent.FLAG_GRANT_READ_URI_PERMISSION |
            Intent.FLAG_GRANT_WRITE_URI_PERMISSION |
            Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION |
            Intent.FLAG_GRANT_PREFIX_URI_PERMISSION
        );
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            String previousFolder = getContext().getSharedPreferences(FOLDER_PREFERENCES, 0).getString(LAST_FOLDER_URI, "");
            if (!previousFolder.isEmpty()) intent.putExtra(DocumentsContract.EXTRA_INITIAL_URI, Uri.parse(previousFolder));
        }
        startActivityForResult(call, intent, "folderPickerResult");
    }

    @ActivityCallback
    private void folderPickerResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null || data.getData() == null) {
            call.resolve();
            return;
        }

        Uri uri = data.getData();
        int flags = data.getFlags() & (Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        if ((flags & Intent.FLAG_GRANT_READ_URI_PERMISSION) == 0 || (flags & Intent.FLAG_GRANT_WRITE_URI_PERMISSION) == 0) {
            call.reject("所选文件夹没有完整的读写权限，请重新选择");
            return;
        }
        try {
            getContext().getContentResolver().takePersistableUriPermission(uri, flags);
        } catch (SecurityException error) {
            call.reject("无法保存所选文件夹的访问权限，请选择其他文件夹", error);
            return;
        }

        DocumentFile directory = DocumentFile.fromTreeUri(getContext(), uri);
        if (directory == null || !directory.exists() || !directory.isDirectory() || !directory.canRead() || !directory.canWrite()) {
            call.reject("所选位置不是可读写的文件夹，请重新选择");
            return;
        }
        getContext().getSharedPreferences(FOLDER_PREFERENCES, 0).edit().putString(LAST_FOLDER_URI, uri.toString()).apply();

        JSObject response = new JSObject();
        response.put("uri", uri.toString());
        response.put("name", directory != null && directory.getName() != null ? directory.getName() : "行记数据");
        call.resolve(response);
    }

    @PluginMethod
    public void setSystemBars(PluginCall call) {
        String colorValue = call.getString("color", "#E7E7E3");
        final int color;
        try {
            color = Color.parseColor(colorValue);
        } catch (IllegalArgumentException error) {
            call.reject("无效的系统栏颜色", error);
            return;
        }
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("应用窗口尚未准备好");
            return;
        }
        activity.runOnUiThread(() -> {
            MainActivity.applySystemBars(activity, color);
            SharedPreferences preferences = activity.getSharedPreferences(MainActivity.SYSTEM_BAR_PREFERENCES, 0);
            preferences.edit()
                .putInt(MainActivity.SYSTEM_BAR_COLOR, color)
                .apply();
            call.resolve();
        });
    }

    @PluginMethod
    public void uploadLibrary(PluginCall call) {
        String folder = call.getString("folder");
        JSObject library = call.getObject("library");
        if (folder == null || library == null) {
            call.reject("No sync folder or library was provided");
            return;
        }

        try {
            // v3 档案（没有计划板）与 v4 档案（带 boards.json）都接受，v4 之外的
            // 更高版本不认，避免误读未来的结构。
            int bundleVersion = library.optInt("version", 0);
            if (!"acta-data-folder-bundle".equals(library.optString("format"))
                || bundleVersion < 3
                || bundleVersion > DATA_FOLDER_VERSION) {
                throw new IllegalStateException("This is not a valid Acta data folder bundle");
            }
            JSONObject files = requireObject(library, "files");
            JSONObject manifest = requireObject(files, DATA_MANIFEST_FILE);
            JSONObject classifications = requireObject(files, CLASSIFICATIONS_FILE);
            int manifestVersion = manifest.optInt("version", 0);
            if (
                !"acta-data-folder".equals(manifest.optString("format")) ||
                manifestVersion < 3 ||
                manifestVersion > DATA_FOLDER_VERSION ||
                !CLASSIFICATIONS_FILE.equals(manifest.optString("classifications")) ||
                !"acta-classifications".equals(classifications.optString("format")) ||
                classifications.optInt("version") != 1 ||
                classifications.optJSONArray("folders") == null
            ) {
                throw new IllegalStateException("This is not a valid Acta data folder structure");
            }

            DocumentFile directory = requireDirectory(folder);
            DocumentFile notesDirectory = getOrCreateDirectory(directory, NOTES_DIRECTORY);
            DocumentFile todosDirectory = getOrCreateDirectory(directory, TODOS_DIRECTORY);
            writeDocument(directory, CLASSIFICATIONS_FILE, "application/json", classifications.toString(2));
            Set<String> noteFiles = writeCollection(notesDirectory, files.optJSONObject(NOTES_DIRECTORY), true);
            Set<String> todoFiles = writeCollection(todosDirectory, files.optJSONObject(TODOS_DIRECTORY), false);
            // 计划板先落盘（v5 每板一个文件进 boards/ 目录；v3/v4 仍是单一
            // boards.json），清单最后写：读的一方不会看到「清单已升格、板还没写」。
            boolean hasBoardsDirectory = files.has(BOARDS_DIRECTORY);
            if (hasBoardsDirectory) {
                DocumentFile boardsDirectory = getOrCreateDirectory(directory, BOARDS_DIRECTORY);
                Set<String> boardFiles = writeBoardCollection(boardsDirectory, files.optJSONObject(BOARDS_DIRECTORY));
                cleanCollection(boardsDirectory, boardFiles);
                DocumentFile legacyBoards = directory.findFile(BOARDS_FILE);
                if (legacyBoards != null && legacyBoards.isFile()) legacyBoards.delete();
            } else {
                JSONObject boards = files.optJSONObject(BOARDS_FILE);
                if (boards != null) writeDocument(directory, BOARDS_FILE, "application/json", boards.toString(2));
            }
            // 历史记录（可选）：bundle 带了才写，缺失不建空文件。
            JSONObject history = files.optJSONObject(HISTORY_FILE);
            if (history != null) writeDocument(directory, HISTORY_FILE, "application/json", history.toString(2));
            writeDocument(directory, DATA_MANIFEST_FILE, "application/json", manifest.toString(2));
            cleanCollection(notesDirectory, noteFiles);
            cleanCollection(todosDirectory, todoFiles);

            DocumentFile legacy = directory.findFile(SYNC_FILE);
            if (legacy != null && legacy.isFile()) legacy.delete();

            JSObject response = new JSObject();
            response.put("path", directory.getUri().toString());
            response.put("syncedAt", manifest.optString("syncedAt", utcTimestamp()));
            call.resolve(response);
        } catch (Exception error) {
            call.reject(error.getMessage(), error);
        }
    }

    private void uploadLibraryLegacy(PluginCall call) {
        String folder = call.getString("folder");
        JSObject library = call.getObject("library");
        if (folder == null || library == null) {
            call.reject("未选择同步文件夹或资料库为空");
            return;
        }

        try {
            DocumentFile directory = requireDirectory(folder);
            DocumentFile file = directory.findFile(SYNC_FILE);
            if (file == null) file = directory.createFile("application/json", SYNC_FILE);
            if (file == null) throw new IllegalStateException("无法创建同步文件");

            SimpleDateFormat timestamp = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US);
            timestamp.setTimeZone(TimeZone.getTimeZone("UTC"));
            String syncedAt = timestamp.format(new Date());
            JSObject payload = new JSObject();
            payload.put("format", "acta-library");
            payload.put("version", 1);
            payload.put("syncedAt", syncedAt);
            payload.put("library", library);

            try (OutputStream output = getContext().getContentResolver().openOutputStream(file.getUri(), "wt")) {
                if (output == null) throw new IllegalStateException("无法写入同步文件");
                output.write(payload.toString(2).getBytes(StandardCharsets.UTF_8));
            }

            JSObject response = new JSObject();
            response.put("path", file.getUri().toString());
            response.put("syncedAt", syncedAt);
            call.resolve(response);
        } catch (Exception error) {
            call.reject(error.getMessage(), error);
        }
    }

    @PluginMethod
    public void downloadLibrary(PluginCall call) {
        String folder = call.getString("folder");
        if (folder == null) {
            call.reject("No sync folder was selected");
            return;
        }

        try {
            DocumentFile directory = requireDirectory(folder);
            DocumentFile manifestFile = directory.findFile(DATA_MANIFEST_FILE);
            if (manifestFile == null || !manifestFile.isFile()) {
                downloadLibraryLegacy(call);
                return;
            }

            JSONObject manifest = readJsonDocument(manifestFile);
            if (!"acta-data-folder".equals(manifest.optString("format"))) {
                throw new IllegalStateException("This is not a valid Acta data folder manifest");
            }
            DocumentFile classificationsFile = requireFile(directory, manifest.optString("classifications", CLASSIFICATIONS_FILE));
            DocumentFile notesDirectory = requireChildDirectory(directory, NOTES_DIRECTORY);
            DocumentFile todosDirectory = requireChildDirectory(directory, TODOS_DIRECTORY);
            JSONObject noteFiles = readNoteFiles(notesDirectory, manifest.optJSONArray("notes"));
            JSONObject todoFiles = readJsonCollection(todosDirectory, manifest.optJSONArray("todos"));
            int manifestVersion = manifest.optInt("version", 2);

            JSONObject files = new JSONObject();
            files.put(DATA_MANIFEST_FILE, manifest);
            files.put(CLASSIFICATIONS_FILE, readJsonDocument(classificationsFile));
            // 计划板：v5 按 manifest.boardFiles 清单从 boards/ 目录逐板读取；
            // v3/v4 仍是单一 boards.json，缺失（v3 档案）时不下发空板，让前端
            // 沿用本机已有的板。
            if (manifestVersion >= DATA_FOLDER_VERSION) {
                JSONObject boardFiles = readBoardCollection(requireChildDirectory(directory, BOARDS_DIRECTORY), manifest.optJSONArray("boardFiles"));
                files.put(BOARDS_DIRECTORY, boardFiles);
            } else {
                DocumentFile boardsFile = directory.findFile(BOARDS_FILE);
                if (boardsFile != null && boardsFile.isFile()) files.put(BOARDS_FILE, readJsonDocument(boardsFile));
            }
            files.put(NOTES_DIRECTORY, noteFiles);
            files.put(TODOS_DIRECTORY, todoFiles);
            // 历史记录（可选）：旧档案没有 history.json 时不注入空文件。
            DocumentFile historyFile = directory.findFile(HISTORY_FILE);
            if (historyFile != null && historyFile.isFile()) files.put(HISTORY_FILE, readJsonDocument(historyFile));
            JSONObject bundle = new JSONObject();
            bundle.put("format", "acta-data-folder-bundle");
            bundle.put("version", manifestVersion >= DATA_FOLDER_VERSION ? DATA_FOLDER_VERSION : (manifestVersion >= 3 ? 3 : 2));
            bundle.put("files", files);

            JSObject response = new JSObject();
            response.put("library", JSObject.fromJSONObject(bundle));
            response.put("syncedAt", manifest.optString("syncedAt"));
            response.put("path", directory.getUri().toString());
            call.resolve(response);
        } catch (Exception error) {
            call.reject(error.getMessage(), error);
        }
    }

    private void downloadLibraryLegacy(PluginCall call) {
        String folder = call.getString("folder");
        if (folder == null) {
            call.reject("未选择同步文件夹");
            return;
        }

        try {
            DocumentFile directory = requireDirectory(folder);
            DocumentFile file = directory.findFile(SYNC_FILE);
            if (file == null) throw new IllegalStateException("所选文件夹中没有 acta-library.json");

            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            try (InputStream input = getContext().getContentResolver().openInputStream(file.getUri())) {
                if (input == null) throw new IllegalStateException("无法读取同步文件");
                byte[] buffer = new byte[8192];
                int count;
                while ((count = input.read(buffer)) != -1) bytes.write(buffer, 0, count);
            }

            JSONObject payload = new JSONObject(bytes.toString(StandardCharsets.UTF_8.name()));
            if (!"acta-library".equals(payload.optString("format")) || !payload.has("library")) {
                throw new IllegalStateException("这不是有效的 Acta 数据文件");
            }

            JSObject response = new JSObject();
            response.put("library", JSObject.fromJSONObject(payload.getJSONObject("library")));
            response.put("syncedAt", payload.optString("syncedAt"));
            response.put("path", file.getUri().toString());
            call.resolve(response);
        } catch (Exception error) {
            call.reject(error.getMessage(), error);
        }
    }

    @PluginMethod
    public void inspectFolder(PluginCall call) {
        String folder = call.getString("folder");
        if (folder == null) {
            call.reject("No sync folder was selected");
            return;
        }
        try {
            DocumentFile directory = requireDirectory(folder);
            JSONArray sample = new JSONArray();
            boolean hasActaData = false;
            boolean empty = true;
            for (DocumentFile child : directory.listFiles()) {
                empty = false;
                String name = child.getName();
                if (DATA_MANIFEST_FILE.equals(name) || SYNC_FILE.equals(name)) hasActaData = true;
                if (name != null && sample.length() < 20) sample.put(name);
            }
            JSObject response = new JSObject();
            response.put("empty", empty);
            response.put("hasActaData", hasActaData);
            response.put("sample", sample);
            call.resolve(response);
        } catch (Exception error) {
            call.reject(error.getMessage(), error);
        }
    }

    @PluginMethod
    public void importNote(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("*/*");
        intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[] {
            "text/markdown", "text/plain", "text/x-markdown", "application/octet-stream"
        });
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        startActivityForResult(call, intent, "noteImportResult");
    }

    @ActivityCallback
    private void noteImportResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null || data.getData() == null) {
            call.resolve();
            return;
        }

        try {
            Uri uri = data.getData();
            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            try (InputStream input = getContext().getContentResolver().openInputStream(uri)) {
                if (input == null) throw new IllegalStateException("无法读取笔记文件");
                byte[] buffer = new byte[8192];
                int count;
                while ((count = input.read(buffer)) != -1) {
                    if (bytes.size() + count > MAX_NOTE_BYTES) throw new IllegalStateException("文件不能超过 5 MB");
                    bytes.write(buffer, 0, count);
                }
            }
            DocumentFile picked = DocumentFile.fromSingleUri(getContext(), uri);
            JSObject response = new JSObject();
            response.put("content", bytes.toString(StandardCharsets.UTF_8.name()));
            response.put("fileName", picked != null && picked.getName() != null ? picked.getName() : "Imported note.md");
            response.put("path", uri.toString());
            call.resolve(response);
        } catch (Exception error) {
            call.reject(error.getMessage(), error);
        }
    }

    @PluginMethod
    public void exportNote(PluginCall call) {
        String fileName = call.getString("fileName", "Acta note.md");
        String content = call.getString("content");
        if (content == null) {
            call.reject("笔记内容为空");
            return;
        }
        byte[] contentBytes = content.getBytes(StandardCharsets.UTF_8);
        if (contentBytes.length > MAX_NOTE_BYTES) {
            call.reject("文件不能超过 5 MB");
            return;
        }
        String safeName = fileName.replaceAll("[\\\\/:*?\"<>|]", "-");
        // 子任务导出走同一入口：.txt 保留纯文本类型，其余回落为 .md。
        String lowerName = safeName.toLowerCase(Locale.US);
        boolean isPlainText = lowerName.endsWith(".txt");
        if (!isPlainText && !lowerName.endsWith(".md")) safeName += ".md";

        // 正文同样是大体积调用参数：摘除后落盘暂存，避免进入 saved state。
        JSObject data = call.getData();
        if (data != null) data.remove("content");
        try {
            stageTextExport(call, contentBytes, isPlainText ? ".txt" : ".md");
        } catch (Exception error) {
            call.reject(error.getMessage() != null ? error.getMessage() : "无法写入导出文件", error);
            return;
        }

        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(isPlainText ? "text/plain" : "text/markdown");
        intent.putExtra(Intent.EXTRA_TITLE, safeName);
        intent.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        try {
            startActivityForResult(call, intent, "noteExportResult");
        } catch (RuntimeException error) {
            discardStagedExport(call);
            call.reject("无法打开系统保存对话框", error);
        }
    }

    @ActivityCallback
    private void noteExportResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        File staged = stagedExports.remove(call.getCallbackId());
        if (staged == null) {
            // 暂存文件随旧进程/旧桥消失（例如选择器打开期间被系统回收）：温和结束。
            call.resolve();
            return;
        }
        Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null || data.getData() == null) {
            deleteQuietly(staged);
            call.resolve();
            return;
        }
        finishStagedExport(call, staged, data.getData(), call.getString("fileName"));
    }

    @PluginMethod
    public void exportAsset(PluginCall call) {
        String fileName = call.getString("fileName", "Acta note");
        String mimeType = call.getString("mimeType", "");
        String dataUrl = call.getString("dataUrl");
        String extension;
        // 与 Tauri 的导出桥保持一致：计划板文件（.actaplan）与笔记的
        // Markdown / 纯文本也走这条通道，不再只放行 PDF 与图片。
        if ("application/pdf".equals(mimeType)) extension = ".pdf";
        else if ("image/png".equals(mimeType)) extension = ".png";
        else if ("image/jpeg".equals(mimeType)) extension = ".jpg";
        else if ("application/json".equals(mimeType)) extension = ".actaplan";
        else if ("text/markdown".equals(mimeType)) extension = ".md";
        else if ("text/plain".equals(mimeType)) extension = ".txt";
        else {
            call.reject("不支持该导出格式");
            return;
        }
        String prefix = "data:" + mimeType + ";base64,";
        if (dataUrl == null || !dataUrl.startsWith(prefix) || dataUrl.length() > (MAX_EXPORT_ASSET_BYTES * 4L / 3L) + prefix.length() + 8L) {
            call.reject("导出文件数据无效或超过 64 MB");
            return;
        }
        String safeName = fileName.replaceAll("[\\\\/:*?\"<>|]", "-").replaceAll("\\.[^.]+$", "");
        if (safeName.trim().isEmpty()) safeName = "Acta note";
        safeName += extension;

        // 关键：dataUrl 在拉起系统保存对话框之前从 PluginCall 中摘除并
        // 流式解码到 cacheDir 临时文件——选择器打开时 Activity 进入 onStop，
        // Capacitor 会把待决调用参数写入 savedInstanceState（同一份 JSON
        // 写两份）经 Binder 回传，大文件会超限导致进程在后台闪退。
        try {
            stageDataUrlExport(call, dataUrl, prefix, extension);
        } catch (Exception error) {
            call.reject(error.getMessage() != null ? error.getMessage() : "导出文件数据无效", error);
            return;
        }

        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(mimeType);
        intent.putExtra(Intent.EXTRA_TITLE, safeName);
        intent.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        try {
            startActivityForResult(call, intent, "assetExportResult");
        } catch (RuntimeException error) {
            discardStagedExport(call);
            call.reject("无法打开系统保存对话框", error);
        }
    }

    @ActivityCallback
    private void assetExportResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        File staged = stagedExports.remove(call.getCallbackId());
        if (staged == null) {
            // 暂存文件随旧进程/旧桥消失（例如选择器打开期间被系统回收）：温和结束。
            call.resolve();
            return;
        }
        Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null || data.getData() == null) {
            deleteQuietly(staged);
            call.resolve();
            return;
        }
        finishStagedExport(call, staged, data.getData(), call.getString("fileName"));
    }

    private File newStagedExportFile(String extension) throws IOException {
        File directory = getContext().getCacheDir();
        if (directory == null) throw new IOException("无法创建导出缓存文件");
        return File.createTempFile("acta-export-", extension, directory);
    }

    private void stageTextExport(PluginCall call, byte[] bytes, String extension) throws IOException {
        File staged = newStagedExportFile(extension);
        boolean ready = false;
        try {
            try (FileOutputStream output = new FileOutputStream(staged)) {
                output.write(bytes);
            }
            stagedExports.put(call.getCallbackId(), staged);
            ready = true;
        } finally {
            if (!ready) deleteQuietly(staged);
        }
    }

    private void stageDataUrlExport(PluginCall call, String dataUrl, String prefix, String extension) throws IOException {
        // 先把大字段从调用参数里摘掉：无论后续解码成功与否，PluginCall
        // 的 JSON 里都不再包含 dataUrl。
        JSObject data = call.getData();
        if (data != null) data.remove("dataUrl");
        File staged = newStagedExportFile(extension);
        boolean ready = false;
        try {
            long written = 0;
            try (FileOutputStream output = new FileOutputStream(staged)) {
                int offset = prefix.length();
                int end = dataUrl.length();
                // 分块解码并写盘：避免一次性分配整份 PDF 大小的 byte[]
                while (offset < end) {
                    int chunk = Math.min(EXPORT_BASE64_CHUNK_CHARS, end - offset);
                    if (chunk % 4 != 0) throw new IllegalStateException("导出文件数据无效");
                    byte[] decoded = Base64.decode(dataUrl.substring(offset, offset + chunk), Base64.DEFAULT);
                    output.write(decoded);
                    written += decoded.length;
                    if (written > MAX_EXPORT_ASSET_BYTES) throw new IllegalStateException("导出文件数据无效或超过 64 MB");
                    offset += chunk;
                }
            }
            if (written == 0) throw new IllegalStateException("导出文件数据无效");
            stagedExports.put(call.getCallbackId(), staged);
            ready = true;
        } finally {
            if (!ready) deleteQuietly(staged);
        }
    }

    // 选择器返回后把暂存文件流式写入目标 URI：放到后台线程，避免在主线程
    // 解码 / 写大文件造成 ANR，也避免整块 byte[] 常驻内存触发 OOM。
    private void finishStagedExport(PluginCall call, File staged, Uri uri, String fallbackName) {
        Context context = getContext();
        Handler mainHandler = new Handler(Looper.getMainLooper());
        new Thread(() -> {
            try {
                try (
                    InputStream input = new FileInputStream(staged);
                    OutputStream output = context.getContentResolver().openOutputStream(uri, "wt")
                ) {
                    if (output == null) throw new IllegalStateException("无法写入导出文件");
                    byte[] buffer = new byte[EXPORT_COPY_BUFFER_BYTES];
                    int count;
                    while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
                }
                DocumentFile exported = DocumentFile.fromSingleUri(context, uri);
                JSObject response = new JSObject();
                response.put("fileName", exported != null && exported.getName() != null ? exported.getName() : fallbackName);
                response.put("path", uri.toString());
                mainHandler.post(() -> call.resolve(response));
            } catch (Exception error) {
                String message = error.getMessage() != null ? error.getMessage() : "无法写入导出文件";
                mainHandler.post(() -> call.reject(message, error));
            } finally {
                deleteQuietly(staged);
            }
        }, "acta-export-write").start();
    }

    private void discardStagedExport(PluginCall call) {
        deleteQuietly(stagedExports.remove(call.getCallbackId()));
    }

    private void deleteQuietly(File file) {
        if (file != null && file.exists()) file.delete();
    }

    private JSONObject requireObject(JSONObject parent, String name) {
        JSONObject value = parent.optJSONObject(name);
        if (value == null) throw new IllegalStateException("Missing data folder object: " + name);
        return value;
    }

    private String utcTimestamp() {
        SimpleDateFormat timestamp = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US);
        timestamp.setTimeZone(TimeZone.getTimeZone("UTC"));
        return timestamp.format(new Date());
    }

    private DocumentFile getOrCreateDirectory(DocumentFile parent, String name) {
        DocumentFile directory = parent.findFile(name);
        if (directory == null) directory = parent.createDirectory(name);
        if (directory == null || !directory.isDirectory()) {
            throw new IllegalStateException("Cannot create data folder directory: " + name);
        }
        return directory;
    }

    private DocumentFile requireChildDirectory(DocumentFile parent, String name) {
        DocumentFile directory = parent.findFile(name);
        if (directory == null || !directory.isDirectory()) {
            throw new IllegalStateException("Missing data folder directory: " + name);
        }
        return directory;
    }

    private DocumentFile requireFile(DocumentFile parent, String name) {
        if (!CLASSIFICATIONS_FILE.equals(name)) throw new IllegalStateException("Invalid classifications file name");
        DocumentFile file = parent.findFile(name);
        if (file == null || !file.isFile()) throw new IllegalStateException("Missing data folder file: " + name);
        return file;
    }

    private boolean isGeneratedItemFileName(String name) {
        return name != null && name.matches("(?i)^item-[a-f0-9]+\\.(json|md)$");
    }

    private boolean isGeneratedBoardFileName(String name) {
        return name != null && name.matches("(?i)^board-[A-Za-z0-9-]+\\.json$");
    }

    private boolean isSafeItemFileName(String name, boolean allowMarkdown) {
        return isGeneratedItemFileName(name) && (allowMarkdown || name.toLowerCase(Locale.US).endsWith(".json"));
    }

    private void writeDocument(DocumentFile directory, String name, String mimeType, String content) throws Exception {
        DocumentFile file = directory.findFile(name);
        if (file == null) file = directory.createFile(mimeType, name);
        if (file == null || !file.isFile()) throw new IllegalStateException("Cannot create data folder file: " + name);
        try (OutputStream output = getContext().getContentResolver().openOutputStream(file.getUri(), "wt")) {
            if (output == null) throw new IllegalStateException("Cannot write data folder file: " + name);
            output.write(content.getBytes(StandardCharsets.UTF_8));
        }
    }

    private Set<String> writeCollection(DocumentFile directory, JSONObject files, boolean allowMarkdown) throws Exception {
        JSONObject collection = files == null ? new JSONObject() : files;
        Set<String> expectedFiles = new HashSet<>();
        Iterator<String> names = collection.keys();
        while (names.hasNext()) {
            String name = names.next();
            if (!isSafeItemFileName(name, allowMarkdown)) throw new IllegalStateException("Invalid item file name: " + name);
            Object value = collection.get(name);
            String content;
            if (value instanceof String) content = (String) value;
            else if (value instanceof JSONObject) content = ((JSONObject) value).toString(2);
            else if (value instanceof JSONArray) content = ((JSONArray) value).toString(2);
            else throw new IllegalStateException("Invalid data folder file contents: " + name);
            String mimeType = name.toLowerCase(Locale.US).endsWith(".md") ? "text/markdown" : "application/json";
            writeDocument(directory, name, mimeType, content);
            expectedFiles.add(name);
        }
        return expectedFiles;
    }

    // 计划板集合：boards/ 目录下每板一个 board-<id>.json，与条目文件同一
    // 写入路径，仅文件名校验不同。
    private Set<String> writeBoardCollection(DocumentFile directory, JSONObject files) throws Exception {
        JSONObject collection = files == null ? new JSONObject() : files;
        Set<String> expectedFiles = new HashSet<>();
        Iterator<String> names = collection.keys();
        while (names.hasNext()) {
            String name = names.next();
            if (!isGeneratedBoardFileName(name)) throw new IllegalStateException("Invalid board file name: " + name);
            Object value = collection.get(name);
            if (!(value instanceof JSONObject)) throw new IllegalStateException("Invalid data folder file contents: " + name);
            writeDocument(directory, name, "application/json", ((JSONObject) value).toString(2));
            expectedFiles.add(name);
        }
        return expectedFiles;
    }

    private void cleanCollection(DocumentFile directory, Set<String> expectedFiles) {
        for (DocumentFile existing : directory.listFiles()) {
            String name = existing.getName();
            if (existing.isFile() && (isGeneratedItemFileName(name) || isGeneratedBoardFileName(name)) && !expectedFiles.contains(name)) existing.delete();
        }
    }

    private String readDocument(DocumentFile file) throws Exception {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try (InputStream input = getContext().getContentResolver().openInputStream(file.getUri())) {
            if (input == null) throw new IllegalStateException("Cannot read data folder file: " + file.getName());
            byte[] buffer = new byte[8192];
            int count;
            while ((count = input.read(buffer)) != -1) {
                if (bytes.size() + count > MAX_SYNC_FILE_BYTES) throw new IllegalStateException("A data folder file exceeds 32 MB");
                bytes.write(buffer, 0, count);
            }
        }
        return bytes.toString(StandardCharsets.UTF_8.name());
    }

    private JSONObject readJsonDocument(DocumentFile file) throws Exception {
        return new JSONObject(readDocument(file));
    }

    private JSONObject readNoteFiles(DocumentFile directory, JSONArray entries) throws Exception {
        JSONObject files = new JSONObject();
        JSONArray collection = entries == null ? new JSONArray() : entries;
        for (int index = 0; index < collection.length(); index++) {
            JSONObject entry = collection.getJSONObject(index);
            if (entry.has("config") && entry.has("markdown")) {
                String configName = entry.getString("config");
                String markdownName = entry.getString("markdown");
                if (!isSafeItemFileName(configName, false) || !isSafeItemFileName(markdownName, true) || !markdownName.toLowerCase(Locale.US).endsWith(".md")) {
                    throw new IllegalStateException("Invalid note file name");
                }
                files.put(configName, readJsonDocument(requireItemFile(directory, configName)));
                files.put(markdownName, readDocument(requireItemFile(directory, markdownName)));
            } else {
                String name = entry.getString("file");
                if (!isSafeItemFileName(name, false)) throw new IllegalStateException("Invalid note file name");
                files.put(name, readJsonDocument(requireItemFile(directory, name)));
            }
        }
        return files;
    }

    private JSONObject readJsonCollection(DocumentFile directory, JSONArray entries) throws Exception {
        JSONObject files = new JSONObject();
        JSONArray collection = entries == null ? new JSONArray() : entries;
        for (int index = 0; index < collection.length(); index++) {
            String name = collection.getJSONObject(index).getString("file");
            if (!isSafeItemFileName(name, false)) throw new IllegalStateException("Invalid item file name: " + name);
            files.put(name, readJsonDocument(requireItemFile(directory, name)));
        }
        return files;
    }

    // 计划板集合读取：按 manifest.boardFiles 清单逐板读取 boards/ 目录文件。
    private JSONObject readBoardCollection(DocumentFile directory, JSONArray entries) throws Exception {
        JSONObject files = new JSONObject();
        JSONArray collection = entries == null ? new JSONArray() : entries;
        for (int index = 0; index < collection.length(); index++) {
            String name = collection.getJSONObject(index).getString("file");
            if (!isGeneratedBoardFileName(name)) throw new IllegalStateException("Invalid board file name: " + name);
            files.put(name, readJsonDocument(requireItemFile(directory, name)));
        }
        return files;
    }

    private DocumentFile requireItemFile(DocumentFile directory, String name) {
        DocumentFile file = directory.findFile(name);
        if (file == null || !file.isFile()) throw new IllegalStateException("Missing data folder item: " + name);
        return file;
    }

    private DocumentFile requireDirectory(String folder) {
        DocumentFile directory = DocumentFile.fromTreeUri(getContext(), Uri.parse(folder));
        if (directory == null || !directory.exists() || !directory.isDirectory()) {
            throw new IllegalStateException("同步文件夹不可用，请重新选择");
        }
        return directory;
    }
}
