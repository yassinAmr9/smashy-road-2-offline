// SMASHY ROAD 2 - OFFLINE EDITION: Procedural Web Audio Synthesizer (100% Offline)
(function (global) {
  let ctx = null;
  let masterSfx = null;
  let masterMusic = null;
  let engineOsc = null;
  let engineGain = null;
  let engineFilter = null;
  let sirenOsc = null;
  let sirenGain = null;
  let musicTimer = null;
  let unlocked = false;
  let sfxVol = 0.75;
  let musicVol = 0.4;
  let stepIdx = 0;

  function ensureContext() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      masterSfx = ctx.createGain();
      masterSfx.gain.value = sfxVol;
      masterSfx.connect(ctx.destination);
      masterMusic = ctx.createGain();
      masterMusic.gain.value = musicVol * 0.25;
      masterMusic.connect(ctx.destination);
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    if (!unlocked && ctx) {
      unlocked = true;
      startEngineLoop();
      startMusicLoop();
    }
    return ctx;
  }

  function setVolumes(sfx, music) {
    sfxVol = Math.max(0, Math.min(1, sfx));
    musicVol = Math.max(0, Math.min(1, music));
    if (masterSfx) masterSfx.gain.value = sfxVol;
    if (masterMusic) masterMusic.gain.value = musicVol * 0.25;
  }

  function startEngineLoop() {
    if (!ctx || engineOsc) return;
    engineOsc = ctx.createOscillator();
    engineOsc.type = "sawtooth";
    engineOsc.frequency.value = 55;
    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = "lowpass";
    engineFilter.frequency.value = 260;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(masterSfx);
    engineOsc.start();

    sirenOsc = ctx.createOscillator();
    sirenOsc.type = "triangle";
    sirenOsc.frequency.value = 660;
    sirenGain = ctx.createGain();
    sirenGain.gain.value = 0;
    sirenOsc.connect(sirenGain);
    sirenGain.connect(masterSfx);
    sirenOsc.start();
  }

  function updateEngine(active, speedRatio, pitchMult, isDrifting) {
    if (!ctx || !engineOsc || !engineGain) return;
    const now = ctx.currentTime;
    if (!active) {
      engineGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }
    const baseFreq = (48 + Math.min(1.4, Math.abs(speedRatio)) * 95) * (pitchMult || 1.0);
    engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.06);
    engineFilter.frequency.setTargetAtTime(isDrifting ? 620 : 220 + Math.abs(speedRatio) * 320, now, 0.06);
    engineGain.gain.setTargetAtTime(0.05 + Math.min(1, Math.abs(speedRatio)) * 0.06, now, 0.08);
  }

  function updateSiren(active, time) {
    if (!ctx || !sirenOsc || !sirenGain) return;
    const now = ctx.currentTime;
    if (!active) {
      sirenGain.gain.setTargetAtTime(0, now, 0.12);
      return;
    }
    const freq = 620 + Math.sin(time * 5.2) * 210;
    sirenOsc.frequency.setTargetAtTime(freq, now, 0.05);
    sirenGain.gain.setTargetAtTime(0.025, now, 0.1);
  }

  function playBeep(freq, dur, type, vol) {
    const c = ensureContext();
    if (!c) return;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type || "square";
    o.frequency.setValueAtTime(freq, c.currentTime);
    g.gain.setValueAtTime(vol || 0.12, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    o.connect(g);
    g.connect(masterSfx);
    o.start();
    o.stop(c.currentTime + dur + 0.02);
  }

  function playCrash(intensity) {
    const c = ensureContext();
    if (!c) return;
    const k = Math.max(0.2, Math.min(1, intensity || 0.6));
    const bufSize = Math.floor(c.sampleRate * 0.18);
    const buffer = c.createBuffer(1, bufSize, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufSize, 1.8);
    }
    const noise = c.createBufferSource();
    noise.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 480 + k * 600;
    const g = c.createGain();
    g.gain.value = 0.22 * k;
    noise.connect(filter);
    filter.connect(g);
    g.connect(masterSfx);
    noise.start();
  }

  function playPickup() {
    const c = ensureContext();
    if (!c) return;
    playBeep(587, 0.09, "triangle", 0.14);
    setTimeout(() => playBeep(880, 0.14, "triangle", 0.14), 70);
    setTimeout(() => playBeep(1174, 0.22, "triangle", 0.12), 140);
  }

  function playJump() {
    const c = ensureContext();
    if (!c) return;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(190, c.currentTime);
    o.frequency.exponentialRampToValueAtTime(420, c.currentTime + 0.14);
    g.gain.setValueAtTime(0.11, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.16);
    o.connect(g);
    g.connect(masterSfx);
    o.start();
    o.stop(c.currentTime + 0.18);
  }

  function playDoor() {
    playBeep(220, 0.07, "square", 0.08);
    setTimeout(() => playBeep(330, 0.08, "triangle", 0.08), 55);
  }

  function playClick() {
    playBeep(520, 0.045, "triangle", 0.08);
  }

  function playFanfare(success) {
    const notes = success ? [523, 659, 784, 1046] : [330, 293, 246, 196];
    notes.forEach((f, idx) => {
      setTimeout(() => playBeep(f, 0.22, "triangle", 0.15), idx * 110);
    });
  }

  function startMusicLoop() {
    if (musicTimer) return;
    const bassLine = [110, 110, 130.8, 110, 146.8, 146.8, 130.8, 98];
    const leadLine = [440, 0, 523, 440, 587, 0, 659, 523, 440, 0, 392, 330, 293, 330, 392, 0];
    musicTimer = setInterval(() => {
      if (!ctx || ctx.state !== "running" || musicVol <= 0.01) return;
      const now = ctx.currentTime;
      const b = bassLine[stepIdx % bassLine.length];
      const l = leadLine[stepIdx % leadLine.length];
      if (b) {
        const ob = ctx.createOscillator();
        const gb = ctx.createGain();
        ob.type = "triangle";
        ob.frequency.setValueAtTime(b, now);
        gb.gain.setValueAtTime(0.14, now);
        gb.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
        ob.connect(gb);
        gb.connect(masterMusic);
        ob.start();
        ob.stop(now + 0.21);
      }
      if (l) {
        const ol = ctx.createOscillator();
        const gl = ctx.createGain();
        ol.type = "square";
        ol.frequency.setValueAtTime(l, now);
        gl.gain.setValueAtTime(0.05, now);
        gl.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        ol.connect(gl);
        gl.connect(masterMusic);
        ol.start();
        ol.stop(now + 0.16);
      }
      stepIdx++;
    }, 230);
  }

  global.AUDIO = {
    unlock: ensureContext,
    setVolumes,
    updateEngine,
    updateSiren,
    playCrash,
    playPickup,
    playJump,
    playDoor,
    playClick,
    playFanfare
  };
})(window);
