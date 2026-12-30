// SMASHY ROAD 2 - OFFLINE EDITION: Core 3D Game Engine
(function (global) {
  const DATA = global.GAME_DATA;
  const MODELS = global.MODELS;

  let renderer, scene, camera, sunLight, hemiLight, skyColor;
  let world = null;
  let running = false;
  let paused = false;
  let mode = "menu"; // menu | playing | ended
  let animId = null;
  let lastTime = 0;
  let elapsed = 0;
  let timeOfDay = 0.25; // 0..1
  let isRaining = false;
  let weatherTimer = 0;

  // Player state
  let player = {
    x: 0, y: 0, z: 24,
    vx: 0, vy: 0, vz: 0,
    rot: Math.PI,
    speed: 0,
    inVehicle: true,
    onGround: true,
    charMesh: null,
    charId: "runner",
    vehicle: null, // active vehicle object
    score: 0,
    distance: 0,
    runTime: 0,
    collectiblesFound: 0,
    wanted: 0,
    heat: 0,
    spotted: false,
    hideTimer: 0,
    bustedTimer: 0,
    camMode: 0, // 0: chase, 1: far, 2: top
    camYawOffset: 0,
    shake: 0,
    region: "city",
    mpMode: null
  };

  let vehicles = []; // { id, spec, mesh, x, y, z, rot, speed, vx, vy, vz, hp, maxHp, isPlayerOwned, isParked, wheelAngle }
  let traffic = [];  // { mesh, spec, pathIdx, ptIdx, x, z, rot, speed }
  let peds = [];     // { mesh, x, z, dir, speed, timer }
  let cops = [];     // { mesh, type, x, z, rot, speed, hp, maxHp }
  let chopper = null; // surveillance helicopter
  let roadblocks = []; // roadblock props
  let particles = []; // { mesh, vx, vy, vz, life, maxLife }
  let remotePlayers = {}; // id -> { mesh, charMesh, label, x, y, z, rot, vehicleId, inVehicle }
  let arrowMesh = null; // objective direction arrow above player

  // Active mission state
  let activeMission = null; // { spec, cpIndex, progress, elapsed, startScore, done }

  // Input state
  const input = {
    gas: false,
    brake: false,
    left: false,
    right: false,
    drift: false,
    joyX: 0,
    joyY: 0,
    jumpPressed: false,
    altUp: false,
    altDown: false
  };

  // Callbacks to UI
  let uiCallbacks = {
    onHudUpdate: null,
    onToast: null,
    onRunEnd: null,
    onRegionChange: null,
    onAchievement: null
  };

  let particleGeo = null;
  let mpSyncAccum = 0;

  function init(canvas, callbacks) {
    uiCallbacks = Object.assign({}, uiCallbacks, callbacks || {});
    const save = global.STORAGE.get();
    const quality = save.settings.graphics || "high";

    renderer = new THREE.WebGLRenderer({ canvas, antialias: quality !== "low", powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality === "low" ? 1 : (quality === "medium" ? 1.5 : 2)));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = quality !== "low";
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;

    scene = new THREE.Scene();
    skyColor = new THREE.Color(0x87ceeb);
    scene.background = skyColor;
    scene.fog = new THREE.FogExp2(0x9dd3ee, quality === "low" ? 0.0055 : 0.0036);

    camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.5, quality === "low" ? 260 : 480);

    hemiLight = new THREE.HemisphereLight(0xeef8ff, 0x4b6a3b, 0.85);
    scene.add(hemiLight);

    sunLight = new THREE.DirectionalLight(0xfff6e0, 1.05);
    sunLight.position.set(80, 130, 60);
    sunLight.castShadow = quality !== "low";
    const sSize = quality === "high" ? 2048 : 1024;
    sunLight.shadow.mapSize.width = sSize;
    sunLight.shadow.mapSize.height = sSize;
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 320;
    const d = 110;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    scene.add(sunLight);
    scene.add(sunLight.target);

    particleGeo = new THREE.BoxGeometry(0.6, 0.6, 0.6);

    world = global.WORLD.buildWorld(scene, quality);

    // Direction arrow pointing toward mission checkpoint
    arrowMesh = new THREE.Mesh(
      new THREE.ConeGeometry(0.7, 2.0, 4),
      new THREE.MeshBasicMaterial({ color: 0x00f5d4 })
    );
    arrowMesh.rotation.x = Math.PI / 2;
    arrowMesh.visible = false;
    scene.add(arrowMesh);

    spawnWorldEntities();
    setupPlayerPreview();
    bindInputs();

    window.addEventListener("resize", onResize);
    lastTime = performance.now();
    running = true;
    loop(lastTime);
  }

  function onResize() {
    if (!renderer || !camera) return;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }

  function applyGraphicsSettings() {
    const quality = global.STORAGE.get().settings.graphics || "high";
    if (!renderer) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality === "low" ? 1 : (quality === "medium" ? 1.5 : 2)));
    renderer.shadowMap.enabled = quality !== "low";
    sunLight.castShadow = quality !== "low";
    camera.far = quality === "low" ? 260 : 480;
    camera.updateProjectionMatrix();
    scene.fog.density = quality === "low" ? 0.0055 : 0.0036;
  }

  function getVehicleSpec(id) {
    return DATA.VEHICLES.find(v => v.id === id) || DATA.VEHICLES[0];
  }

  function getCharSpec(id) {
    return DATA.CHARACTERS.find(c => c.id === id) || DATA.CHARACTERS[0];
  }

  function spawnVehicle(vehicleId, x, z, rot, isPlayerOwned) {
    const spec = getVehicleSpec(vehicleId);
    const mesh = MODELS.createVehicleModel(spec);
    const y = spec.terrain === "water" ? 0.25 : 0;
    mesh.root.position.set(x, y, z);
    mesh.root.rotation.y = rot || 0;
    scene.add(mesh.root);
    const v = {
      id: vehicleId,
      spec,
      mesh,
      x, y, z,
      vx: 0, vy: 0, vz: 0,
      rot: rot || 0,
      speed: 0,
      hp: spec.armor,
      maxHp: spec.armor,
      isPlayerOwned: !!isPlayerOwned,
      wheelAngle: 0
    };
    vehicles.push(v);
    return v;
  }

  function spawnWorldEntities() {
    // Spawn parked world vehicles (boat at port, heli at airport, sports, taxi, suv, truck)
    world.spawnSpots.forEach(sp => {
      spawnVehicle(sp.vehicleId, sp.x, sp.z, sp.rot, false);
    });

    // Traffic AI cars cruising loops
    const tColors = [0x457b9d, 0xf4a261, 0x2a9d8f, 0xe9c46a, 0x6c757d, 0xffffff];
    const sedanSpec = getVehicleSpec("sedan");
    world.roadPaths.forEach((path, pIdx) => {
      for (let i = 0; i < 3; i++) {
        const ptIdx = i % path.length;
        const pt = path[ptIdx];
        const m = MODELS.createVehicleModel(sedanSpec, tColors[(pIdx * 3 + i) % tColors.length]);
        m.root.position.set(pt.x, 0, pt.z);
        scene.add(m.root);
        traffic.push({
          mesh: m,
          spec: sedanSpec,
          pathIdx: pIdx,
          ptIdx: (ptIdx + 1) % path.length,
          x: pt.x,
          z: pt.z,
          rot: 0,
          speed: 13 + (i % 3) * 3
        });
      }
    });

    // Pedestrian NPCs around city
    for (let i = 0; i < 14; i++) {
      const cSpec = DATA.CHARACTERS[i % DATA.CHARACTERS.length];
      const m = MODELS.createCharacterModel(cSpec);
      const px = -90 + ((i * 37) % 180);
      const pz = -80 + ((i * 53) % 160);
      m.root.position.set(px, 0, pz);
      scene.add(m.root);
      peds.push({ mesh: m, x: px, z: pz, dir: Math.random() * Math.PI * 2, speed: 3.2, timer: 2 + Math.random() * 4 });
    }

    // Surveillance Helicopter (hidden until Wanted >= 4)
    const heliSpec = getVehicleSpec("heli");
    const hMesh = MODELS.createVehicleModel(heliSpec, 0x1d3557);
    hMesh.root.visible = false;
    scene.add(hMesh.root);
    chopper = { mesh: hMesh, x: 0, y: 26, z: 0, active: false };
  }

  function setupPlayerPreview() {
    const save = global.STORAGE.get();
    if (player.charMesh) scene.remove(player.charMesh.root);
    player.charId = save.selectedCharacter;
    player.charMesh = MODELS.createCharacterModel(getCharSpec(player.charId));
    player.charMesh.root.position.set(player.x + 2.4, 0, player.z);
    scene.add(player.charMesh.root);

    if (player.vehicle) {
      scene.remove(player.vehicle.mesh.root);
      vehicles = vehicles.filter(v => v !== player.vehicle);
    }
    player.vehicle = spawnVehicle(save.selectedVehicle, 0, 24, Math.PI, true);
    player.x = 0;
    player.z = 24;
    player.y = player.vehicle.y;
    player.rot = Math.PI;
    player.charMesh.root.visible = !player.inVehicle;
    syncCollectiblesFromSave();
  }

  function syncCollectiblesFromSave() {
    const save = global.STORAGE.get();
    world.collectibleMeshes.forEach(cm => {
      const got = save.collectibles.includes(cm.id);
      cm.collected = got;
      cm.mesh.visible = !got;
    });
  }

  function clearCops() {
    cops.forEach(c => scene.remove(c.mesh.root));
    cops = [];
    roadblocks.forEach(r => scene.remove(r));
    roadblocks = [];
    if (chopper) {
      chopper.active = false;
      chopper.mesh.root.visible = false;
    }
  }

  function startGame(options) {
    global.AUDIO.unlock();
    const opts = options || {};
    mode = "playing";
    paused = false;
    clearCops();
    setupPlayerPreview();

    player.inVehicle = true;
    player.charMesh.root.visible = false;
    player.speed = 0;
    player.vx = 0; player.vy = 0; player.vz = 0;
    player.score = 0;
    player.distance = 0;
    player.runTime = 0;
    player.collectiblesFound = 0;
    player.wanted = 0;
    player.heat = 0;
    player.spotted = false;
    player.hideTimer = 0;
    player.bustedTimer = 0;
    player.mpMode = opts.mpMode || null;
    player.shake = 0;

    // If starting inside a boat, spawn at harbor water; if heli, spawn at airport pad
    if (player.vehicle.spec.terrain === "water") {
      player.x = 180; player.z = 256; player.y = 0.25;
      player.vehicle.x = 180; player.vehicle.z = 256; player.vehicle.y = 0.25;
      player.vehicle.mesh.root.position.set(180, 0.25, 256);
    } else if (player.vehicle.spec.terrain === "air") {
      player.x = 300; player.z = -180; player.y = 0;
      player.vehicle.x = 300; player.vehicle.z = -180; player.vehicle.y = 0;
      player.vehicle.mesh.root.position.set(300, 0, -180);
    }

    if (opts.missionId) {
      startMission(opts.missionId);
    } else {
      activeMission = null;
      world.beacon.visible = false;
      arrowMesh.visible = false;
    }

    const save = global.STORAGE.get();
    save.stats.runs += 1;
    if (opts.mpMode) {
      save.stats.multiplayerMatches += 1;
      unlockAchievement("a_multi_join");
    }
    unlockAchievement("a_first_drive");
    global.STORAGE.save();

    if (uiCallbacks.onToast) uiCallbacks.onToast(global.I18N.t("tipEnterCar"));
  }

  function startMission(missionId) {
    const spec = DATA.MISSIONS.find(m => m.id === missionId);
    if (!spec) return;
    activeMission = {
      spec,
      cpIndex: 0,
      progress: 0,
      elapsed: 0,
      startScore: player.score,
      done: false
    };
    if (spec.type === "survival") {
      player.wanted = Math.max(player.wanted, 1);
      player.heat = Math.max(player.heat, 30);
      spawnCopWave(1);
    }
    updateMissionBeacon();
    if (uiCallbacks.onToast) uiCallbacks.onToast(spec.name[global.I18N.getLang()]);
  }

  function cancelMission() {
    activeMission = null;
    world.beacon.visible = false;
    arrowMesh.visible = false;
  }

  function updateMissionBeacon() {
    if (!activeMission || !activeMission.spec.checkpoints) {
      world.beacon.visible = false;
      arrowMesh.visible = false;
      return;
    }
    const cp = activeMission.spec.checkpoints[activeMission.cpIndex];
    if (cp) {
      world.beacon.position.set(cp.x, 0, cp.z);
      world.beacon.visible = true;
      arrowMesh.visible = true;
    } else {
      world.beacon.visible = false;
      arrowMesh.visible = false;
    }
  }

  function finishRun(success, reasonKey) {
    if (mode !== "playing") return;
    mode = "ended";
    global.AUDIO.updateEngine(false, 0, 1, false);
    global.AUDIO.updateSiren(false, 0);
    global.AUDIO.playFanfare(success);

    const save = global.STORAGE.get();
    const score = Math.round(player.score);
    let coinsEarned = Math.floor(score * 0.12);
    let xpEarned = Math.floor(score * 0.15);
    const unlockedNames = [];

    if (activeMission && success) {
      coinsEarned += activeMission.spec.rewardCoins;
      xpEarned += activeMission.spec.rewardXp;
      if (!save.completedMissions.includes(activeMission.spec.id)) {
        save.completedMissions.push(activeMission.spec.id);
        save.stats.missionsCompleted += 1;
      }
      if (activeMission.spec.unlockChar && !save.unlockedCharacters.includes(activeMission.spec.unlockChar)) {
        save.unlockedCharacters.push(activeMission.spec.unlockChar);
        const cs = getCharSpec(activeMission.spec.unlockChar);
        unlockedNames.push(cs.name[global.I18N.getLang()]);
      }
      if (save.stats.missionsCompleted >= 1) unlockAchievement("a_mission_1");
      if (save.stats.missionsCompleted >= 5) unlockAchievement("a_mission_5");
    }

    save.coins += coinsEarned;
    if (score > save.highScore) save.highScore = score;
    if (player.runTime > save.bestTime) save.bestTime = Math.round(player.runTime);
    save.stats.totalDistance += Math.round(player.distance);
    save.stats.totalTime += Math.round(player.runTime);
    if (save.stats.totalDistance >= 5000) unlockAchievement("a_distance_5k");
    if (score >= 2000) unlockAchievement("a_score_2000");

    global.STORAGE.addXp(xpEarned);
    global.STORAGE.addLeaderboardEntry(save.settings.playerName, score, player.runTime);
    global.STORAGE.save();

    if (global.MULTIPLAYER.getState().active && activeMission) {
      global.MULTIPLAYER.sendMissionSync(activeMission.spec.id, 100, success ? "success" : "failed");
    }

    const result = {
      success,
      reasonKey,
      time: Math.round(player.runTime),
      distance: Math.round(player.distance),
      score,
      collectibles: player.collectiblesFound,
      coinsEarned,
      xpEarned,
      unlockedNames,
      rating: score >= 2000 ? "S" : (score >= 1200 ? "A" : (score >= 600 ? "B" : "C")),
      missionName: activeMission ? activeMission.spec.name[global.I18N.getLang()] : null
    };
    activeMission = null;
    world.beacon.visible = false;
    arrowMesh.visible = false;

    if (uiCallbacks.onRunEnd) uiCallbacks.onRunEnd(result);
  }

  function unlockAchievement(id) {
    const save = global.STORAGE.get();
    if (save.achievements.includes(id)) return;
    const ach = DATA.ACHIEVEMENTS.find(a => a.id === id);
    if (!ach) return;
    save.achievements.push(id);
    save.coins += ach.reward;
    global.STORAGE.save();
    if (uiCallbacks.onAchievement) uiCallbacks.onAchievement(ach);
  }

  function toggleEnterExitVehicle() {
    if (mode !== "playing") return;
    if (player.inVehicle) {
      // Exit vehicle
      player.inVehicle = false;
      player.charMesh.root.visible = true;
      const sideX = Math.cos(player.rot) * 2.4;
      const sideZ = -Math.sin(player.rot) * 2.4;
      player.x = player.vehicle.x + sideX;
      player.z = player.vehicle.z + sideZ;
      player.y = Math.max(0, player.vehicle.y);
      player.charMesh.root.position.set(player.x, player.y, player.z);
      player.speed = 0;
      global.AUDIO.playDoor();
      global.AUDIO.updateEngine(false, 0, 1, false);
    } else {
      // Enter nearest vehicle within 6m
      let nearest = null;
      let bestDist = 6.5;
      for (const v of vehicles) {
        const d = Math.hypot(v.x - player.x, v.z - player.z);
        if (d < bestDist) { bestDist = d; nearest = v; }
      }
      if (nearest) {
        player.vehicle = nearest;
        player.inVehicle = true;
        player.charMesh.root.visible = false;
        player.x = nearest.x;
        player.z = nearest.z;
        player.y = nearest.y;
        player.rot = nearest.rot;
        global.AUDIO.playDoor();
        unlockAchievement("a_first_drive");
      }
    }
  }

  function spawnParticle(x, y, z, color, vx, vy, vz, life) {
    if (particles.length > 90) return;
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 });
    const mesh = new THREE.Mesh(particleGeo, mat);
    mesh.position.set(x, y, z);
    const s = 0.4 + Math.random() * 0.6;
    mesh.scale.set(s, s, s);
    scene.add(mesh);
    particles.push({ mesh, vx, vy, vz, life, maxLife: life });
  }

  function spawnCopWave(wantedLevel) {
    const desired = Math.min(6, wantedLevel + 1);
    while (cops.length < desired) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 52 + Math.random() * 25;
      const cx = Math.max(-390, Math.min(390, player.x + Math.cos(angle) * dist));
      const cz = Math.max(-390, Math.min(390, player.z + Math.sin(angle) * dist));
      const specId = wantedLevel >= 3 && Math.random() > 0.5 ? "suv" : "police";
      const spec = getVehicleSpec(specId);
      const m = MODELS.createVehicleModel(spec, wantedLevel >= 3 ? 0x111827 : 0x1d3557);
      m.root.position.set(cx, 0, cz);
      scene.add(m.root);
      cops.push({
        mesh: m,
        spec,
        x: cx,
        z: cz,
        rot: 0,
        speed: 22 + wantedLevel * 3.8,
        hp: 100
      });
    }
    if (wantedLevel >= 4 && chopper) {
      chopper.active = true;
      chopper.mesh.root.visible = true;
    }
    if (wantedLevel >= 3 && roadblocks.length < 2) {
      const rb = new THREE.Group();
      for (let i = -2; i <= 2; i++) {
        const b = MODELS.box(2.2, 1.3, 0.9, i % 2 === 0 ? 0xff0033 : 0xffffff);
        b.position.set(i * 2.6, 0.65, 0);
        rb.add(b);
      }
      rb.position.set(player.x + Math.sin(player.rot) * 65, 0, player.z + Math.cos(player.rot) * 65);
      rb.rotation.y = player.rot;
      scene.add(rb);
      roadblocks.push(rb);
    }
  }

  function resolveCollisions(x, z, radius, speed, isVehicle) {
    let hit = false;
    let nx = x, nz = z;
    for (const col of world.colliders) {
      if (col.broken) continue;
      const dx = nx - col.x;
      const dz = nz - col.z;
      const px = col.hw + radius - Math.abs(dx);
      const pz = col.hd + radius - Math.abs(dz);
      if (px > 0 && pz > 0) {
        if (col.destructible && isVehicle && Math.abs(speed) > 9) {
          // Knock prop flying!
          col.broken = true;
          col.vx = Math.sign(dx || 1) * (8 + Math.abs(speed) * 0.6);
          col.vz = Math.sign(dz || 1) * (8 + Math.abs(speed) * 0.6);
          col.vy = 8 + Math.random() * 5;
          col.rx = (Math.random() - 0.5) * 10;
          col.rz = (Math.random() - 0.5) * 10;
          player.score += 15;
          player.heat += 5;
          global.STORAGE.get().stats.totalCollisions += 1;
          global.AUDIO.playCrash(0.45);
          spawnParticle(col.x, 1.2, col.z, 0xf9c74f, col.vx * 0.3, 6, col.vz * 0.3, 0.5);
          continue;
        }
        hit = true;
        if (px < pz) nx += dx > 0 ? px : -px;
        else nz += dz > 0 ? pz : -pz;
      }
    }
    // World boundary clamp
    const bound = DATA.WORLD_SIZE - 4;
    if (nx < -bound) { nx = -bound; hit = true; }
    if (nx > bound) { nx = bound; hit = true; }
    if (nz < -bound) { nz = -bound; hit = true; }
    if (nz > bound) { nz = bound; hit = true; }
    return { x: nx, z: nz, hit };
  }

  function updateDayNightAndWeather(dt) {
    const save = global.STORAGE.get();
    if (save.settings.dayNight) {
      timeOfDay = (timeOfDay + dt * 0.008) % 1;
    } else {
      timeOfDay = 0.32;
    }
    // Sun elevation curve
    const sunAngle = timeOfDay * Math.PI * 2;
    const sunY = Math.sin(sunAngle);
    const dayFactor = Math.max(0, Math.min(1, sunY * 1.4 + 0.35));

    if (save.settings.weather === "rain") isRaining = true;
    else if (save.settings.weather === "clear") isRaining = false;
    else {
      weatherTimer += dt;
      if (weatherTimer > 45) {
        weatherTimer = 0;
        isRaining = Math.random() < 0.3;
      }
    }

    const r = THREE.MathUtils.lerp(0.08, isRaining ? 0.42 : 0.53, dayFactor);
    const g = THREE.MathUtils.lerp(0.11, isRaining ? 0.52 : 0.81, dayFactor);
    const b = THREE.MathUtils.lerp(0.22, isRaining ? 0.62 : 0.94, dayFactor);
    skyColor.setRGB(r, g, b);
    scene.fog.color.copy(skyColor);
    sunLight.intensity = 0.3 + dayFactor * (isRaining ? 0.5 : 0.95);
    hemiLight.intensity = 0.35 + dayFactor * 0.55;
  }

  function updatePlayer(dt) {
    const save = global.STORAGE.get();
    const charSpec = getCharSpec(player.charId);
    const throttle = (input.gas ? 1 : 0) - (input.brake ? 1 : 0) || (-input.joyY);
    const steer = (input.left ? 1 : 0) - (input.right ? 1 : 0) || (-input.joyX);

    if (player.inVehicle && player.vehicle) {
      const v = player.vehicle;
      const spec = v.spec;
      const isAir = spec.terrain === "air";
      const isWater = spec.terrain === "water";

      if (Math.abs(throttle) > 0.05) {
        v.speed += throttle * spec.accel * dt;
      } else {
        v.speed *= Math.pow(0.25, dt);
      }
      v.speed = Math.max(-spec.maxSpeed * 0.45, Math.min(spec.maxSpeed, v.speed));

      // Handle water penalty for normal land cars
      const inWater = world.isInWater(v.x, v.z);
      if (!isWater && !isAir && inWater) {
        v.speed *= 0.86;
        v.hp -= 16 * dt;
        if (Math.random() < 0.25) spawnParticle(v.x, 0.5, v.z, 0x90e0ef, (Math.random() - 0.5) * 4, 4, (Math.random() - 0.5) * 4, 0.5);
      }
      if (isWater && !inWater) {
        v.speed *= 0.85;
      }

      // Steering
      const turnFactor = isAir ? 1.0 : Math.min(1, Math.abs(v.speed) / 8) * (v.speed >= 0 ? 1 : -1);
      v.rot += steer * spec.handling * turnFactor * (input.drift ? 1.35 : 1.0) * dt;

      const fx = Math.sin(v.rot);
      const fz = Math.cos(v.rot);
      const nx = v.x + fx * v.speed * dt;
      const nz = v.z + fz * v.speed * dt;

      if (isAir) {
        // Sky Chopper flight altitude
        if (input.altUp || input.jumpPressed) v.y = Math.min(34, v.y + 14 * dt);
        else if (input.altDown || input.drift) v.y = Math.max(0, v.y - 14 * dt);
        else if (Math.abs(v.speed) > 4 && v.y < 14) v.y += 6 * dt;
        v.x = Math.max(-410, Math.min(410, nx));
        v.z = Math.max(-410, Math.min(410, nz));
        if (v.mesh.mainRotor) v.mesh.mainRotor.rotation.y += dt * (8 + Math.abs(v.speed) * 0.5);
        if (v.mesh.tailRotor) v.mesh.tailRotor.rotation.x += dt * 16;
      } else {
        const res = resolveCollisions(nx, nz, Math.max(spec.size.w, spec.size.l) * 0.36, v.speed, true);
        if (res.hit) {
          const impact = Math.abs(v.speed);
          if (impact > 10) {
            v.hp -= impact * 0.38;
            player.shake = Math.min(1.0, impact / 40);
            global.AUDIO.playCrash(impact / 45);
            spawnParticle(res.x, 1.2, res.z, 0xffb703, (Math.random() - 0.5) * 6, 5, (Math.random() - 0.5) * 6, 0.35);
          }
          v.speed *= -0.32;
        }
        v.x = res.x;
        v.z = res.z;
        v.y = isWater ? 0.25 + Math.sin(elapsed * 4) * 0.1 : 0;
      }

      // Visual wheel rotation & suspension lean
      v.wheelAngle += v.speed * dt * 2.1;
      v.mesh.wheels.forEach((w, idx) => {
        w.rotation.x = v.wheelAngle;
        if (idx < 2) w.rotation.y = steer * 0.35;
      });
      v.mesh.body.rotation.z = THREE.MathUtils.lerp(v.mesh.body.rotation.z, -steer * Math.min(1, Math.abs(v.speed) / 30) * 0.08, dt * 8);
      v.mesh.body.rotation.x = THREE.MathUtils.lerp(v.mesh.body.rotation.x, throttle * -0.03, dt * 8);

      // Police siren lights
      if (v.mesh.sirenLeft && v.mesh.sirenRight) {
        const blink = Math.floor(elapsed * 8) % 2 === 0;
        v.mesh.sirenLeft.material.emissiveIntensity = blink ? 1.5 : 0.1;
        v.mesh.sirenRight.material.emissiveIntensity = blink ? 0.1 : 1.5;
      }

      // Drift smoke / damage smoke
      if (input.drift && Math.abs(v.speed) > 10 && !isAir) {
        spawnParticle(v.x - fx * 1.6, 0.4, v.z - fz * 1.6, 0xe5e5e5, (Math.random() - 0.5) * 2, 1.8, (Math.random() - 0.5) * 2, 0.45);
      } else if (v.hp < v.maxHp * 0.45 && Math.random() < 0.3) {
        spawnParticle(v.x + fx * 1.4, 1.4, v.z + fz * 1.4, v.hp < v.maxHp * 0.2 ? 0x222222 : 0x777777, (Math.random() - 0.5), 3.5, (Math.random() - 0.5), 0.7);
      }

      v.mesh.root.position.set(v.x, v.y, v.z);
      v.mesh.root.rotation.y = v.rot;

      player.distance += Math.hypot(v.x - player.x, v.z - player.z);
      player.x = v.x;
      player.y = v.y;
      player.z = v.z;
      player.rot = v.rot;
      player.speed = v.speed;

      // Audio engine pitch
      global.AUDIO.updateEngine(true, v.speed / spec.maxSpeed, spec.enginePitch, input.drift);

      if (v.hp <= 0) {
        finishRun(false, "wrecked");
        return;
      }
    } else {
      // On-foot character controller
      const moveSpeed = 12 * (charSpec.speedBonus || 1.0);
      const fwd = throttle;
      const turn = steer;
      player.rot += turn * 3.0 * dt;
      const vx = Math.sin(player.rot) * fwd * moveSpeed;
      const vz = Math.cos(player.rot) * fwd * moveSpeed;
      const res = resolveCollisions(player.x + vx * dt, player.z + vz * dt, 0.55, moveSpeed, false);
      player.distance += Math.hypot(res.x - player.x, res.z - player.z);
      player.x = res.x;
      player.z = res.z;
      player.speed = Math.abs(fwd) * moveSpeed;

      // Jump & gravity
      if (input.jumpPressed && player.onGround) {
        player.vy = 11.5;
        player.onGround = false;
        global.AUDIO.playJump();
      }
      input.jumpPressed = false;
      player.vy -= 28 * dt;
      player.y += player.vy * dt;
      if (player.y <= 0) { player.y = 0; player.vy = 0; player.onGround = true; }

      // Limb animations
      const walkSwing = Math.abs(fwd) > 0.1 ? Math.sin(elapsed * 12) * 0.7 : 0;
      player.charMesh.legL.rotation.x = walkSwing;
      player.charMesh.legR.rotation.x = -walkSwing;
      player.charMesh.armL.rotation.x = -walkSwing * 0.9;
      player.charMesh.armR.rotation.x = walkSwing * 0.9;
      player.charMesh.root.position.set(player.x, player.y, player.z);
      player.charMesh.root.rotation.y = player.rot;
    }

    // Score & Region tracking
    player.runTime += dt;
    player.score += dt * (4 + player.wanted * 5 + Math.abs(player.speed) * 0.15);

    const newRegion = world.getRegionAt(player.x, player.z);
    if (newRegion !== player.region) {
      player.region = newRegion;
      if (!save.visitedRegions.includes(newRegion)) {
        save.visitedRegions.push(newRegion);
        global.STORAGE.save();
        if (save.visitedRegions.length >= 7) unlockAchievement("a_explorer_all");
      }
      if (uiCallbacks.onRegionChange) uiCallbacks.onRegionChange(newRegion);
    }

    // Collectibles pickup
    for (const cm of world.collectibleMeshes) {
      if (cm.collected) continue;
      if (Math.hypot(player.x - cm.x, player.z - cm.z) < 4.0) {
        cm.collected = true;
        cm.mesh.visible = false;
        player.collectiblesFound += 1;
        player.score += 150;
        save.coins += 75;
        if (!save.collectibles.includes(cm.id)) save.collectibles.push(cm.id);
        global.STORAGE.save();
        global.AUDIO.playPickup();
        if (uiCallbacks.onToast) uiCallbacks.onToast(global.I18N.t("collectedItem"));
        if (save.collectibles.length >= 5) unlockAchievement("a_collect_5");
        if (save.collectibles.length >= 16) unlockAchievement("a_collect_16");
      }
    }
  }

  function updateChaseAI(dt) {
    // Escalate heat during run
    player.heat += dt * (1.2 + Math.abs(player.speed) * 0.045);
    const targetWanted = Math.min(5, Math.floor(player.heat / 28));
    if (targetWanted > player.wanted) {
      player.wanted = targetWanted;
      spawnCopWave(player.wanted);
      const save = global.STORAGE.get();
      if (player.wanted > save.stats.maxWanted) {
        save.stats.maxWanted = player.wanted;
        global.STORAGE.save();
      }
      if (player.wanted >= 3) unlockAchievement("a_wanted_3");
      if (player.wanted >= 5) unlockAchievement("a_wanted_5");
    }

    let anySeeing = false;
    let closestCop = 999;

    for (const c of cops) {
      // Cutoff prediction target slightly ahead of player
      const tx = player.x + Math.sin(player.rot) * Math.min(18, Math.abs(player.speed) * 0.45);
      const tz = player.z + Math.cos(player.rot) * Math.min(18, Math.abs(player.speed) * 0.45);
      const dx = tx - c.x;
      const dz = tz - c.z;
      const distPlayer = Math.hypot(player.x - c.x, player.z - c.z);
      closestCop = Math.min(closestCop, distPlayer);
      if (distPlayer < 48) anySeeing = true;

      const desiredAngle = Math.atan2(dx, dz);
      let diff = desiredAngle - c.rot;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      c.rot += Math.max(-2.6 * dt, Math.min(2.6 * dt, diff));

      const nx = c.x + Math.sin(c.rot) * c.speed * dt;
      const nz = c.z + Math.cos(c.rot) * c.speed * dt;
      const res = resolveCollisions(nx, nz, 1.4, c.speed, false);
      c.x = res.x;
      c.z = res.z;
      c.mesh.root.position.set(c.x, 0, c.z);
      c.mesh.root.rotation.y = c.rot;

      // Siren flash
      if (c.mesh.sirenLeft && c.mesh.sirenRight) {
        const blink = Math.floor(elapsed * 9) % 2 === 0;
        c.mesh.sirenLeft.material.emissiveIntensity = blink ? 1.5 : 0.1;
        c.mesh.sirenRight.material.emissiveIntensity = blink ? 0.1 : 1.5;
      }

      // Collision with player
      if (distPlayer < 3.6 && player.y < 3.5) {
        if (player.inVehicle && player.vehicle) {
          player.vehicle.hp -= 12 * dt;
          player.shake = 0.25;
        } else {
          player.bustedTimer += dt * 1.4;
        }
      }
    }

    // Surveillance helicopter tracking
    if (chopper && chopper.active) {
      chopper.x = THREE.MathUtils.lerp(chopper.x, player.x + Math.cos(elapsed) * 14, dt * 1.2);
      chopper.z = THREE.MathUtils.lerp(chopper.z, player.z + Math.sin(elapsed) * 14, dt * 1.2);
      chopper.mesh.root.position.set(chopper.x, 26, chopper.z);
      chopper.mesh.root.lookAt(player.x, 0, player.z);
      if (chopper.mesh.mainRotor) chopper.mesh.mainRotor.rotation.y += dt * 20;
      if (chopper.mesh.tailRotor) chopper.mesh.tailRotor.rotation.x += dt * 22;
      anySeeing = true;
    }

    player.spotted = anySeeing && player.wanted > 0;
    if (player.wanted > 0 && !anySeeing && player.y < 5) {
      player.hideTimer += dt;
      if (player.hideTimer > 10) {
        player.wanted = Math.max(0, player.wanted - 1);
        player.heat = player.wanted * 28;
        player.hideTimer = 0;
        if (uiCallbacks.onToast) uiCallbacks.onToast(global.I18N.t("tipHidden"));
      }
    } else {
      player.hideTimer = 0;
    }

    // Busted check if slow & surrounded closely
    if (closestCop < 4.5 && Math.abs(player.speed) < 3.5 && player.y < 3.5 && player.wanted > 0) {
      player.bustedTimer += dt;
      if (player.bustedTimer > 2.8) {
        finishRun(false, "busted");
      }
    } else {
      player.bustedTimer = Math.max(0, player.bustedTimer - dt * 0.8);
    }

    global.AUDIO.updateSiren(player.wanted > 0 && closestCop < 75, elapsed);
  }

  function updateTrafficAndPeds(dt) {
    for (const t of traffic) {
      const path = world.roadPaths[t.pathIdx];
      const target = path[t.ptIdx];
      const dx = target.x - t.x;
      const dz = target.z - t.z;
      if (Math.hypot(dx, dz) < 8) {
        t.ptIdx = (t.ptIdx + 1) % path.length;
      } else {
        t.rot = Math.atan2(dx, dz);
        t.x += Math.sin(t.rot) * t.speed * dt;
        t.z += Math.cos(t.rot) * t.speed * dt;
      }
      t.mesh.root.position.set(t.x, 0, t.z);
      t.mesh.root.rotation.y = t.rot;
    }

    for (const p of peds) {
      p.timer -= dt;
      if (p.timer <= 0) {
        p.dir = Math.random() * Math.PI * 2;
        p.timer = 2 + Math.random() * 4;
      }
      const distPlayer = Math.hypot(p.x - player.x, p.z - player.z);
      let spd = p.speed;
      if (distPlayer < 12 && Math.abs(player.speed) > 8) {
        p.dir = Math.atan2(p.x - player.x, p.z - player.z);
        spd = 7.5;
      }
      p.x += Math.sin(p.dir) * spd * dt;
      p.z += Math.cos(p.dir) * spd * dt;
      if (Math.abs(p.x) > 108) p.dir += Math.PI;
      if (Math.abs(p.z) > 100) p.dir += Math.PI;
      p.mesh.root.position.set(p.x, 0, p.z);
      p.mesh.root.rotation.y = p.dir;
      const swing = Math.sin(elapsed * 8 + p.x) * 0.45;
      p.mesh.legL.rotation.x = swing;
      p.mesh.legR.rotation.x = -swing;
    }
  }

  function updateMission(dt) {
    if (!activeMission) return;
    activeMission.elapsed += dt;
    const spec = activeMission.spec;

    if (spec.timeLimit > 0 && activeMission.elapsed >= spec.timeLimit) {
      finishRun(false, "missionFailed");
      return;
    }

    if (spec.type === "survival") {
      activeMission.progress = Math.min(100, (activeMission.elapsed / spec.target) * 100);
      if (activeMission.elapsed >= spec.target) finishRun(true, "missionComplete");
    } else if (spec.type === "friend") {
      const gained = player.score - activeMission.startScore;
      activeMission.progress = Math.min(100, (gained / spec.targetScore) * 100);
      if (gained >= spec.targetScore) finishRun(true, "missionComplete");
    } else if (spec.checkpoints) {
      const cp = spec.checkpoints[activeMission.cpIndex];
      if (cp) {
        // Point arrow toward checkpoint
        arrowMesh.visible = true;
        arrowMesh.position.set(player.x, player.y + 4.2, player.z);
        arrowMesh.lookAt(cp.x, player.y + 4.2, cp.z);

        if (Math.hypot(player.x - cp.x, player.z - cp.z) < 9.5) {
          activeMission.cpIndex += 1;
          activeMission.progress = (activeMission.cpIndex / spec.checkpoints.length) * 100;
          global.AUDIO.playPickup();
          if (activeMission.cpIndex >= spec.checkpoints.length) {
            finishRun(true, "missionComplete");
          } else {
            updateMissionBeacon();
          }
        }
      }
    }
  }

  function updateRemotePlayers(dt) {
    const mp = global.MULTIPLAYER.getState();
    if (!mp.active) {
      Object.values(remotePlayers).forEach(rp => scene.remove(rp.group));
      remotePlayers = {};
      return;
    }
    const seen = new Set();
    Object.values(mp.players).forEach(p => {
      if (p.id === mp.myId) return;
      seen.add(p.id);
      let rp = remotePlayers[p.id];
      if (!rp) {
        const group = new THREE.Group();
        const vMesh = MODELS.createVehicleModel(getVehicleSpec(p.vehicleId || "sedan"));
        const cMesh = MODELS.createCharacterModel(getCharSpec(p.charId || "runner"));
        const label = MODELS.createNameSprite(p.name || "Friend");
        label.position.set(0, 4.3, 0);
        group.add(vMesh.root, cMesh.root, label);
        scene.add(group);
        rp = { group, vMesh, cMesh, label, x: p.x || 0, y: p.y || 0, z: p.z || 0, rot: p.rot || 0 };
        remotePlayers[p.id] = rp;
      }
      rp.x = THREE.MathUtils.lerp(rp.x, p.x || 0, dt * 8);
      rp.y = THREE.MathUtils.lerp(rp.y, p.y || 0, dt * 8);
      rp.z = THREE.MathUtils.lerp(rp.z, p.z || 0, dt * 8);
      rp.rot = p.rot || 0;
      rp.group.position.set(rp.x, rp.y, rp.z);
      rp.vMesh.root.rotation.y = rp.rot;
      rp.cMesh.root.rotation.y = rp.rot;
      rp.vMesh.root.visible = p.inVehicle !== false;
      rp.cMesh.root.visible = p.inVehicle === false;
    });
    Object.keys(remotePlayers).forEach(id => {
      if (!seen.has(id)) {
        scene.remove(remotePlayers[id].group);
        delete remotePlayers[id];
      }
    });
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        scene.remove(p.mesh);
        p.mesh.material.dispose();
        particles.splice(i, 1);
      } else {
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.material.opacity = (p.life / p.maxLife) * 0.85;
      }
    }
  }

  function updateCamera(dt) {
    if (mode === "menu") {
      const ang = elapsed * 0.35;
      camera.position.set(player.x + Math.sin(ang) * 14, 7.5, player.z + Math.cos(ang) * 14);
      camera.lookAt(player.x, 1.5, player.z);
      return;
    }

    let dist = 16, height = 9.5;
    if (player.camMode === 1) { dist = 26; height = 16; }
    else if (player.camMode === 2) { dist = 10; height = 34; }

    dist += Math.min(8, Math.abs(player.speed) * 0.14);
    const camYaw = player.rot + player.camYawOffset;
    const tx = player.x - Math.sin(camYaw) * dist;
    const tz = player.z - Math.cos(camYaw) * dist;
    const ty = player.y + height;

    camera.position.lerp(new THREE.Vector3(tx, ty, tz), Math.min(1, dt * 6));
    if (player.shake > 0) {
      camera.position.x += (Math.random() - 0.5) * player.shake * 1.6;
      camera.position.y += (Math.random() - 0.5) * player.shake * 1.2;
      player.shake = Math.max(0, player.shake - dt * 3);
    }
    camera.lookAt(player.x, player.y + 1.5, player.z);

    // Move shadow light with player
    sunLight.position.set(player.x + 70, 120, player.z + 55);
    sunLight.target.position.set(player.x, 0, player.z);
    sunLight.target.updateMatrixWorld();
  }

  function loop(now) {
    if (!running) return;
    animId = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (!paused) {
      elapsed += dt;
      updateDayNightAndWeather(dt);
      world.updateWorld(dt, elapsed, player, isRaining);
      updateTrafficAndPeds(dt);
      updateParticles(dt);

      if (mode === "playing") {
        updatePlayer(dt);
        updateChaseAI(dt);
        updateMission(dt);
        updateRemotePlayers(dt);

        mpSyncAccum += dt;
        if (mpSyncAccum >= 0.06 && global.MULTIPLAYER.getState().active) {
          mpSyncAccum = 0;
          global.MULTIPLAYER.sendPlayerState({
            vehicleId: player.vehicle ? player.vehicle.id : "sedan",
            x: player.x, y: player.y, z: player.z,
            rot: player.rot,
            speed: player.speed,
            inVehicle: player.inVehicle,
            score: player.score,
            wanted: player.wanted
          });
        }
      } else if (mode === "menu" && player.charMesh) {
        player.charMesh.root.rotation.y = Math.sin(elapsed * 0.8) * 0.3;
      }

      updateCamera(dt);

      if (mode === "playing" && uiCallbacks.onHudUpdate) {
        uiCallbacks.onHudUpdate({
          score: Math.round(player.score),
          speed: Math.round(Math.abs(player.speed) * 3.1),
          wanted: player.wanted,
          hp: player.vehicle ? Math.max(0, Math.round((player.vehicle.hp / player.vehicle.maxHp) * 100)) : 100,
          inVehicle: player.inVehicle,
          region: player.region,
          time: Math.round(player.runTime),
          busted: Math.round(player.bustedTimer / 2.8 * 100),
          mission: activeMission ? {
            name: activeMission.spec.name[global.I18N.getLang()],
            progress: Math.round(activeMission.progress),
            timeLeft: activeMission.spec.timeLimit > 0 ? Math.max(0, Math.ceil(activeMission.spec.timeLimit - activeMission.elapsed)) : null
          } : null,
          playerX: player.x,
          playerZ: player.z,
          playerRot: player.rot,
          cops: cops.map(c => ({ x: c.x, z: c.z })),
          checkpoint: activeMission && activeMission.spec.checkpoints ? activeMission.spec.checkpoints[activeMission.cpIndex] : null
        });
      }
    }

    renderer.render(scene, camera);
  }

  function bindInputs() {
    const mapKey = (e, down) => {
      switch (e.code) {
        case "KeyW": case "ArrowUp": input.gas = down; break;
        case "KeyS": case "ArrowDown": input.brake = down; break;
        case "KeyA": case "ArrowLeft": input.left = down; break;
        case "KeyD": case "ArrowRight": input.right = down; break;
        case "Space":
          input.drift = down;
          if (down) input.jumpPressed = true;
          break;
        case "KeyE": case "KeyF": if (down) toggleEnterExitVehicle(); break;
        case "KeyC": if (down) cycleCamera(); break;
        case "KeyP": case "Escape":
          if (down && mode === "playing" && global.UI) global.UI.togglePause();
          break;
      }
    };
    window.addEventListener("keydown", e => mapKey(e, true));
    window.addEventListener("keyup", e => mapKey(e, false));
  }

  function cycleCamera() {
    player.camMode = (player.camMode + 1) % 3;
    global.AUDIO.playClick();
  }

  global.ENGINE = {
    init,
    startGame,
    startMission,
    cancelMission,
    toggleEnterExitVehicle,
    cycleCamera,
    applyGraphicsSettings,
    refreshPreview: setupPlayerPreview,
    setPaused: (v) => { paused = v; if (v) global.AUDIO.updateEngine(false, 0, 1, false); },
    setMode: (m) => { mode = m; if (m === "menu") { clearCops(); global.AUDIO.updateEngine(false, 0, 1, false); global.AUDIO.updateSiren(false, 0); } },
    setInput: (k, v) => { input[k] = v; },
    getInput: () => input,
    getPlayer: () => player,
    getState: () => ({ mode, paused, elapsed, isRaining, copCount: cops.length, region: player.region })
  };
})(window);
