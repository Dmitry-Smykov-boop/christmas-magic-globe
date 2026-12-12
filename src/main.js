import './style.css';
import * as THREE from 'three';
import { createScene, createEnvironment } from './scene.js';
import { createLighting } from './lighting.js';
import { createGlobe } from './globe.js';
import { createChristmasTree } from './christmas-tree.js';
import { createMegala } from './megala.js';
import { createSnow, startBackgroundSnow } from './snow.js';
import { createControls } from './controls.js';
import { createEffects } from './effects.js';
import { createAudio } from './audio.js';
import { DEFAULTS, QUALITY, loadSettings, saveSettings, detectQuality, isMobileDevice } from './settings.js';

const $ = s => document.querySelector(s);
const mobile = isMobileDevice();
const settings = loadSettings();
const autoQuality = detectQuality();
let qualityMode = settings.quality;                     // auto | low | medium | high
const effectiveQuality = () => (qualityMode === 'auto' ? autoQuality : qualityMode);

const { scene, camera, renderer } = createScene();
createEnvironment(renderer, scene);
const lights = createLighting(scene);
const q0 = QUALITY[effectiveQuality()];
const globe = createGlobe(q0.geo);
const tree = createChristmasTree(q0.geo);
const megala = createMegala(tree.floorY, q0.geo);
const snow = createSnow(q0.snow);

const world = new THREE.Group();
world.add(tree.group, megala.group, snow.points);
scene.add(world, globe.group);

const ctl = createControls(camera, renderer.domElement);
const fx = createEffects(renderer, scene, camera);
const audio = createAudio(settings);
const bgSnow = startBackgroundSnow();

const state = { snow: true, lights: true, rotate: false, snowAmount: 1 };

/* ---------- качество / размер ---------- */
function pixelRatio() { return Math.min(devicePixelRatio || 1, QUALITY[effectiveQuality()].pr); }

function resize() {
  const vv = window.visualViewport;
  const w = Math.round(vv ? vv.width : innerWidth), h = Math.round(vv ? vv.height : innerHeight);
  const q = QUALITY[effectiveQuality()];
  camera.aspect = w / h;
  camera.fov = camera.aspect < 0.8 ? 50 : 42;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(pixelRatio());
  renderer.setSize(w, h, false);
  renderer.domElement.style.width = w + 'px'; renderer.domElement.style.height = h + 'px';
  fx.resize(w, h, pixelRatio(), q.bloomScale || 1);
  snow.mat.uniforms.uPx.value = pixelRatio();
  const panel = $('#panel');
  const covered = document.body.classList.contains('collapsed') || !panel.offsetHeight ? 0 : (matchMedia('(max-height:520px) and (orientation:landscape)').matches ? 0 : panel.offsetHeight);
  const wasHome = !ctl._moved;
  ctl.fit(camera.aspect, covered);
  if (wasHome) ctl.snapHome();
  maybeRotateHint(w, h);
}

function applyQuality() {
  const name = effectiveQuality(), q = QUALITY[name];
  fx.setEnabled(q.bloom);
  renderer.shadowMap.enabled = q.shadows;
  lights.key.castShadow = q.shadows;
  snow.setCount(Math.round(q.snow * state.snowAmount));
  scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
  $('[data-act=quality]').textContent = 'QUALITY: ' + (qualityMode === 'auto' ? `AUTO (${name.toUpperCase()})` : name.toUpperCase());
  applyDisplay();
  resize();
}

/* ---------- Display settings ---------- */
function applyDisplay() {
  const s = settings;
  document.documentElement.style.setProperty('--b', (s.brightness / 100 / 0.7 * 0.85 + 0.15).toFixed(3)); // 70% ≈ 1.0 (нейтрально), 100% ≈ 1.28, 30% ≈ 0.53
  renderer.toneMappingExposure = s.exposure;
  fx.setBloom(QUALITY[effectiveQuality()].bloom ? s.bloom : 0);
  const k = s.lights / 100;
  tree.setLightBrightness(k);
  megala.setBrightness(Math.min(1.6, k / 0.65));
  lights.warm.intensity = 7 * Math.min(1.6, k / 0.65);
  lights.warm2.intensity = 3 * Math.min(1.6, k / 0.65);
  globe.setReflections(s.reflections / 100 / 0.6);
  $('#lightBright').value = s.lights;
}
const fmt = { brightness: v => v + '%', lights: v => v + '%', reflections: v => v + '%', bloom: v => (+v).toFixed(2), exposure: v => (+v).toFixed(2) };

