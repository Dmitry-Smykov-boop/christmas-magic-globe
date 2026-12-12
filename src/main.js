import './style.css';
import './game/game.css';
import * as THREE from 'three';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { createScene, createEnvironment, GLOBE_RADIUS } from './scene.js';
import { createLighting } from './lighting.js';
import { createGlobe } from './globe.js';
import { createChristmasTree } from './christmas-tree.js';
import { createMegala } from './megala.js';
import { createSnow, startBackgroundSnow } from './snow.js';
import { createControls } from './controls.js';
import { createEffects } from './effects.js';
import { createAudio } from './audio.js';
import { DEFAULTS, QUALITY, QUALITY_ORDER, loadSettings, saveSettings, detectQuality, isMobileDevice } from './settings.js';
import { RU } from './ui/russian-locale.js';
import { createPhysicsWorld } from './physics/physics-world.js';
import { createParticles, createFlash } from './effects/particles.js';
import { createGlobeBreaker } from './globe/globe-breaker.js';
import { createObjectManager } from './sandbox/object-spawner.js';
import { createDestruction } from './physics/destruction-physics.js';
import { CATALOG, CATEGORIES, byId, search } from './sandbox/object-library.js';
import { serializeScene, validateScene, sceneStorage } from './sandbox/scene-storage.js';
import { createPrizeGame } from './game/prize-game.js';
import { getRarityColor, getRarityLabel } from './game/prizes.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const mobile = isMobileDevice();
const settings = loadSettings();
const autoQuality = detectQuality();
let qualityMode = QUALITY_ORDER.includes(settings.quality) ? settings.quality : 'auto';
const effectiveQuality = () => (qualityMode === 'auto' ? autoQuality : qualityMode);

/* ================= СЦЕНА ================= */
const { scene, camera, renderer } = createScene();
createEnvironment(renderer, scene);
const lights = createLighting(scene);
const q0 = QUALITY[effectiveQuality()];
const globe = createGlobe(q0.geo);
const tree = createChristmasTree(q0.geo);
const megala = createMegala(tree.floorY, q0.geo);
const snow = createSnow(q0.snow);

const world = new THREE.Group();                 // всё, что внутри шара
world.add(tree.group, megala.group, snow.points);
const globeRoot = new THREE.Group();             // режим «Новогодний шар»
globeRoot.add(world, globe.group);
scene.add(globeRoot);

const ctl = createControls(camera, renderer.domElement);
const fx = createEffects(renderer, scene, camera);
const audio = createAudio(settings);
const bgSnow = startBackgroundSnow();
const state = { snow: true, lights: true, rotate: false, snowAmount: 1, mode: 'menu', music: false, bells: true };

/* ================= ФИЗИКА / ЭФФЕКТЫ ================= */
let physics = null, particles = null, flash = null, breaker = null, objects = null, destruction = null;
let sandboxRoot = null, ground = null, groundBody = null, transform = null;
let selected = null, selectedDef = 'tank', libMode = 'add';
const history = { undo: [], redo: [] };
let lastScene = 'Сцена 1';

const physicsReady = (async () => {
  physics = await createPhysicsWorld();
  particles = createParticles(QUALITY[effectiveQuality()].particles);
  scene.add(particles.points);
  flash = createFlash(scene);
  breaker = createGlobeBreaker({
    scene, globe, physics, particles, flash, audio, quality: effectiveQuality(),
    onState: s => { $('[data-act=break]').hidden = s !== 'intact'; $('[data-act=restore]').hidden = s !== 'shattered'; if (s === 'shattered') toast(RU.msg.globeBroken); if (s === 'intact' && breaker) toast(RU.msg.globeRestored); },
  });
  destruction = createDestruction({ scene, physics, particles, flash, audio, getBudget: () => Math.round(QUALITY[effectiveQuality()].particles / 14) });
  objects = createObjectManager({
    scene, physics, particles, audio, getLimit: () => settings.maxObjects,
    onChange: () => { updateSel(); },
  });
  // удары: звук + разрушение по материалу
  physics.onImpact(({ a, b, force }) => {
    const norm = Math.min(1, force / 6e6);
    if (norm < 0.04) return;
    const ua = a?.userData?.uid ? objects.get(a.userData.uid) : null, ub = b?.userData?.uid ? objects.get(b.userData.uid) : null;
    const o = ua || ub; if (!o) return;
    audio.sfx('impact', o.material || 'metal', norm);
    if (destruction.shouldBreak(o, norm)) pendingBreak.push({ obj: o, force: norm });
    else if (o.material === 'metal' && norm > 0.5) destruction.dent(o, norm);
  });
  // если шар разбит, внутренние предметы падают на «пол» осколков — используем собственный статический пол
  return true;
})();
const pendingBreak = [];

/* ================= МИНИ-ИГРА ПРИЗОВ ================= */
let prizeGame = null;

function initPrizeGame() {
  if (prizeGame) return;
  prizeGame = createPrizeGame({
    scene, camera, globe, physics, particles, flash, audio, breaker,
    onStateChange: (gameState) => updatePrizeGameUI(gameState),
  });
}

function updatePrizeGameUI(gameState) {
  const gameUI = $('#game-ui');
  const winScreen = $('#win-screen');
  
  if (gameState.state === 'playing') {
    gameUI.hidden = false;
    winScreen.hidden = true;
    $('#hits-count').textContent = gameState.hitCount;
    const fillPct = (gameState.hitCount / gameState.hitsNeeded) * 100;
    $('#damage-fill').style.width = fillPct + '%';
  } else if (gameState.state === 'won') {
    gameUI.hidden = true;
    const { prize } = gameState;
    if (prize) {
      $('#prize-info').innerHTML = `<span class="prize-name">${prize.name}</span><span class="prize-rarity" style="background:${getRarityColor(prize.rarity)}22; border:2px solid ${getRarityColor(prize.rarity)}"> ${getRarityLabel(prize.rarity)}</span>`;
      winScreen.hidden = false;
    }
  } else {
    gameUI.hidden = true;
    winScreen.hidden = true;
  }
}

