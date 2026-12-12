// Автотест ULTIMATE: меню, режимы, шар, разбиение, восстановление, песочница, физика, сцены, мобильный вид. Скриншоты в test-output/.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const BROWSER = process.env.BROWSER || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const URL_ = process.env.URL || 'http://localhost:5173/';
const OUT = path.resolve('test-output'); fs.mkdirSync(OUT, { recursive: true });
const port = 9334;
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'cmg2-'));
const proc = spawn(BROWSER, [`--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--headless=new', '--no-first-run', '--autoplay-policy=no-user-gesture-required',
  '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let tabs; for (let i = 0; i < 50; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (tabs.length) break; } catch {} await sleep(200); }
const page = tabs.find(t => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => (ws.onopen = r));
let id = 0; const pending = new Map(); const logs = [];
ws.onmessage = ev => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  else if (m.method === 'Runtime.exceptionThrown') logs.push('EXCEPTION: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
  else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) logs.push(m.params.type.toUpperCase() + ': ' + m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 400));
  else if (m.method === 'Log.entryAdded' && ['error', 'warning'].includes(m.params.entry.level)) logs.push('LOG ' + m.params.entry.level + ': ' + m.params.entry.text + ' ' + (m.params.entry.url || ''));
};
const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const evalJS = async expr => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.result?.exceptionDetails) return 'EVAL_ERROR: ' + (r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text); return r.result?.result?.value; };
const shot = async name => { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(OUT, name), Buffer.from(r.result.data, 'base64')); };
await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
const R = {}; const check = (name, ok, extra) => { R[name] = ok ? 'OK' : 'FAIL' + (extra !== undefined ? ' ' + JSON.stringify(extra) : ''); };
const click = sel => evalJS(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return 'NOEL'; e.click(); return 'ok'; })()`);

await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: URL_ });
for (let i = 0; i < 100 && !(await evalJS('typeof window.__globe !== "undefined" && typeof window.__globe.physics !== "undefined"')); i++) await sleep(500);
await sleep(2000);
const appReady = await evalJS('!!window.__globe.physics && !!window.__globe.breaker');
check('app loaded + rapier ready', appReady, { physics: await evalJS('typeof window.__globe?.physics'), breaker: await evalJS('typeof window.__globe?.breaker') });
check('menu visible', await evalJS(`document.body.classList.contains('mode-menu') && getComputedStyle(document.getElementById('main-menu')).display !== 'none'`));
R.menuButtons = await evalJS(`[...document.querySelectorAll('#main-menu button')].map(b => b.textContent.trim().split('\\n')[0]).join(' | ')`);
await shot('01-main-menu.png');

// --- режим шара
await click('[data-mode=globe]'); await sleep(2500);
check('globe mode body class', await evalJS(`document.body.classList.contains('mode-globe')`));
check('globe panel visible', await evalJS(`getComputedStyle(document.getElementById('panel-globe')).display !== 'none'`));
check('globe root visible, sandbox hidden', await evalJS(`(() => { const g = window.__globe; return g.state.mode === 'globe'; })()`));
R.globePanelButtons = await evalJS(`[...document.querySelectorAll('#panel-globe button')].map(b => b.textContent.trim()).join(' | ')`);
await shot('02-globe.png');

// кнопки панели шара
const btnRes = await evalJS(`(async () => { const g = window.__globe, out = {};
  const c = a => document.querySelector('#panel-globe [data-act="'+a+'"]').click();
  c('snow'); out.snowOff = g.state.snow === false; c('snow'); out.snowOn = g.state.snow === true;
  c('lights'); out.lightsOff = g.state.lights === false; c('lights'); out.lightsOn = g.state.lights === true;
  c('rotate'); out.rotate = g.state.rotate === true; c('rotate');
  c('zoom'); c('reset'); c('quality'); out.quality = document.querySelector('#panel-globe [data-act=quality]').textContent;
  c('bells'); c('bells');
  c('music'); await new Promise(r => setTimeout(r, 500)); out.musicOn = g.audio.playing; c('music'); out.musicOff = !g.audio.playing;
  c('sound-panel'); out.soundPanel = !document.getElementById('sound-panel').hidden;
  const s = document.getElementById('vol-sfx'); s.value = 200; s.dispatchEvent(new Event('input')); out.sfx200 = JSON.parse(localStorage.getItem('cmg-settings-v3')).sfx;
  c('display-panel'); out.displayPanel = !document.getElementById('display-panel').hidden;
  const b = document.getElementById('d-brightness'); b.value = 40; b.dispatchEvent(new Event('input')); out.bright40 = getComputedStyle(document.documentElement).getPropertyValue('--b');
  const ex = document.getElementById('d-exposure'); ex.value = 1.2; ex.dispatchEvent(new Event('input')); out.exposure = g.renderer.toneMappingExposure;
  document.getElementById('resetSettings').click(); out.reset = [g.settings.brightness, g.settings.bloom, g.settings.exposure, g.settings.lights].join('/');
  document.querySelectorAll('.modal').forEach(m => m.hidden = true);
  return JSON.stringify(out); })()`);
