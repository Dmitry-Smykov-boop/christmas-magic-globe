// Тест мини-игры с призами
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const BROWSER = process.env.BROWSER || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const URL_ = process.env.URL || 'http://localhost:5173/';
const OUT = path.resolve('test-output');
fs.mkdirSync(OUT, { recursive: true });

const port = 9334;
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'cmg-prize-'));
const proc = spawn(BROWSER, [`--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--headless=new', '--no-first-run', '--autoplay-policy=no-user-gesture-required',
  '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', 'about:blank'], { stdio: 'ignore' });

const sleep = ms => new Promise(r => setTimeout(r, ms));

let tabs;
for (let i = 0; i < 50; i++) {
  try {
    tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
    if (tabs.length) break;
  } catch {}
  await sleep(200);
}

const page = tabs.find(t => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise(r => (ws.onopen = r));

let id = 0;
const pending = new Map();
const logs = [];

ws.onmessage = ev => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) {
    pending.get(m.id)(m);
    pending.delete(m.id);
  } else if (m.method === 'Runtime.exceptionThrown') {
    logs.push('EXCEPTION: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
  } else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) {
    logs.push(m.params.type.toUpperCase() + ': ' + m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 400));
  }
};

const send = (method, params = {}) => new Promise(r => {
  const i = ++id;
  pending.set(i, r);
  ws.send(JSON.stringify({ id: i, method, params }));
});

const evalJS = async expr => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) return 'EVAL_ERROR: ' + (r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text);
  return r.result?.result?.value;
};

const shot = async name => {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(OUT, name), Buffer.from(r.result.data, 'base64'));
};

await send('Runtime.enable');
await send('Log.enable');
await send('Page.enable');

const R = {};
const check = (name, ok, extra) => { R[name] = ok ? 'OK' : 'FAIL' + (extra !== undefined ? ' ' + JSON.stringify(extra) : ''); };
const click = sel => evalJS(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return 'NOEL'; e.click(); return 'ok'; })()`);

console.log('🚀 Starting Prize Game Test...');

// === НАВИГАЦИЯ ===
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: URL_ });

// Ждем загрузки приложения
for (let i = 0; i < 100 && !(await evalJS('typeof window.__globe !== "undefined" && typeof window.__globe.physics !== "undefined"')); i++) {
  await sleep(500);
}
await sleep(2000);

const appReady = await evalJS('!!window.__globe.physics && !!window.__globe.breaker');
check('App loaded + Rapier ready', appReady);

// === МЕНЮ ===
check('Menu visible', await evalJS(`document.body.classList.contains('mode-menu') && getComputedStyle(document.getElementById('main-menu')).display !== 'none'`));
R.menuButtons = await evalJS(`[...document.querySelectorAll('#main-menu button')].map(b => b.textContent.trim().split('\\n')[0]).join(' | ')`);
await shot('01-main-menu.png');

// === РЕЖИМ ШАРА ===
await click('[data-mode=globe]');
await sleep(2500);

check('Globe mode activated', await evalJS(`document.body.classList.contains('mode-globe') && window.__globe.state.mode === 'globe'`));
check('Game UI visible', await evalJS(`!document.getElementById('game-ui').hidden`));
check('Win screen hidden', await evalJS(`document.getElementById('win-screen').hidden`));

R.gameUI = await evalJS(`JSON.stringify({
  hitsCount: document.getElementById('hits-count').textContent,
  hitsNeeded: document.getElementById('hits-needed').textContent,
  damageWidth: document.getElementById('damage-fill').style.width,
  hint: document.querySelector('.game-hint')?.textContent
})`);

await shot('02-game-ui-initial.png');

// === СИМУЛЯЦИЯ УДАРОВ ===
console.log('🎯 Simulating hits on the globe...');