/* ================= ПЕСОЧНИЦА ================= */
function buildSandbox() {
  if (sandboxRoot) return;
  sandboxRoot = new THREE.Group(); sandboxRoot.name = 'sandbox'; scene.add(sandboxRoot);
  const gm = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x2b3a4a, roughness: 0.95, metalness: 0 }));
  gm.rotation.x = -Math.PI / 2; gm.receiveShadow = true; sandboxRoot.add(gm); ground = gm;
  const grid = new THREE.GridHelper(400, 200, 0x6f8fb8, 0x3a4a60); grid.material.opacity = 0.35; grid.material.transparent = true; grid.position.y = 0.01; sandboxRoot.add(grid);
  // тонкий «горизонт»: туманный купол
  scene.fog = null;
  // статический пол Rapier (верх на y=0)
  groundBody = physics.addStaticBox(200, 0.5, 200, new THREE.Vector3(0, -0.5, 0), 0.9, 0.15);
  sandboxRoot.userData.ground = groundBody;
  transform = new TransformControls(camera, renderer.domElement);
  transform.setSize(mobile ? 1.1 : 0.9);
  transform.addEventListener('dragging-changed', e => { ctl.controls.enabled = !e.value; dragging = e.value; if (e.value) beginEdit(); else endEdit(); });
  transform.addEventListener('objectChange', () => { if (selected) syncFromTransform(); });
  sandboxRoot.add(transform.getHelper ? transform.getHelper() : transform);
  transform.enabled = false;
}
let dragging = false, editBefore = null;
function snapshotOne(o) { const t = o.item.body.translation(), r = o.item.body.rotation(); return { uid: o.uid, pos: [t.x, t.y, t.z], rot: [r.x, r.y, r.z, r.w], scale: o.scale }; }
function beginEdit() { if (selected) { editBefore = snapshotOne(selected); selected.item.body.setBodyType?.(physics.RAPIER.RigidBodyType.KinematicPositionBased, true); } }
function syncFromTransform() {
  const m = selected.group;
  const b = selected.item.body;
  b.setNextKinematicTranslation?.({ x: m.position.x, y: m.position.y, z: m.position.z });
  b.setNextKinematicRotation?.({ x: m.quaternion.x, y: m.quaternion.y, z: m.quaternion.z, w: m.quaternion.w });
}
function endEdit() {
  if (!selected) return;
  const o = selected, g = o.group, b = o.item.body;
  if (transform.mode === 'scale') {
    // TransformControls изменил g.scale: переводим в новый масштаб объекта и пересоздаём тело
    const factor = g.scale.x / o.scale;
    g.scale.setScalar(o.scale);
    objects.setScale(o, THREE.MathUtils.clamp(o.scale * factor, 0.2, 6));
  }
  const body = o.item.body;
  if (!o.locked) body.setBodyType(physics.RAPIER.RigidBodyType.Dynamic, true);
  objects.teleport(o, g.position, g.quaternion);
  pushHistory(editBefore, snapshotOne(o)); editBefore = null;
  refreshTransformAttach();
}
function pushHistory(before, after) { if (!before) return; history.undo.push({ before, after }); history.redo.length = 0; if (history.undo.length > 100) history.undo.shift(); }
function applySnap(snap) {
  const o = objects.get(snap.uid); if (!o) return;
  if (Math.abs(o.scale - snap.scale) > 1e-4) objects.setScale(o, snap.scale);
  objects.teleport(o, new THREE.Vector3(...snap.pos), new THREE.Quaternion(...snap.rot));
  refreshTransformAttach();
}
function refreshTransformAttach() {
  if (!transform) return;
  if (selected && state.mode === 'sandbox') { transform.attach(selected.group); transform.enabled = true; transform.getHelper ? (transform.getHelper().visible = true) : (transform.visible = true); }
  else { transform.detach(); transform.enabled = false; transform.getHelper ? (transform.getHelper().visible = false) : (transform.visible = false); }
}
function select(o) {
  if (selected?.group) setOutline(selected, false);
  selected = o || null;
  if (selected) setOutline(selected, true);
  refreshTransformAttach(); updateSel();
}
function setOutline(o, on) {
  o.group.traverse(m => { if (m.isMesh && m.material && 'emissive' in m.material && !m.isInstancedMesh) { /* общий материал — не меняем напрямую */ } });
  if (on) {
    if (!o._box) { o._box = new THREE.BoxHelper(o.group, 0xffd45a); o._box.material.depthTest = false; o._box.renderOrder = 30; scene.add(o._box); }
  } else if (o._box) { scene.remove(o._box); o._box.geometry.dispose(); o._box.material.dispose(); o._box = null; }
}
function updateSel() {
  const el = $('#sel-info'); if (!el) return;
  el.textContent = selected ? `${RU.labels.selected}: ${selected.name} · масса ${Math.round(selected.props.mass)} кг · размер ${selected.scale.toFixed(1)}×${selected.locked ? ' · зафиксирован' : ''}` : RU.msg.tapToSelect + ` · объектов: ${objects ? objects.count() : 0}`;
  $('[data-act=lock]').textContent = selected?.locked ? RU.btn.unlock : RU.btn.lock;
  const p = $('#p-obj'); if (p) { p.hidden = !selected; if (selected) { setSlider('#p-mass', '#o-mass', selected.props.mass, v => Math.round(v)); setSlider('#p-fric', '#o-fric', selected.props.friction, v => (+v).toFixed(2)); setSlider('#p-rest', '#o-rest', selected.props.restitution, v => (+v).toFixed(2)); setSlider('#p-scale', '#o-scale', selected.scale, v => (+v).toFixed(1) + '×'); } }
}
function setSlider(sel, out, v, f) { const el = $(sel); if (!el) return; el.value = v; $(out).textContent = f(v); }