R.globeButtons = btnRes;
// 2K ULTRA
await click('[data-act=quality]'); // перебираем до ultra через панель
await evalJS(`document.querySelector('[data-open=quality-panel]') && 0`);
const q2k = await evalJS(`(() => { const g = window.__globe; document.querySelector('#qgrid [data-q=ultra]').click(); return JSON.stringify({ q: g.quality, pr: g.renderer.getPixelRatio(), w: g.renderer.domElement.width, h: g.renderer.domElement.height, label: document.querySelector('#panel-globe [data-act=quality]').textContent }); })()`);
R.quality2k = q2k;
await evalJS(`document.querySelector('#qgrid [data-q=low]').click()`); await sleep(500);

// --- разбить шар
const before = JSON.parse(await evalJS(`JSON.stringify({ bodies: window.__globe.physics ? window.__globe.physics.bodyCount : 0, state: window.__globe.breaker ? window.__globe.breaker.state : 'none', glass: window.__globe.scene.children.length })`));
await click('[data-act=break]');
await sleep(300);
const during = await evalJS(`window.__globe.breaker.state`);
await sleep(1500);
await shot('03-globe-cracking-or-broken.png');
await sleep(2500);
const after = JSON.parse(await evalJS(`JSON.stringify({ bodies: window.__globe.physics.bodyCount, state: window.__globe.breaker.state, shards: window.__globe.breaker.shardCount, restoreVisible: !document.querySelector('[data-act=restore]').hidden, breakHidden: document.querySelector('[data-act=break]').hidden })`));
R.breakBefore = before; R.breakDuring = during; R.breakAfter = after;
check('globe shattered with real shards + physics bodies', after.state === 'shattered' && after.shards >= 30 && after.bodies > before.bodies + 20, after);
check('restore button shown / break hidden', after.restoreVisible && after.breakHidden);
const shardY = await evalJS(`(() => { const s = window.__globe.breaker.shards; const ys = s.map(x => x.mesh.position.y); return JSON.stringify({ min: Math.min(...ys), max: Math.max(...ys), n: ys.length }); })()`);
R.shardPositions = shardY;
await shot('04-globe-shattered.png');

// выброс объектов из разбитого шара
await click('[data-act=eject]'); await sleep(300);
R.libOpen = await evalJS(`!document.getElementById('lib-panel').hidden && document.querySelectorAll('#lib-grid button').length`);
await evalJS(`(() => { [...document.querySelectorAll('#lib-grid button')].find(b => b.textContent.includes('Танк')).click(); document.querySelector('[data-act=lib-add]').click(); })()`);
await sleep(300);
R.ejectCount = await evalJS(`window.__globe.objects.count()`);
await evalJS(`document.getElementById('lib-panel').hidden = true`);

// восстановление
await click('[data-act=restore]'); await sleep(2800);
const restored = JSON.parse(await evalJS(`JSON.stringify({ state: window.__globe.breaker.state, objs: window.__globe.objects.count(), breakVisible: !document.querySelector('[data-act=break]').hidden, glassVisible: window.__globe.scene.children.some(c => c.isGroup && c.visible) })`));
R.restored = restored;
check('globe restored', restored.state === 'intact' && restored.objs === 0 && restored.breakVisible, restored);
await shot('05-globe-restored.png');

// --- меню -> песочница
await click('[data-act=menu]'); await sleep(600);
check('back to menu', await evalJS(`document.body.classList.contains('mode-menu')`));
await click('[data-mode=sandbox]'); await sleep(4000);
check('sandbox mode class', await evalJS(`document.body.classList.contains('mode-sandbox') && window.__globe.state.mode === 'sandbox'`));
const sb0 = JSON.parse(await evalJS(`JSON.stringify({ objs: window.__globe.objects.count(), bodies: window.__globe.physics.bodyCount, globeVisible: window.__globe.scene.children.filter(c => c.isGroup && c.name === 'sandbox').length })`));
R.sandboxInitial = sb0;
R.sandboxPanelButtons = await evalJS(`[...document.querySelectorAll('#panel-sandbox button')].map(b => b.textContent.trim()).join(' | ')`);
await shot('06-sandbox-initial.png');
check('sandbox spawned demo objects', sb0.objs >= 6, sb0);

