package com.offline.smashyroad2;

import android.app.Activity;
import android.content.Context;
import android.net.wifi.WifiManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.PrintWriter;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * Real offline Local Wi-Fi / Android Hotspot LAN multiplayer bridge.
 * - UDP Broadcast Discovery on port 41234
 * - TCP Star-Topology Relay Server on port 41235
 * Requires NO internet, NO external server, NO login.
 */
public class LocalLanBridge {
    private static final int UDP_PORT = 41234;
    private static final int TCP_PORT = 41235;

    private final Activity activity;
    private final WebView webView;
    private final WifiManager.MulticastLock multicastLock;

    private volatile boolean active = false;
    private volatile boolean isHost = false;
    private volatile boolean scanning = false;

    private ServerSocket serverSocket;
    private Socket clientSocket;
    private PrintWriter clientOut;
    private final List<PrintWriter> hostClients = new CopyOnWriteArrayList<>();
    private DatagramSocket udpBroadcastSocket;

    public LocalLanBridge(Activity activity, WebView webView) {
        this.activity = activity;
        this.webView = webView;
        WifiManager wm = (WifiManager) activity.getApplicationContext().getSystemService(Context.WIFI_SERVICE);
        this.multicastLock = wm != null ? wm.createMulticastLock("smashy_lan_lock") : null;
    }

    private void acquireLock() {
        try {
            if (multicastLock != null && !multicastLock.isHeld()) {
                multicastLock.setReferenceCounted(true);
                multicastLock.acquire();
            }
        } catch (Exception ignored) {}
    }

    private void releaseLock() {
        try {
            if (multicastLock != null && multicastLock.isHeld()) {
                multicastLock.release();
            }
        } catch (Exception ignored) {}
    }

