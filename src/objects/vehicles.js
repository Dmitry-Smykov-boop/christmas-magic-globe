import * as THREE from 'three';
import { M, mat, geo, addBox, addCyl, addSphere, wheel } from './common.js';

// ---------- ТРАНСПОРТ ----------
// Все модели строятся «вдоль оси Z» (перед = +Z), центр масс у центра, низ на y = -halfHeight.
// Каждая функция возвращает { group, shapes, mass, size } — shapes идут в физику Rapier.

export function buildTank() {
  const g = new THREE.Group();
  const olive = M.paint(0x4d5a36, 0.25, 0.7), dark = M.paint(0x333b24, 0.25, 0.75);
  // корпус
  addBox(g, 2.9, 0.85, 6.0, olive, 0, 0.1, 0);
  addBox(g, 2.5, 0.35, 1.8, olive, 0, 0.5, 2.6, [-0.35, 0, 0]);              // лобовой наклон
  addBox(g, 3.5, 0.55, 5.8, dark, 0, -0.15, 0);                              // гусеничный блок
  // гусеницы + катки
  for (const sx of [-1.55, 1.55]) {
    addBox(g, 0.7, 0.9, 6.4, M.darkSteel(), sx, -0.2, 0);
    for (let i = 0; i < 7; i++) addCyl(g, 0.38, 0.38, 0.55, M.rubber(), sx, -0.35, -2.7 + i * 0.9, [0, 0, Math.PI / 2], 14);
    addCyl(g, 0.45, 0.45, 0.6, M.steel(), sx, 0.0, 3.1, [0, 0, Math.PI / 2], 14);
    addCyl(g, 0.45, 0.45, 0.6, M.steel(), sx, 0.0, -3.1, [0, 0, Math.PI / 2], 14);
    addBox(g, 0.85, 0.12, 6.3, dark, sx, 0.42, 0);                          // крыло
  }
  // башня
  const turret = new THREE.Group(); turret.position.set(0, 0.95, -0.2); g.add(turret);
  addBox(turret, 2.0, 0.8, 2.6, olive, 0, 0, 0);
  addBox(turret, 1.6, 0.5, 1.2, dark, 0, 0.35, -0.9);
  addCyl(turret, 0.55, 0.6, 0.35, dark, 0.5, 0.55, 0.2, null, 12);          // люк
  addCyl(turret, 0.2, 0.2, 0.5, M.darkSteel(), 0.5, 0.9, 0.2, null, 8);
  addCyl(turret, 0.14, 0.17, 3.6, M.darkSteel(), 0, 0.1, 2.4, [Math.PI / 2, 0, 0], 12);   // ствол
  addCyl(turret, 0.24, 0.24, 0.5, M.darkSteel(), 0, 0.1, 4.2, [Math.PI / 2, 0, 0], 12);   // дульный тормоз
  addBox(turret, 1.9, 0.5, 0.3, M.darkSteel(), 0, 0.1, 1.35);                // маска орудия
  // красная новогодняя звезда на башне — праздничная отсылка
  addSphere(turret, 0.12, M.gold(), 0, 0.95, -0.5, 10);
  return { group: g, shapes: [
    { type: 'box', hx: 1.6, hy: 0.55, hz: 3.1, offset: [0, -0.05, 0] },
    { type: 'box', hx: 1.0, hy: 0.45, hz: 1.3, offset: [0, 1.0, -0.2] },
    { type: 'box', hx: 0.2, hy: 0.2, hz: 1.8, offset: [0, 1.1, 3.0] },
  ], mass: 38000, size: [3.5, 2.3, 8], friction: 0.9, restitution: 0.05, material: 'metal', hardness: 9 };
}

