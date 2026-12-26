package com.mws.acta;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.wifi.WifiInfo;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.provider.Settings;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Date;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.SynchronousQueue;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Acta 局域网同步（协议 v2，Android 原生实现）。
 *
 * 与桌面端 lan_sync.rs 保持同一协议：UDP 广播发现（端口 44117）+ 线程内
 * 极简 HTTP 传输（随机端口）；发现与传输均要求本次服务会话随机生成的
 * session 令牌。推送走两段式确认——先发写入计划、接收端确认后再传数据；
 * 开启「信任此局域网」的设备自动确认。数据读取按需进行：HTTP 服务收到
 * bundle 请求后通过 lanFetch 事件请求数据包打包最新内容。
 *
 * 身份（设备名 / 图标 / 服务端口）与桌面端一致：名称与图标可运行中热更新，
 * 端口在启动时绑定。GET /info 的响应字段必须与桌面端 lan_sync.rs 完全一致：
 * 桌面端用 `app` 字段校验对端身份，缺一不可。
 */
@CapacitorPlugin(name = "ActaLan")
public class ActaLanPlugin extends Plugin {

    private static final int LAN_PROTOCOL = 2;
    private static final int LAN_DISCOVERY_PORT = 44117;
    private static final String LAN_DISCOVERY_MAGIC = "ACTA-LAN-V2 DISCOVER";
    private static final int LAN_HEADER_LIMIT = 16 * 1024;
    // 设备 Wi-Fi 休眠唤醒可能使首次 TCP 连接耗时明显变长，预留足够余量。
    private static final int LAN_CONNECT_TIMEOUT_MS = 10000;
    private static final int LAN_BODY_LIMIT = 256 * 1024 * 1024;
    private static final long LAN_DECIDE_WAIT_MS = 150000L;
    private static final long LAN_APPLY_WAIT_MS = 240000L;
    private static final long LAN_FETCH_WAIT_MS = 60000L;
    private static final int LAN_BACKUP_KEEP = 10;
    private static final int DAILY_BACKUP_KEEP = 7;
    // Capacitor 桥单次传递超大 JSON 会显著卡顿甚至失败：跨桥数据一律分块。
    private static final int LAN_BRIDGE_INLINE_LIMIT = 1500000;
    private static final int LAN_BRIDGE_CHUNK_CHARS = 400000;
    private static final String DATA_MANIFEST_FILE = "acta-manifest.json";
    private static final String CLASSIFICATIONS_FILE = "classifications.json";

    private LanService service;

    /** 分块上传的组装缓冲：handle → 状态。 */
    private final Map<String, ChunkBuffer> chunkBuffers = new LinkedHashMap<>();

    private static class ChunkBuffer {
        final long size;
        final StringBuilder text = new StringBuilder();
        final long createdAt = System.currentTimeMillis();
        // 分块上传的元数据（推送目标等），组装完成后使用。
        JSONObject meta = new JSONObject();

        ChunkBuffer(long size) {
            this.size = size;
        }
    }

    private ChunkBuffer takeBuffer(String handle) {
        synchronized (chunkBuffers) {
            ChunkBuffer buffer = chunkBuffers.remove(handle);
            if (buffer == null) pruneBuffers();
            return buffer;
        }
    }

    private ChunkBuffer peekBuffer(String handle) {
        synchronized (chunkBuffers) {
            ChunkBuffer buffer = chunkBuffers.get(handle);
            if (buffer == null) pruneBuffers();
            return buffer;
        }
    }

    private void pruneBuffers() {
        long now = System.currentTimeMillis();
        Iterator<Map.Entry<String, ChunkBuffer>> iterator = chunkBuffers.entrySet().iterator();
        while (iterator.hasNext()) {
            if (now - iterator.next().getValue().createdAt > 600000L) iterator.remove();
        }
    }

    private interface EventSink {
        void accept(String event, JSONObject payload);
    }

    /** 第一阶段写入计划：等待用户在界面中确认（信任网络时跳过）。 */
    private static class IncomingPlan {
        final JSONObject plan;
        final SynchronousQueue<Boolean> ack = new SynchronousQueue<>();

        IncomingPlan(JSONObject plan) {
            this.plan = plan;
        }
    }

    /** 第二阶段：数据已到位，等待前端备份并写入完成。 */
    private static class PendingApply {
        final String token;
        final JSONObject plan;
        byte[] bundle;
        String bundleText;
        final SynchronousQueue<Boolean> applied = new SynchronousQueue<>();

        PendingApply(String token, JSONObject plan, byte[] bundle) {
            this.token = token;
            this.plan = plan;
            this.bundle = bundle;
        }
    }

    /** 按需读取档案的挂起请求。 */
    private static class FetchRequest {
        final String profileId;
        final SynchronousQueue<JSONObject> response = new SynchronousQueue<>();

        FetchRequest(String profileId) {
            this.profileId = profileId;
        }
    }

    private class LanService {
        final String session = randomToken();
        final int httpPort;
        final boolean discoveryBound;
        // 显示名与图标可在运行中热更新（updateMeta），发现广播、/info 与
        // 状态读取直接取当前值；清空名称时回落到系统设备名。
        final String defaultDevice;
        volatile String device;
        volatile String icon = "";
        final String platform = "android";
        final EventSink sink;
        final Context appContext;
        final AtomicBoolean stop = new AtomicBoolean(false);
        volatile boolean trusted = false;
        volatile JSONArray profiles = new JSONArray();
        ServerSocket listener;
        DatagramSocket udpSocket;
        WifiManager.MulticastLock multicastLock;
        IncomingPlan incoming;
        PendingApply pendingApply;
        final Map<String, FetchRequest> fetches = new LinkedHashMap<>();

        LanService(Context context, EventSink sink, JSONArray profiles, boolean trusted, JSONObject identity) throws Exception {
            this.appContext = context.getApplicationContext();
            this.sink = sink;
            this.defaultDevice = deviceName(this.appContext);
            this.device = identityName(identity, this.defaultDevice);
            this.icon = sanitizeIcon(identity == null ? "" : identity.optString("icon", ""));
            this.profiles = profiles == null ? new JSONArray() : profiles;
            this.trusted = trusted;
            // 自定义端口与桌面端一致：仅接受 1024 以上，其余回落到系统分配。
            int requestedPort = identity == null ? 0 : identity.optInt("port", 0);
            this.listener = new ServerSocket(requestedPort >= 1024 && requestedPort <= 65535 ? requestedPort : 0);
            this.httpPort = listener.getLocalPort();
            DatagramSocket udp = null;
            try {
                udp = new DatagramSocket(null);
                udp.bind(new java.net.InetSocketAddress(LAN_DISCOVERY_PORT));
            } catch (Exception error) {
                // 端口被占用（同机多实例）：服务仍可用，只是不能被动被发现。
                if (udp != null) udp.close();
                udp = null;
            }
            this.discoveryBound = udp != null;
            this.udpSocket = udp;
            if (udp != null) {
                // 回应也要从 Wi-Fi / 以太网发出：未绑定的 socket 走系统
                // 默认网络，移动数据优先时会把回应从蜂窝网络发丢。
                Network lan = lanNetwork(this.appContext);
                if (lan != null) {
                    try {
                        lan.bindSocket(udp);
                    } catch (Exception ignored) {
                    }
                }
            }
            try {
                WifiManager wifi = (WifiManager) this.appContext.getSystemService(Context.WIFI_SERVICE);
                if (wifi != null) {
                    multicastLock = wifi.createMulticastLock("acta-lan");
                    multicastLock.setReferenceCounted(false);
                    multicastLock.acquire();
                }
            } catch (Exception ignored) {
                // 无 Wi-Fi 服务或权限受限时静默降级。
            }
        }

        void start() {
            if (discoveryBound) {
                Thread udpThread = new Thread(this::runDiscoveryResponder, "acta-lan-udp");
                udpThread.setDaemon(true);
                udpThread.start();
            }
            Thread httpThread = new Thread(this::runHttpServer, "acta-lan-http");
            httpThread.setDaemon(true);
            httpThread.start();
        }

        void shutdown() {
            stop.set(true);
            try {
                if (listener != null) listener.close();
            } catch (Exception ignored) {
            }
            try {
                if (udpSocket != null) udpSocket.close();
            } catch (Exception ignored) {
            }
            if (multicastLock != null) {
                try {
                    multicastLock.release();
                } catch (Exception ignored) {
                }
            }
            synchronized (this) {
                if (incoming != null) incoming.ack.offer(Boolean.FALSE);
                if (pendingApply != null) pendingApply.applied.offer(Boolean.FALSE);
                incoming = null;
                pendingApply = null;
                fetches.clear();
            }
        }

        synchronized void updateMeta(JSONArray nextProfiles, boolean nextTrusted, JSONObject identity) {
            if (nextProfiles != null) profiles = nextProfiles;
            trusted = nextTrusted;
            if (identity != null) {
                device = identityName(identity, defaultDevice);
                icon = sanitizeIcon(identity.optString("icon", ""));
            }
        }