    private String getLocalIp() {
        try {
            for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (ni.isLoopback() || !ni.isUp()) continue;
                for (InetAddress addr : Collections.list(ni.getInetAddresses())) {
                    if (addr instanceof Inet4Address && !addr.isLoopbackAddress()) {
                        return addr.getHostAddress();
                    }
                }
            }
        } catch (Exception ignored) {}
        return "192.168.43.1"; // Common Android Hotspot gateway fallback
    }

    private void postJs(String code) {
        activity.runOnUiThread(() -> {
            if (webView != null) webView.evaluateJavascript(code, null);
        });
    }

    private void emitMessageToJs(String json) {
        String quoted = JSONObject.quote(json);
        postJs("if(window.__onLanMessage) window.__onLanMessage(" + quoted + ");");
    }

    private void emitRoomToJs(String json) {
        String quoted = JSONObject.quote(json);
        postJs("if(window.__onLanRoomFound) window.__onLanRoomFound(" + quoted + ");");
    }

    private void emitStatus(String status, String info) {
        String qStatus = JSONObject.quote(status);
        String qInfo = JSONObject.quote(info == null ? "" : info);
        postJs("if(window.__onLanStatus) window.__onLanStatus(" + qStatus + "," + qInfo + ");");
    }

    @JavascriptInterface
    public String hostRoom(final String roomName, final String roomCode, final String mode) {
        leaveRoom();
        active = true;
        isHost = true;
        acquireLock();
        final String hostIp = getLocalIp();

        // TCP Relay Server
        new Thread(() -> {
            try {
                serverSocket = new ServerSocket();
                serverSocket.setReuseAddress(true);
                serverSocket.bind(new InetSocketAddress(TCP_PORT));
                emitStatus("hosting", hostIp);

                while (active && isHost) {
                    final Socket sock = serverSocket.accept();
                    final PrintWriter out = new PrintWriter(sock.getOutputStream(), true, StandardCharsets.UTF_8);
                    hostClients.add(out);

                    new Thread(() -> {
                        try (BufferedReader in = new BufferedReader(new InputStreamReader(sock.getInputStream(), StandardCharsets.UTF_8))) {
                            String line;
                            while (active && (line = in.readLine()) != null) {
                                // Forward to Host JS & relay to all other clients
                                emitMessageToJs(line);
                                for (PrintWriter other : hostClients) {
                                    if (other != out) other.println(line);
                                }
                            }
                        } catch (Exception ignored) {
                        } finally {
                            hostClients.remove(out);
                            try { sock.close(); } catch (Exception ignored) {}
                        }
                    }).start();
                }
            } catch (Exception e) {
                emitStatus("disconnected", e.getMessage());
            }
        }).start();

        // UDP Broadcast Beacon every 1.2s so friends discover this room automatically
        new Thread(() -> {
            try {
                udpBroadcastSocket = new DatagramSocket();
                udpBroadcastSocket.setBroadcast(true);
                while (active && isHost) {
                    JSONObject room = new JSONObject();
                    room.put("name", roomName);
                    room.put("code", roomCode);
                    room.put("mode", mode);
                    room.put("ip", hostIp);
                    byte[] data = room.toString().getBytes(StandardCharsets.UTF_8);
                    DatagramPacket pkt = new DatagramPacket(data, data.length, InetAddress.getByName("255.255.255.255"), UDP_PORT);
                    udpBroadcastSocket.send(pkt);
                    Thread.sleep(1200);
                }
            } catch (Exception ignored) {}
        }).start();

        return hostIp;
    }

    @JavascriptInterface
    public void scanRooms() {
        if (scanning) return;
        scanning = true;
        acquireLock();
        new Thread(() -> {
            try (DatagramSocket sock = new DatagramSocket(null)) {
                sock.setReuseAddress(true);
                sock.bind(new InetSocketAddress(UDP_PORT));
                sock.setSoTimeout(6000);
                long end = System.currentTimeMillis() + 6000;
                byte[] buf = new byte[2048];
                while (scanning && System.currentTimeMillis() < end) {
                    DatagramPacket pkt = new DatagramPacket(buf, buf.length);
                    sock.receive(pkt);
                    String json = new String(pkt.getData(), 0, pkt.getLength(), StandardCharsets.UTF_8);
                    emitRoomToJs(json);
                }
            } catch (Exception ignored) {
            } finally {
                scanning = false;
            }
        }).start();
    }

    @JavascriptInterface
    public void joinRoom(final String hostIp, final String roomCode) {
        leaveRoom();
        active = true;
        isHost = false;
        scanning = false;
        acquireLock();

        new Thread(() -> {
            try {
                clientSocket = new Socket();
                clientSocket.connect(new InetSocketAddress(hostIp, TCP_PORT), 4500);
                clientOut = new PrintWriter(clientSocket.getOutputStream(), true, StandardCharsets.UTF_8);
                emitStatus("connected", hostIp);

                BufferedReader in = new BufferedReader(new InputStreamReader(clientSocket.getInputStream(), StandardCharsets.UTF_8));
                String line;
                while (active && (line = in.readLine()) != null) {
                    emitMessageToJs(line);
                }
            } catch (Exception e) {
                emitStatus("disconnected", e.getMessage());
            }
        }).start();
    }

    @JavascriptInterface
    public void sendPacket(String json) {
        if (!active || json == null) return;
        if (isHost) {
            new Thread(() -> {
                for (PrintWriter out : hostClients) {
                    try { out.println(json); } catch (Exception ignored) {}
                }
            }).start();
        } else if (clientOut != null) {
            new Thread(() -> {
                try { clientOut.println(json); } catch (Exception ignored) {}
            }).start();
        }
    }

    @JavascriptInterface
    public void leaveRoom() {
        active = false;
        isHost = false;
        scanning = false;
        hostClients.clear();
        try { if (udpBroadcastSocket != null) udpBroadcastSocket.close(); } catch (Exception ignored) {}
        try { if (serverSocket != null) serverSocket.close(); } catch (Exception ignored) {}
        try { if (clientSocket != null) clientSocket.close(); } catch (Exception ignored) {}
        udpBroadcastSocket = null;
        serverSocket = null;
        clientSocket = null;
        clientOut = null;
        releaseLock();
    }
}