/* добавление / бросок */
const POWER = [14, 28, 48, 80], POWER_NAMES = [RU.throwPower.weak, RU.throwPower.medium, RU.throwPower.strong, RU.throwPower.max];
function spawnAt(id, pos, quat, velocity) {
  const o = objects.spawn(id, { position: pos, quaternion: quat, velocity });
  if (o?.error === 'limit') { toast(RU.msg.limitReached); return null; }
  if (o) audio.sfx('spawn');
  return o;
}
function dropPoint() {
  const t = ctl.controls.target; const entry = byId[selectedDef]; const def = entry.build(); const h = def.size[1] / 2;
  def.group.traverse(o => { if (o.isInstancedMesh) o.dispose?.(); });
  return new THREE.Vector3(t.x + (Math.random() - 0.5) * 2, Math.max(h + 3, 4 + h), t.z + (Math.random() - 0.5) * 2);
}
function addObject() {
  if (state.mode === 'globe' && breaker?.state !== 'shattered') { toast('Сначала разбейте шар — предметы выбрасываются из разбитого шара'); }
  const p = state.mode === 'globe' ? new THREE.Vector3((Math.random() - 0.5) * 2, 1.5, (Math.random() - 0.5) * 2) : dropPoint();
  const o = spawnAt(selectedDef, p, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.random() * 6.28, 0)));
  if (o && state.mode === 'sandbox') { select(o); history.undo.push({ spawn: o.uid, id: o.id, snap: snapshotOne(o) }); history.redo.length = 0; }
}
function throwObjects() {
  const n = +$('#t-count').value, power = POWER[+$('#t-power').value], from = $('#t-from').value;
  const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
  for (let i = 0; i < n; i++) {
    let pos = new THREE.Vector3(), vel = new THREE.Vector3();
    const jitter = () => (Math.random() - 0.5) * 1.6;
    if (from === 'camera') { pos.copy(camera.position).addScaledVector(dir, 6).add(new THREE.Vector3(jitter(), jitter() + 0.5, jitter())); vel.copy(dir).multiplyScalar(power); vel.y += power * 0.12; }
    else if (from === 'front') { pos.set(jitter() * 3, 3 + i * 1.2, 24 + i * 2); vel.set(0, power * 0.1, -power); }
    else if (from === 'inside') { pos.set(jitter(), 0.5 + i * 0.8, jitter()); vel.set(jitter() * power * 0.2, power * 0.3, jitter() * power * 0.2).addScaledVector(dir, power * 0.5); }
    else { pos.set(jitter() * 2, 14 + i * 3, jitter() * 2); vel.set(0, -power * 0.15, 0); }
    const o = spawnAt(selectedDef, pos, new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random(), Math.random() * 6, Math.random())), vel);
    if (o) { o.item.body.setAngvel({ x: (Math.random() - 0.5) * 3, y: (Math.random() - 0.5) * 3, z: (Math.random() - 0.5) * 3 }, true); if (i === n - 1 && state.mode === 'sandbox') select(o); }
  }
  toast(`${RU.msg.launched}: ${byId[selectedDef].name} × ${n}`);
}

/* выбор мышью/пальцем */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
let downAt = null;
renderer.domElement.addEventListener('pointerdown', e => { downAt = { x: e.clientX, y: e.clientY, t: performance.now() }; });
renderer.domElement.addEventListener('pointerup', e => {
  if (!downAt || state.mode === 'menu' || dragging) return;
  const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y), dt = performance.now() - downAt.t; downAt = null;
  if (moved > 6 || dt > 500 || !objects) return;
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(objects.root.children, true);
  const o = hits.length ? objects.fromMesh(hits[0].object) : null;
  if (state.mode === 'globe' && breaker?.state !== 'shattered' && !o) return;
  select(o);
});

/* ================= РЕЖИМЫ ================= */
async function setMode(mode) {
  await physicsReady;
  audio.unlock();
  document.body.classList.remove('mode-menu', 'mode-globe', 'mode-sandbox');
  document.body.classList.add('mode-' + mode);
  $$('.modal').forEach(m => (m.hidden = true));
  select(null);
  const prev = state.mode; state.mode = mode;
  globeRoot.visible = mode === 'globe' || mode === 'menu';
  
  // === РЕЖИМ ПРИЗОВОЙ ИГРЫ (режим 'globe') ===
  if (mode === 'globe' && prev !== 'globe') {
    initPrizeGame();
    prizeGame.start();
    $('#game-ui').hidden = false;
  }
  
  if (mode === 'sandbox') {
    $('#game-ui').hidden = true;
    $('#win-screen').hidden = true;
    if (prizeGame) prizeGame.dispose();
    buildSandbox();
    breaker?.reset(); sandboxRoot.visible = true;
    objects.clear(); destruction.clear(); history.undo.length = history.redo.length = 0;
    lights.warm.visible = lights.warm2.visible = false;
    ctl.setProfile('sandbox'); ctl.controls.autoRotate = false;
    applyQuality();
    if (!objects.count()) seedDemoScene();
    $('#t-title').textContent = 'ПЕСОЧНИЦА 3D'; $('#t-sub').textContent = 'ФИЗИКА И РАЗРУШЕНИЕ';
  } else {
    if (sandboxRoot) { sandboxRoot.visible = false; objects.clear(); destruction.clear(); transform?.detach(); }
    lights.warm.visible = lights.warm2.visible = state.lights;
    ctl.setProfile('globe'); ctl.controls.autoRotate = state.rotate;
    if (mode === 'globe' && prev !== 'globe') { objects.clear(); breaker.reset(); }
    $('#t-title').textContent = 'CHRISTMAS MAGIC'; $('#t-sub').textContent = RU.subtitle;
    resize(); ctl.snapHome();
  }
  physics.setPaused(false); physics.setTimeScale(1); updatePauseLabel();
  syncAudioUI();
  setTimeout(resize, 50);
}
function seedDemoScene() {
  const put = (id, x, y, z, ry = 0) => objects.spawn(id, { position: new THREE.Vector3(x, y, z), quaternion: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)) });
  put('cont-red', -8, 1.4, -4); put('cont-blue', -8, 4.1, -4, 0.2); put('cont-green', 8, 1.4, -6, 0.5);
  put('tank', 0, 1.3, 2, -0.4); put('crate-wood', 4, 0.7, 6); put('crate-wood', 4, 2.0, 6); put('barrel', -3, 0.6, 7);
  put('sedan', 10, 0.8, 8, 1.2);
  const t = ctl.controls.target; t.set(0, 1, 0);
}