        private void runDiscoveryResponder() {
            byte[] buffer = new byte[4096];
            while (!stop.get()) {
                DatagramPacket packet = new DatagramPacket(buffer, buffer.length);
                try {
                    udpSocket.receive(packet);
                } catch (SocketTimeoutException ignored) {
                    continue;
                } catch (Exception error) {
                    break;
                }
                try {
                    String request = new String(packet.getData(), 0, packet.getLength(), StandardCharsets.UTF_8).trim();
                    if (!request.startsWith(LAN_DISCOVERY_MAGIC)) continue;
                    String token = request.substring(LAN_DISCOVERY_MAGIC.length()).trim();
                    if (token.isEmpty() || token.length() > 64 || token.matches(".*\\s.*")) continue;
                    JSONObject response = new JSONObject();
                    response.put("app", "acta");
                    response.put("protocol", LAN_PROTOCOL);
                    response.put("token", token);
                    response.put("session", session);
                    response.put("name", device);
                    response.put("icon", icon);
                    response.put("platform", platform);
                    response.put("port", httpPort);
                    response.put("trusted", trusted);
                    response.put("profiles", profiles);
                    byte[] payload = response.toString().getBytes(StandardCharsets.UTF_8);
                    udpSocket.send(new DatagramPacket(payload, payload.length, packet.getAddress(), packet.getPort()));
                } catch (Exception ignored) {
                    // 单个请求失败不影响服务。
                }
            }
        }

        private void runHttpServer() {
            while (!stop.get()) {
                final Socket socket;
                try {
                    socket = listener.accept();
                } catch (SocketTimeoutException ignored) {
                    continue;
                } catch (Exception error) {
                    break;
                }
                Thread connection = new Thread(() -> handleConnection(socket), "acta-lan-conn");
                connection.setDaemon(true);
                connection.start();
            }
        }

        synchronized String acceptPlan(JSONObject plan) {
            // 旧的待写入计划会被新的替代，避免发送方中断后残留阻塞后续传输。
            if (pendingApply != null) pendingApply.applied.offer(Boolean.FALSE);
            String token = randomToken();
            pendingApply = new PendingApply(token, plan, null);
            return token;
        }
    }

    private String deviceName(Context context) {
        try {
            String name = Settings.Global.getString(context.getContentResolver(), "device_name");
            if (name != null && !name.trim().isEmpty()) return name.trim();
        } catch (Exception ignored) {
        }
        String model = Build.MODEL == null ? "" : Build.MODEL.trim();
        return model.isEmpty() ? "Acta" : model;
    }

    private static String randomToken() {
        return UUID.randomUUID().toString().replace("-", "");
    }

    // 身份名称留空表示沿用系统设备名（与桌面端「留空使用主机名」一致）。
    private static String identityName(JSONObject identity, String fallback) {
        String name = identity == null ? "" : identity.optString("name", "").trim();
        return name.isEmpty() ? fallback : name;
    }

    // 图标是展示用的短 emoji：按码点截断到 8 个，避免把代理对切坏。
    private static String sanitizeIcon(String raw) {
        String trimmed = raw == null ? "" : raw.trim();
        if (trimmed.isEmpty()) return "";
        int chars = Math.min(trimmed.codePointCount(0, trimmed.length()), 8);
        return trimmed.substring(0, trimmed.offsetByCodePoints(0, chars));
    }

    private static JSObject metaJson(LanService current) {
        return metaJson(current, null);
    }

    private static JSObject metaJson(LanService current, Context context) {
        JSObject meta = new JSObject();
        // /info 与桌面端 lan_sync.rs 使用同一组字段：app 是对方校验身份的
        // 依据，name/icon 用于对端雷达与同步对话框展示。
        meta.put("app", "acta");
        meta.put("protocol", LAN_PROTOCOL);
        meta.put("name", current == null ? "Acta" : current.device);
        meta.put("icon", current == null ? "" : current.icon);
        meta.put("running", current != null);
        meta.put("discoverable", current != null && current.discoveryBound);
        meta.put("port", current == null ? 0 : current.httpPort);
        meta.put("session", current == null ? "" : current.session);
        meta.put("device", current == null ? "Acta" : current.device);
        meta.put("platform", current == null ? "android" : current.platform);
        meta.put("trusted", current != null && current.trusted);
        meta.put("profiles", current == null ? new JSONArray() : current.profiles);
        // 本机局域网信息（网络名 / 类型 / 本机 IP）：仅展示用。
        try {
            if (context != null) {
                JSObject network = lanNetworkInfo(context);
                meta.put("networkType", network.getString("networkType"));
                meta.put("networkSsid", network.getString("networkSsid"));
                meta.put("localAddresses", network.getJSONArray("localAddresses"));
            } else {
                meta.put("networkType", "");
                meta.put("networkSsid", "");
                meta.put("localAddresses", new JSONArray());
            }
        } catch (Exception ignored) {
        }
        return meta;
    }

    private synchronized LanService currentService() {
        return service;
    }

    // 找到承载局域网的网络（Wi-Fi / 以太网）。优先当前网络；若当前网络是
    // 移动数据或 VPN，则从全部网络中挑一个可用的 Wi-Fi / 以太网。
    private static Network lanNetwork(Context context) {
        try {
            ConnectivityManager manager = (ConnectivityManager) context.getSystemService(Context.CONNECTIVITY_SERVICE);
            if (manager == null) return null;
            Network active = manager.getActiveNetwork();
            if (isLanTransport(manager, active)) return active;
            for (Network network : manager.getAllNetworks()) {
                if (isLanTransport(manager, network)) return network;
            }
        } catch (Exception ignored) {
            // 权限或系统限制：退回系统默认路由。
        }
        return null;
    }