function carBody(g, color, len, wid, hei, opts = {}) {
  const paint = M.paint(color, 0.7, 0.25);
  const wr = opts.wheelR || 0.38;
  addBox(g, wid, hei * 0.42, len, paint, 0, 0, 0);                                   // нижний кузов
  addBox(g, wid * 0.92, hei * 0.4, len * (opts.cabinLen || 0.5), paint, 0, hei * 0.4, opts.cabinZ ?? -len * 0.05);
  addBox(g, wid * 0.94, hei * 0.3, len * (opts.cabinLen || 0.5) * 0.9, M.glass(), 0, hei * 0.42, opts.cabinZ ?? -len * 0.05);
  addBox(g, wid * 0.6, 0.05, 0.1, M.chrome(), 0, 0.0, len / 2 + 0.01);               // решётка
  for (const sx of [-1, 1]) {
    addBox(g, 0.28, 0.14, 0.08, M.light(), sx * wid * 0.36, hei * 0.1, len / 2 + 0.02);
    addBox(g, 0.28, 0.14, 0.08, M.tail(), sx * wid * 0.36, hei * 0.1, -len / 2 - 0.02);
    wheel(g, wr, 0.3, sx * (wid / 2 - 0.05), -hei * 0.2, len * 0.3);
    wheel(g, wr, 0.3, sx * (wid / 2 - 0.05), -hei * 0.2, -len * 0.3);
  }
}
export function buildSedan() {
  const g = new THREE.Group(); carBody(g, 0x2a5fb0, 4.6, 1.8, 1.45);
  return { group: g, shapes: [{ type: 'box', hx: 0.9, hy: 0.35, hz: 2.3, offset: [0, -0.1, 0] }, { type: 'box', hx: 0.8, hy: 0.3, hz: 1.2, offset: [0, 0.5, -0.2] }], mass: 1400, size: [1.8, 1.45, 4.6], friction: 0.8, restitution: 0.15, material: 'metal', hardness: 5 };
}
export function buildSportsCar() {
  const g = new THREE.Group(); carBody(g, 0xd01820, 4.4, 1.95, 1.15, { cabinLen: 0.38, cabinZ: -0.3, wheelR: 0.36 });
  addBox(g, 1.8, 0.06, 0.4, M.darkSteel(), 0, 0.55, -2.15);          // антикрыло
  addBox(g, 0.06, 0.25, 0.3, M.darkSteel(), -0.7, 0.42, -2.1); addBox(g, 0.06, 0.25, 0.3, M.darkSteel(), 0.7, 0.42, -2.1);
  return { group: g, shapes: [{ type: 'box', hx: 0.95, hy: 0.28, hz: 2.2, offset: [0, -0.1, 0] }, { type: 'box', hx: 0.8, hy: 0.25, hz: 0.9, offset: [0, 0.38, -0.3] }], mass: 1250, size: [1.95, 1.15, 4.4], friction: 0.9, restitution: 0.12, material: 'metal', hardness: 5 };
}
export function buildSUV() {
  const g = new THREE.Group(); carBody(g, 0x2f6b3c, 4.8, 2.0, 1.9, { cabinLen: 0.7, cabinZ: -0.3, wheelR: 0.5 });
  addBox(g, 1.6, 0.08, 2.4, M.darkSteel(), 0, 1.1, -0.4);            // багажник на крыше
  return { group: g, shapes: [{ type: 'box', hx: 1.0, hy: 0.5, hz: 2.4, offset: [0, -0.05, 0] }, { type: 'box', hx: 0.95, hy: 0.4, hz: 1.7, offset: [0, 0.7, -0.3] }], mass: 2100, size: [2.0, 1.9, 4.8], friction: 0.85, restitution: 0.1, material: 'metal', hardness: 6 };
}
export function buildTruck(military = false) {
  const g = new THREE.Group();
  const cab = military ? M.paint(0x59633a, 0.3, 0.7) : M.paint(0xc8321f, 0.5, 0.35);
  addBox(g, 2.4, 1.9, 1.9, cab, 0, 0.5, 2.6);                                            // кабина
  addBox(g, 2.3, 0.9, 0.1, M.glass(), 0, 0.95, 3.56);                                   // лобовое
  addBox(g, 2.4, 0.5, 5.4, military ? M.paint(0x3f4a2b, 0.2, 0.8) : M.darkSteel(), 0, -0.35, -0.2); // рама
  addBox(g, 2.5, 1.9, 5.2, military ? M.paint(0x6b7545, 0.2, 0.8) : M.paint(0xe8e8e8, 0.2, 0.5), 0, 0.85, -1.0); // кузов
  if (military) { for (let i = 0; i < 5; i++) addCyl(g, 1.3, 1.3, 0.05, M.paint(0x55603a, 0, 0.9), 0, 1.9, -3 + i * 1.1, [0, 0, Math.PI / 2], 3).scale.set(1, 1, 0.05); }
  for (const sx of [-1, 1]) {
    addBox(g, 0.3, 0.2, 0.08, M.light(), sx * 0.8, 0.0, 3.58);
    for (const z of [2.6, -0.4, -2.4]) wheel(g, 0.6, 0.45, sx * 1.15, -0.8, z);
  }
  return { group: g, shapes: [{ type: 'box', hx: 1.2, hy: 0.95, hz: 0.95, offset: [0, 0.5, 2.6] }, { type: 'box', hx: 1.25, hy: 1.0, hz: 2.6, offset: [0, 0.6, -1.0] }, { type: 'box', hx: 1.2, hy: 0.3, hz: 2.7, offset: [0, -0.4, -0.2] }], mass: military ? 9000 : 7500, size: [2.5, 2.9, 6], friction: 0.85, restitution: 0.08, material: 'metal', hardness: 6 };
}
export function buildBus() {
  const g = new THREE.Group();
  const body = M.paint(0xf2b705, 0.4, 0.4);
  addBox(g, 2.5, 2.4, 10, body, 0, 0.3, 0);
  addBox(g, 2.54, 0.9, 9.4, M.glass(), 0, 0.85, 0);
  addBox(g, 2.54, 0.12, 10.02, M.paint(0x1c1c1c, 0, 0.6), 0, 0.2, 0);
  addBox(g, 2.4, 0.25, 0.1, M.glass(), 0, 0.85, 5.01);
  for (const sx of [-1, 1]) { addBox(g, 0.3, 0.2, 0.08, M.light(), sx * 0.9, -0.3, 5.02); wheel(g, 0.55, 0.45, sx * 1.15, -0.75, 3.3); wheel(g, 0.55, 0.45, sx * 1.15, -0.75, -3.3); }
  return { group: g, shapes: [{ type: 'box', hx: 1.25, hy: 1.2, hz: 5, offset: [0, 0.3, 0] }], mass: 11000, size: [2.5, 2.4, 10], friction: 0.8, restitution: 0.08, material: 'metal', hardness: 5 };
}
export function buildMotorcycle() {
  const g = new THREE.Group();
  const body = M.paint(0xc01818, 0.7, 0.25);
  wheel(g, 0.42, 0.18, 0, -0.1, 0.85); wheel(g, 0.42, 0.18, 0, -0.1, -0.85);
  addBox(g, 0.3, 0.45, 1.0, body, 0, 0.45, 0.1);                                 // бак
  addBox(g, 0.28, 0.12, 0.8, M.rubber(), 0, 0.62, -0.5);                        // сиденье
  addCyl(g, 0.04, 0.04, 1.0, M.chrome(), 0, 0.35, 0.75, [-0.35, 0, 0], 8);      // вилка
  addCyl(g, 0.03, 0.03, 0.9, M.chrome(), 0, 0.86, 0.72, [0, 0, Math.PI / 2], 8); // руль
  addSphere(g, 0.12, M.light(), 0, 0.7, 0.95, 10);
  addBox(g, 0.3, 0.3, 0.5, M.darkSteel(), 0, 0.12, 0.0);                        // двигатель
  addCyl(g, 0.05, 0.06, 1.2, M.chrome(), 0.2, 0.05, -0.5, [Math.PI / 2, 0, 0], 8); // выхлоп
  return { group: g, shapes: [{ type: 'box', hx: 0.2, hy: 0.4, hz: 0.95, offset: [0, 0.3, 0] }, { type: 'ball', r: 0.42, offset: [0, -0.1, 0.85] }, { type: 'ball', r: 0.42, offset: [0, -0.1, -0.85] }], mass: 220, size: [0.6, 1.1, 2.2], friction: 0.8, restitution: 0.2, material: 'metal', hardness: 3 };
}
export function buildPlane() {
  const g = new THREE.Group();
  const white = M.paint(0xf1f3f6, 0.3, 0.35), red = M.paint(0xc0262d, 0.4, 0.4);
  const fus = addCyl(g, 0.7, 0.7, 7, white, 0, 0, 0, [Math.PI / 2, 0, 0], 20);
  addSphere(g, 0.7, white, 0, 0, 3.5, 16); const tail = addCyl(g, 0.7, 0.2, 2.6, white, 0, 0.1, -4.6, [Math.PI / 2, 0, 0], 14);
  addBox(g, 9, 0.12, 1.5, red, 0, -0.2, 0.3);                                     // крылья
  addBox(g, 3.2, 0.1, 0.9, red, 0, 0.1, -5.5);                                    // стабилизатор
  addBox(g, 0.1, 1.3, 1.0, red, 0, 0.75, -5.4);                                   // киль
  addBox(g, 1.1, 0.4, 0.7, M.glass(), 0, 0.5, 2.5);                               // кабина
  addSphere(g, 0.18, M.darkSteel(), 0, 0, 4.2, 10);
  const prop = addBox(g, 0.1, 2.4, 0.06, M.darkSteel(), 0, 0, 4.35); prop.userData.spin = 'z';
  for (const sx of [-1, 1]) { addCyl(g, 0.06, 0.06, 0.9, M.steel(), sx * 0.7, -0.75, 1.6, [0, 0, 0.2 * sx], 6); wheel(g, 0.26, 0.15, sx * 0.8, -1.15, 1.6); }
  return { group: g, shapes: [{ type: 'cyl', r: 0.7, hh: 3.5, offset: [0, 0, 0], rotation: [0.7071, 0, 0, 0.7071] }, { type: 'box', hx: 4.5, hy: 0.08, hz: 0.75, offset: [0, -0.2, 0.3] }, { type: 'box', hx: 1.6, hy: 0.06, hz: 0.45, offset: [0, 0.1, -5.5] }], mass: 1100, size: [9, 2.4, 9.4], friction: 0.7, restitution: 0.1, material: 'metal', hardness: 3, spin: prop };
}
export function buildHelicopter() {
  const g = new THREE.Group();
  const body = M.paint(0x2c3e57, 0.5, 0.3);
  addSphere(g, 1.1, body, 0, 0, 0.4, 18).scale.set(1, 0.95, 1.6);
  addSphere(g, 0.8, M.glass(), 0, 0.15, 1.5, 14).scale.set(1, 0.8, 1);
  addCyl(g, 0.35, 0.12, 4.2, body, 0, 0.2, -2.9, [Math.PI / 2, 0, 0], 12);       // хвостовая балка
  addBox(g, 0.08, 0.9, 0.5, body, 0, 0.6, -4.8);
  addCyl(g, 0.12, 0.12, 0.5, M.darkSteel(), 0, 1.0, 0, null, 8);                 // мачта
  const rotor = new THREE.Group(); rotor.position.set(0, 1.28, 0); g.add(rotor);
  addBox(rotor, 7.5, 0.05, 0.28, M.darkSteel(), 0, 0, 0); addBox(rotor, 0.28, 0.05, 7.5, M.darkSteel(), 0, 0, 0);
  const tr = addBox(g, 0.05, 1.1, 0.12, M.darkSteel(), 0.12, 0.6, -4.8); tr.userData.spin = 'x';
  for (const sx of [-1, 1]) { addCyl(g, 0.04, 0.04, 2.6, M.steel(), sx * 0.8, -1.25, 0.4, [Math.PI / 2, 0, 0], 6); addCyl(g, 0.03, 0.03, 0.8, M.steel(), sx * 0.8, -1.0, 1.2, [0, 0, 0], 6); addCyl(g, 0.03, 0.03, 0.8, M.steel(), sx * 0.8, -1.0, -0.4, [0, 0, 0], 6); }
  return { group: g, shapes: [{ type: 'ball', r: 1.15, offset: [0, 0, 0.5] }, { type: 'box', hx: 0.25, hy: 0.25, hz: 2.1, offset: [0, 0.2, -2.9] }], mass: 1600, size: [7.5, 3, 9], friction: 0.7, restitution: 0.1, material: 'metal', hardness: 3, spin: rotor };
}