/* ================= КАЧЕСТВО / ЭКРАН ================= */
let dynScale = 1;             // динамическое разрешение
function pixelRatio() {
  const q = QUALITY[effectiveQuality()];
  let pr = Math.min(devicePixelRatio || 1, q.pr);
  if (q.target2k) pr = Math.max(pr, Math.min(q.pr, 1440 / Math.max(1, Math.min(innerWidth, innerHeight))));   // 2K: рендер ≥1440 по короткой стороне, если позволяет cap
  return Math.max(q.minPr, pr * dynScale);
}
function resize() {
  const vv = window.visualViewport;
  const w = Math.round(vv ? vv.width : innerWidth), h = Math.round(vv ? vv.height : innerHeight);
  const q = QUALITY[effectiveQuality()], pr = pixelRatio();
  camera.aspect = w / h;
  camera.fov = camera.aspect < 0.8 ? 50 : 42;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(pr);
  renderer.setSize(w, h, false);
  renderer.domElement.style.width = w + 'px'; renderer.domElement.style.height = h + 'px';
  fx.resize(w, h, pr, q.bloomScale || 1);
  snow.mat.uniforms.uPx.value = pr;
  if (particles) particles.mat.uniforms.uPx.value = Math.min(pr, 2);
  const panel = $('#panel-' + (state.mode === 'sandbox' ? 'sandbox' : 'globe'));
  const covered = state.mode !== 'globe' || document.body.classList.contains('collapsed') || !panel?.offsetHeight ? 0 : (matchMedia('(max-height:520px) and (orientation:landscape)').matches ? 0 : panel.offsetHeight);
  if (state.mode !== 'sandbox') { const wasHome = !ctl.moved; ctl.fit(camera.aspect, covered); if (wasHome) ctl.snapHome(); }
  maybeRotateHint(w, h);
  renderer.info.autoReset = true;
}
function applyQuality() {
  const name = effectiveQuality(), q = QUALITY[name];
  fx.setEnabled(q.bloom);
  renderer.shadowMap.enabled = q.shadows;
  lights.key.castShadow = q.shadows;
  lights.key.shadow.mapSize.set(q.shadowMap, q.shadowMap); lights.key.shadow.map?.dispose(); lights.key.shadow.map = null;
  if (state.mode === 'sandbox') { lights.key.shadow.camera.left = -40; lights.key.shadow.camera.right = 40; lights.key.shadow.camera.top = 40; lights.key.shadow.camera.bottom = -40; lights.key.shadow.camera.far = 120; lights.key.position.set(20, 40, 25); }
  else { lights.key.shadow.camera.left = -6; lights.key.shadow.camera.right = 6; lights.key.shadow.camera.top = 6; lights.key.shadow.camera.bottom = -6; lights.key.shadow.camera.far = 30; lights.key.position.set(6, 10, 7); }
  lights.key.shadow.camera.updateProjectionMatrix();
  snow.setCount(Math.round(q.snow * state.snowAmount));
  scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
  dynScale = 1;
  const label = qualityMode === 'auto' ? `АВТО (${q.label})` : q.label;
  $$('[data-act=quality]').forEach(b => (b.textContent = 'КАЧЕСТВО: ' + label));
  $$('#qgrid button').forEach(b => b.classList.toggle('on', b.dataset.q === qualityMode));
  $('#q-note').textContent = name === 'ultra' ? '2K ULTRA: рендер от 1440 пикселей по короткой стороне, если позволяет устройство; при низком FPS разрешение снижается автоматически.' : 'Слабые устройства автоматически не переводятся в 2K. При низком FPS разрешение снижается динамически.';
  applyDisplay(); resize();
}
function applyDisplay() {
  const s = settings;
  document.documentElement.style.setProperty('--b', (s.brightness / 100 / 0.7 * 0.85 + 0.15).toFixed(3));
  $('#app').style.filter = `brightness(var(--b)) contrast(${(s.contrast ?? 100) / 100})`;
  renderer.toneMappingExposure = s.exposure;
  fx.setBloom(QUALITY[effectiveQuality()].bloom ? s.bloom : 0);
  const k = s.lights / 100;
  tree.setLightBrightness(k);
  megala.setBrightness(Math.min(1.6, k / 0.65));
  if (state.lights) { lights.warm.intensity = 7 * Math.min(1.6, k / 0.65); lights.warm2.intensity = 3 * Math.min(1.6, k / 0.65); }
  globe.setReflections(s.reflections / 100 / 0.6);
  $('#lightBright').value = s.lights;
}
const fmt = { brightness: v => v + '%', lights: v => v + '%', reflections: v => v + '%', bloom: v => (+v).toFixed(2), exposure: v => (+v).toFixed(2), contrast: v => v + '%', maxObjects: v => v };
function bindSlider(sel, key, outSel, f, onChange) {
  const el = $(sel), out = outSel && $(outSel);
  el.value = settings[key]; if (out) out.textContent = f(settings[key]);
  el.addEventListener('input', () => { const v = +el.value; settings[key] = v; if (out) out.textContent = f(v); onChange(v); saveSettings(settings); });
}
const pct = v => v + '%';
bindSlider('#vol-master', 'master', '#o-master', pct, v => audio.setVolume('master', v));
bindSlider('#vol-music', 'music', '#o-music', pct, v => audio.setVolume('music', v));
bindSlider('#vol-bells', 'bells', '#o-bells', pct, v => { audio.setVolume('bells', v); audio.ping(); });
bindSlider('#vol-sfx', 'sfx', '#o-sfx', pct, v => { audio.setVolume('sfx', v); audio.sfx('spawn'); });
bindSlider('#d-brightness', 'brightness', '#o-brightness', fmt.brightness, applyDisplay);
bindSlider('#d-bloom', 'bloom', '#o-bloom', fmt.bloom, applyDisplay);
bindSlider('#d-exposure', 'exposure', '#o-exposure', fmt.exposure, applyDisplay);
bindSlider('#d-lights', 'lights', '#o-lights', fmt.lights, applyDisplay);
bindSlider('#d-reflections', 'reflections', '#o-reflections', fmt.reflections, applyDisplay);
bindSlider('#d-contrast', 'contrast', '#o-contrast', fmt.contrast, applyDisplay);
bindSlider('#d-maxObjects', 'maxObjects', '#o-maxObjects', fmt.maxObjects, () => {});
$('#lightBright').addEventListener('input', e => { settings.lights = +e.target.value; $('#d-lights').value = settings.lights; $('#o-lights').textContent = settings.lights + '%'; applyDisplay(); saveSettings(settings); });
$('#snowAmount').addEventListener('input', e => { state.snowAmount = +e.target.value; snow.setCount(Math.round(QUALITY[effectiveQuality()].snow * state.snowAmount)); });
$('#snowSpeed').addEventListener('input', e => { snow.mat.uniforms.uSpeed.value = +e.target.value; });
$('#d-stats').checked = !!settings.stats;
$('#d-stats').addEventListener('change', e => { settings.stats = e.target.checked; saveSettings(settings); $('#stats').hidden = !settings.stats || state.mode === 'menu'; });
$$('#qgrid button').forEach(b => b.addEventListener('click', () => { qualityMode = b.dataset.q; settings.quality = qualityMode; saveSettings(settings); applyQuality(); }));

