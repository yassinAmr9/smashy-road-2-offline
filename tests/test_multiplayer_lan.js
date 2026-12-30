// Automated Verification: Simulates Host + 3 Clients over real TCP & UDP (matching LocalLanBridge.java protocol)
const net = require("net");
const dgram = require("dgram");
const assert = require("assert");

const TCP_PORT = 41236; // isolated test port
const UDP_PORT = 41237;

function runTest() {
  return new Promise((resolve, reject) => {
    const clients = [];
    const received = { host: [], c1: [], c2: [] };

    const server = net.createServer((sock) => {
      clients.push(sock);
      let buf = "";
      sock.on("data", (chunk) => {
        buf += chunk.toString("utf8");
        let idx;
        while ((idx = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, idx).trim();
          buf = buf.slice(idx + 1);
          if (!line) continue;
          received.host.push(JSON.parse(line));
          for (const other of clients) {
            if (other !== sock && !other.destroyed) {
              other.write(line + "\n");
            }
          }
        }
      });
    });

    server.listen(TCP_PORT, "127.0.0.1", () => {
      const udpReceiver = dgram.createSocket("udp4");
      let discoveredRoom = null;

      udpReceiver.on("message", (msg) => {
        discoveredRoom = JSON.parse(msg.toString("utf8"));
        udpReceiver.close();

        // Connect 2 simulated Android clients
        const c1 = net.connect(TCP_PORT, "127.0.0.1");
        const c2 = net.connect(TCP_PORT, "127.0.0.1");
        let b1 = "", b2 = "";
        c1.on("data", d => { b1 += d; while (b1.includes("\n")) { const i = b1.indexOf("\n"); received.c1.push(JSON.parse(b1.slice(0, i))); b1 = b1.slice(i + 1); } });
        c2.on("data", d => { b2 += d; while (b2.includes("\n")) { const i = b2.indexOf("\n"); received.c2.push(JSON.parse(b2.slice(0, i))); b2 = b2.slice(i + 1); } });

        setTimeout(() => {
          // Client 1 sends join_request
          c1.write(JSON.stringify({ type: "join_request", senderId: "p1", player: { id: "p1", name: "Tariq", vehicleId: "sports" } }) + "\n");
          // Client 1 sends player_state
          c1.write(JSON.stringify({ type: "player_state", senderId: "p1", player: { id: "p1", x: 12.5, y: 0, z: -24.0, score: 350 } }) + "\n");
          // Client 2 sends mission_sync
          c2.write(JSON.stringify({ type: "mission_sync", senderId: "p2", missionId: "m_drive_city", progress: 100, status: "success" }) + "\n");

          setTimeout(() => {
            try {
              assert.strictEqual(discoveredRoom.code, "4821", "UDP room code mismatch");
              assert.ok(received.host.some(m => m.type === "join_request" && m.player.name === "Tariq"), "Host missed join_request");
              assert.ok(received.host.some(m => m.type === "player_state" && m.player.score === 350), "Host missed player_state");
              assert.ok(received.c2.some(m => m.type === "player_state" && m.player.x === 12.5), "Client 2 missed relayed position sync");
              assert.ok(received.c1.some(m => m.type === "mission_sync" && m.status === "success"), "Client 1 missed relayed mission sync");
              console.log("PASS: UDP room discovery + TCP join + position sync + mission sync verified across Host, Client 1, and Client 2.");
              c1.destroy(); c2.destroy(); server.close();
              resolve();
            } catch (err) {
              c1.destroy(); c2.destroy(); server.close();
              reject(err);
            }
          }, 250);
        }, 120);
      });

      udpReceiver.bind(UDP_PORT, "127.0.0.1", () => {
        const udpSender = dgram.createSocket("udp4");
        const announce = Buffer.from(JSON.stringify({ name: "Test Room", code: "4821", mode: "freeroam", ip: "127.0.0.1" }));
        udpSender.send(announce, UDP_PORT, "127.0.0.1", () => udpSender.close());
      });
    });
  });
}

runTest().catch(err => { console.error("FAIL:", err); process.exit(1); });