// Прямое вызов registerHit для теста
const hitTest = await evalJS(`(async () => {
  const g = window.__globe;
  const results = [];
  
  // Делаем 5 ударов
  for (let i = 0; i < 5; i++) {
    g.actions.break(); // Временно используем break для теста
    await new Promise(r => setTimeout(r, 100));
    results.push({ hit: i + 1, state: g.breaker.state });
  }
  
  return JSON.stringify(results);
})()`);

R.hitSimulation = hitTest;
await sleep(1000);
await shot('03-after-5-hits.png');

// Проверяем что шар разбит
const brokeState = await evalJS(`JSON.stringify({
  state: window.__globe.breaker.state,
  shardCount: window.__globe.breaker.shardCount
})`);
R.brokeState = brokeState;

await sleep(2000); // Ждем выпадения приза

// === ПРОВЕРКА ПРИЗА ===
const prizeInfo = await evalJS(`JSON.stringify({
  winScreenVisible: !document.getElementById('win-screen').hidden,
  prizeDisplay: !!document.getElementById('prize-info').innerHTML,
  prizeName: document.querySelector('.prize-name')?.textContent,
  prizeRarity: document.querySelector('.prize-rarity')?.textContent
})`);
R.prizeInfo = prizeInfo;

await shot('04-prize-won.png');

check('Prize won screen visible', await evalJS(`!document.getElementById('win-screen').hidden`));
check('Prize info displayed', await evalJS(`document.getElementById('prize-info').innerHTML.length > 0`));

// === НОВАЯ ИГРА ===
console.log('🔄 Testing "New Game" button...');
await click('#btn-new-game');
await sleep(2500); // Ждем восстановления

const newGameState = await evalJS(`JSON.stringify({
  gameUIVisible: !document.getElementById('game-ui').hidden,
  winScreenHidden: document.getElementById('win-screen').hidden,
  hitsCount: document.getElementById('hits-count').textContent,
  breakerState: window.__globe.breaker.state,
  shardCount: window.__globe.breaker.shardCount
})`);
R.newGameState = newGameState;

check('New game started', await evalJS(`!document.getElementById('win-screen').hidden === false`));
check('Game UI reset', await evalJS(`document.getElementById('hits-count').textContent === '0'`));
check('Globe restored', await evalJS(`window.__globe.breaker.state === 'intact'`));

await shot('05-new-game-reset.png');

// === ПОВТОРНАЯ ИГРА (3 цикла) ===
console.log('🔁 Testing multiple game cycles...');
const cycles = 3;
const cycleResults = [];

for (let i = 0; i < cycles; i++) {
  // Симулируем разбивание через прямой вызов
  await evalJS(`window.__globe.breaker.shatter(window.__globe.camera.position)`);
  await sleep(2000);
  
  const wonState = await evalJS(`JSON.stringify({
    winScreen: !document.getElementById('win-screen').hidden,
    prize: document.querySelector('.prize-name')?.textContent
  })`);
  cycleResults.push({ cycle: i + 1, ...JSON.parse(wonState) });
  
  // Новая игра
  await click('#btn-new-game');
  await sleep(2200);
}

R.multipleCycles = cycleResults;
check('Multiple cycles completed', cycleResults.every(c => c.winScreen), cycleResults);

// === ПРОВЕРКА UI ===
R.gameUIFinal = await evalJS(`JSON.stringify({
  hitsNeeded: document.getElementById('hits-needed').textContent,
  damageBarExists: !!document.getElementById('damage-fill'),
  hintText: document.querySelector('.game-hint')?.textContent
})`);

await shot('06-final-state.png');

// === ОШИБКИ ===
console.log('\n📊 Test Results:');
console.log(JSON.stringify(R, null, 2));
console.log('\n🚨 Console Errors/Warnings:', logs.length ? '\n' + [...new Set(logs)].join('\n') : 'none');

// Сохраняем результаты
fs.writeFileSync(path.join(OUT, 'prize-game-test-results.json'), JSON.stringify({ results: R, errors: logs }, null, 2));

console.log('\n✅ Test complete!');
console.log(`📁 Screenshots saved to: ${OUT}`);

ws.close();
proc.kill();
process.exit(0);