function syncAudioUI() {
  $('#playPause').textContent = audio.playing ? RU.btn.pause : RU.btn.play;
  $('#playPause').classList.toggle('on', audio.playing);
  $('#muteBtn').textContent = audio.muted ? RU.btn.unmute : RU.btn.mute;
  $('#muteBtn').classList.toggle('on', audio.muted);
  $$('[data-act=music]').forEach(b => b.classList.toggle('on', audio.playing));
}
$('#playPause').addEventListener('click', () => { audio.toggle(); syncAudioUI(); });
$('#muteBtn').addEventListener('click', () => { settings.muted = audio.toggleMute(); saveSettings(settings); syncAudioUI(); });
$('#resetSettings').addEventListener('click', () => {
  Object.assign(settings, DEFAULTS); saveSettings(settings);
  for (const [sel, key] of [['#vol-master', 'master'], ['#vol-music', 'music'], ['#vol-bells', 'bells'], ['#vol-sfx', 'sfx'], ['#d-brightness', 'brightness'], ['#d-bloom', 'bloom'], ['#d-exposure', 'exposure'], ['#d-lights', 'lights'], ['#d-reflections', 'reflections'], ['#d-contrast', 'contrast'], ['#d-maxObjects', 'maxObjects']]) {
    $(sel).value = settings[key]; $(sel).dispatchEvent(new Event('input'));
  }
  audio.setMuted(false); qualityMode = 'auto'; applyQuality(); syncAudioUI();
});

/* ================= ПАНЕЛИ / ТОСТЫ ================= */
let toastT = 0;
function toast(text) { const t = $('#toast'); t.textContent = text; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 3200); }
function togglePanel(id) {
  const el = $('#' + id), open = el.hidden;
  $$('.modal').forEach(m => (m.hidden = true));
  el.hidden = !open;
  if (id === 'scenes-panel' && open) renderScenes();
}
$$('[data-close]').forEach(b => b.addEventListener('click', () => (b.closest('.modal').hidden = true)));
$$('[data-open]').forEach(b => b.addEventListener('click', () => { audio.unlock(); $$('.modal').forEach(m => (m.hidden = true)); $('#' + b.dataset.open).hidden = false; }));
$$('[data-mode]').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
$('#panel-toggle').addEventListener('click', () => { document.body.classList.toggle('collapsed'); setTimeout(resize, 320); });
function setupCollapse() {
  const small = matchMedia('(max-width:700px), (max-height:520px)').matches;
  $('#panel-toggle').hidden = !small || state.mode === 'menu';
  if (small && !setupCollapse.done) { document.body.classList.add('collapsed'); setupCollapse.done = true; }
  if (!small) document.body.classList.remove('collapsed');
}

/* библиотека объектов */
let libCat = null;
function renderLib() {
  const cats = $('#lib-cats'); cats.innerHTML = '';
  const mk = (id, name) => { const b = document.createElement('button'); b.textContent = name; b.classList.toggle('on', libCat === id); b.onclick = () => { libCat = id; renderLib(); }; cats.appendChild(b); };
  mk(null, RU.labels.all); CATEGORIES.forEach(c => mk(c.id, c.name));
  const grid = $('#lib-grid'); grid.innerHTML = '';
  for (const o of search($('#lib-search').value.trim(), libCat)) {
    const b = document.createElement('button'); b.textContent = o.name; b.classList.toggle('on', o.id === selectedDef);
    b.onclick = () => { selectedDef = o.id; $('#lib-sel').textContent = `${RU.labels.selected}: ${o.name}`; $$('#lib-grid button').forEach(x => x.classList.toggle('on', x === b)); };
    grid.appendChild(b);
  }
  $('#lib-sel').textContent = `${RU.labels.selected}: ${byId[selectedDef].name}`;
}
$('#lib-search').addEventListener('input', renderLib);
$('#t-count').addEventListener('input', e => ($('#o-count').textContent = e.target.value));
$('#t-power').addEventListener('input', e => ($('#o-power').textContent = POWER_NAMES[+e.target.value]));
function openLib(title) { $('#lib-title').textContent = title; renderLib(); $$('.modal').forEach(m => (m.hidden = true)); $('#lib-panel').hidden = false; }