/* ---------- Привязка слайдеров ---------- */
function bindSlider(sel, key, outSel, f, onChange) {
  const el = $(sel), out = outSel && $(outSel);
  el.value = settings[key]; if (out) out.textContent = f(settings[key]);
  el.addEventListener('input', () => {
    const v = +el.value; settings[key] = v; if (out) out.textContent = f(v);
    onChange(v); saveSettings(settings);
  });
}
const pct = v => v + '%';
bindSlider('#vol-master', 'master', '#o-master', pct, v => { audio.setVolume('master', v); });
bindSlider('#vol-music', 'music', '#o-music', pct, v => { audio.setVolume('music', v); });
bindSlider('#vol-bells', 'bells', '#o-bells', pct, v => { audio.setVolume('bells', v); audio.ping(); });
bindSlider('#d-brightness', 'brightness', '#o-brightness', fmt.brightness, applyDisplay);
bindSlider('#d-bloom', 'bloom', '#o-bloom', fmt.bloom, applyDisplay);
bindSlider('#d-exposure', 'exposure', '#o-exposure', fmt.exposure, applyDisplay);
bindSlider('#d-lights', 'lights', '#o-lights', fmt.lights, applyDisplay);
bindSlider('#d-reflections', 'reflections', '#o-reflections', fmt.reflections, applyDisplay);
$('#lightBright').addEventListener('input', e => {
  settings.lights = +e.target.value; $('#d-lights').value = settings.lights; $('#o-lights').textContent = settings.lights + '%';
  applyDisplay(); saveSettings(settings);
});
$('#snowAmount').addEventListener('input', e => { state.snowAmount = +e.target.value; snow.setCount(Math.round(QUALITY[effectiveQuality()].snow * state.snowAmount)); });
$('#snowSpeed').addEventListener('input', e => { snow.mat.uniforms.uSpeed.value = +e.target.value; });

function syncAudioUI() {
  $('#playPause').textContent = audio.playing ? '❚❚ PAUSE' : '▶ PLAY';
  $('#playPause').classList.toggle('on', audio.playing);
  $('#muteBtn').textContent = audio.muted ? 'UNMUTE' : 'MUTE';
  $('#muteBtn').classList.toggle('on', audio.muted);
}
$('#playPause').addEventListener('click', () => { audio.toggle(); syncAudioUI(); });   // звук стартует только по нажатию
$('#muteBtn').addEventListener('click', () => { settings.muted = audio.toggleMute(); saveSettings(settings); syncAudioUI(); });
$('#resetSettings').addEventListener('click', () => {
  Object.assign(settings, DEFAULTS); saveSettings(settings);
  for (const [sel, key] of [['#vol-master', 'master'], ['#vol-music', 'music'], ['#vol-bells', 'bells'], ['#d-brightness', 'brightness'], ['#d-bloom', 'bloom'], ['#d-exposure', 'exposure'], ['#d-lights', 'lights'], ['#d-reflections', 'reflections']]) {
    $(sel).value = settings[key]; $(sel).dispatchEvent(new Event('input'));
  }
  audio.setMuted(false); qualityMode = 'auto'; applyQuality(); syncAudioUI();
});

/* ---------- Панели ---------- */
function togglePanel(id) {
  const el = $('#' + id), open = el.hidden;
  document.querySelectorAll('.modal').forEach(m => (m.hidden = true));
  el.hidden = !open;
}
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => (b.closest('.modal').hidden = true)));
$('#panel-toggle').addEventListener('click', () => { document.body.classList.toggle('collapsed'); setTimeout(resize, 320); });
function setupCollapse() {
  const small = matchMedia('(max-width:700px), (max-height:520px)').matches;
  $('#panel-toggle').hidden = !small;
  if (small && !setupCollapse.done) { document.body.classList.add('collapsed'); setupCollapse.done = true; }
  if (!small) document.body.classList.remove('collapsed');
}

/* ---------- Кнопки ---------- */
const btn = a => document.querySelector(`[data-act=${a}]`);
const setOn = (a, v) => btn(a).classList.toggle('on', v);
let deferredInstall = null;

