// SMASHY ROAD 2 - OFFLINE EDITION: Persistence & Save System
(function (global) {
  const SAVE_KEY = "smashy_road_2_offline_save_v1";

  function defaultSave() {
    return {
      coins: 500,
      xp: 0,
      level: 1,
      highScore: 0,
      bestTime: 0,
      selectedVehicle: "sedan",
      selectedCharacter: "runner",
      unlockedVehicles: ["sedan"],
      unlockedCharacters: ["runner"],
      completedMissions: [],
      collectibles: [],
      achievements: [],
      visitedRegions: ["city"],
      stats: {
        runs: 0,
        totalDistance: 0,
        totalTime: 0,
        totalCollisions: 0,
        maxWanted: 0,
        missionsCompleted: 0,
        multiplayerMatches: 0
      },
      leaderboard: [
        { name: "Tariq", score: 1200, time: 92 },
        { name: "Layla", score: 950, time: 74 },
        { name: "Omar", score: 680, time: 55 }
      ],
      settings: {
        lang: "ar",
        graphics: "high", // low, medium, high
        sfxVolume: 0.75,
        musicVolume: 0.4,
        camSensitivity: 1.0,
        touchScale: 1.0,
        touchOpacity: 0.85,
        weather: "auto", // auto, clear, rain
        dayNight: true,
        playerName: "Player1"
      }
    };
  }

  let data = defaultSave();

  function load() {
    try {
      let raw = null;
      if (global.AndroidBridge && typeof global.AndroidBridge.loadData === "function") {
        raw = global.AndroidBridge.loadData(SAVE_KEY);
      }
      if (!raw) raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const def = defaultSave();
        data = Object.assign({}, def, parsed);
        data.stats = Object.assign({}, def.stats, parsed.stats || {});
        data.settings = Object.assign({}, def.settings, parsed.settings || {});
      }
    } catch (e) {
      console.warn("Save load failed, using defaults:", e);
      data = defaultSave();
    }
    return data;
  }

  function save() {
    try {
      const json = JSON.stringify(data);
      localStorage.setItem(SAVE_KEY, json);
      if (global.AndroidBridge && typeof global.AndroidBridge.saveData === "function") {
        global.AndroidBridge.saveData(SAVE_KEY, json);
      }
    } catch (e) {
      console.warn("Save failed:", e);
    }
  }

  function reset() {
    data = defaultSave();
    save();
    return data;
  }

  function addXp(amount) {
    data.xp += Math.round(amount);
    const needed = () => 150 + (data.level - 1) * 100;
    let leveledUp = false;
    while (data.xp >= needed()) {
      data.xp -= needed();
      data.level += 1;
      data.coins += 100;
      leveledUp = true;
    }
    save();
    return leveledUp;
  }

  function addLeaderboardEntry(name, score, time) {
    data.leaderboard.push({ name: name || data.settings.playerName, score: Math.round(score), time: Math.round(time) });
    data.leaderboard.sort((a, b) => b.score - a.score);
    data.leaderboard = data.leaderboard.slice(0, 10);
    save();
  }

  load();

  global.STORAGE = {
    get: () => data,
    load,
    save,
    reset,
    addXp,
    addLeaderboardEntry
  };
})(window);