/* физика UI */
function updatePauseLabel() { $$('[data-act=physpause]').forEach(b => { b.textContent = physics?.paused ? RU.btn.physicsResume : RU.btn.physicsPause; b.classList.toggle('on', !!physics?.paused); }); }
$('#p-gravity').addEventListener('change', e => { physics.setGravityPreset(e.target.value); settings.gravity = e.target.value; saveSettings(settings); });
$('#p-ts').addEventListener('input', e => { physics.setTimeScale(+e.target.value); $('#o-ts').textContent = (+e.target.value).toFixed(1) + '×'; });
const propInput = (sel, out, key, f) => $(sel).addEventListener('input', e => {
  if (!selected) return; const v = +e.target.value; $(out).textContent = f(v);
  if (key === 'scale') { objects.setScale(selected, v); refreshTransformAttach(); } else { selected.props[key] = v; objects.applyProps(selected); }
});
propInput('#p-mass', '#o-mass', 'mass', v => Math.round(v)); propInput('#p-fric', '#o-fric', 'friction', v => v.toFixed(2));
propInput('#p-rest', '#o-rest', 'restitution', v => v.toFixed(2)); propInput('#p-scale', '#o-scale', 'scale', v => v.toFixed(1) + '×');

/* сцены */
const knownIds = new Set(CATALOG.map(o => o.id));
function currentScene(name) { return serializeScene(objects.all(), { name, gravity: $('#p-gravity').value }); }
function renderScenes() {
  const list = $('#scene-list'); list.innerHTML = '';
  const items = sceneStorage.list();
  if (!items.length) list.innerHTML = '<div class="note">Сохранённых сцен пока нет.</div>';
  for (const s of items) {
    const row = document.createElement('div'); row.className = 'scene-item';
    row.innerHTML = `<span></span><span><button data-n="load">ЗАГРУЗИТЬ</button> <button data-n="del">УДАЛИТЬ</button></span>`;
    row.firstChild.textContent = `${s.name} (${s.count})`;
    row.querySelector('[data-n=load]').onclick = () => { const r = sceneStorage.load(s.name, knownIds); r.ok ? loadScene(r.scene) : toast(r.error); };
    row.querySelector('[data-n=del]').onclick = () => { sceneStorage.remove(s.name); toast(RU.msg.sceneDeleted); renderScenes(); };
    list.appendChild(row);
  }
}
function loadScene(sc) {
  objects.clear(); destruction.clear(); select(null); history.undo.length = history.redo.length = 0;
  sc.objects.forEach(o => objects.spawn(o.id, { position: new THREE.Vector3(...o.pos), quaternion: new THREE.Quaternion(...o.rot), scale: o.scale, locked: o.locked, mass: o.mass || undefined, friction: o.friction, restitution: o.restitution }));
  $('#p-gravity').value = sc.gravity; physics.setGravityPreset(sc.gravity);
  $('#scene-name').value = sc.name; toast(`${RU.msg.sceneLoaded}: ${sc.name}` + (sc.skipped ? ` (пропущено: ${sc.skipped})` : ''));
}
$('#scene-file').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  if (f.size > 2_000_000) return toast(RU.msg.badJson);
  const r = validateScene(await f.text(), knownIds); r.ok ? loadScene(r.scene) : toast(RU.msg.badJson + ': ' + r.error);
});

/* ================= ДЕЙСТВИЯ ================= */
const btn = a => document.querySelector(`[data-act=${a}]`);
const setOn = (a, v) => $$(`[data-act=${a}]`).forEach(b => b.classList.toggle('on', v));
let deferredInstall = null;
function setTool(mode) { if (!transform) return; transform.setMode(mode); ['move', 'rotate', 'scale'].forEach(m => setOn('tool-' + m, ('tool-' + m) === 'tool-' + ({ translate: 'move', rotate: 'rotate', scale: 'scale' }[mode]))); }
function selectedOrToast() { if (!selected) { toast(RU.msg.tapToSelect); return null; } return selected; }

