// Web Audio: master -> compressor/limiter -> destination. Отдельные GainNode для музыки и колокольчиков.
// Усиление до 200% — программное (внутри приложения); защита от клиппинга: DynamicsCompressor + мягкий WaveShaper.
export function createAudio(initial) {
  let ctx = null, master, musicBus, bellBus, limiter, shaper;
  let playing = false, musicOn = true, bellsOn = true, muted = !!initial.muted;
  let vol = { master: initial.master, music: initial.music, bells: initial.bells };
  let musicTimer = null, bellTimer = null, step = 0;

  const lin = p => Math.pow(p / 100, 1.5);   // более плавная кривая, 100% = 1.0, 200% ≈ 2.83 (до лимитера)

  function softClipCurve() {
    const n = 2048, c = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(x * 1.2) / Math.tanh(1.2); }
    return c;
  }

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC({ latencyHint: 'interactive' });
    master = ctx.createGain(); musicBus = ctx.createGain(); bellBus = ctx.createGain();
    limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -8; limiter.knee.value = 8; limiter.ratio.value = 14; limiter.attack.value = 0.003; limiter.release.value = 0.2;
    shaper = ctx.createWaveShaper(); shaper.curve = softClipCurve(); shaper.oversample = '2x';
    musicBus.connect(master); bellBus.connect(master);
    master.connect(shaper); shaper.connect(limiter); limiter.connect(ctx.destination);
    applyGains(true);
    if (ctx.state === 'suspended') ctx.resume();
  }

  function applyGains(instant = false) {
    if (!ctx) return;
    const t = ctx.currentTime, tc = instant ? 0.001 : 0.06;     // плавное изменение
    master.gain.setTargetAtTime(muted ? 0 : lin(vol.master) * 0.5, t, tc);
    musicBus.gain.setTargetAtTime(musicOn ? lin(vol.music) : 0, t, tc);
    bellBus.gain.setTargetAtTime(bellsOn ? lin(vol.bells) : 0, t, tc);
  }

  const tone = (freq, t, dur, type, v, bus) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.05);
  };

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

  return {
    get playing() { return playing; },
    get muted() { return muted; },
    play() { ensure(); if (playing) return; playing = true; step = 0; musicLoop(); bellLoop(); },
    pause() { playing = false; clearTimeout(musicTimer); clearTimeout(bellTimer); },
    toggle() { playing ? this.pause() : this.play(); return playing; },
    setMuted(m) { muted = m; applyGains(); },
    toggleMute() { muted = !muted; applyGains(); return muted; },
    setVolume(k, v) { vol[k] = v; applyGains(); },
    setMusicEnabled(v) { musicOn = v; applyGains(); },
    setBellsEnabled(v) { bellsOn = v; applyGains(); },
    // тестовый звук колокольчика при изменении ползунка
    ping() { if (!ctx || !playing) return; const t = ctx.currentTime; tone(1568, t, 0.8, 'sine', 0.3, bellBus); },
    suspend() { ctx && ctx.state === 'running' && ctx.suspend(); },
    resume() { ctx && playing && ctx.state === 'suspended' && ctx.resume(); },
    dispose() { this.pause(); ctx && ctx.close(); ctx = null; },
  };
}