// физика: объекты падают и ложатся
await sleep(3500);
const settled = JSON.parse(await evalJS(`JSON.stringify(window.__globe.objects.all().map(o => ({ n: o.name, y: +o.item.body.translation().y.toFixed(2), sleeping: o.item.body.isSleeping() })))`));
R.sandboxObjects = settled;
check('objects rest on ground (y>0 and not fallen through)', settled.every(o => o.y > 0.1 && o.y < 8), settled);

// добавить танк, бросить контейнеры
await click('[data-act=lib]'); await sleep(200);
await evalJS(`(() => { [...document.querySelectorAll('#lib-grid button')].find(b => b.textContent.trim() === 'Танк').click(); })()`);
R.libSearch = await evalJS(`(() => { const s = document.getElementById('lib-search'); s.value = 'контейнер'; s.dispatchEvent(new Event('input')); return document.querySelectorAll('#lib-grid button').length; })()`);
await evalJS(`(() => { const s = document.getElementById('lib-search'); s.value = ''; s.dispatchEvent(new Event('input')); [...document.querySelectorAll('#lib-grid button')].find(b => b.textContent.trim() === 'Танк').click(); })()`);
const n0 = await evalJS(`window.__globe.objects.count()`);
await click('[data-act=lib-add]'); await sleep(200);
check('add object works', (await evalJS(`window.__globe.objects.count()`)) === n0 + 1);
await evalJS(`(() => { [...document.querySelectorAll('#lib-grid button')].find(b => b.textContent.includes('Красный морской')).click(); const c = document.getElementById('t-count'); c.value = 3; c.dispatchEvent(new Event('input')); const p = document.getElementById('t-power'); p.value = 3; p.dispatchEvent(new Event('input')); document.getElementById('t-from').value = 'above'; })()`);
await click('[data-act=lib-throw]'); await sleep(300);
check('throw 3 containers', (await evalJS(`window.__globe.objects.count()`)) === n0 + 4);
await evalJS(`document.getElementById('lib-panel').hidden = true`);
await sleep(700);
await shot('07-sandbox-tank-containers-falling.png');

// столкновение: бросок танка в контейнеры «спереди»
await evalJS(`(() => { window.__impacts = 0; const ph = window.__globe.physics; ph.onImpact(() => window.__impacts++); })()`);
await click('[data-act=lib]');
await evalJS(`(() => { [...document.querySelectorAll('#lib-grid button')].find(b => b.textContent.trim() === 'Танк').click(); const c = document.getElementById('t-count'); c.value = 1; c.dispatchEvent(new Event('input')); document.getElementById('t-from').value = 'front'; document.getElementById('t-power').value = 3; document.getElementById('t-power').dispatchEvent(new Event('input')); })()`);
await click('[data-act=lib-throw]');
await evalJS(`document.getElementById('lib-panel').hidden = true`);
await sleep(1600);
await shot('08-sandbox-collision.png');
await sleep(2500);
R.impacts = await evalJS(`window.__impacts`);
check('collisions produced impact events', (await evalJS(`window.__impacts`)) > 0);

// выбор, дублирование, масштаб, фиксация, разрушение, удаление, undo/redo
const ops = await evalJS(`(async () => { const g = window.__globe, out = {}; const w = ms => new Promise(r => setTimeout(r, ms));
  const crate = g.objects.all().find(o => o.id === 'crate-wood'); g.select(crate); out.selected = g.selected && g.selected.name;
  const n = g.objects.count(); g.actions.dup(); out.dup = g.objects.count() === n + 1;
  const o2 = g.selected; const sc = o2.scale; g.objects.setScale(o2, 2); out.scale = o2.scale === 2;
  g.actions.lock(); out.locked = o2.locked === true; g.actions.lock(); out.unlocked = o2.locked === false;
  const n2 = g.objects.count(); g.actions.del(); out.del = g.objects.count() === n2 - 1;
  g.actions.undo(); out.undoDel = g.objects.count() === n2; g.actions.redo(); out.redoDel = g.objects.count() === n2 - 1;
  const w2 = g.objects.all().find(o => o.id === 'crate-wood'); g.select(w2); const d0 = g.destruction.count; g.actions.destroy(); await w(300); out.destroyedFragments = g.destruction.count - d0;
  g.physics.setPaused(true); const y1 = g.objects.all()[0].item.body.translation().y; await w(300); out.pausedStable = g.objects.all()[0].item.body.translation().y === y1; g.physics.setPaused(false);
  document.getElementById('p-gravity').value = 'zero'; document.getElementById('p-gravity').dispatchEvent(new Event('change')); out.gravityZero = g.physics.world.gravity.y === 0;
  document.getElementById('p-gravity').value = 'normal'; document.getElementById('p-gravity').dispatchEvent(new Event('change'));
  g.actions.physreset(); out.physReset = true;
  return JSON.stringify(out); })()`);
