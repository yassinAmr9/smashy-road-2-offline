// SMASHY ROAD 2 - OFFLINE EDITION: UI Controller, Menus, Mini-Map & Customizable Touch Controls
(function (global) {
  const I18N = global.I18N;
  const DATA = global.GAME_DATA;
  const STORAGE = global.STORAGE;
  const ENGINE = global.ENGINE;
  const MP = global.MULTIPLAYER;

  let toastTimer = null;
  let currentModal = null;

  function $(id) { return document.getElementById(id); }

  function applyLanguage() {
    const lang = STORAGE.get().settings.lang || "ar";
    I18N.setLang(lang);
    document.querySelectorAll("[data-i18n]").forEach(el => {
      el.textContent = I18N.t(el.getAttribute("data-i18n"));
    });
    $("langToggleBtn").textContent = lang === "ar" ? "EN" : "عربي";
    refreshMenuStats();
  }

  function applyTouchPrefs() {
    const s = STORAGE.get().settings;
    document.documentElement.style.setProperty("--touch-scale", s.touchScale || 1);
    document.documentElement.style.setProperty("--touch-opacity", s.touchOpacity || 0.85);
  }

  function refreshMenuStats() {
    const s = STORAGE.get();
    $("menuCoins").textContent = s.coins;
    $("menuLevel").textContent = s.level;
    $("menuHighScore").textContent = s.highScore;
  }

  function showToast(text) {
    const el = $("toast");
    el.textContent = text;
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), 2600);
  }

  function openModal(html, name) {
    currentModal = name || "modal";
    $("modalContent").innerHTML = html;
    $("modalBackdrop").classList.remove("hidden");
  }

  function closeModal() {
    currentModal = null;
    $("modalBackdrop").classList.add("hidden");
    $("modalContent").innerHTML = "";
  }

  function enterPlayUI(options) {
    closeModal();
    $("mainMenu").classList.add("hidden");
    $("hud").classList.remove("hidden");
    $("touchControls").classList.remove("hidden");
    applyTouchPrefs();
    ENGINE.startGame(options || {});
  }

  function returnToMenu() {
    closeModal();
    ENGINE.setPaused(false);
    ENGINE.setMode("menu");
    ENGINE.refreshPreview();
    $("hud").classList.add("hidden");
    $("touchControls").classList.add("hidden");
    $("mainMenu").classList.remove("hidden");
    refreshMenuStats();
  }

  function drawMiniMap(hud) {
    const c = $("miniMapCanvas");
    if (!c) return;
    const ctx = c.getContext("2d");
    const w = c.width, h = c.height;
    ctx.clearRect(0, 0, w, h);

    const scale = w / 860;
    const cx = w / 2, cy = h / 2;

    // Regions tint
    DATA.REGIONS.forEach(r => {
      if (r.id === "highway") return;
      const [x1, z1, x2, z2] = r.bounds;
      ctx.fillStyle = r.color;
      ctx.fillRect(cx + x1 * scale, cy + z1 * scale, (x2 - x1) * scale, (z2 - z1) * scale);
    });

    // Ring highway
    ctx.strokeStyle = "#1f2937";
    ctx.lineWidth = 3;
    ctx.strokeRect(cx - 355 * scale, cy - 355 * scale, 710 * scale, 710 * scale);

    // Checkpoint
    if (hud.checkpoint) {
      ctx.fillStyle = "#00f5d4";
      ctx.beginPath();
      ctx.arc(cx + hud.checkpoint.x * scale, cy + hud.checkpoint.z * scale, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Remote players
    const mp = MP.getState();
    if (mp.active) {
      Object.values(mp.players).forEach(p => {
        if (p.id === mp.myId) return;
        ctx.fillStyle = "#38bdf8";
        ctx.beginPath();
        ctx.arc(cx + (p.x || 0) * scale, cy + (p.z || 0) * scale, 3.5, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Cops
    ctx.fillStyle = "#ef233c";
    (hud.cops || []).forEach(cp => {
      ctx.fillRect(cx + cp.x * scale - 2, cy + cp.z * scale - 2, 4, 4);
    });

    // Player arrow
    ctx.fillStyle = "#ffbe0b";
    ctx.beginPath();
    ctx.arc(cx + hud.playerX * scale, cy + hud.playerZ * scale, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  function updateHud(hud) {
    $("hudScore").textContent = hud.score;
    $("speedVal").textContent = hud.speed;
    $("hudHpFill").style.width = hud.hp + "%";
    const reg = DATA.REGIONS.find(r => r.id === hud.region);
    $("hudRegion").textContent = reg ? reg.name[I18N.getLang()] : hud.region;

    // Wanted stars
    let stars = "";
    for (let i = 1; i <= 5; i++) {
      stars += `<span class="${i <= hud.wanted ? "active" : ""}">★</span>`;
    }
    $("hudWanted").innerHTML = stars;

    // Enter / Exit label
    $("tbtnExit").textContent = hud.inVehicle ? I18N.t("exitCar") : I18N.t("enterCar");

    // Mission bar
    const mh = $("missionHud");
    if (hud.mission) {
      mh.classList.remove("hidden");
      $("missionHudName").textContent = hud.mission.name;
      $("missionHudTime").textContent = hud.mission.timeLeft !== null ? `⏱ ${hud.mission.timeLeft}s` : "";
      $("missionHudFill").style.width = hud.mission.progress + "%";
    } else {
      mh.classList.add("hidden");
    }

    drawMiniMap(hud);
  }

  // ─── MODAL SCREENS ──────────────────────────────────────────
  function openGarage() {
    global.AUDIO.playClick();
    const s = STORAGE.get();
    const lang = I18N.getLang();
    const cards = DATA.VEHICLES.map(v => {
      const owned = s.unlockedVehicles.includes(v.id);
      const selected = s.selectedVehicle === v.id;
      const hex = "#" + v.color.toString(16).padStart(6, "0");
      return `
        <div class="card ${selected ? "selected" : ""}">
          <div>
            <div class="swatch" style="background:${hex}">${v.category.toUpperCase()}</div>
            <h3 style="margin-top:8px">${v.name[lang]}</h3>
            <div class="stat-row"><span>${I18N.t("statTopSpeed")}</span><div class="stat-bar"><div style="width:${Math.min(100, v.maxSpeed * 1.5)}%"></div></div></div>
            <div class="stat-row"><span>${I18N.t("statAccel")}</span><div class="stat-bar"><div style="width:${Math.min(100, v.accel * 2)}%"></div></div></div>
            <div class="stat-row"><span>${I18N.t("statArmor")}</span><div class="stat-bar"><div style="width:${Math.min(100, v.armor / 2.6)}%"></div></div></div>
          </div>
          ${owned
            ? `<button class="btn btn-sm ${selected ? "btn-success" : ""}" onclick="UI.selectVehicle('${v.id}')">${selected ? I18N.t("selected") : I18N.t("select")}</button>`
            : `<button class="btn btn-sm btn-play" style="padding:7px 10px;font-size:12px" onclick="UI.buyVehicle('${v.id}')">🪙 ${v.price} ${I18N.t("buy")}</button>`
          }
        </div>`;
    }).join("");

    openModal(`
      <div class="modal-header">
        <h2>${I18N.t("garage")} — 🪙 ${s.coins}</h2>
        <button class="btn btn-sm" onclick="UI.closeModal()">${I18N.t("close")}</button>
      </div>
      <div class="card-grid">${cards}</div>
    `, "garage");
  }

  function selectVehicle(id) {
    const s = STORAGE.get();
    s.selectedVehicle = id;
    STORAGE.save();
    ENGINE.refreshPreview();
    global.AUDIO.playClick();
    openGarage();
  }

  function buyVehicle(id) {
    const s = STORAGE.get();
    const v = DATA.VEHICLES.find(x => x.id === id);
    if (!v) return;
    if (s.coins < v.price) { showToast(I18N.t("notEnoughCoins")); return; }
    s.coins -= v.price;
    s.unlockedVehicles.push(id);
    s.selectedVehicle = id;
    if (s.unlockedVehicles.length >= 4 && !s.achievements.includes("a_garage_4")) {
      s.achievements.push("a_garage_4");
      s.coins += 300;
    }
    STORAGE.save();
    ENGINE.refreshPreview();
    global.AUDIO.playPickup();
    refreshMenuStats();
    openGarage();
  }

  function openCharacters() {
    global.AUDIO.playClick();
    const s = STORAGE.get();
    const lang = I18N.getLang();
    const cards = DATA.CHARACTERS.map(c => {
      const owned = s.unlockedCharacters.includes(c.id);
      const selected = s.selectedCharacter === c.id;
      const hex = "#" + c.shirt.toString(16).padStart(6, "0");
      return `
        <div class="card ${selected ? "selected" : ""}">
          <div>
            <div class="swatch" style="background:${hex}">${c.role[lang]}</div>
            <h3 style="margin-top:8px">${c.name[lang]}</h3>
            <p>Speed Bonus: +${Math.round((c.speedBonus - 1) * 100)}%</p>
          </div>
          ${owned
            ? `<button class="btn btn-sm ${selected ? "btn-success" : ""}" onclick="UI.selectChar('${c.id}')">${selected ? I18N.t("selected") : I18N.t("select")}</button>`
            : `<button class="btn btn-sm btn-play" style="padding:7px 10px;font-size:12px" onclick="UI.buyChar('${c.id}')">🪙 ${c.price} ${I18N.t("buy")}</button>`
          }
        </div>`;
    }).join("");

    openModal(`
      <div class="modal-header">
        <h2>${I18N.t("characters")} — 🪙 ${s.coins}</h2>
        <button class="btn btn-sm" onclick="UI.closeModal()">${I18N.t("close")}</button>
      </div>
      <div class="card-grid">${cards}</div>
    `, "characters");
  }

  function selectChar(id) {
    STORAGE.get().selectedCharacter = id;
    STORAGE.save();
    ENGINE.refreshPreview();
    global.AUDIO.playClick();
    openCharacters();
  }

  function buyChar(id) {
    const s = STORAGE.get();
    const c = DATA.CHARACTERS.find(x => x.id === id);
    if (!c) return;
    if (s.coins < c.price) { showToast(I18N.t("notEnoughCoins")); return; }
    s.coins -= c.price;
    s.unlockedCharacters.push(id);
    s.selectedCharacter = id;
    STORAGE.save();
    ENGINE.refreshPreview();
    global.AUDIO.playPickup();
    refreshMenuStats();
    openCharacters();
  }

  function openMissions() {
    global.AUDIO.playClick();
    const s = STORAGE.get();
    const lang = I18N.getLang();
    const cards = DATA.MISSIONS.map(m => {
      const done = s.completedMissions.includes(m.id);
      return `
        <div class="card ${done ? "completed" : ""}">
          <div>
            <span class="badge">${I18N.t("missionTypes." + m.type)}</span>
            <h3 style="margin-top:6px">${m.name[lang]}</h3>
            <p>${m.desc[lang]}</p>
            <p style="margin-top:6px; color:#ffbe0b; font-weight:800;">🪙 +${m.rewardCoins} | XP +${m.rewardXp}</p>
          </div>
          <button class="btn btn-sm ${done ? "btn-success" : "btn-play"}" style="padding:7px 10px;font-size:12px" onclick="UI.startMission('${m.id}')">${I18N.t("startMission")}</button>
        </div>`;
    }).join("");

    openModal(`
      <div class="modal-header">
        <h2>${I18N.t("missions")} (${s.completedMissions.length}/${DATA.MISSIONS.length})</h2>
        <button class="btn btn-sm" onclick="UI.closeModal()">${I18N.t("close")}</button>
      </div>
      <div class="card-grid">${cards}</div>
    `, "missions");
  }

  function openCollection() {
    global.AUDIO.playClick();
    const s = STORAGE.get();
    const lang = I18N.getLang();
    const cards = DATA.COLLECTIBLES.map(c => {
      const found = s.collectibles.includes(c.id);
      const reg = DATA.REGIONS.find(r => r.id === c.region);
      return `
        <div class="card ${found ? "completed" : ""}">
          <h3>${found ? "💎" : "🔒"} ${c.name[lang]}</h3>
          <p>${reg ? reg.name[lang] : c.region}</p>
        </div>`;
    }).join("");
    openModal(`
      <div class="modal-header">
        <h2>${I18N.t("collection")} (${s.collectibles.length}/${DATA.COLLECTIBLES.length})</h2>
        <button class="btn btn-sm" onclick="UI.closeModal()">${I18N.t("close")}</button>
      </div>
      <div class="card-grid">${cards}</div>
    `, "collection");
  }

  function openAchievements() {
    global.AUDIO.playClick();
    const s = STORAGE.get();
    const lang = I18N.getLang();
    const cards = DATA.ACHIEVEMENTS.map(a => {
      const got = s.achievements.includes(a.id);
      return `
        <div class="card ${got ? "completed" : ""}">
          <h3>${got ? "🏅" : "⚪"} ${a.name[lang]}</h3>
          <p>${a.desc[lang]}</p>
          <p style="color:#ffbe0b;font-weight:800">🪙 +${a.reward}</p>
        </div>`;
    }).join("");

    const lb = s.leaderboard.map((e, i) => `
      <div class="leaderboard-row">
        <span>#${i + 1} ${e.name}</span>
        <span style="color:#ffbe0b">🏆 ${e.score} | ⏱ ${e.time}s</span>
      </div>`).join("");

    openModal(`
      <div class="modal-header">
        <h2>${I18N.t("achievements")} (${s.achievements.length}/${DATA.ACHIEVEMENTS.length})</h2>
        <button class="btn btn-sm" onclick="UI.closeModal()">${I18N.t("close")}</button>
      </div>
      <div class="card-grid" style="margin-bottom:16px">${cards}</div>
      <h3 style="color:#00f5d4;margin-bottom:8px">${I18N.t("leaderboard")}</h3>
      ${lb}
    `, "achievements");
  }

  function openSettings() {
    global.AUDIO.playClick();
    const s = STORAGE.get().settings;
    openModal(`
      <div class="modal-header">
        <h2>${I18N.t("settings")}</h2>
        <button class="btn btn-sm" onclick="UI.closeModal()">${I18N.t("close")}</button>
      </div>
      <div class="form-row">
        <label>${I18N.t("playerName")}</label>
        <input id="setName" class="input" value="${s.playerName}" maxlength="14" />
      </div>
      <div class="form-row">
        <label>${I18N.t("language")}</label>
        <select id="setLang">
          <option value="ar" ${s.lang === "ar" ? "selected" : ""}>العربية (AR)</option>
          <option value="en" ${s.lang === "en" ? "selected" : ""}>English (EN)</option>
        </select>
      </div>
      <div class="form-row">
        <label>${I18N.t("graphics")}</label>
        <select id="setGfx">
          <option value="low" ${s.graphics === "low" ? "selected" : ""}>${I18N.t("low")}</option>
          <option value="medium" ${s.graphics === "medium" ? "selected" : ""}>${I18N.t("medium")}</option>
          <option value="high" ${s.graphics === "high" ? "selected" : ""}>${I18N.t("high")}</option>
        </select>
      </div>
      <div class="form-row">
        <label>${I18N.t("weather")}</label>
        <select id="setWeather">
          <option value="auto" ${s.weather === "auto" ? "selected" : ""}>${I18N.t("auto")}</option>
          <option value="clear" ${s.weather === "clear" ? "selected" : ""}>${I18N.t("clear")}</option>
          <option value="rain" ${s.weather === "rain" ? "selected" : ""}>${I18N.t("rain")}</option>
        </select>
      </div>
      <div class="form-row">
        <label>${I18N.t("sfxVolume")}</label>
        <input id="setSfx" type="range" min="0" max="1" step="0.05" value="${s.sfxVolume}" />
      </div>
      <div class="form-row">
        <label>${I18N.t("musicVolume")}</label>
        <input id="setMusic" type="range" min="0" max="1" step="0.05" value="${s.musicVolume}" />
      </div>
      <div class="form-row">
        <label>${I18N.t("touchScale")}</label>
        <input id="setTScale" type="range" min="0.7" max="1.35" step="0.05" value="${s.touchScale}" />
      </div>
      <div class="form-row">
        <label>${I18N.t("touchOpacity")}</label>
        <input id="setTOpac" type="range" min="0.35" max="1" step="0.05" value="${s.touchOpacity}" />
      </div>
      <div style="display:flex;gap:10px;justify-content:space-between;margin-top:16px">
        <button class="btn btn-sm btn-danger" onclick="UI.resetProgress()">${I18N.t("resetSave")}</button>
        <button class="btn btn-success" onclick="UI.saveSettings()">OK</button>
      </div>
    `, "settings");
  }

  function saveSettings() {
    const s = STORAGE.get().settings;
    s.playerName = ($("setName").value || "Player").trim();
    s.lang = $("setLang").value;
    s.graphics = $("setGfx").value;
    s.weather = $("setWeather").value;
    s.sfxVolume = parseFloat($("setSfx").value);
    s.musicVolume = parseFloat($("setMusic").value);
    s.touchScale = parseFloat($("setTScale").value);
    s.touchOpacity = parseFloat($("setTOpac").value);
    STORAGE.save();
    global.AUDIO.setVolumes(s.sfxVolume, s.musicVolume);
    ENGINE.applyGraphicsSettings();
    applyTouchPrefs();
    applyLanguage();
    closeModal();
  }

  function resetProgress() {
    if (confirm(I18N.t("resetConfirm"))) {
      STORAGE.reset();
      ENGINE.refreshPreview();
      applyLanguage();
      closeModal();
    }
  }

  // ─── MULTIPLAYER LOBBY UI ───────────────────────────────────
  function openMultiplayer() {
    global.AUDIO.playClick();
    MP.detectBridge();
    const mp = MP.getState();
    const bridgeLabel = mp.bridgeType === "native" ? I18N.t("lanBridgeNative") : I18N.t("lanBridgeWeb");

    if (mp.active) {
      renderMpLobby();
      return;
    }

    const modeOpts = MP.MODES.map(m => `<option value="${m}">${I18N.t("mpModes." + m)}</option>`).join("");
    openModal(`
      <div class="modal-header">
        <h2>📡 ${I18N.t("multiplayer")}</h2>
        <button class="btn btn-sm" onclick="UI.closeModal()">${I18N.t("close")}</button>
      </div>
      <div class="badge" style="margin-bottom:12px">${bridgeLabel}</div>
      <p style="font-size:12px;color:#94a3b8;margin-bottom:14px">${I18N.t("hostIpHint")}</p>
      <div class="form-row">
        <label>${I18N.t("roomName")}</label>
        <input id="mpRoomName" class="input" value="Smashy Squad" maxlength="18" />
      </div>
      <div class="form-row">
        <label>${I18N.t("mode")}</label>
        <select id="mpModeSelect">${modeOpts}</select>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px">
        <button class="btn btn-play" style="padding:11px 22px;font-size:15px" onclick="UI.hostMp()">${I18N.t("hostGame")}</button>
        <button class="btn btn-mp" style="padding:11px 22px;font-size:15px" onclick="UI.scanMp()">${I18N.t("scanRooms")}</button>
      </div>
      <div class="form-row">
        <input id="mpJoinIp" class="input" placeholder="192.168.43.1" style="flex:1" />
        <button class="btn btn-sm btn-success" onclick="UI.joinMpByIp()">${I18N.t("joinByIp")}</button>
      </div>
      <div id="mpRoomsList" style="margin-top:12px;font-size:13px;color:#94a3b8">${I18N.t("noRooms")}</div>
    `, "mp");
  }

  function renderMpLobby() {
    const mp = MP.getState();
    const list = Object.values(mp.players).map(p => `
      <div class="mp-player-item">
        <span><strong>${p.name}</strong> ${p.id === mp.myId ? "(YOU)" : ""}</span>
        <span class="badge">${p.vehicleId || "sedan"} / ${p.charId || "runner"}</span>
      </div>`).join("");

    openModal(`
      <div class="modal-header">
        <h2>📡 ${mp.roomName} — #${mp.roomCode}</h2>
        <span class="badge">${mp.connected ? I18N.t("connected") : I18N.t("reconnecting")}</span>
      </div>
      <div style="font-size:13px;color:#cbd5e1;margin-bottom:10px">
        IP: <strong>${mp.hostIp}</strong> | ${I18N.t("mode")}: <strong>${I18N.t("mpModes." + mp.mode)}</strong> | ${I18N.t("players")}: <strong>${Object.keys(mp.players).length}/4</strong>
      </div>
      <div style="margin-bottom:14px">${list}</div>
      <div style="display:flex;gap:10px;justify-content:space-between">
        <button class="btn btn-danger btn-sm" onclick="UI.leaveMp()">${I18N.t("leaveRoom")}</button>
        ${mp.isHost
          ? `<button class="btn btn-success" onclick="UI.startMpMatch()">${I18N.t("startMatch")}</button>`
          : `<span style="color:#ffbe0b;font-weight:800;font-size:13px">${I18N.t("waitingForHost")}</span>`
        }
      </div>
    `, "mpLobby");
  }

  function hostMp() {
    MP.hostRoom($("mpRoomName").value, $("mpModeSelect").value);
    renderMpLobby();
  }
  function scanMp() {
    const list = $("mpRoomsList");
    if (list) list.textContent = I18N.t("scanning");
    MP.scanRooms();
  }
  function joinMpByIp() {
    const ip = ($("mpJoinIp").value || "192.168.43.1").trim();
    MP.joinRoom(ip, "", "Local Room");
    renderMpLobby();
  }
  function leaveMp() {
    MP.leaveRoom();
    openMultiplayer();
  }
  function startMpMatch() {
    MP.startMatch();
  }

  function togglePause() {
    const st = ENGINE.getState();
    if (st.mode !== "playing") return;
    const next = !st.paused;
    ENGINE.setPaused(next);
    if (next) {
      openModal(`
        <div class="modal-header"><h2>${I18N.t("paused")}</h2></div>
        <div style="display:flex;flex-direction:column;gap:10px">
          <button class="btn btn-success" onclick="UI.resumeGame()">${I18N.t("resume")}</button>
          <button class="btn btn-play" style="padding:12px" onclick="UI.enterPlayUI()">${I18N.t("restart")}</button>
          <button class="btn btn-danger" onclick="UI.returnToMenu()">${I18N.t("mainMenu")}</button>
        </div>
      `, "pause");
    } else {
      closeModal();
    }
  }

  function showResults(res) {
    const title = res.success ? I18N.t("missionComplete") : I18N.t(res.reasonKey || "busted");
    const color = res.success ? "#06d6a0" : "#ef233c";
    openModal(`
      <div class="modal-header">
        <h2 style="color:${color}">${title}</h2>
        <span class="badge" style="font-size:16px">${I18N.t("rating")}: ${res.rating}</span>
      </div>
      ${res.missionName ? `<p style="font-weight:800;margin-bottom:8px;color:#00f5d4">${res.missionName}</p>` : ""}
      <div class="result-grid">
        <div class="result-tile"><div class="val">${res.score}</div><div class="lbl">${I18N.t("score")}</div></div>
        <div class="result-tile"><div class="val">${res.time}s</div><div class="lbl">${I18N.t("time")}</div></div>
        <div class="result-tile"><div class="val">${res.distance}m</div><div class="lbl">${I18N.t("distance")}</div></div>
        <div class="result-tile"><div class="val">+${res.coinsEarned}</div><div class="lbl">${I18N.t("coins")}</div></div>
        <div class="result-tile"><div class="val">+${res.xpEarned}</div><div class="lbl">${I18N.t("xp")}</div></div>
        <div class="result-tile"><div class="val">${res.collectibles}</div><div class="lbl">${I18N.t("collectibles")}</div></div>
      </div>
      ${res.unlockedNames.length ? `<div class="pill cyan" style="margin-bottom:12px">🎉 ${I18N.t("newUnlocks")}: ${res.unlockedNames.join(", ")}</div>` : ""}
      <div style="display:flex;gap:10px;justify-content:center;margin-top:12px">
        <button class="btn btn-play" style="padding:11px 24px" onclick="UI.enterPlayUI()">${I18N.t("playAgain")}</button>
        <button class="btn" onclick="UI.returnToMenu()">${I18N.t("mainMenu")}</button>
      </div>
    `, "results");
  }

  function bindTouchControls() {
    const base = $("joystickBase");
    const knob = $("joystickKnob");
    let activeTouchId = null;

    function handleJoy(clientX, clientY) {
      const rect = base.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxR = rect.width * 0.36;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const d = Math.hypot(dx, dy);
      if (d > maxR) { dx = (dx / d) * maxR; dy = (dy / d) * maxR; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      ENGINE.setInput("joyX", dx / maxR);
      ENGINE.setInput("joyY", dy / maxR);
    }

    base.addEventListener("touchstart", e => {
      e.preventDefault();
      const t = e.changedTouches[0];
      activeTouchId = t.identifier;
      handleJoy(t.clientX, t.clientY);
    }, { passive: false });
    base.addEventListener("touchmove", e => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === activeTouchId) handleJoy(t.clientX, t.clientY);
      }
    }, { passive: false });
    const resetJoy = () => {
      activeTouchId = null;
      knob.style.transform = "translate(0px, 0px)";
      ENGINE.setInput("joyX", 0);
      ENGINE.setInput("joyY", 0);
    };
    base.addEventListener("touchend", resetJoy);
    base.addEventListener("touchcancel", resetJoy);

    function bindHold(id, inputKey) {
      const el = $(id);
      const on = (e) => { e.preventDefault(); el.classList.add("active"); ENGINE.setInput(inputKey, true); };
      const off = (e) => { e.preventDefault(); el.classList.remove("active"); ENGINE.setInput(inputKey, false); };
      el.addEventListener("touchstart", on, { passive: false });
      el.addEventListener("touchend", off, { passive: false });
      el.addEventListener("touchcancel", off, { passive: false });
      el.addEventListener("mousedown", on);
      el.addEventListener("mouseup", off);
      el.addEventListener("mouseleave", off);
    }

    bindHold("tbtnGas", "gas");
    bindHold("tbtnBrake", "brake");
    $("tbtnExit").addEventListener("click", () => ENGINE.toggleEnterExitVehicle());
    $("tbtnJump").addEventListener("touchstart", e => { e.preventDefault(); ENGINE.setInput("jumpPressed", true); ENGINE.setInput("drift", true); }, { passive: false });
    $("tbtnJump").addEventListener("touchend", () => ENGINE.setInput("drift", false));
    $("tbtnJump").addEventListener("mousedown", () => { ENGINE.setInput("jumpPressed", true); ENGINE.setInput("drift", true); });
    $("tbtnJump").addEventListener("mouseup", () => ENGINE.setInput("drift", false));
  }

  function boot() {
    applyLanguage();
    const s = STORAGE.get().settings;
    global.AUDIO.setVolumes(s.sfxVolume, s.musicVolume);

    ENGINE.init($("gameCanvas"), {
      onHudUpdate: updateHud,
      onToast: showToast,
      onRunEnd: showResults,
      onRegionChange: (r) => {
        const reg = DATA.REGIONS.find(x => x.id === r);
        if (reg) showToast("📍 " + reg.name[I18N.getLang()]);
      },
      onAchievement: (ach) => {
        showToast("🏅 " + ach.name[I18N.getLang()] + ` (+${ach.reward})`);
        global.AUDIO.playPickup();
      }
    });

    MP.setListeners({
      onLobbyUpdate: () => { if (currentModal === "mpLobby") renderMpLobby(); },
      onRoomsFound: (rooms) => {
        const el = $("mpRoomsList");
        if (!el) return;
        if (!rooms.length) { el.textContent = I18N.t("noRooms"); return; }
        el.innerHTML = rooms.map(r => `
          <div class="mp-player-item">
            <span><strong>${r.name}</strong> (#${r.code}) — ${r.ip}</span>
            <button class="btn btn-sm btn-success" onclick="MULTIPLAYER.joinRoom('${r.ip}','${r.code}','${r.name}');UI.renderMpLobby()">${I18N.t("joinGame")}</button>
          </div>`).join("");
      },
      onMatchStart: (info) => {
        enterPlayUI({ mpMode: info.mode });
      }
    });

    $("btnPlay").onclick = () => enterPlayUI();
    $("btnMultiplayer").onclick = openMultiplayer;
    $("btnGarage").onclick = openGarage;
    $("btnCharacters").onclick = openCharacters;
    $("btnMissions").onclick = openMissions;
    $("btnCollection").onclick = openCollection;
    $("btnAchievements").onclick = openAchievements;
    $("btnSettings").onclick = openSettings;
    $("btnHudPause").onclick = togglePause;
    $("btnHudCam").onclick = () => ENGINE.cycleCamera();
    $("langToggleBtn").onclick = () => {
      const s = STORAGE.get().settings;
      s.lang = s.lang === "ar" ? "en" : "ar";
      STORAGE.save();
      applyLanguage();
    };

    bindTouchControls();
  }

  global.UI = {
    boot,
    closeModal,
    enterPlayUI,
    returnToMenu,
    resumeGame: () => { ENGINE.setPaused(false); closeModal(); },
    togglePause,
    selectVehicle,
    buyVehicle,
    selectChar,
    buyChar,
    startMission: (id) => enterPlayUI({ missionId: id }),
    saveSettings,
    resetProgress,
    hostMp,
    scanMp,
    joinMpByIp,
    leaveMp,
    startMpMatch,
    renderMpLobby
  };

  window.addEventListener("DOMContentLoaded", boot);
})(window);
