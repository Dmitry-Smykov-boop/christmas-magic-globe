// Проверка сохранения/импорта сцен: валидация, отбрасывание неизвестных типов, защита от мусора и кода.
import { validateScene, serializeScene } from '../src/sandbox/scene-storage.js';
import { CATALOG } from '../src/sandbox/object-library.js';
const known = new Set(CATALOG.map(o => o.id));
let fail = 0; const t = (name, cond) => { console.log(cond ? 'ok  ' : 'FAIL', name); if (!cond) fail++; };

const fakeObj = (id, x) => ({ id, scale: 1.5, locked: true, props: { mass: 100, friction: 0.5, restitution: 0.3 }, item: { body: { translation: () => ({ x, y: 1, z: 2 }), rotation: () => ({ x: 0, y: 0, z: 0, w: 1 }) } } });
const s = serializeScene([fakeObj('tank', 3), fakeObj('cube', -4)], { name: 'Тест', gravity: 'weak' });
const r1 = validateScene(JSON.stringify(s), known);
t('roundtrip ok', r1.ok && r1.scene.objects.length === 2 && r1.scene.gravity === 'weak');
t('roundtrip values', r1.scene.objects[0].pos[0] === 3 && r1.scene.objects[0].locked === true && r1.scene.objects[0].scale === 1.5);

t('bad json rejected', !validateScene('{not json', known).ok);
t('wrong format rejected', !validateScene({ format: 'x', objects: [] }, known).ok);
t('array rejected', !validateScene([], known).ok);
const evil = { format: 'cmg-scene', version: 1, name: '<script>alert(1)</script>', gravity: 'process.exit()', objects: [
  { id: 'tank', pos: [1e30, 'a', NaN], rot: [0, 0, 0, 0], scale: 9999, mass: -5, friction: 'x', restitution: 1e9 },
  { id: '__proto__', pos: [0, 0, 0] }, { id: 'eval("1")', pos: [0, 0, 0] }, null, 5, { id: 'cube', pos: [1, 2, 3], rot: [0, 0, 0, 1], onload: 'alert(1)', constructor: 'x' },
] };
const r2 = validateScene(evil, known);
t('evil accepted but sanitized', r2.ok);
t('unknown ids dropped (only tank, cube remain)', r2.scene.objects.length === 2 && r2.scene.skipped === 4);
t('name stripped of <>', !/[<>]/.test(r2.scene.name));
t('gravity whitelist', r2.scene.gravity === 'normal');
const o = r2.scene.objects[0];
t('numbers clamped', o.pos.every(Number.isFinite) && o.pos[0] <= 1e4 && o.scale === 6 && o.mass === 0 && o.restitution <= 1.5);
t('quaternion normalized', Math.abs(Math.hypot(...o.rot) - 1) < 1e-6);
const allowed = new Set(['id', 'pos', 'rot', 'scale', 'locked', 'mass', 'friction', 'restitution']);
t('no extra fields leaked', r2.scene.objects.every(ob => Object.keys(ob).every(k => allowed.has(k))));
const big = { format: 'cmg-scene', version: 1, objects: Array.from({ length: 1000 }, () => ({ id: 'cube', pos: [0, 0, 0] })) };
t('object count capped at 400', validateScene(big, known).scene.objects.length === 400);
t('oversized string rejected', !validateScene('x'.repeat(2_100_000), known).ok);
console.log(fail ? `FAILED ${fail}` : 'ALL OK'); process.exit(fail ? 1 : 0);