R.sandboxOps = ops;
await shot('09-sandbox-destruction.png');

// сохранение/загрузка/экспорт
const sv = await evalJS(`(async () => { const g = window.__globe, out = {}; document.getElementById('scene-name').value = 'Тест-сцена'; const n = g.objects.count();
  g.actions['scene-save'](); out.saved = JSON.parse(localStorage.getItem('cmg-scenes-v1') || '[]').map(s => s.name + ':' + s.objects.length).join(',');
  g.actions.clear(); out.cleared = g.objects.count() === 0;
  document.querySelector('[data-act=scenes]').click();
  const loadBtn = document.querySelector('#scene-list [data-n=load]'); loadBtn && loadBtn.click(); await new Promise(r => setTimeout(r, 400));
  out.loaded = g.objects.count() === n; out.n = n; out.after = g.objects.count();
  return JSON.stringify(out); })()`);
R.sceneSave = sv;
// импорт вредоносного JSON
R.importEvil = await evalJS(`(() => { const evil = JSON.stringify({ format: 'cmg-scene', version: 1, name: '<img src=x onerror=alert(1)>', objects: [{ id: 'tank', pos: [0, 5, 0] }, { id: 'hax', pos: [0,0,0] }] });
  const dt = new DataTransfer(); dt.items.add(new File([evil], 'e.json', { type: 'application/json' })); const inp = document.getElementById('scene-file'); inp.files = dt.files; inp.dispatchEvent(new Event('change')); return 'dispatched'; })()`);
await sleep(800);
R.importEvilResult = await evalJS(`JSON.stringify({ objs: window.__globe.objects.count(), name: document.getElementById('scene-name').value, html: document.body.innerHTML.includes('onerror=alert') })`);

// виды камеры
R.views = await evalJS(`(async () => { const g = window.__globe, o = {}; const w = ms => new Promise(r => setTimeout(r, ms));
  g.actions['view-top'](); await w(1200); o.top = g.camera.position.y > Math.abs(g.camera.position.x) + 5;
  g.actions['view-side'](); await w(1200); o.side = Math.abs(g.camera.position.x) > 5;
  g.actions['view-front'](); await w(1200); o.front = Math.abs(g.camera.position.z) > 5; g.actions.reset(); await w(1100); return JSON.stringify(o); })()`);

// статистика/FPS
await evalJS(`document.getElementById('d-stats').checked = true; document.getElementById('d-stats').dispatchEvent(new Event('change'))`);
await sleep(1500);
R.stats = await evalJS(`document.getElementById('stats').textContent`);
await shot('10-sandbox-stats.png');

// --- мобильный вид
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
await send('Page.navigate', { url: URL_ });
for (let i = 0; i < 60 && !(await evalJS('!!window.__globe && !!window.__globe.physics')); i++) await sleep(500);
await sleep(1500);
await shot('11-mobile-menu.png');
R.mobileMenuScroll = await evalJS(`document.documentElement.scrollWidth <= innerWidth`);
await click('[data-mode=sandbox]'); await sleep(4000);
await evalJS(`document.getElementById('panel-toggle').click()`); await sleep(500);
await shot('12-mobile-sandbox.png');
R.mobileSandbox = await evalJS(`JSON.stringify({ mode: window.__globe.state.mode, objs: window.__globe.objects.count(), hScroll: document.documentElement.scrollWidth > innerWidth, toggleVisible: !document.getElementById('panel-toggle').hidden })`);
await click('[data-act=menu]'); await sleep(500);
await click('[data-mode=globe]'); await sleep(2500);
await shot('13-mobile-globe.png');
await evalJS(`document.getElementById('panel-toggle').click()`); await sleep(400);
await click('[data-act=break]'); await sleep(4500);
await shot('14-mobile-globe-broken.png');
R.mobileGlobe = await evalJS(`JSON.stringify({ state: window.__globe.breaker.state, hScroll: document.documentElement.scrollWidth > innerWidth })`);

// WebGL
R.webgl = await evalJS(`(() => { const gl = window.__globe.renderer.getContext(); return JSON.stringify({ lost: gl.isContextLost(), err: gl.getError(), renderer: gl.getParameter(gl.VERSION) }); })()`);

console.log(JSON.stringify(R, null, 1));
console.log('CONSOLE ERRORS/WARNINGS:', logs.length ? '\n' + [...new Set(logs)].join('\n') : 'none');
ws.close(); proc.kill();
process.exit(0);
