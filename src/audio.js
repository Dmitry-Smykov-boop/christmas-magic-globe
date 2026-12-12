// Web Audio: musicBus / bellBus / sfxBus / windBus → master → мягкий клиппер → компрессор-лимитер → выход.
// Усиление до 200% — программное внутри приложения; защита от клиппинга: WaveShaper + DynamicsCompressor.
export function createAudio(initial) {
  let ctx = null, master, musicBus, bellBus, sfxBus, windBus, limiter, shaper, noiseBuf;
  let playing = false, musicOn = true, bellsOn = true, windOn = false, muted = !!initial.muted;
  let vol = { master: initial.master, music: initial.music, bells: initial.bells, sfx: initial.sfx ?? 100 };
  let musicTimer = null, bellTimer = null, step = 0, windSrc = null;

  const lin = p => Math.pow(p / 100, 1.5);

  function softClipCurve() {
    const n = 2048, c = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(x * 1.2) / Math.tanh(1.2); }
    return c;
  }

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    ctx = new AC({ latencyHint: 'interactive' });
    master = ctx.createGain(); musicBus = ctx.createGain(); bellBus = ctx.createGain(); sfxBus = ctx.createGain(); windBus = ctx.createGain();
    limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -8; limiter.knee.value = 8; limiter.ratio.value = 14; limiter.attack.value = 0.003; limiter.release.value = 0.2;
    shaper = ctx.createWaveShaper(); shaper.curve = softClipCurve(); shaper.oversample = '2x';
    [musicBus, bellBus, sfxBus, windBus].forEach(b => b.connect(master));
    master.connect(shaper); shaper.connect(limiter); limiter.connect(ctx.destination);
    // общий буфер белого шума (для стекла, ветра, ударов)
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    applyGains(true);
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }

  function applyGains(instant = false) {
    if (!ctx) return;
    const t = ctx.currentTime, tc = instant ? 0.001 : 0.06;
    master.gain.setTargetAtTime(muted ? 0 : lin(vol.master) * 0.5, t, tc);
    musicBus.gain.setTargetAtTime(musicOn ? lin(vol.music) : 0, t, tc);
    bellBus.gain.setTargetAtTime(bellsOn ? lin(vol.bells) : 0, t, tc);
    sfxBus.gain.setTargetAtTime(lin(vol.sfx), t, tc);
    windBus.gain.setTargetAtTime(windOn ? lin(vol.sfx) * 0.35 : 0, t, tc);
  }

  const tone = (freq, t, dur, type, v, bus) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.05);
  };
  const noise = (t, dur, { type = 'bandpass', freq = 3000, q = 1, v = 0.4, attack = 0.002, sweepTo } = {}) => {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = false;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  };

  /** Звуковые эффекты (процедурные). */
  const SFX = {
    crack() { const t = ctx.currentTime; for (let i = 0; i < 6; i++) noise(t + i * 0.09 + Math.random() * 0.04, 0.12, { type: 'highpass', freq: 4000 + Math.random() * 3000, v: 0.35, q: 0.7 }); tone(1800, t, 0.3, 'triangle', 0.08, sfxBus); },
    glassBreak() {
      const t = ctx.currentTime;
      noise(t, 0.35, { type: 'highpass', freq: 2500, v: 0.9, q: 0.5 });                       // удар
      noise(t, 1.4, { type: 'bandpass', freq: 5200, q: 0.8, v: 0.6, sweepTo: 2600 });         // шелест осколков
      for (let i = 0; i < 28; i++) { const tt = t + 0.03 + Math.random() * 1.3; tone(2400 + Math.random() * 4800, tt, 0.14 + Math.random() * 0.2, 'sine', 0.05 + Math.random() * 0.08, sfxBus); } // звон
      tone(140, t, 0.5, 'sine', 0.35, sfxBus);                                                // низкий удар
    },
    restore() { const t = ctx.currentTime; for (let i = 0; i < 14; i++) tone(900 + i * 140, t + i * 0.1, 0.35, 'sine', 0.06, sfxBus); },
    chime() { const t = ctx.currentTime; [1318.5, 1568, 2093].forEach((f, i) => tone(f, t + i * 0.07, 1.4, 'sine', 0.16, bellBus)); },
    spawn() { const t = ctx.currentTime; tone(420, t, 0.18, 'triangle', 0.14, sfxBus); tone(630, t + 0.07, 0.2, 'triangle', 0.1, sfxBus); },
    delete() { const t = ctx.currentTime; tone(520, t, 0.14, 'square', 0.05, sfxBus); tone(330, t + 0.07, 0.18, 'square', 0.05, sfxBus); },
    // удары: material — тип материала, force — сила (0..1)
    impact(material = 'metal', force = 0.5) {
      const t = ctx.currentTime, v = Math.min(1, 0.15 + force * 0.85);
      switch (material) {
        case 'metal': noise(t, 0.25 + force * 0.4, { type: 'bandpass', freq: 900 + Math.random() * 500, q: 3, v: 0.5 * v }); tone(110 + Math.random() * 90, t, 0.5, 'triangle', 0.4 * v, sfxBus); tone(780 + Math.random() * 400, t, 0.6, 'sine', 0.1 * v, sfxBus); break;
        case 'wood': noise(t, 0.18, { type: 'lowpass', freq: 900, v: 0.7 * v }); tone(180 + Math.random() * 60, t, 0.16, 'triangle', 0.3 * v, sfxBus); break;
        case 'glass': noise(t, 0.4, { type: 'highpass', freq: 3500, v: 0.7 * v }); for (let i = 0; i < 4; i++) tone(2500 + Math.random() * 3000, t + i * 0.02, 0.25, 'sine', 0.08 * v, sfxBus); break;
        case 'concrete': case 'stone': noise(t, 0.3, { type: 'lowpass', freq: 700, v: 0.9 * v }); tone(70 + Math.random() * 30, t, 0.35, 'sine', 0.5 * v, sfxBus); break;
        case 'snow': noise(t, 0.2, { type: 'lowpass', freq: 400, v: 0.35 * v }); break;
        default: noise(t, 0.12, { type: 'lowpass', freq: 1100, v: 0.4 * v }); tone(200, t, 0.1, 'sine', 0.2 * v, sfxBus);
      }
    },
    destroy(material = 'wood') { const t = ctx.currentTime; this.impact(material, 1); noise(t, 0.8, { type: 'bandpass', freq: 1500, q: 0.6, v: 0.5, sweepTo: 500 }); tone(55, t, 0.7, 'sine', 0.5, sfxBus); },
  };
  let lastSfx = {};

  const N = { C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392, A4: 440, B4: 493.88, C5: 523.25 };
  const melody = [
    ['E4', 1], ['E4', 1], ['E4', 2], ['E4', 1], ['E4', 1], ['E4', 2],
    ['E4', 1], ['G4', 1], ['C4', 1.5], ['D4', .5], ['E4', 4],
    ['F4', 1], ['F4', 1], ['F4', 1.5], ['F4', .5], ['F4', 1], ['E4', 1], ['E4', 1], ['E4', .5], ['E4', .5],
    ['E4', 1], ['D4', 1], ['D4', 1], ['E4', 1], ['D4', 2], ['G4', 2],
  ];
  const beat = 0.32;
  function musicLoop() {
    if (!playing) return;
    const [n, d] = melody[step % melody.length];
    const t = ctx.currentTime + 0.03;
    tone(N[n], t, d * beat * 0.95, 'triangle', 0.5, musicBus);
    tone(N[n] * 2, t, d * beat * 0.6, 'sine', 0.14, musicBus);
    if (step % 4 === 0) tone(N[n] / 2, t, d * beat * 2, 'sine', 0.25, musicBus);
    step++;
    musicTimer = setTimeout(musicLoop, d * beat * 1000);
  }
  function bellLoop() {
    if (!playing) return;
    const t = ctx.currentTime;
    const base = [1318.5, 1568, 1760, 2093][Math.floor(Math.random() * 4)];
    [1, 2.76, 5.4].forEach((m, i) => tone(base * m * 0.5, t, 1.6 / (i + 1), 'sine', 0.3 / (i + 1), bellBus));
    bellTimer = setTimeout(bellLoop, 700 + Math.random() * 1600);
  }
  function startWind() {
    if (windSrc || !ctx) return;
    windSrc = ctx.createBufferSource(); windSrc.buffer = noiseBuf; windSrc.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 500; f.Q.value = 0.5;
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.12; lg.gain.value = 250; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
    windSrc.connect(f); f.connect(windBus); windSrc.start();
    windSrc._lfo = lfo;
  }

  return {
    get playing() { return playing; },
    get muted() { return muted; },
    get ready() { return !!ctx; },
    play() { if (!ensure()) return; if (playing) return; playing = true; step = 0; musicLoop(); bellLoop(); windOn = true; startWind(); applyGains(); },
    pause() { playing = false; clearTimeout(musicTimer); clearTimeout(bellTimer); windOn = false; applyGains(); },
    toggle() { playing ? this.pause() : this.play(); return playing; },
    setMuted(m) { muted = m; applyGains(); },
    toggleMute() { muted = !muted; applyGains(); return muted; },
    setVolume(k, v) { vol[k] = v; applyGains(); },
    setMusicEnabled(v) { musicOn = v; applyGains(); },
    setBellsEnabled(v) { bellsOn = v; applyGains(); },
    /** Эффект. Работает после первого действия пользователя (ensure вызывается из play или клика). Ограничение частоты по типу. */
    sfx(name, ...args) {
      if (!ctx || ctx.state !== 'running' || muted) return;
      const now = performance.now(), key = name + (args[0] || '');
      if (name === 'impact' && now - (lastSfx[key] || 0) < 70) return;
      lastSfx[key] = now;
      SFX[name]?.(...args);
    },
    unlock() { ensure(); },
    ping() { if (!ctx || !playing) return; const t = ctx.currentTime; tone(1568, t, 0.8, 'sine', 0.3, bellBus); },
    suspend() { ctx && ctx.state === 'running' && ctx.suspend(); },
    resume() { ctx && ctx.state === 'suspended' && ctx.resume(); },
    dispose() { this.pause(); try { windSrc?.stop(); windSrc?._lfo?.stop(); } catch {} windSrc = null; ctx && ctx.close(); ctx = null; },
  };
}