const actions = {
  snow() { state.snow = !state.snow; snow.points.visible = state.snow; setOn('snow', state.snow); },
  lights() {
    state.lights = !state.lights; tree.setLightsOn(state.lights); megala.setLightsOn(state.lights);
    lights.warm.visible = lights.warm2.visible = state.lights; setOn('lights', state.lights);
  },
  rotate() { state.rotate = !state.rotate; ctl.controls.autoRotate = state.rotate; setOn('rotate', state.rotate); },
  reset() { ctl._moved = false; ctl.reset(); },
  zoom() { ctl.zoomIn(); },
  async fullscreen() {
    const d = document, el = d.documentElement;
    const isFs = d.fullscreenElement || d.webkitFullscreenElement;
    try {
      if (!isFs) {
        await (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el);
        // по возможности предлагаем альбомную ориентацию, но не блокируем портретную
        try { await screen.orientation?.lock?.('landscape'); } catch { /* не поддерживается — ок */ }
      } else {
        screen.orientation?.unlock?.();
        await (d.exitFullscreen || d.webkitExitFullscreen)?.call(d);
      }
    } catch { showHint('Полноэкранный режим недоступен в этом браузере. Добавьте приложение на главный экран (INSTALL / «На экран Домой»).'); }
  },
  'sound-panel'() { togglePanel('sound-panel'); },
  'display-panel'() { togglePanel('display-panel'); },
  quality() {
    const order = ['auto', 'low', 'medium', 'high'];
    qualityMode = order[(order.indexOf(qualityMode) + 1) % order.length];
    settings.quality = qualityMode; saveSettings(settings); applyQuality();
  },
  async install() {
    if (deferredInstall) { deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; btn('install').hidden = true; }
    else showHint('iPhone: «Поделиться» → «На экран Домой». Android: меню браузера → «Установить приложение».');
  },
};
$('#panel').addEventListener('click', e => { const a = e.target.closest('button')?.dataset.act; if (a) actions[a]?.(); });
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; if (e.key === 'f' || e.key === 'F') actions.fullscreen(); });
['fullscreenchange', 'webkitfullscreenchange'].forEach(ev => document.addEventListener(ev, () => setOn('fullscreen', !!(document.fullscreenElement || document.webkitFullscreenElement))));

/* ---------- Подсказка про ориентацию ---------- */
let hintShown = sessionStorage.getItem('cmg-hint') === '1';
function showHint(text) { const h = $('#rotate-hint'); h.firstChild.textContent = text + ' '; h.hidden = false; setTimeout(() => (h.hidden = true), 6000); }
function maybeRotateHint(w, h) {
  if (mobile && h > w && !hintShown && w < 700) {
    hintShown = true; sessionStorage.setItem('cmg-hint', '1');
    showHint('↻ Для лучшего вида можно повернуть телефон горизонтально.');
  }
}
$('#rotate-hint-x').addEventListener('click', () => ($('#rotate-hint').hidden = true));

/* ---------- PWA ---------- */
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; btn('install').hidden = false; });
addEventListener('appinstalled', () => { btn('install').hidden = true; });
if (mobile && !matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches && !navigator.standalone) btn('install').hidden = false;
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  addEventListener('load', () => navigator.serviceWorker?.register('./sw.js').catch(() => {}));
}

/* ---------- Цикл и жизненный цикл ---------- */
const t0 = performance.now();
let running = true;
document.addEventListener('visibilitychange', () => {
  running = !document.hidden;
  if (running) { audio.resume(); loop(); } else audio.suspend();
});
ctl.controls.addEventListener('start', () => { ctl._moved = true; });

function loop() {
  if (!running) return;
  requestAnimationFrame(loop);
  const t = (performance.now() - t0) / 1000;
  snow.mat.uniforms.uTime.value = t;
  globe.fresnelMat.uniforms.uTime.value = t;
  tree.update(t); megala.update(t);
  globe.highlights.forEach(h => h.lookAt(camera.position));
  ctl.update();
  fx.render();
}

let rz = 0;
const onResize = () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { setupCollapse(); resize(); }); };
addEventListener('resize', onResize);
addEventListener('orientationchange', () => setTimeout(onResize, 250));
window.visualViewport?.addEventListener('resize', onResize);
// запретить жесты масштабирования страницы в iOS Safari (щипок должен двигать камеру, а не страницу)
['gesturestart', 'gesturechange', 'gestureend'].forEach(ev => document.addEventListener(ev, e => e.preventDefault()));
document.addEventListener('touchmove', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); running = false; });
renderer.domElement.addEventListener('webglcontextrestored', () => { running = true; loop(); });

setupCollapse();
applyQuality();
syncAudioUI();
loop();
setTimeout(() => $('#loader').classList.add('hide'), 600);

window.__globe = { scene, renderer, camera, state, settings, actions, audio, get quality() { return effectiveQuality(); } };