const actions = {
  async break() { await physicsReady; audio.unlock(); breaker.shatter(camera.position); ctl.controls.autoRotate = false; },
  restore() { objects.clear(); destruction.clear(); breaker.restore(); },
  eject() { openLib(RU.btn.ejectPanel); },
  'new-game'() { 
    if (prizeGame) {
      prizeGame.reset();
      $('#win-screen').hidden = true;
      $('#game-ui').hidden = false;
    }
  },
  snow() { state.snow = !state.snow; snow.points.visible = state.snow; setOn('snow', state.snow); },
  lights() { state.lights = !state.lights; tree.setLightsOn(state.lights); megala.setLightsOn(state.lights); lights.warm.visible = lights.warm2.visible = state.lights; setOn('lights', state.lights); },
  rotate() { state.rotate = !state.rotate; ctl.controls.autoRotate = state.rotate; setOn('rotate', state.rotate); },
  music() { audio.unlock(); audio.toggle(); syncAudioUI(); },
  bells() { state.bells = !state.bells; audio.setBellsEnabled(state.bells); setOn('bells', state.bells); },
  reset() { ctl.moved = false; ctl.reset(); },
  zoom() { ctl.zoomIn(); },
  async fullscreen() {
    const d = document, el = d.documentElement; const isFs = d.fullscreenElement || d.webkitFullscreenElement;
    try {
      if (!isFs) { await (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el); try { await screen.orientation?.lock?.('landscape'); } catch { /* ок */ } }
      else { screen.orientation?.unlock?.(); await (d.exitFullscreen || d.webkitExitFullscreen)?.call(d); }
    } catch { toast(RU.msg.fsUnavailable); }
  },
  'sound-panel'() { togglePanel('sound-panel'); },
  'display-panel'() { togglePanel('display-panel'); },
  'phys-panel'() { togglePanel('phys-panel'); },
  scenes() { togglePanel('scenes-panel'); },
  quality() { const i = QUALITY_ORDER.indexOf(qualityMode); qualityMode = QUALITY_ORDER[(i + 1) % QUALITY_ORDER.length]; settings.quality = qualityMode; saveSettings(settings); applyQuality(); },
  menu() { setMode('menu'); },
  async install() { if (deferredInstall) { deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; btn('install').hidden = true; } else toast(RU.msg.installHelp); },
  // песочница
  lib() { openLib(RU.btn.ejectPanel.replace('ВЫБРОС ОБЪЕКТОВ', 'БИБЛИОТЕКА ОБЪЕКТОВ')); },
  add() { addObject(); },
  throw() { throwObjects(); },
  'lib-add'() { addObject(); },
  'lib-throw'() { throwObjects(); },
  'tool-move'() { setTool('translate'); }, 'tool-rotate'() { setTool('rotate'); }, 'tool-scale'() { setTool('scale'); },
  dup() { const o = selectedOrToast(); if (!o) return; const n = objects.duplicate(o); if (n && !n.error) { select(n); history.undo.push({ spawn: n.uid, id: n.id, snap: snapshotOne(n) }); history.redo.length = 0; } else toast(RU.msg.limitReached); },
  del() { const o = selectedOrToast(); if (!o) return; history.undo.push({ removed: { id: o.id, snap: snapshotOne(o), locked: o.locked, props: { ...o.props } } }); history.redo.length = 0; select(null); objects.remove(o); audio.sfx('delete'); },
  destroy() { const o = selectedOrToast(); if (!o) return; const n = destruction.destroy(o, { force: 1 }); select(null); objects.remove(o); if (!n) toast('Металл не рассыпается — он деформируется при ударах'); },
  lock() { const o = selectedOrToast(); if (!o) return; objects.setLocked(o, !o.locked); refreshTransformAttach(); updateSel(); },
  clear() { select(null); objects.clear(); destruction.clear(); history.undo.length = history.redo.length = 0; toast(RU.msg.cleared); },
  undo() {
    const h = history.undo.pop(); if (!h) return;
    if (h.before) { applySnap(h.before); history.redo.push(h); }
    else if (h.spawn) { const o = objects.get(h.spawn); if (o) { select(null); objects.remove(o); } history.redo.push(h); }
    else if (h.removed) { const r = h.removed; const o = objects.spawn(r.id, { position: new THREE.Vector3(...r.snap.pos), quaternion: new THREE.Quaternion(...r.snap.rot), scale: r.snap.scale, locked: r.locked, mass: r.props.mass, friction: r.props.friction, restitution: r.props.restitution }); if (o && !o.error) { h.respawn = o.uid; select(o); } history.redo.push(h); }
  },
  redo() {
    const h = history.redo.pop(); if (!h) return;
    if (h.before) { applySnap(h.after); history.undo.push(h); }
    else if (h.spawn) { const o = objects.spawn(h.id, { position: new THREE.Vector3(...h.snap.pos), quaternion: new THREE.Quaternion(...h.snap.rot), scale: h.snap.scale }); if (o && !o.error) h.spawn = o.uid; history.undo.push(h); }
    else if (h.removed) { const o = objects.get(h.respawn); if (o) { select(null); objects.remove(o); } history.undo.push(h); }
  },
  physpause() { physics.setPaused(!physics.paused); updatePauseLabel(); },
  physstep() { physics.setPaused(true); physics.step1(); updatePauseLabel(); },
  physreset() { physics.setPaused(false); physics.setTimeScale(1); $('#p-ts').value = 1; $('#o-ts').textContent = '1.0×'; $('#p-gravity').value = 'normal'; physics.setGravityPreset('normal'); objects.all().forEach(o => { o.item.body.setLinvel({ x: 0, y: 0, z: 0 }, true); o.item.body.setAngvel({ x: 0, y: 0, z: 0 }, true); o.item.body.wakeUp(); }); updatePauseLabel(); },
  'view-top'() { ctl.setView('top'); }, 'view-side'() { ctl.setView('side'); }, 'view-front'() { ctl.setView('front'); },
  'view-obj'() { const o = selectedOrToast(); if (!o) return; ctl.setView('object', new THREE.Box3().setFromObject(o.group)); },
  'scene-save'() { const name = ($('#scene-name').value || lastScene).trim().slice(0, 40) || 'Сцена'; lastScene = name; const ok = sceneStorage.save(currentScene(name)); toast(ok ? `${RU.msg.sceneSaved}: ${name}` : 'Не удалось сохранить (хранилище переполнено)'); renderScenes(); },
  'scene-new'() { actions.clear(); $('#scene-name').value = ''; },
  'scene-export'() { const name = ($('#scene-name').value || lastScene).trim() || 'Сцена'; const blob = new Blob([sceneStorage.exportJson(currentScene(name))], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name.replace(/[^\wа-яА-ЯёЁ\- ]/g, '_') + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); },
  'scene-import'() { $('#scene-file').click(); },
};
document.addEventListener('click', e => {
  const b = e.target.closest('button[data-act]'); if (!b) return;
  const a = b.dataset.act; audio.unlock();
  Promise.resolve(actions[a]?.()).catch(err => console.error('Ошибка действия', a, err));
});
addEventListener('keydown', e => {
  if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
  if (e.key === 'f' || e.key === 'F') actions.fullscreen();
  if (state.mode !== 'sandbox') return;
  if (e.key === 'Delete' || e.key === 'Backspace') actions.del();
  else if (e.key === 'g' || e.key === 'G') actions['tool-move']();
  else if (e.key === 'r' || e.key === 'R') actions['tool-rotate']();
  else if (e.key === 's' && !e.ctrlKey) { /* WASD обрабатывается камерой */ }
  else if (e.key === 'z' && (e.ctrlKey || e.metaKey)) actions.undo();
  else if (e.key === 'y' && (e.ctrlKey || e.metaKey)) actions.redo();
  else if (e.key === 'd' && e.ctrlKey) { e.preventDefault(); actions.dup(); }
  else if (e.key === ' ') { e.preventDefault(); actions.physpause(); }
});
['fullscreenchange', 'webkitfullscreenchange'].forEach(ev => document.addEventListener(ev, () => setOn('fullscreen', !!(document.fullscreenElement || document.webkitFullscreenElement))));