    private static boolean isLanTransport(ConnectivityManager manager, Network network) {
        if (network == null) return false;
        NetworkCapabilities capabilities = manager.getNetworkCapabilities(network);
        return capabilities != null
            && (capabilities.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)
                || capabilities.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET));
    }

    // —— 本机局域网信息（状态页展示用）——
    // networkType：wifi / ethernet / other；SSID 与本机 IP 列表尽力收集，
    // 权限不足或取不到时留空——这些只是展示信息，不参与协议。
    static JSObject lanNetworkInfo(Context context) {
        JSObject info = new JSObject();
        info.put("networkType", "");
        info.put("networkSsid", "");
        info.put("localAddresses", new JSONArray());
        try {
            ConnectivityManager manager = (ConnectivityManager) context.getSystemService(Context.CONNECTIVITY_SERVICE);
            Network lan = lanNetwork(context);
            NetworkCapabilities capabilities = manager == null ? null : manager.getNetworkCapabilities(lan);
            if (capabilities != null && capabilities.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)) {
                info.put("networkType", "ethernet");
            } else if (capabilities != null && capabilities.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) {
                info.put("networkType", "wifi");
                // Android 9+：SSID 需要 ACCESS_FINE_LOCATION 且定位服务开启；
                // 拿不到就留空，界面退化为只显示类型。
                WifiManager wifi = (WifiManager) context.getApplicationContext().getSystemService(Context.WIFI_SERVICE);
                if (wifi != null) {
                    WifiInfo wifiInfo = wifi.getConnectionInfo();
                    String rawSsid = wifiInfo == null ? "" : wifiInfo.getSSID();
                    if (rawSsid != null && rawSsid.startsWith("\"") && rawSsid.endsWith("\"") && rawSsid.length() > 2) {
                        rawSsid = rawSsid.substring(1, rawSsid.length() - 1);
                    }
                    if (rawSsid != null && !rawSsid.isEmpty() && !"<unknown ssid>".equals(rawSsid)) {
                        info.put("networkSsid", rawSsid);
                    }
                }
            }
            JSONArray addresses = new JSONArray();
            for (NetworkInterface networkInterface : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!networkInterface.isUp() || networkInterface.isLoopback()) continue;
                for (InterfaceAddress address : networkInterface.getInterfaceAddresses()) {
                    InetAddress inet = address.getAddress();
                    if (inet.isLoopbackAddress() || inet.isLinkLocalAddress()) continue;
                    addresses.put(inet.getHostAddress());
                }
            }
            info.put("localAddresses", addresses);
        } catch (Exception ignored) {
        }
        return info;
    }

    private void bindToLanNetwork(DatagramSocket socket) {
        try {
            Network lan = lanNetwork(getContext());
            if (lan != null) lan.bindSocket(socket);
        } catch (Exception ignored) {
            // 绑定失败时退回系统默认路由。
        }
    }

    // 局域网内的 HTTP 客户端同样显式走局域网网络，避免移动数据优先时
    // 连向 192.168.x.x 的请求从蜂窝网络发出而失败。
    private HttpURLConnection openLanConnection(String url) throws Exception {
        URL target = new URL(url);
        Network lan = lanNetwork(getContext());
        return (HttpURLConnection) (lan != null ? lan.openConnection(target) : target.openConnection());
    }

    private void startOrUpdate(PluginCall call, boolean start) {
        JSONArray profiles = call.getArray("profiles");
        boolean trusted = Boolean.TRUE.equals(call.getBoolean("trusted"));
        JSONObject identity = call.getObject("identity");
        synchronized (this) {
            LanService current = service;
            if (current != null) {
                current.updateMeta(profiles, trusted, identity);
                call.resolve(metaJson(current));
                return;
            }
            if (!start) {
                call.resolve(metaJson(null));
                return;
            }
            try {
                service = new LanService(getContext().getApplicationContext(), (event, payload) -> {
                    try {
                        notifyListeners(event, JSObject.fromJSONObject(payload));
                    } catch (Exception ignored) {
                    }
                }, profiles, trusted, identity);
            } catch (Exception error) {
                service = null;
                call.reject("无法启动局域网同步服务：" + error.getMessage());
                return;
            }
            service.start();
            call.resolve(metaJson(service));
        }
    }

    @PluginMethod
    public void startService(PluginCall call) {
        startOrUpdate(call, true);
    }

    @PluginMethod
    public void updateMeta(PluginCall call) {
        startOrUpdate(call, false);
    }

    @PluginMethod
    public void stopService(PluginCall call) {
        synchronized (this) {
            if (service != null) {
                service.shutdown();
                service = null;
            }
        }
        call.resolve();
    }

    @PluginMethod
    public void serviceStatus(PluginCall call) {
        synchronized (this) {
            call.resolve(metaJson(service, getContext()));
        }
    }

    @PluginMethod
    public void discover(final PluginCall call) {
        final String ownSession;
        synchronized (this) {
            ownSession = service == null ? "" : service.session;
        }
        final int timeout = Math.max(400, Math.min(5000, call.getInt("timeoutMs", 1800)));
        Thread worker = new Thread(() -> {
            Map<String, JSONObject> peers = new LinkedHashMap<>();
            DatagramSocket socket = null;
            try {
                socket = new DatagramSocket();
                socket.setBroadcast(true);
                socket.setSoTimeout(200);
                // 手机可能同时连着「无互联网的 Wi-Fi」与移动数据，此时系统
                // 默认网络是移动数据：不显式绑定 Wi-Fi，广播会从错误网卡发出。
                bindToLanNetwork(socket);
                String token = randomToken();
                byte[] message = (LAN_DISCOVERY_MAGIC + " " + token).getBytes(StandardCharsets.UTF_8);
                List<InetAddress> targets = new ArrayList<>();
                try {
                    targets.add(InetAddress.getByName("255.255.255.255"));
                } catch (Exception ignored) {
                }
                try {
                    for (NetworkInterface networkInterface : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                        for (InterfaceAddress address : networkInterface.getInterfaceAddresses()) {
                            InetAddress broadcast = address.getBroadcast();
                            if (broadcast != null && !targets.contains(broadcast)) targets.add(broadcast);
                        }
                    }
                } catch (Exception ignored) {
                }
                try {
                    targets.add(InetAddress.getByName("127.0.0.1"));
                } catch (Exception ignored) {
                }
                long deadline = System.currentTimeMillis() + timeout;
                // 每 700ms 重发一轮：Wi-Fi 省电时第一轮广播经常被网卡丢掉，
                // 单次发送会让设备在对方列表里时有时无。
                long nextSend = System.currentTimeMillis();
                byte[] buffer = new byte[8192];
                while (System.currentTimeMillis() < deadline) {
                    if (System.currentTimeMillis() >= nextSend) {
                        nextSend = System.currentTimeMillis() + 700;
                        for (InetAddress target : targets) {
                            try {
                                socket.send(new DatagramPacket(message, message.length, target, LAN_DISCOVERY_PORT));
                            } catch (Exception ignored) {
                            }
                        }
                    }
                    DatagramPacket packet = new DatagramPacket(buffer, buffer.length);
                    try {
                        socket.receive(packet);
                    } catch (SocketTimeoutException ignored) {
                        continue;
                    }
                    try {
                        JSONObject payload = new JSONObject(new String(packet.getData(), 0, packet.getLength(), StandardCharsets.UTF_8));
                        if (!"acta".equals(payload.optString("app"))) continue;
                        if (payload.optInt("protocol") != LAN_PROTOCOL) continue;
                        if (!token.equals(payload.optString("token"))) continue;
                        String session = payload.optString("session", "");
                        if (session.isEmpty() || session.equals(ownSession)) continue;
                        int port = payload.optInt("port", 0);
                        if (port == 0) continue;
                        String key = packet.getAddress().getHostAddress() + ":" + port;
                        if (!peers.containsKey(key)) {
                            JSONObject peer = new JSONObject();
                            peer.put("ip", packet.getAddress().getHostAddress());
                            peer.put("port", port);
                            peer.put("session", session);
                            peer.put("name", payload.optString("name", "Acta"));
                            peer.put("icon", payload.optString("icon", ""));
                            peer.put("platform", payload.optString("platform", ""));
                            peer.put("trusted", payload.optBoolean("trusted", false));
                            JSONArray profiles = payload.optJSONArray("profiles");
                            peer.put("profiles", profiles == null ? new JSONArray() : profiles);
                            peers.put(key, peer);
                        }
                    } catch (Exception ignored) {
                    }
                }
            } catch (Exception error) {
                if (socket != null) socket.close();
                call.reject("无法发起局域网搜索：" + error.getMessage());
                return;
            }
            if (socket != null) socket.close();
            JSONArray array = new JSONArray();
            for (JSONObject peer : peers.values()) array.put(peer);
            JSObject response = new JSObject();
            response.put("peers", array);
            call.resolve(response);
        }, "acta-lan-discover");
        worker.setDaemon(true);
        worker.start();
    }

    private void peerGet(final PluginCall call, final String url, final long timeoutMs, final String wrapKey) {
        Thread worker = new Thread(() -> {
            try {
                HttpURLConnection connection = openLanConnection(url);
                connection.setConnectTimeout(LAN_CONNECT_TIMEOUT_MS);
                connection.setReadTimeout((int) timeoutMs);
                connection.setRequestMethod("GET");
                int status = connection.getResponseCode();
                String body = readStream(status >= 400 ? connection.getErrorStream() : connection.getInputStream());
                connection.disconnect();
                if (status != 200) {
                    call.reject(httpError(status, body));
                    return;
                }
                JSONObject payload = new JSONObject(body);
                if (!"acta".equals(payload.optString("app"))) {
                    call.reject("对方不是有效的 Acta 设备。");
                    return;
                }
                JSObject response = new JSObject();
                response.put(wrapKey, payload);
                call.resolve(response);
            } catch (Exception error) {
                call.reject("无法连接该设备：" + error.getMessage());
            }
        }, "acta-lan-get");
        worker.setDaemon(true);
        worker.start();
    }

    @PluginMethod
    public void fetchInfo(final PluginCall call) {
        final String ip = call.getString("ip", "");
        final int port = call.getInt("port", 0);
        final String session = call.getString("session", "");
        peerGet(call, peerUrl(ip, port, "info", session), 180000L, "info");
    }

    @PluginMethod
    public void fetchProfileBundle(final PluginCall call) {
        final String ip = call.getString("ip", "");
        final int port = call.getInt("port", 0);
        final String session = call.getString("session", "");
        final String profileId = call.getString("profileId", "");
        String encoded = profileId;
        try {
            encoded = URLEncoder.encode(profileId, "UTF-8");
        } catch (Exception ignored) {
        }
        final String url = peerUrl(ip, port, "bundle", session) + "&profile=" + encoded;
        Thread worker = new Thread(() -> {
            try {
                HttpURLConnection connection = openLanConnection(url);
                connection.setConnectTimeout(LAN_CONNECT_TIMEOUT_MS);
                connection.setReadTimeout((int) (LAN_FETCH_WAIT_MS + 30000L));
                connection.setRequestMethod("GET");
                int status = connection.getResponseCode();
                String body = readStream(status >= 400 ? connection.getErrorStream() : connection.getInputStream());
                connection.disconnect();
                if (status != 200) {
                    call.reject(httpError(status, body));
                    return;
                }
                JSONObject bundle = new JSONObject(body);
                if (!bundleShapeValid(bundle)) {
                    call.reject("对方返回的不是有效的 Acta 完整数据档案。");
                    return;
                }
                JSObject response = new JSObject();
                response.put("bundle", bundle);
                call.resolve(response);
            } catch (Exception error) {
                call.reject("无法连接该设备：" + error.getMessage());
            }
        }, "acta-lan-fetch-profile");
        worker.setDaemon(true);
        worker.start();
    }

    @PluginMethod
    public void pushPlan(final PluginCall call) {
        final String ip = call.getString("ip", "");
        final int port = call.getInt("port", 0);
        final String session = call.getString("session", "");
        final JSONObject plan = call.getObject("plan");
        if (plan == null) {
            call.reject("缺少写入计划");
            return;
        }
        Thread worker = new Thread(() -> {
            try {
                HttpURLConnection connection = openLanConnection(peerUrl(ip, port, "plan", session));
                connection.setConnectTimeout(LAN_CONNECT_TIMEOUT_MS);
                connection.setReadTimeout((int) (LAN_DECIDE_WAIT_MS + 30000L));
                connection.setRequestMethod("PUT");
                connection.setDoOutput(true);
                byte[] body = plan.toString().getBytes(StandardCharsets.UTF_8);
                connection.setFixedLengthStreamingMode(body.length);
                connection.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                try (OutputStream output = connection.getOutputStream()) {
                    output.write(body);
                    output.flush();
                }
                int status = connection.getResponseCode();
                String responseBody = readStream(status >= 400 ? connection.getErrorStream() : connection.getInputStream());
                connection.disconnect();
                if (status != 200) {
                    call.reject(httpError(status, responseBody));
                    return;
                }
                JSONObject parsed = new JSONObject(responseBody);
                String token = parsed.optString("token", "");
                if (token.isEmpty()) {
                    call.reject("对方接受了请求但未返回有效凭据。");
                    return;
                }
                JSObject response = new JSObject();
                response.put("token", token);
                call.resolve(response);
            } catch (Exception error) {
                call.reject("无法连接该设备：" + error.getMessage());
            }
        }, "acta-lan-push-plan");
        worker.setDaemon(true);
        worker.start();
    }

    private void sendPushDataAsync(final PluginCall call, final String ip, final int port, final String session, final String token, final byte[] body) {
        Thread worker = new Thread(() -> {
            try {
                HttpURLConnection connection = openLanConnection(peerUrl(ip, port, "data", session) + "&plan=" + token);
                connection.setConnectTimeout(LAN_CONNECT_TIMEOUT_MS);
                connection.setReadTimeout((int) (LAN_APPLY_WAIT_MS + 30000L));
                connection.setRequestMethod("PUT");
                connection.setDoOutput(true);
                connection.setFixedLengthStreamingMode(body.length);
                connection.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                try (OutputStream output = connection.getOutputStream()) {
                    output.write(body);
                    output.flush();
                }
                int status = connection.getResponseCode();
                String responseBody = readStream(status >= 400 ? connection.getErrorStream() : connection.getInputStream());
                connection.disconnect();
                if (status != 200) {
                    call.reject(httpError(status, responseBody));
                    return;
                }
                JSONObject parsed = new JSONObject(responseBody);
                if (!"applied".equals(parsed.optString("status"))) {
                    call.reject("对方写入数据失败。");
                    return;
                }
                JSObject response = new JSObject();
                response.put("applied", true);
                call.resolve(response);
            } catch (Exception error) {
                call.reject("无法连接该设备：" + error.getMessage());
            }
        }, "acta-lan-push-data");
        worker.setDaemon(true);
        worker.start();
    }

    @PluginMethod
    public void pushData(final PluginCall call) {
        final String ip = call.getString("ip", "");
        final int port = call.getInt("port", 0);
        final String session = call.getString("session", "");
        final String token = call.getString("token", "");
        final JSONObject bundle = call.getObject("bundle");
        if (token.isEmpty() || bundle == null) {
            call.reject("缺少传输令牌或数据");
            return;
        }
        sendPushDataAsync(call, ip, port, session, token, bundle.toString().getBytes(StandardCharsets.UTF_8));
    }

    @PluginMethod
    public void pushDataBegin(PluginCall call) {
        String ip = call.getString("ip", "");
        int port = call.getInt("port", 0);
        String session = call.getString("session", "");
        String token = call.getString("token", "");
        int size = call.getInt("size", 0);
        if (token.isEmpty() || size <= 0) {
            call.reject("缺少传输令牌或数据大小");
            return;
        }
        String handle = randomToken();
        ChunkBuffer buffer = new ChunkBuffer(size);
        buffer.meta = new JSONObject();
        try {
            buffer.meta.put("ip", ip);
            buffer.meta.put("port", port);
            buffer.meta.put("session", session);
            buffer.meta.put("token", token);
        } catch (JSONException ignored) {
        }
        synchronized (chunkBuffers) {
            chunkBuffers.put(handle, buffer);
        }
        JSObject response = new JSObject();
        response.put("handle", handle);
        call.resolve(response);
    }

    @PluginMethod
    public void pushDataAppend(final PluginCall call) {
        String handle = call.getString("handle", "");
        String chunk = call.getString("chunk", "");
        ChunkBuffer buffer = peekBuffer(handle);
        if (buffer == null) {
            call.reject("没有对应的分块传输");
            return;
        }
        buffer.text.append(chunk);
        if (buffer.text.length() < buffer.size) {
            JSObject response = new JSObject();
            response.put("done", false);
            call.resolve(response);
            return;
        }
        takeBuffer(handle);
        String ip = buffer.meta.optString("ip", "");
        int port = buffer.meta.optInt("port", 0);
        String session = buffer.meta.optString("session", "");
        String token = buffer.meta.optString("token", "");
        sendPushDataAsync(call, ip, port, session, token, buffer.text.toString().getBytes(StandardCharsets.UTF_8));
    }

    @PluginMethod
    public void decideIncoming(PluginCall call) {
        boolean accept = Boolean.TRUE.equals(call.getBoolean("accept"));
        String token = "";
        synchronized (this) {
            LanService current = service;
            if (current == null) {
                call.reject("局域网同步服务未运行");
                return;
            }
            synchronized (current) {
                IncomingPlan incoming = current.incoming;
                if (incoming == null) {
                    call.reject("当前没有待确认的同步请求");
                    return;
                }
                current.incoming = null;
                if (accept) token = current.acceptPlan(incoming.plan);
                incoming.ack.offer(accept);
            }
        }
        JSObject response = new JSObject();
        response.put("token", token);
        call.resolve(response);
    }

    @PluginMethod
    public void provideBundle(PluginCall call) {
        String requestId = call.getString("requestId", "");
        boolean ok = Boolean.TRUE.equals(call.getBoolean("ok"));
        synchronized (this) {
            LanService current = service;
            if (current == null) {
                call.reject("局域网同步服务未运行");
                return;
            }
            FetchRequest request = current.fetches.remove(requestId);
            if (request == null) {
                call.reject("没有对应的读取请求");
                return;
            }
            JSONObject result = new JSONObject();
            try {
                result.put("ok", ok);
                if (ok) result.put("bundle", call.getObject("bundle") == null ? JSONObject.NULL : call.getObject("bundle"));
                else result.put("error", call.getString("error", "档案不可用"));
            } catch (JSONException ignored) {
            }
            request.response.offer(result);
        }
        call.resolve();
    }

    @PluginMethod
    public void provideBundleBegin(PluginCall call) {
        String requestId = call.getString("requestId", "");
        int size = call.getInt("size", 0);
        synchronized (this) {
            LanService current = service;
            // 只校验请求存在，不取出：FetchRequest 要留给传输完成后的
            // deliverProvidedBundle 去移除并应答，提前 remove 会让拉取方等满超时。
            FetchRequest request = current == null ? null : current.fetches.get(requestId);
            if (request == null) {
                call.reject("没有对应的读取请求");
                return;
            }
            if (size <= 0) {
                call.reject("缺少数据大小");
                return;
            }
            String handle = randomToken();
            ChunkBuffer buffer = new ChunkBuffer(size);
            buffer.meta = new JSONObject();
            try {
                buffer.meta.put("requestId", requestId);
            } catch (JSONException ignored) {
            }
            synchronized (chunkBuffers) {
                chunkBuffers.put(handle, buffer);
            }
            JSObject response = new JSObject();
            response.put("handle", handle);
            call.resolve(response);
        }
    }

    @PluginMethod
    public void provideBundleAppend(PluginCall call) {
        String handle = call.getString("handle", "");
        String chunk = call.getString("chunk", "");
        ChunkBuffer buffer = peekBuffer(handle);
        if (buffer == null) {
            call.reject("没有对应的分块传输");
            return;
        }
        buffer.text.append(chunk);
        if (buffer.text.length() < buffer.size) {
            JSObject response = new JSObject();
            response.put("done", false);
            call.resolve(response);
            return;
        }
        takeBuffer(handle);
        deliverProvidedBundle(buffer.meta.optString("requestId", ""), buffer.text.toString());
        JSObject response = new JSObject();
        response.put("done", true);
        call.resolve(response);
    }

    @PluginMethod
    public void provideBundleEnd(PluginCall call) {
        String handle = call.getString("handle", "");
        ChunkBuffer buffer = takeBuffer(handle);
        if (buffer == null) {
            call.reject("没有对应的分块传输");
            return;
        }
        deliverProvidedBundle(buffer.meta.optString("requestId", ""), buffer.text.toString());
        call.resolve();
    }

    private void deliverProvidedBundle(String requestId, String bundleText) {
        FetchRequest request;
        synchronized (this) {
            LanService current = service;
            request = current == null ? null : current.fetches.remove(requestId);
        }
        if (request == null) return;
        JSONObject result = new JSONObject();
        try {
            result.put("ok", true);
            result.put("bundle", bundleText.isEmpty() ? JSONObject.NULL : new JSONObject(bundleText));
        } catch (Exception error) {
            try {
                result.put("ok", false);
                result.put("error", "数据无效：" + error.getMessage());
            } catch (JSONException ignored) {
            }
        }
        request.response.offer(result);
    }

    @PluginMethod
    public void acceptIncoming(PluginCall call) {
        synchronized (this) {
            LanService current = service;
            if (current == null) {
                call.reject("局域网同步服务未运行");
                return;
            }
            synchronized (current) {
                PendingApply pending = current.pendingApply;
                if (pending == null) {
                    call.reject("当前没有待写入的同步数据");
                    return;
                }
                if (pending.bundle == null || pending.bundleText == null) {
                    call.reject("数据尚未到位");
                    return;
                }
                try {
                    if (pending.bundleText.length() <= LAN_BRIDGE_INLINE_LIMIT) {
                        // 小档案直接过桥；大档案分块读取，避免单次巨量载荷卡死。
                        JSONObject parsed = new JSONObject(pending.bundleText);
                        call.resolve(JSObject.fromJSONObject(parsed));
                        pending.bundle = null;
                        pending.bundleText = null;
                    } else {
                        JSObject response = new JSObject();
                        response.put("mode", "chunked");
                        response.put("requestId", pending.token);
                        response.put("total", pending.bundleText.length());
                        call.resolve(response);
                    }
                } catch (Exception error) {
                    call.reject("数据无效：" + error.getMessage());
                }
            }
        }
    }

    @PluginMethod
    public void readBundleChunk(PluginCall call) {
        String requestId = call.getString("requestId", "");
        int offset = call.getInt("offset", 0);
        synchronized (this) {
            LanService current = service;
            if (current == null) {
                call.reject("局域网同步服务未运行");
                return;
            }
            synchronized (current) {
                PendingApply pending = current.pendingApply;
                if (pending == null || !pending.token.equals(requestId) || pending.bundleText == null) {
                    call.reject("没有对应的分块读取请求");
                    return;
                }
                int total = pending.bundleText.length();
                int start = Math.max(0, Math.min(offset, total));
                int end = Math.min(start + LAN_BRIDGE_CHUNK_CHARS, total);
                JSObject part = new JSObject();
                part.put("chunk", pending.bundleText.substring(start, end));
                part.put("done", end >= total);
                call.resolve(part);
                if (end >= total) {
                    pending.bundle = null;
                    pending.bundleText = null;
                }
            }
        }
    }

    @PluginMethod
    public void confirmIncoming(PluginCall call) {
        synchronized (this) {
            LanService current = service;
            if (current == null) {
                call.reject("局域网同步服务未运行");
                return;
            }
            synchronized (current) {
                PendingApply pending = current.pendingApply;
                if (pending != null) {
                    current.pendingApply = null;
                    pending.applied.offer(Boolean.TRUE);
                }
            }
        }
        call.resolve();
    }

    @PluginMethod
    public void rejectIncoming(PluginCall call) {
        synchronized (this) {
            LanService current = service;
            if (current == null) {
                call.reject("局域网同步服务未运行");
                return;
            }
            synchronized (current) {
                PendingApply pending = current.pendingApply;
                if (pending != null) {
                    current.pendingApply = null;
                    pending.applied.offer(Boolean.FALSE);
                    call.resolve();
                    return;
                }
                IncomingPlan incoming = current.incoming;
                if (incoming != null) {
                    current.incoming = null;
                    incoming.ack.offer(Boolean.FALSE);
                }
            }
        }
        call.resolve();
    }

    @PluginMethod
    public void backupLocal(final PluginCall call) {
        final JSONObject bundle = call.getObject("bundle");
        final String profileName = call.getString("profileName", "行记数据");
        // kind：daily 每日备份、sync 网盘互相覆盖前的备份，落在 auto/ 并按档案
        // 轮换；manual 用户主动存的不轮换；不传为局域网同步覆盖前的备份。
        final String kind = call.getString("kind", "lan");
        if (bundle == null) {
            call.reject("这不是有效的 Acta 完整数据档案");
            return;
        }
        Thread worker = new Thread(() -> {
            File created = null;
            try {
                Context context = getContext().getApplicationContext();
                File base = context.getExternalFilesDir(null);
                if (base == null) base = context.getFilesDir();
                boolean automatic = "daily".equals(kind) || "sync".equals(kind);
                boolean manual = "manual".equals(kind);
                String prefix = automatic ? kind + "-" : manual ? "" : "lan-";
                File root = new File(base, "backups");
                File backups = manual ? root : new File(root, automatic ? "auto" : "lan-sync");
                if (!backups.exists() && !backups.mkdirs()) {
                    call.reject("无法创建备份文件夹");
                    return;
                }
                String stamp = new SimpleDateFormat("yyyyMMdd-HHmmss", Locale.ROOT).format(new Date());
                String profile = sanitizedProfileName(profileName);
                File directory = new File(backups, prefix + stamp + "-" + profile);
                int suffix = 2;
                while (directory.exists()) {
                    directory = new File(backups, prefix + stamp + "-" + suffix + "-" + profile);
                    suffix++;
                }
                if (!directory.mkdirs()) {
                    call.reject("无法创建备份文件夹");
                    return;
                }
                created = directory;
                writeBundleFiles(directory, bundle);
                created = null;
                if (automatic) pruneProfileBackups(backups, prefix, profile, "daily".equals(kind) ? DAILY_BACKUP_KEEP : LAN_BACKUP_KEEP);
                else if (!manual) pruneOldBackups(backups);
                long bytes = directorySize(directory);
                JSONObject files = bundle.optJSONObject("files");
                JSONObject manifest = files == null ? null : files.optJSONObject(DATA_MANIFEST_FILE);
                JSObject response = new JSObject();
                response.put("path", directory.getAbsolutePath());
                response.put("notes", manifest == null ? 0 : manifest.optJSONArray("notes") == null ? 0 : manifest.optJSONArray("notes").length());
                response.put("todos", manifest == null ? 0 : manifest.optJSONArray("todos") == null ? 0 : manifest.optJSONArray("todos").length());
                response.put("bytes", bytes);
                response.put("createdAt", new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.ROOT).format(new Date()));
                call.resolve(response);
            } catch (Exception error) {
                if (created != null) deleteRecursively(created); // 半份备份不留
                call.reject("备份失败：" + error.getMessage());
            }
        }, "acta-lan-backup");
        worker.setDaemon(true);
        worker.start();
    }

    // ---------- 备份管理 ----------

    private File backupsBaseDir() {
        File base = getContext().getApplicationContext().getExternalFilesDir(null);
        if (base == null) base = getContext().getApplicationContext().getFilesDir();
        return base == null ? null : new File(base, "backups");
    }

    // 备份目录名：[lan-|daily-|sync-]<时间戳>-<档案名>。用户随手放进来的
    // 文件夹不当作备份。
    private static boolean looksLikeBackupDirectory(File directory) {
        String name = directory.getName();
        return name.matches("^(lan-|daily-|sync-)?\\d{8}-\\d{6}.*");
    }

    private static int countBoardFiles(File directory, JSONObject manifest) {
        JSONArray boardFiles = manifest == null ? null : manifest.optJSONArray("boardFiles");
        if (boardFiles != null) return boardFiles.length();
        File legacy = new File(directory, "boards.json");
        if (legacy.isFile()) {
            try {
                JSONArray boards = new JSONObject(readBackupFileText(legacy)).optJSONArray("boards");
                if (boards != null) return boards.length();
            } catch (Exception ignored) { }
        }
        return 0;
    }

    @PluginMethod
    public void listBackups(final PluginCall call) {
        Thread worker = new Thread(() -> {
            try {
                File backupsRoot = backupsBaseDir();
                JSONArray entries = new JSONArray();
                if (backupsRoot != null && backupsRoot.isDirectory()) {
                    File[] roots = { new File(backupsRoot, "lan-sync"), new File(backupsRoot, "auto"), backupsRoot };
                    java.util.Set<String> seen = new java.util.HashSet<>();
                    for (File root : roots) {
                        File[] children = root.listFiles();
                        if (children == null) continue;
                        for (File directory : children) {
                            if (!directory.isDirectory() || !looksLikeBackupDirectory(directory)) continue;
                            if (!seen.add(directory.getAbsolutePath())) continue;
                            JSONObject manifest = null;
                            File manifestFile = new File(directory, DATA_MANIFEST_FILE);
                            if (manifestFile.isFile()) {
                                try { manifest = new JSONObject(readBackupFileText(manifestFile)); } catch (Exception ignored) { }
                            }
                            JSONArray noteEntries = manifest == null ? null : manifest.optJSONArray("notes");
                            JSONArray todoEntries = manifest == null ? null : manifest.optJSONArray("todos");
                            JSObject entry = new JSObject();
                            entry.put("name", directory.getName());
                            entry.put("path", directory.getAbsolutePath());
                            entry.put("notes", noteEntries == null ? 0 : noteEntries.length());
                            entry.put("todos", todoEntries == null ? 0 : todoEntries.length());
                            entry.put("boards", countBoardFiles(directory, manifest));
                            entry.put("bytes", directorySize(directory));
                            entry.put("createdAt", new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.ROOT).format(new Date(directory.lastModified())));
                            entries.put(entry);
                        }
                    }
                }
                JSObject response = new JSObject();
                response.put("backups", entries);
                call.resolve(response);
            } catch (Exception error) {
                call.reject("读取备份列表失败：" + error.getMessage());
            }
        }, "acta-backup-list");
        worker.setDaemon(true);
        worker.start();
    }

    // 备份 bundle 经 WebView 桥传输：完整 JSON 动辄数 MB，单次 resolve
    // 大 payload 在安卓桥上会失败（列表正常、读取失败的根因）。改为
    // 「会话 + 分块拉取」：读取一次缓存分块，JS 端逐块取回后拼接。
    private static final java.util.Map<String, String[]> BACKUP_CHUNKS = new java.util.concurrent.ConcurrentHashMap<>();
    private static final int BACKUP_CHUNK_CHARS = 300000;

    @PluginMethod
    public void readBackup(final PluginCall call) {
        String path = call.getString("path");
        if (path == null || path.isEmpty()) {
            call.reject("未指定要恢复的备份");
            return;
        }
        Thread worker = new Thread(() -> {
            try {
                File backupsRoot = backupsBaseDir();
                if (backupsRoot == null) throw new Exception("备份文件夹不可用");
                File directory = new File(path).getCanonicalFile();
                if (!directory.getPath().startsWith(backupsRoot.getCanonicalFile().getPath() + File.separator)) {
                    throw new Exception("只能恢复软件数据文件夹内的备份");
                }
                if (!directory.isDirectory()) throw new Exception("备份不存在或已被删除");
                String json = JSObject.fromJSONObject(readBackupBundle(directory)).toString();
                int total = (json.length() + BACKUP_CHUNK_CHARS - 1) / BACKUP_CHUNK_CHARS;
                String[] chunks = new String[total];
                for (int index = 0; index < total; index++) {
                    int from = index * BACKUP_CHUNK_CHARS;
                    chunks[index] = json.substring(from, Math.min(from + BACKUP_CHUNK_CHARS, json.length()));
                }
                String sessionId = java.util.UUID.randomUUID().toString();
                BACKUP_CHUNKS.put(sessionId, chunks);
                JSObject response = new JSObject();
                response.put("chunked", true);
                response.put("sessionId", sessionId);
                response.put("total", total);
                call.resolve(response);
            } catch (Exception error) {
                call.reject("读取备份失败：" + error.getMessage());
            }
        }, "acta-backup-read");
        worker.setDaemon(true);
        worker.start();
    }

    @PluginMethod
    public void deleteBackups(final PluginCall call) {
        final JSONArray paths = call.getArray("paths");
        Thread worker = new Thread(() -> {
            try {
                File backupsRoot = backupsBaseDir();
                if (backupsRoot == null || paths == null) throw new Exception("备份文件夹不可用");
                JSONArray deleted = new JSONArray();
                for (int index = 0; index < paths.length(); index++) {
                    String path = paths.optString(index);
                    File directory = new File(path).getCanonicalFile();
                    if (!directory.getPath().startsWith(backupsRoot.getCanonicalFile().getPath() + File.separator)) continue;
                    if (!directory.isDirectory() || !looksLikeBackupDirectory(directory)) continue;
                    deleteRecursively(directory);
                    if (!directory.exists()) deleted.put(path);
                }
                JSObject response = new JSObject();
                response.put("deleted", deleted);
                call.resolve(response);
            } catch (Exception error) {
                call.reject("删除备份失败：" + error.getMessage());
            }
        }, "acta-backup-delete");
        worker.setDaemon(true);
        worker.start();
    }

    @PluginMethod
    public void readBackupChunk(final PluginCall call) {
        String sessionId = call.getString("sessionId");
        int index = call.getInt("index", -1);
        String[] chunks = sessionId == null ? null : BACKUP_CHUNKS.get(sessionId);
        if (chunks == null || index < 0 || index >= chunks.length) {
            call.reject("读取会话已失效，请重新选择备份");
            return;
        }
        JSObject response = new JSObject();
        response.put("index", index);
        response.put("chunk", chunks[index]);
        if (index == chunks.length - 1) BACKUP_CHUNKS.remove(sessionId); // 最后一块取完即清理
        call.resolve(response);
    }

    // 把备份文件夹组装回标准数据档案包（与读取现有档案同一格式）：
    // v5 备份按 manifest.boardFiles 清单读 boards/ 目录，v4 及更早读
    // 单一 boards.json。
    private static JSONObject readBackupBundle(File directory) throws Exception {
        File manifestFile = new File(directory, DATA_MANIFEST_FILE);
        if (!manifestFile.isFile()) throw new Exception("这不是有效的 Acta 备份");
        JSONObject manifest = new JSONObject(readBackupFileText(manifestFile));
        JSONObject files = new JSONObject();
        files.put(DATA_MANIFEST_FILE, manifest);
        files.put(CLASSIFICATIONS_FILE, new JSONObject(readBackupFileText(new File(directory, CLASSIFICATIONS_FILE))));
        File notesDirectory = new File(directory, "notes");
        File todosDirectory = new File(directory, "todos");
        // 4.4.0 之前的手机备份把整组笔记 / 待办各写成了一个文件（文件名就叫
        // notes、todos、boards）：原样读回来，旧备份同样可以恢复。
        if (notesDirectory.isFile()) {
            for (String name : new String[] { "notes", "todos", "boards", "boards.json" }) {
                File packed = new File(directory, name);
                if (packed.isFile()) files.put(name, new JSONObject(readBackupFileText(packed)));
            }
            JSONObject packedBundle = new JSONObject();
            packedBundle.put("format", "acta-data-folder-bundle");
            packedBundle.put("version", manifest.optInt("version", 2));
            packedBundle.put("files", files);
            return packedBundle;
        }
        JSONObject noteFiles = new JSONObject();
        JSONArray noteEntries = manifest.optJSONArray("notes");
        if (noteEntries != null) {
            for (int index = 0; index < noteEntries.length(); index++) {
                JSONObject entry = noteEntries.getJSONObject(index);
                if (entry.has("config") && entry.has("markdown")) {
                    noteFiles.put(entry.getString("config"), new JSONObject(readBackupFileText(new File(notesDirectory, entry.getString("config")))));
                    noteFiles.put(entry.getString("markdown"), readBackupFileText(new File(notesDirectory, entry.getString("markdown"))));
                } else {
                    String name = entry.getString("file");
                    noteFiles.put(name, new JSONObject(readBackupFileText(new File(notesDirectory, name))));
                }
            }
        }
        JSONObject todoFiles = new JSONObject();
        JSONArray todoEntries = manifest.optJSONArray("todos");
        if (todoEntries != null) {
            for (int index = 0; index < todoEntries.length(); index++) {
                String name = todoEntries.getJSONObject(index).getString("file");
                todoFiles.put(name, new JSONObject(readBackupFileText(new File(todosDirectory, name))));
            }
        }
        int manifestVersion = manifest.optInt("version", 2);
        if (manifestVersion >= 5) {
            JSONObject boardFiles = new JSONObject();
            JSONArray boardEntries = manifest.optJSONArray("boardFiles");
            File boardsDirectory = new File(directory, "boards");
            if (boardEntries != null) {
                for (int index = 0; index < boardEntries.length(); index++) {
                    String name = boardEntries.getJSONObject(index).getString("file");
                    boardFiles.put(name, new JSONObject(readBackupFileText(new File(boardsDirectory, name))));
                }
            }
            files.put("boards", boardFiles);
        } else {
            File legacy = new File(directory, "boards.json");
            if (legacy.isFile()) files.put("boards.json", new JSONObject(readBackupFileText(legacy)));
        }
        files.put("notes", noteFiles);
        files.put("todos", todoFiles);
        JSONObject bundle = new JSONObject();
        bundle.put("format", "acta-data-folder-bundle");
        bundle.put("version", manifestVersion);
        bundle.put("files", files);
        return bundle;
    }

    private static String readBackupFileText(File file) throws Exception {
        if (!file.isFile()) throw new Exception("备份缺少文件：" + file.getName());
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try (InputStream input = new java.io.FileInputStream(file)) {
            byte[] buffer = new byte[8192];
            int count;
            while ((count = input.read(buffer)) != -1) bytes.write(buffer, 0, count);
        }
        return bytes.toString(StandardCharsets.UTF_8.name());
    }

    // ---------- HTTP 服务内部 ----------

    private void handleConnection(Socket socket) {
        try {
            socket.setSoTimeout(15000);
            RequestHead head = readHead(socket.getInputStream());
            if (head == null || head.query == null) {
                respond(socket, 400, "Bad Request", "{\"error\":\"bad request\"}");
                return;
            }
            // 浏览器网页版客户端的 CORS 预检：不含会话参数，先于会话校验应答。
            if ("OPTIONS".equals(head.method)) {
                try (OutputStream output = socket.getOutputStream()) {
                    String header = "HTTP/1.1 204 No Content\r\n"
                        + "Access-Control-Allow-Origin: *\r\n"
                        + "Access-Control-Allow-Methods: GET, PUT, OPTIONS\r\n"
                        + "Access-Control-Allow-Headers: Content-Type\r\n"
                        + "Access-Control-Allow-Private-Network: true\r\n"
                        + "Access-Control-Max-Age: 600\r\n"
                        + "Content-Length: 0\r\nConnection: close\r\n\r\n";
                    output.write(header.getBytes(StandardCharsets.UTF_8));
                    output.flush();
                } catch (Exception ignored) {
                }
                return;
            }
            LanService current = service;
            if (current == null) {
                respond(socket, 503, "Service Unavailable", "{\"error\":\"unavailable\"}");
                return;
            }
            String expected = "session=" + current.session;
            boolean authorized = false;
            for (String pair : head.query.split("&")) {
                if (pair.equals(expected)) {
                    authorized = true;
                    break;
                }
            }
            if (!authorized) {
                JSONObject payload = new JSONObject();
                try {
                    payload.put("ip", socket.getInetAddress() == null ? "" : socket.getInetAddress().getHostAddress());
                } catch (JSONException ignored) {
                }
                sink().accept("lanRejected", payload);
                respond(socket, 403, "Forbidden", "{\"error\":\"forbidden\"}");
                return;
            }
            switch (head.method) {
                case "GET":
                    if ("/acta-lan/v2/info".equals(head.path)) {
                        synchronized (this) {
                            respond(socket, 200, "OK", metaJson(current).toString());
                        }
                    } else if ("/acta-lan/v2/bundle".equals(head.path)) {
                        handleProfileFetch(socket, current, head.query);
                    } else {
                        respond(socket, 404, "Not Found", "{\"error\":\"not found\"}");
                    }
                    return;
                case "PUT":
                    if ("/acta-lan/v2/plan".equals(head.path)) {
                        handlePushPlan(socket, current, head.contentLength);
                    } else if ("/acta-lan/v2/data".equals(head.path)) {
                        handlePushData(socket, current, head.contentLength, head.query);
                    } else {
                        respond(socket, 404, "Not Found", "{\"error\":\"not found\"}");
                    }
                    return;
                default:
                    respond(socket, 405, "Method Not Allowed", "{\"error\":\"method not allowed\"}");
            }
        } catch (Exception ignored) {
        } finally {
            try {
                socket.close();
            } catch (Exception ignored) {
            }
        }
    }

    private EventSink sink() {
        return (event, payload) -> {
            try {
                notifyListeners(event, JSObject.fromJSONObject(payload));
            } catch (Exception ignored) {
            }
        };
    }

    private void handleProfileFetch(Socket socket, LanService current, String query) throws Exception {
        if (!current.trusted) {
            respond(socket, 403, "Forbidden", "{\"error\":\"untrusted\"}");
            return;
        }
        String profileId = queryParam(query, "profile");
        if (profileId == null || profileId.isEmpty() || profileId.length() > 120) {
            respond(socket, 400, "Bad Request", "{\"error\":\"bad profile\"}");
            return;
        }
        FetchRequest request = new FetchRequest(profileId);
        String requestId = randomToken();
        synchronized (current) {
            current.fetches.put(requestId, request);
        }
        JSONObject payload = new JSONObject();
        payload.put("requestId", requestId);
        payload.put("profileId", profileId);
        sink().accept("lanFetch", payload);
        JSONObject result = request.response.poll(LAN_FETCH_WAIT_MS, TimeUnit.MILLISECONDS);
        if (result == null) {
            synchronized (current) {
                current.fetches.remove(requestId);
            }
            respond(socket, 408, "Request Timeout", "{\"error\":\"timeout\"}");
            return;
        }
        if (!result.optBoolean("ok", false)) {
            JSONObject error = new JSONObject();
            error.put("error", result.optString("error", "档案不可用"));
            respond(socket, 404, "Not Found", error.toString());
            return;
        }
        JSONObject bundle = result.optJSONObject("bundle");
        if (bundle == null) {
            respond(socket, 500, "Internal Server Error", "{\"error\":\"unavailable\"}");
            return;
        }
        respond(socket, 200, "OK", bundle.toString());
    }

    private void handlePushPlan(Socket socket, LanService current, int contentLength) throws Exception {
        byte[] body = readBody(socket, contentLength, false);
        if (body == null) {
            respond(socket, 413, "Payload Too Large", "{\"error\":\"too large\"}");
            return;
        }
        JSONObject payload;
        try {
            payload = new JSONObject(new String(body, StandardCharsets.UTF_8));
        } catch (Exception error) {
            respond(socket, 400, "Bad Request", "{\"error\":\"invalid payload\"}");
            return;
        }
        final JSONObject plan = parsePlan(payload);
        if (plan == null) {
            respond(socket, 400, "Bad Request", "{\"error\":\"invalid plan\"}");
            return;
        }
        boolean trustedNow = current.trusted;
        IncomingPlan incoming = new IncomingPlan(plan);
        synchronized (current) {
            if (current.incoming != null) {
                respond(socket, 409, "Conflict", "{\"error\":\"pending\"}");
                return;
            }
            current.incoming = incoming;
        }
        sink().accept("lanIncoming", incomingEvent(plan, trustedNow));

        if (trustedNow) {
            // 信任网络：不做任何等待，直接进入待写入状态并接受。incoming 槽
            // 必须一并清除，否则同一服务会话的第二次推送会永远撞上 409 pending。
            String token = current.acceptPlan(plan);
            synchronized (current) {
                if (current.incoming == incoming) current.incoming = null;
            }
            respond(socket, 200, "OK", "{\"status\":\"accepted\",\"token\":\"" + token + "\"}");
            return;
        }
        Boolean ack = incoming.ack.poll(LAN_DECIDE_WAIT_MS, TimeUnit.MILLISECONDS);
        if (ack == null) {
            synchronized (current) {
                if (current.incoming == incoming) current.incoming = null;
            }
            respond(socket, 408, "Request Timeout", "{\"status\":\"timeout\"}");
            return;
        }
        if (!ack) {
            respond(socket, 403, "Forbidden", "{\"status\":\"refused\"}");
            return;
        }
        String token;
        synchronized (current) {
            token = current.pendingApply == null ? "" : current.pendingApply.token;
        }
        respond(socket, 200, "OK", "{\"status\":\"accepted\",\"token\":\"" + token + "\"}");
    }

    private void handlePushData(Socket socket, LanService current, int contentLength, String query) throws Exception {
        String expectedToken = queryParam(query, "plan");
        synchronized (current) {
            if (expectedToken == null || expectedToken.isEmpty() || current.pendingApply == null
                || !expectedToken.equals(current.pendingApply.token)) {
                respond(socket, 409, "Conflict", "{\"error\":\"no matching plan\"}");
                return;
            }
        }
        byte[] body = readBody(socket, contentLength, true);
        if (body == null) {
            respond(socket, 413, "Payload Too Large", "{\"error\":\"too large\"}");
            return;
        }
        JSONObject bundle;
        try {
            bundle = new JSONObject(new String(body, StandardCharsets.UTF_8));
        } catch (Exception error) {
            respond(socket, 400, "Bad Request", "{\"error\":\"invalid payload\"}");
            return;
        }
        if (!bundleShapeValid(bundle)) {
            respond(socket, 400, "Bad Request", "{\"error\":\"invalid bundle\"}");
            return;
        }
        final PendingApply pending;
        synchronized (current) {
            pending = current.pendingApply;
            if (pending == null || !expectedToken.equals(pending.token) || pending.bundle != null) {
                respond(socket, 409, "Conflict", "{\"error\":\"no matching plan\"}");
                return;
            }
            pending.bundle = body;
            pending.bundleText = new String(body, StandardCharsets.UTF_8);
        }
        JSONObject event = new JSONObject();
        JSONObject from = new JSONObject();
        from.put("name", pending.plan.optString("device", "Acta"));
        from.put("platform", pending.plan.optString("platform", ""));
        from.put("icon", pending.plan.optString("icon", ""));
        event.put("from", from);
        event.put("profile", pending.plan.optString("profile", ""));
        event.put("mode", pending.plan.optString("mode", ""));
        event.put("targetProfileId", pending.plan.optString("targetProfileId", ""));
        event.put("targetProfileName", pending.plan.optString("targetProfileName", ""));
        event.put("notes", pending.plan.optInt("notes", 0));
        event.put("todos", pending.plan.optInt("todos", 0));
        event.put("classifications", pending.plan.optInt("classifications", 0));
        sink().accept("lanData", event);
        Boolean applied = pending.applied.poll(LAN_APPLY_WAIT_MS, TimeUnit.MILLISECONDS);
        if (applied == null) {
            // 写入超时：清掉这个已过期的计划，避免阻塞后续传输。
            synchronized (current) {
                if (current.pendingApply == pending) current.pendingApply = null;
            }
            respond(socket, 408, "Request Timeout", "{\"status\":\"timeout\"}");
            return;
        }
        if (applied) {
            respond(socket, 200, "OK", "{\"status\":\"applied\"}");
        } else {
            respond(socket, 200, "OK", "{\"status\":\"failed\"}");
        }
    }

    private JSONObject incomingEvent(JSONObject plan, boolean auto) throws JSONException {
        JSONObject event = new JSONObject();
        event.put("auto", auto);
        JSONObject from = new JSONObject();
        from.put("name", plan.optString("device", "Acta"));
        from.put("platform", plan.optString("platform", ""));
        from.put("icon", plan.optString("icon", ""));
        event.put("from", from);
        event.put("profile", plan.optString("profile", ""));
        event.put("mode", plan.optString("mode", ""));
        event.put("targetProfileId", plan.optString("targetProfileId", ""));
        event.put("targetProfileName", plan.optString("targetProfileName", ""));
        event.put("notes", plan.optInt("notes", 0));
        event.put("todos", plan.optInt("todos", 0));
        event.put("classifications", plan.optInt("classifications", 0));
        return event;
    }

    private JSONObject parsePlan(JSONObject payload) {
        try {
            String mode = payload.getString("mode");
            if (!"replace".equals(mode) && !"copy".equals(mode)) return null;
            String targetProfileId = payload.optString("targetProfileId", "");
            if ("replace".equals(mode) && targetProfileId.isEmpty()) return null;
            JSONObject plan = new JSONObject();
            plan.put("device", payload.optString("device", "Acta"));
            plan.put("icon", payload.optString("icon", ""));
            plan.put("platform", payload.optString("platform", ""));
            plan.put("profile", payload.optString("profile", ""));
            plan.put("mode", mode);
            plan.put("targetProfileId", targetProfileId);
            plan.put("targetProfileName", payload.optString("targetProfileName", ""));
            plan.put("notes", payload.optInt("notes", 0));
            plan.put("todos", payload.optInt("todos", 0));
            plan.put("classifications", payload.optInt("classifications", 0));
            return plan;
        } catch (JSONException error) {
            return null;
        }
    }

    private static boolean bundleShapeValid(JSONObject bundle) {
        if (bundle == null || !"acta-data-folder-bundle".equals(bundle.optString("format", ""))) return false;
        JSONObject files = bundle.optJSONObject("files");
        return files != null && files.has(DATA_MANIFEST_FILE) && files.has(CLASSIFICATIONS_FILE);
    }

    private static String queryParam(String query, String name) {
        for (String pair : query.split("&")) {
            if (pair.startsWith(name + "=")) return pair.substring(name.length() + 1);
        }
        return null;
    }

    private static String httpError(int status, String body) {
        if (status == 403) {
            if (body != null && body.contains("untrusted")) return "对方未开启「信任此局域网」，无法直接获取其行记数据。";
            return "对方拒绝了这次同步；若对方近期重启过 Acta 或重新开过「允许被发现」，请重新搜索设备后再试。";
        }
        switch (status) {
            case 404:
                return "对方设备上没有该数据。";
            case 408:
                return "对方没有及时响应这次同步。";
            case 409:
                return "对方已有一个同步请求待处理。";
            case 413:
                return "数据超出局域网同步的大小限制（256 MB）。";
            default:
                return "对方返回了错误状态（" + status + "）。";
        }
    }

    private static String peerUrl(String ip, int port, String path, String session) {
        return "http://" + ip + ":" + port + "/acta-lan/v" + LAN_PROTOCOL + "/" + path + "?session=" + session;
    }

    private static String readStream(InputStream input) throws Exception {
        if (input == null) return "";
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        byte[] buffer = new byte[64 * 1024];
        int read;
        while ((read = input.read(buffer)) >= 0) output.write(buffer, 0, read);
        input.close();
        return output.toString("UTF-8");
    }

    private byte[] readBody(Socket socket, int length, boolean progress) throws Exception {
        if (length < 0 || length > LAN_BODY_LIMIT) return null;
        InputStream input = socket.getInputStream();
        ByteArrayOutputStream output = new ByteArrayOutputStream(Math.min(length, 8 * 1024 * 1024));
        byte[] chunk = new byte[64 * 1024];
        int received = 0;
        long lastEmit = 0;
        while (received < length) {
            int read = input.read(chunk, 0, Math.min(chunk.length, length - received));
            if (read < 0) return null;
            output.write(chunk, 0, read);
            received += read;
            long now = System.currentTimeMillis();
            if (progress && now - lastEmit >= 150) {
                lastEmit = now;
                try {
                    JSONObject payload = new JSONObject();
                    payload.put("direction", "receive");
                    payload.put("received", received);
                    payload.put("total", length);
                    sink().accept("lanProgress", payload);
                } catch (Exception ignored) {
                }
            }
        }
        return output.toByteArray();
    }

    private static class RequestHead {
        String method;
        String path;
        String query;
        int contentLength = -1;
    }

    private static RequestHead readHead(InputStream input) throws Exception {
        ByteArrayOutputStream head = new ByteArrayOutputStream();
        final String terminator = "\r\n\r\n";
        int matched = 0;
        int current;
        while ((current = input.read()) >= 0) {
            head.write(current);
            matched = current == terminator.charAt(matched) ? matched + 1 : (current == '\r' ? 1 : 0);
            if (matched == 4) break;
            if (head.size() > LAN_HEADER_LIMIT) return null;
        }
        if (matched < 4) return null;
        String text = head.toString("UTF-8");
        String[] lines = text.split("\r\n");
        if (lines.length == 0) return null;
        String[] parts = lines[0].trim().split("\\s+");
        if (parts.length < 2) return null;
        RequestHead result = new RequestHead();
        result.method = parts[0].toUpperCase(Locale.ROOT);
        String target = parts[1];
        int queryIndex = target.indexOf('?');
        if (queryIndex >= 0) {
            result.path = target.substring(0, queryIndex);
            result.query = target.substring(queryIndex + 1);
        } else {
            result.path = target;
            result.query = "";
        }
        for (String line : lines) {
            int colon = line.indexOf(':');
            if (colon > 0 && "content-length".equalsIgnoreCase(line.substring(0, colon).trim())) {
                try {
                    result.contentLength = Integer.parseInt(line.substring(colon + 1).trim());
                } catch (NumberFormatException ignored) {
                }
            }
        }
        return result;
    }

    private static void respond(Socket socket, int status, String reason, String body) {
        try {
            if (!socket.isConnected()) return;
            byte[] payload = body.getBytes(StandardCharsets.UTF_8);
            String header = "HTTP/1.1 " + status + " " + reason
                + "\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: "
                + payload.length + "\r\nConnection: close\r\n"
                + "Access-Control-Allow-Origin: *\r\nAccess-Control-Allow-Private-Network: true\r\n\r\n";
            OutputStream output = socket.getOutputStream();
            output.write(header.getBytes(StandardCharsets.UTF_8));
            output.write(payload);
            output.flush();
        } catch (Exception ignored) {
        }
    }

    // ---------- 备份 ----------

    private static String sanitizedProfileName(String profile) {
        StringBuilder sanitized = new StringBuilder();
        for (char character : profile.toCharArray()) {
            if (Character.isISOControl(character) || "<>:\"/\\|?*".indexOf(character) >= 0) sanitized.append('_');
            else sanitized.append(character);
        }
        String trimmed = sanitized.toString().trim();
        if (trimmed.isEmpty()) return "行记数据";
        return trimmed.length() > 40 ? trimmed.substring(0, 40) : trimmed;
    }

    // 与标准数据档案同一结构：notes / todos / boards 是文件夹，每条一个文件；
    // 清单最后写。
    private static void writeBundleFiles(File directory, JSONObject bundle) throws Exception {
        JSONObject files = bundle.optJSONObject("files");
        if (files == null) throw new Exception("数据包缺少 files 字段");
        Iterator<String> keys = files.keys();
        while (keys.hasNext()) {
            String key = keys.next();
            if (DATA_MANIFEST_FILE.equals(key)) continue;
            Object value = files.get(key);
            if (!"notes".equals(key) && !"todos".equals(key) && !"boards".equals(key)) {
                writeBackupFile(directory, key, value);
                continue;
            }
            File collection = new File(directory, key);
            if (!collection.isDirectory() && !collection.mkdirs()) throw new Exception("无法创建备份子文件夹：" + key);
            if (!(value instanceof JSONObject)) throw new Exception("数据包内容无效：" + key);
            Iterator<String> names = ((JSONObject) value).keys();
            while (names.hasNext()) {
                String name = names.next();
                writeBackupFile(collection, name, ((JSONObject) value).get(name));
            }
        }
        writeBackupFile(directory, DATA_MANIFEST_FILE, files.getJSONObject(DATA_MANIFEST_FILE));
    }

    private static void writeBackupFile(File directory, String name, Object value) throws Exception {
        if (!name.matches("[A-Za-z0-9._-]+") || name.startsWith(".")) throw new Exception("数据包包含无效的文件名：" + name);
        String content = value instanceof String ? (String) value : value instanceof JSONObject ? ((JSONObject) value).toString(2) : String.valueOf(value);
        try (FileOutputStream output = new FileOutputStream(new File(directory, name))) {
            output.write(content.getBytes(StandardCharsets.UTF_8));
        }
    }

    private static void pruneProfileBackups(File backups, String prefix, String profile, int keep) {
        File[] entries = backups.listFiles();
        if (entries == null) return;
        List<File> directories = new ArrayList<>();
        for (File entry : entries) {
            String name = entry.getName();
            if (entry.isDirectory() && name.startsWith(prefix) && name.length() > prefix.length() + 15
                && name.substring(prefix.length() + 15).equals("-" + profile)) directories.add(entry);
        }
        directories.sort((left, right) -> left.getName().compareTo(right.getName()));
        for (int index = 0; index < directories.size() - keep; index++) deleteRecursively(directories.get(index));
    }

    private static long directorySize(File directory) {
        long total = 0;
        File[] entries = directory.listFiles();
        if (entries == null) return 0;
        for (File entry : entries) {
            if (entry.isDirectory()) total += directorySize(entry);
            else total += entry.length();
        }
        return total;
    }

    private static void pruneOldBackups(File backups) {
        File[] entries = backups.listFiles();
        if (entries == null || entries.length <= LAN_BACKUP_KEEP) return;
        List<File> directories = new ArrayList<>();
        for (File entry : entries) {
            if (entry.isDirectory() && entry.getName().startsWith("lan-")) directories.add(entry);
        }
        if (directories.size() <= LAN_BACKUP_KEEP) return;
        directories.sort((left, right) -> Long.compare(left.lastModified(), right.lastModified()));
        int removeCount = directories.size() - LAN_BACKUP_KEEP;
        for (int index = 0; index < removeCount; index++) {
            deleteRecursively(directories.get(index));
        }
    }

    private static void deleteRecursively(File file) {
        File[] children = file.listFiles();
        if (children != null) {
            for (File child : children) deleteRecursively(child);
        }
        //noinspection ResultOfMethodCallIgnored
        file.delete();
    }
}
