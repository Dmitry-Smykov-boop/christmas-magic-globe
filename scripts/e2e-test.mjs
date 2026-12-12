// Автотест в Edge/Chrome через DevTools Protocol (без доп. зависимостей, Node 22+ имеет WebSocket).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const BROWSER = process.env.BROWSER || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const URL_ = process.env.URL || 'http://localhost:5173/';
const OUT = path.resolve('test-output'); fs.mkdirSync(OUT, { recursive: true });
const port = 9333;
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'cmg-'));
const proc = spawn(BROWSER, [`--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--headless=new', '--no-first-run',
  '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', 'about:blank'], { stdio: 'ignore' });

const sleep = ms => new Promise(r => setTimeout(r, ms));
let tabs; for (let i = 0; i < 50; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (tabs.length) break; } catch {} await sleep(200); }
const page = tabs.find(t => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise(r => (ws.onopen = r));
let id = 0; const pending = new Map(); const logs = [];
ws.onmessage = ev => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  else if (m.method === 'Runtime.exceptionThrown') logs.push('EXCEPTION: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
  else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) logs.push(m.params.type.toUpperCase() + ': ' + m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 300));
  else if (m.method === 'Log.entryAdded' && ['error', 'warning'].includes(m.params.entry.level)) logs.push('LOG ' + m.params.entry.level + ': ' + m.params.entry.text + ' ' + (m.params.entry.url || ''));
};
const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const evalJS = async expr => (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result?.result?.value;
const shot = async name => { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(OUT, name), Buffer.from(r.result.data, 'base64')); };

await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
const results = {};

async function scenario(name, w, h, dpr, mobile) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile });
  if (mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await send('Page.navigate', { url: URL_ });
  await sleep(4500);
  results[name] = await evalJS(`(() => { const g = window.__globe; const c = document.querySelector('#app canvas');
    return JSON.stringify({ hasGlobe: !!g, quality: g && g.quality, canvas: c && [c.clientWidth, c.clientHeight, c.width, c.height],
      scrollW: document.documentElement.scrollWidth, innerW: innerWidth, hScroll: document.documentElement.scrollWidth > innerWidth,
      calls: g && g.renderer.info.render.calls, tris: g && g.renderer.info.render.triangles, geos: g && g.renderer.info.memory.geometries }); })()`);
  await shot(name + '.png');
}

await scenario('desktop-1280x800', 1280, 800, 1, false);
// функциональные проверки на десктопе
results.buttons = await evalJS(`(async () => { const g = window.__globe; const out = {};
  const click = a => document.querySelector('[data-act="'+a+'"]').click();
  click('snow'); out.snowOff = g.state.snow === false; click('snow'); out.snowOn = g.state.snow === true;
  click('lights'); out.lightsOff = g.state.lights === false; click('lights');
  click('rotate'); out.rotate = g.state.rotate === true; click('rotate');
  click('zoom'); click('reset'); click('quality'); out.quality = document.querySelector('[data-act=quality]').textContent;
  click('sound-panel'); out.soundOpen = !document.getElementById('sound-panel').hidden;
  document.getElementById('playPause').click(); await new Promise(r=>setTimeout(r,600)); out.playing = g.audio.playing;
  document.getElementById('muteBtn').click(); out.muted = g.audio.muted; document.getElementById('muteBtn').click();
  const s = document.getElementById('vol-master'); s.value = 200; s.dispatchEvent(new Event('input')); out.master200 = JSON.parse(localStorage.getItem('cmg-settings-v2')).master;
  document.getElementById('playPause').click(); out.paused = !g.audio.playing;
  click('display-panel'); out.displayOpen = !document.getElementById('display-panel').hidden;
  const b = document.getElementById('d-brightness'); b.value = 40; b.dispatchEvent(new Event('input')); out.bright40 = getComputedStyle(document.documentElement).getPropertyValue('--b');
  document.getElementById('resetSettings').click(); out.resetBrightness = g.settings.brightness; out.resetBloom = g.settings.bloom; out.resetExposure = g.settings.exposure; out.resetLights = g.settings.lights;
  return JSON.stringify(out); })()`);
await shot('desktop-after-clicks.png');
await evalJS(`document.getElementById('display-panel').hidden = true; document.getElementById('sound-panel').hidden = true`);

await scenario('phone-portrait-390x844-dpr3', 390, 844, 3, true);
await evalJS(`document.getElementById('panel-toggle').click()`); await sleep(500); await shot('phone-portrait-menu-open.png');
await scenario('phone-landscape-844x390-dpr3', 844, 390, 3, true);
await scenario('phone-small-320x568-dpr2', 320, 568, 2, true);

// имитация касаний: 1 палец — вращение, 2 пальца — зум
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Page.navigate', { url: URL_ });
for (let i = 0; i < 40 && !(await evalJS('!!window.__globe')); i++) await sleep(500);
await sleep(1500);
console.log('PARTIAL', JSON.stringify(results, null, 1));
const dist = async () => (await evalJS(`(() => { const g = window.__globe; if (!g) return '{"d":0,"x":0,"y":0}'; const c = g.camera; return JSON.stringify({d: c.position.length(), x: c.position.x, y: c.position.y}); })()`)) || '{"d":0,"x":0,"y":0}';
const before = JSON.parse(await dist());
await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: 300 }] });
for (let i = 1; i <= 12; i++) { await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 200 + i * 10, y: 300 + i * 2 }] }); await sleep(16); }
await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(600);
const afterRot = JSON.parse(await dist());
await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 150, y: 300, id: 1 }, { x: 250, y: 300, id: 2 }] });
for (let i = 1; i <= 12; i++) { await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 150 - i * 8, y: 300, id: 1 }, { x: 250 + i * 8, y: 300, id: 2 }] }); await sleep(16); }
await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(600);
const afterPinch = JSON.parse(await dist());
results.touch = { before, afterRot, afterPinch, rotated: Math.abs(afterRot.x - before.x) > 0.05, pinchChangedDistance: Math.abs(afterPinch.d - afterRot.d) > 0.05 };

// manifest + SW + production-ресурсы
results.pwa = await evalJS(`(async () => { const m = await (await fetch('./manifest.webmanifest')).json();
  const icons = await Promise.all(m.icons.map(i => fetch(i.src).then(r => i.src + ':' + r.status)));
  const reg = await navigator.serviceWorker?.getRegistration(); return JSON.stringify({ name: m.name, display: m.display, icons, sw: !!reg }); })()`);

console.log(JSON.stringify(results, null, 1));
console.log('CONSOLE ERRORS/WARNINGS:', logs.length ? '\n' + [...new Set(logs)].join('\n') : 'none');
ws.close(); proc.kill();