// Кнопка новой игры в окне выигрыша
$('#btn-new-game').addEventListener('click', () => actions['new-game']());

/* ================= ПОДСКАЗКИ / PWA ================= */
let hintShown = sessionStorage.getItem('cmg-hint') === '1';
function showHint(text) { const h = $('#rotate-hint'); h.firstElementChild.textContent = text; h.hidden = false; setTimeout(() => (h.hidden = true), 6000); }
function maybeRotateHint(w, h) { if (mobile && h > w && !hintShown && w < 700 && state.mode !== 'menu') { hintShown = true; sessionStorage.setItem('cmg-hint', '1'); showHint(RU.msg.rotateHint); } }
$('#rotate-hint-x').addEventListener('click', () => ($('#rotate-hint').hidden = true));
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; btn('install').hidden = false; });
addEventListener('appinstalled', () => { btn('install').hidden = true; });
if (mobile && !matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches && !navigator.standalone) btn('install').hidden = false;
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) addEventListener('load', () => navigator.serviceWorker?.register('./sw.js').catch(() => {}));

/* ================= ЦИКЛ ================= */
const t0 = performance.now();
let running = true, last = performance.now(), fpsAcc = 0, fpsN = 0, fps = 60, lowT = 0, highT = 0, statT = 0;
document.addEventListener('visibilitychange', () => { running = !document.hidden; if (running) { last = performance.now(); audio.resume(); loop(); } else audio.suspend(); });
ctl.controls.addEventListener('start', () => { ctl.moved = true; });

function loop() {
  if (!running) return;
  requestAnimationFrame(loop);
  const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
  const t = (now - t0) / 1000;
  snow.mat.uniforms.uTime.value = t; globe.fresnelMat.uniforms.uTime.value = t;
  if (state.mode !== 'sandbox') { tree.update(t); megala.update(t); globe.highlights.forEach(h => h.lookAt(camera.position)); }
  if (physics && state.mode !== 'menu') {
    physics.step(dt);
    while (pendingBreak.length) { const { obj, force } = pendingBreak.shift(); if (objects.get(obj.uid)) { if (selected === obj) select(null); destruction.destroy(obj, { force }); objects.remove(obj); } }
    destruction.update(dt);
    objects.all().forEach(o => { if (o.def.spin && !o.item.body.isSleeping()) o.def.spin.rotation.y += dt * 20; if (o.item.body.translation().y < -60) { if (selected === o) select(null); objects.remove(o); } });
    selected?._box?.update();
  }
  particles?.update(dt); flash?.update(dt);
  ctl.update(dt);
  fx.render();
  // FPS и динамическое разрешение
  fpsAcc += dt; fpsN++;
  if (fpsAcc >= 0.5) {
    fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0;
    if (state.mode !== 'menu') {
      const q = QUALITY[effectiveQuality()];
      if (fps < 28) { lowT += 0.5; highT = 0; } else if (fps > 55) { highT += 0.5; lowT = 0; } else { lowT = highT = 0; }
      if (lowT >= 2 && dynScale > q.minPr / q.pr + 0.01) { dynScale = Math.max(q.minPr / q.pr, dynScale - 0.15); lowT = 0; resize(); }
      else if (highT >= 6 && dynScale < 1) { dynScale = Math.min(1, dynScale + 0.1); highT = 0; resize(); }
    }
    if (settings.stats && state.mode !== 'menu') {
      const i = renderer.info;
      $('#stats').hidden = false;
      $('#stats').textContent = `${RU.stats.fps}: ${fps.toFixed(0)}\n${RU.stats.quality}: ${QUALITY[effectiveQuality()].label}\n${RU.stats.res}: ${renderer.domElement.width}×${renderer.domElement.height} (×${renderer.getPixelRatio().toFixed(2)})\n${RU.stats.objects}: ${objects?.count() ?? 0}/${settings.maxObjects}\n${RU.stats.bodies}: ${physics?.bodyCount ?? 0}\nОсколков: ${(breaker?.shardCount ?? 0) + (destruction?.count ?? 0)}\nвызовов: ${i.render.calls}  треуг.: ${i.render.triangles}`;
    } else $('#stats').hidden = true;
  }
}

let rz = 0;
const onResize = () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { setupCollapse(); resize(); }); };
addEventListener('resize', onResize);
addEventListener('orientationchange', () => setTimeout(onResize, 250));
window.visualViewport?.addEventListener('resize', onResize);
['gesturestart', 'gesturechange', 'gestureend'].forEach(ev => document.addEventListener(ev, e => e.preventDefault()));
document.addEventListener('touchmove', e => { if (e.touches.length > 1 && !e.target.closest('.modal')) e.preventDefault(); }, { passive: false });
renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); running = false; toast(RU.msg.webglFail); });
renderer.domElement.addEventListener('webglcontextrestored', () => { running = true; loop(); });
addEventListener('error', e => console.error('JS error:', e.message));

setupCollapse();
applyQuality();
syncAudioUI();
$('#p-gravity').value = settings.gravity || 'normal';
loop();
setTimeout(() => $('#loader').classList.add('hide'), 600);
physicsReady.then(() => { if (settings.gravity) physics.setGravityPreset(settings.gravity); }).catch(err => { console.error('Rapier init failed', err); toast('Физика недоступна: ' + err.message); });

window.__globe = {
  scene, renderer, camera, state, settings, actions, audio, THREE,
  get quality() { return effectiveQuality(); }, get physics() { return physics; }, get breaker() { return breaker; }, get objects() { return objects; },
  get destruction() { return destruction; }, get selected() { return selected; }, setMode, select, ready: physicsReady, get fps() { return fps; }, ctl,
};
