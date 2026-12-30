// SMASHY ROAD 2 - OFFLINE EDITION: Real Offline Local Multiplayer Manager (LAN / Hotspot / Wi-Fi)
// Uses AndroidLan native Java UDP/TCP bridge inside APK, with local WebSocket/BroadcastChannel support for testing.
(function (global) {
  const MAX_PLAYERS = 4;
  const MODES = ["freeroam", "survival", "race", "challenge", "hideseek", "highscore"];

  let state = {
    active: false,
    isHost: false,
    roomName: "Smashy Room",
    roomCode: "",
    hostIp: "",
    mode: "freeroam",
    connected: false,
    reconnecting: false,
    myId: "p_" + Math.random().toString(36).slice(2, 8),
    players: {}, // id -> { id, name, charId, vehicleId, x, y, z, rot, speed, inVehicle, score, wanted, ready, lastSeen }
    discoveredRooms: [],
    started: false,
    bridgeType: "none"
  };

  let listeners = {
    onLobbyUpdate: null,
    onMatchStart: null,
    onRoomsFound: null,
    onStateChange: null,
    onRemotePlayerUpdate: null,
    onMissionSync: null
  };

  let broadcastChan = null;
  let ws = null;
  let syncTimer = null;
  let reconnectTimer = null;

  function detectBridge() {
    if (global.AndroidLan && typeof global.AndroidLan.hostRoom === "function") {
      state.bridgeType = "native";
    } else if (typeof BroadcastChannel !== "undefined") {
      state.bridgeType = "web";
    } else {
      state.bridgeType = "none";
    }
    return state.bridgeType;
  }

  function emit(name, payload) {
    if (typeof listeners[name] === "function") listeners[name](payload);
  }

  function genCode() {
    return String(Math.floor(1000 + Math.random() * 9000));
  }

  function getMyInfo() {
    const s = global.STORAGE.get();
    return {
      id: state.myId,
      name: s.settings.playerName || "Player",
      charId: s.selectedCharacter,
      vehicleId: s.selectedVehicle,
      ready: true,
      lastSeen: Date.now()
    };
  }

  // Called from Android Java native bridge via evaluateJavascript
  global.__onLanMessage = function (rawJson) {
    try {
      const msg = typeof rawJson === "string" ? JSON.parse(rawJson) : rawJson;
      handlePacket(msg);
    } catch (e) {
      console.warn("LAN parse error:", e);
    }
  };

  global.__onLanRoomFound = function (rawJson) {
    try {
      const room = typeof rawJson === "string" ? JSON.parse(rawJson) : rawJson;
      const idx = state.discoveredRooms.findIndex(r => r.code === room.code || r.ip === room.ip);
      if (idx >= 0) state.discoveredRooms[idx] = room;
      else state.discoveredRooms.push(room);
      emit("onRoomsFound", state.discoveredRooms.slice());
    } catch (e) {
      console.warn("LAN room parse error:", e);
    }
  };

  global.__onLanStatus = function (status, info) {
    if (status === "connected" || status === "hosting") {
      state.connected = true;
      state.reconnecting = false;
      if (info && status === "hosting") state.hostIp = info;
    } else if (status === "disconnected") {
      state.connected = false;
      if (state.active && !state.isHost) {
        state.reconnecting = true;
        attemptReconnect();
      }
    }
    emit("onStateChange", Object.assign({}, state));
  };

  function sendPacket(packet) {
    const json = JSON.stringify(packet);
    if (state.bridgeType === "native") {
      try {
        global.AndroidLan.sendPacket(json);
      } catch (e) {
        console.warn("AndroidLan.sendPacket failed:", e);
      }
    } else if (ws && ws.readyState === 1) {
      ws.send(json);
    } else if (broadcastChan) {
      broadcastChan.postMessage(packet);
    }
  }

  function handlePacket(msg) {
    if (!msg || !msg.type) return;
    if (msg.senderId === state.myId) return;

    switch (msg.type) {
      case "room_announce":
        if (!state.active && msg.room) {
          const idx = state.discoveredRooms.findIndex(r => r.code === msg.room.code);
          if (idx >= 0) state.discoveredRooms[idx] = msg.room;
          else state.discoveredRooms.push(msg.room);
          emit("onRoomsFound", state.discoveredRooms.slice());
        }
        break;

      case "join_request":
        if (state.isHost && msg.player) {
          if (Object.keys(state.players).length < MAX_PLAYERS) {
            state.players[msg.player.id] = Object.assign({ x: 0, y: 0, z: 0, rot: 0, score: 0, speed: 0, inVehicle: true }, msg.player, { lastSeen: Date.now() });
            broadcastLobby();
          }
        }
        break;

      case "lobby_sync":
        if (!state.isHost && msg.players) {
          state.players = msg.players;
          state.mode = msg.mode || state.mode;
          state.roomName = msg.roomName || state.roomName;
          state.roomCode = msg.roomCode || state.roomCode;
          emit("onLobbyUpdate", Object.assign({}, state));
        }
        break;

      case "match_start":
        state.started = true;
        state.mode = msg.mode || state.mode;
        if (msg.players) state.players = msg.players;
        emit("onMatchStart", { mode: state.mode, players: state.players });
        break;

      case "player_state":
        if (msg.player && msg.player.id !== state.myId) {
          const existing = state.players[msg.player.id] || {};
          state.players[msg.player.id] = Object.assign({}, existing, msg.player, { lastSeen: Date.now() });
          emit("onRemotePlayerUpdate", state.players[msg.player.id]);
        }
        break;

      case "mission_sync":
        emit("onMissionSync", msg);
        break;

      case "player_leave":
        if (msg.senderId && state.players[msg.senderId]) {
          delete state.players[msg.senderId];
          emit("onLobbyUpdate", Object.assign({}, state));
        }
        break;
    }
  }

  function broadcastLobby() {
    sendPacket({
      type: "lobby_sync",
      senderId: state.myId,
      roomName: state.roomName,
      roomCode: state.roomCode,
      mode: state.mode,
      players: state.players
    });
    emit("onLobbyUpdate", Object.assign({}, state));
  }

  function hostRoom(roomName, mode) {
    detectBridge();
    leaveRoom();
    state.active = true;
    state.isHost = true;
    state.started = false;
    state.roomName = (roomName || "Smashy Room").slice(0, 20);
    state.roomCode = genCode();
    state.mode = MODES.includes(mode) ? mode : "freeroam";
    state.players = {};
    state.players[state.myId] = getMyInfo();

    if (state.bridgeType === "native") {
      const ip = global.AndroidLan.hostRoom(state.roomName, state.roomCode, state.mode);
      state.hostIp = ip || "Hotspot";
      state.connected = true;
    } else if (state.bridgeType === "web") {
      broadcastChan = new BroadcastChannel("smashy_road_2_lan");
      broadcastChan.onmessage = (e) => handlePacket(e.data);
      state.hostIp = "local-tab";
      state.connected = true;
      // Periodic room beacon
      syncTimer = setInterval(() => {
        if (state.active && state.isHost && !state.started) {
          sendPacket({
            type: "room_announce",
            senderId: state.myId,
            room: {
              name: state.roomName,
              code: state.roomCode,
              mode: state.mode,
              ip: state.hostIp,
              players: Object.keys(state.players).length
            }
          });
        }
      }, 1200);
    }

    emit("onStateChange", Object.assign({}, state));
    emit("onLobbyUpdate", Object.assign({}, state));
    return state;
  }

  function scanRooms() {
    detectBridge();
    state.discoveredRooms = [];
    if (state.bridgeType === "native") {
      global.AndroidLan.scanRooms();
    } else if (state.bridgeType === "web") {
      if (!broadcastChan) {
        broadcastChan = new BroadcastChannel("smashy_road_2_lan");
        broadcastChan.onmessage = (e) => handlePacket(e.data);
      }
    }
    emit("onRoomsFound", []);
  }

  function joinRoom(ip, code, roomName) {
    detectBridge();
    state.active = true;
    state.isHost = false;
    state.started = false;
    state.hostIp = ip || "192.168.43.1";
    state.roomCode = code || "";
    state.roomName = roomName || "Room";
    state.players = {};
    state.players[state.myId] = getMyInfo();

    if (state.bridgeType === "native") {
      global.AndroidLan.joinRoom(state.hostIp, state.roomCode);
      setTimeout(() => {
        sendPacket({ type: "join_request", senderId: state.myId, player: getMyInfo() });
      }, 400);
    } else if (state.bridgeType === "web") {
      if (!broadcastChan) {
        broadcastChan = new BroadcastChannel("smashy_road_2_lan");
        broadcastChan.onmessage = (e) => handlePacket(e.data);
      }
      state.connected = true;
      sendPacket({ type: "join_request", senderId: state.myId, player: getMyInfo() });
    }
    emit("onStateChange", Object.assign({}, state));
  }

  function attemptReconnect() {
    if (reconnectTimer || !state.active || state.isHost) return;
    reconnectTimer = setInterval(() => {
      if (!state.active || state.connected) {
        clearInterval(reconnectTimer);
        reconnectTimer = null;
        return;
      }
      if (state.bridgeType === "native") {
        global.AndroidLan.joinRoom(state.hostIp, state.roomCode);
        sendPacket({ type: "join_request", senderId: state.myId, player: getMyInfo() });
      }
    }, 2500);
  }

  function setMode(mode) {
    if (state.isHost && MODES.includes(mode)) {
      state.mode = mode;
      broadcastLobby();
    }
  }

  function startMatch() {
    if (!state.isHost) return;
    state.started = true;
    sendPacket({
      type: "match_start",
      senderId: state.myId,
      mode: state.mode,
      players: state.players
    });
    emit("onMatchStart", { mode: state.mode, players: state.players });
  }

  function sendPlayerState(pState) {
    if (!state.active) return;
    const s = global.STORAGE.get();
    const payload = {
      id: state.myId,
      name: s.settings.playerName || "Player",
      charId: s.selectedCharacter,
      vehicleId: pState.vehicleId,
      x: Math.round(pState.x * 100) / 100,
      y: Math.round(pState.y * 100) / 100,
      z: Math.round(pState.z * 100) / 100,
      rot: Math.round(pState.rot * 100) / 100,
      speed: Math.round(pState.speed * 10) / 10,
      inVehicle: !!pState.inVehicle,
      score: Math.round(pState.score || 0),
      wanted: pState.wanted || 0
    };
    state.players[state.myId] = Object.assign({}, state.players[state.myId], payload);
    sendPacket({ type: "player_state", senderId: state.myId, player: payload });
  }

  function sendMissionSync(missionId, progress, status) {
    if (!state.active) return;
    sendPacket({ type: "mission_sync", senderId: state.myId, missionId, progress, status });
  }

  function leaveRoom() {
    if (state.active) {
      sendPacket({ type: "player_leave", senderId: state.myId });
    }
    if (syncTimer) { clearInterval(syncTimer); syncTimer = null; }
    if (reconnectTimer) { clearInterval(reconnectTimer); reconnectTimer = null; }
    if (broadcastChan) { broadcastChan.close(); broadcastChan = null; }
    if (ws) { ws.close(); ws = null; }
    if (state.bridgeType === "native") {
      try { global.AndroidLan.leaveRoom(); } catch (e) {}
    }
    state.active = false;
    state.isHost = false;
    state.connected = false;
    state.reconnecting = false;
    state.started = false;
    state.players = {};
    emit("onStateChange", Object.assign({}, state));
  }

  detectBridge();

  global.MULTIPLAYER = {
    MODES,
    MAX_PLAYERS,
    getState: () => state,
    detectBridge,
    setListeners: (l) => { listeners = Object.assign({}, listeners, l); },
    hostRoom,
    scanRooms,
    joinRoom,
    setMode,
    startMatch,
    sendPlayerState,
    sendMissionSync,
    leaveRoom
  };
})(window);
