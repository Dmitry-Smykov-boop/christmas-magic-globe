import * as THREE from 'three';
import { M, mat, geo, addBox, addCyl, addSphere } from './common.js';

// ---------- КОНТЕЙНЕРЫ И ГРУЗЫ ----------
function seaContainer(color, len = 6.06, h = 2.59, w = 2.44) {
  const g = new THREE.Group();
  const paint = M.paint(color, 0.35, 0.6);
  // гофрированные стенки: набор вертикальных рёбер вдоль боковых панелей
  addBox(g, w, h, len, paint, 0, 0, 0);
  const ribs = Math.round(len * 3);
  const ribGeo = geo(`rib${h}`, () => new THREE.BoxGeometry(0.06, h - 0.3, 0.12));
  const ribMat = M.paint(color, 0.35, 0.6);
  const inst = new THREE.InstancedMesh(ribGeo, ribMat, ribs * 2);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < ribs; i++) for (const s of [-1, 1]) {
    m4.setPosition(s * (w / 2 + 0.02), 0, -len / 2 + 0.2 + (i / (ribs - 1)) * (len - 0.4));
    inst.setMatrixAt(i * 2 + (s > 0 ? 1 : 0), m4);
  }
  inst.castShadow = true; g.add(inst);
  // рама, углы, двери
  const frame = M.darkSteel();
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    addBox(g, 0.18, 0.18, len + 0.04, frame, sx * (w / 2), sy * (h / 2), 0);
    for (const sz of [-1, 1]) addBox(g, 0.24, 0.24, 0.24, M.darkSteel(), sx * (w / 2), sy * (h / 2), sz * (len / 2));
  }
  for (const sx of [-1, 1]) addBox(g, 0.18, h, 0.18, frame, sx * (w / 2), 0, len / 2);
  for (const sx of [-1, 1]) for (const k of [-0.5, 0.5]) addCyl(g, 0.03, 0.03, h * 0.85, M.chrome(), k * 0.5 + sx * 0.02, 0, len / 2 + 0.07, null, 6);
  addBox(g, 0.05, h - 0.3, 0.04, M.darkSteel(), 0, 0, len / 2 + 0.04);
  addBox(g, 0.5, 0.18, 0.02, M.paint(0xffffff, 0, 0.9), 0, h * 0.28, len / 2 + 0.06);   // маркировка
  return { group: g, shapes: [{ type: 'box', hx: w / 2, hy: h / 2, hz: len / 2 }], mass: 3800, size: [w, h, len], friction: 0.75, restitution: 0.05, material: 'metal', hardness: 8 };
}
export const buildContainerRed = () => seaContainer(0xb3261e);
export const buildContainerBlue = () => seaContainer(0x1f4fa3);
export const buildContainerGreen = () => seaContainer(0x2f7a43);
export const buildContainerBig = () => { const c = seaContainer(0xd98a1a, 12.19, 2.59, 2.44); c.mass = 5800; return c; };

export function buildMetalCrate() {
  const g = new THREE.Group();
  addBox(g, 1.2, 1.2, 1.2, M.paint(0x5e6a78, 0.8, 0.45), 0, 0, 0);
  for (const x of [-0.6, 0.6]) for (const y of [-0.6, 0.6]) { addBox(g, 0.1, 0.1, 1.24, M.chrome(), x, y, 0); addBox(g, 0.1, 1.24, 0.1, M.chrome(), x, 0, y); addBox(g, 1.24, 0.1, 0.1, M.chrome(), 0, x, y); }
  addBox(g, 0.7, 0.7, 0.04, M.darkSteel(), 0, 0, 0.61);
  return { group: g, shapes: [{ type: 'box', hx: 0.6, hy: 0.6, hz: 0.6 }], mass: 380, size: [1.2, 1.2, 1.2], friction: 0.6, restitution: 0.15, material: 'metal', hardness: 7 };
}
export function buildWoodCrate() {
  const g = new THREE.Group();
  addBox(g, 1.2, 1.2, 1.2, M.wood(), 0, 0, 0);
  for (const s of [-1, 1]) {
    addBox(g, 0.12, 1.26, 1.26, M.woodDark(), s * 0.55, 0, 0); addBox(g, 1.26, 0.12, 1.26, M.woodDark(), 0, s * 0.55, 0); addBox(g, 1.26, 1.26, 0.12, M.woodDark(), 0, 0, s * 0.55);
  }
  const d = addBox(g, 0.14, 1.7, 0.1, M.woodDark(), 0, 0, 0.62); d.rotation.z = Math.PI / 4;
  const d2 = addBox(g, 0.14, 1.7, 0.1, M.woodDark(), 0, 0, 0.62); d2.rotation.z = -Math.PI / 4;
  return { group: g, shapes: [{ type: 'box', hx: 0.6, hy: 0.6, hz: 0.6 }], mass: 90, size: [1.2, 1.2, 1.2], friction: 0.75, restitution: 0.2, material: 'wood', hardness: 2 };
}
export function buildPallet() {
  const g = new THREE.Group();
  addBox(g, 1.2, 0.12, 1.2, M.wood(), 0, -0.45, 0);
  for (const x of [-0.5, 0, 0.5]) addBox(g, 0.18, 0.14, 1.2, M.woodDark(), x, -0.58, 0);
  for (let i = 0; i < 4; i++) addBox(g, 1.2, 0.04, 0.2, M.woodDark(), 0, -0.38, -0.45 + i * 0.3);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) addBox(g, 0.55, 0.55, 0.55, mat('cargo' + ((i + j) % 3), { color: [0xc9a36a, 0xb98c52, 0xd8b883][(i + j) % 3], roughness: 0.9 }), -0.3 + j * 0.6, -0.1 + (i % 2) * 0.55, -0.3 + (i % 2) * 0.3);
  addCyl(g, 0.01, 0.01, 1.3, M.paint(0xbfd0e0, 0, 0.3), 0, 0.3, 0, [0, 0, Math.PI / 2], 4);
  return { group: g, shapes: [{ type: 'box', hx: 0.6, hy: 0.7, hz: 0.6, offset: [0, 0.0, 0] }], mass: 420, size: [1.2, 1.4, 1.2], friction: 0.8, restitution: 0.1, material: 'wood', hardness: 2 };
}
export function buildGiftBox(color = 0xc4182a, ribbon = 0xffd45a) {
  const g = new THREE.Group();
  addBox(g, 1.0, 1.0, 1.0, M.paint(color, 0.1, 0.4), 0, 0, 0);
  addBox(g, 1.02, 1.02, 0.16, M.paint(ribbon, 0.7, 0.3), 0, 0, 0); addBox(g, 0.16, 1.02, 1.02, M.paint(ribbon, 0.7, 0.3), 0, 0, 0);
  const b1 = new THREE.Mesh(geo('bow', () => new THREE.TorusGeometry(0.18, 0.05, 8, 16)), M.paint(ribbon, 0.7, 0.3)); b1.position.y = 0.55; b1.rotation.y = 0.8; g.add(b1);
  const b2 = b1.clone(); b2.rotation.y = -0.8; g.add(b2);
  return { group: g, shapes: [{ type: 'box', hx: 0.5, hy: 0.5, hz: 0.5 }], mass: 25, size: [1, 1.1, 1], friction: 0.7, restitution: 0.3, material: 'cardboard', hardness: 1 };
}
export function buildGiftChest() {
  const g = new THREE.Group();
  addBox(g, 1.6, 0.8, 1.0, M.woodDark(), 0, -0.2, 0);
  const lid = new THREE.Mesh(geo('chestLid', () => new THREE.CylinderGeometry(0.5, 0.5, 1.6, 16, 1, false, 0, Math.PI)), M.wood());
  lid.rotation.z = Math.PI / 2; lid.rotation.y = Math.PI / 2; lid.position.set(0, 0.2, 0); lid.castShadow = true; g.add(lid);
  for (const x of [-0.6, 0.6]) addBox(g, 0.1, 0.9, 1.04, M.gold(), x, -0.15, 0);
  addBox(g, 0.2, 0.25, 0.08, M.gold(), 0, 0.15, 0.52);
  for (let i = 0; i < 3; i++) addBox(g, 0.35, 0.3, 0.35, M.paint([0xc4182a, 0x1c5fd0, 0x2aa05a][i], 0.1, 0.4), -0.45 + i * 0.45, 0.62 + i * 0.03, 0.0).rotation.y = i;
  return { group: g, shapes: [{ type: 'box', hx: 0.8, hy: 0.6, hz: 0.5, offset: [0, 0.05, 0] }], mass: 160, size: [1.6, 1.3, 1.0], friction: 0.7, restitution: 0.2, material: 'wood', hardness: 2 };
}

// ---------- ДРУГИЕ ПРЕДМЕТЫ ----------
export function buildBarrel(color = 0xb03020) {
  const g = new THREE.Group();
  addCyl(g, 0.45, 0.45, 1.1, M.paint(color, 0.5, 0.45), 0, 0, 0, null, 20);
  for (const y of [-0.45, -0.15, 0.15, 0.45]) addCyl(g, 0.465, 0.465, 0.06, M.darkSteel(), 0, y, 0, null, 20);
  addCyl(g, 0.4, 0.4, 0.04, M.steel(), 0, 0.56, 0, null, 18);
  return { group: g, shapes: [{ type: 'cyl', r: 0.45, hh: 0.55 }], mass: 200, size: [0.9, 1.1, 0.9], friction: 0.6, restitution: 0.25, material: 'metal', hardness: 4 };
}
export function buildRock(seed = 1) {
  const g = new THREE.Group();
  const geom = new THREE.IcosahedronGeometry(0.8, 1);
  const p = geom.attributes.position; let s = seed * 9301;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < p.count; i++) { const k = 0.75 + rnd() * 0.45; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.85, p.getZ(i) * k); }
  geom.computeVertexNormals();
  const m = new THREE.Mesh(geom, M.stone()); m.castShadow = m.receiveShadow = true; g.add(m);
  return { group: g, shapes: [{ type: 'ball', r: 0.7 }], mass: 900, size: [1.5, 1.2, 1.5], friction: 0.9, restitution: 0.1, material: 'stone', hardness: 6, disposeGeos: [geom] };
}
export function buildConcreteBlock() {
  const g = new THREE.Group();
  addBox(g, 2.0, 0.8, 0.8, M.concrete(), 0, 0, 0);
  addBox(g, 0.4, 0.2, 0.82, M.paint(0x888884, 0, 1), -0.5, 0.2, 0); addBox(g, 0.4, 0.2, 0.82, M.paint(0x888884, 0, 1), 0.5, 0.2, 0);
  for (const x of [-0.5, 0.5]) addCyl(g, 0.08, 0.08, 0.82, M.paint(0x333333, 0, 1), x, 0, 0, [Math.PI / 2, 0, 0], 8);
  return { group: g, shapes: [{ type: 'box', hx: 1.0, hy: 0.4, hz: 0.4 }], mass: 1800, size: [2, 0.8, 0.8], friction: 0.9, restitution: 0.05, material: 'concrete', hardness: 6 };
}
export function buildTree() {
  const g = new THREE.Group();
  addCyl(g, 0.18, 0.28, 1.6, M.woodDark(), 0, -1.2, 0, null, 10);
  const leaf = mat('treeLeaf', { color: 0x1e6b34, roughness: 0.85, flatShading: true });
  for (let i = 0; i < 5; i++) { const r = 1.5 - i * 0.26; const c = new THREE.Mesh(geo('tc' + i, () => new THREE.ConeGeometry(r, 1.2, 9)), leaf); c.position.y = -0.2 + i * 0.75; c.castShadow = true; g.add(c); }
  addSphere(g, 0.14, M.gold(), 0, 3.7, 0, 8);
  return { group: g, shapes: [{ type: 'cyl', r: 0.25, hh: 0.8, offset: [0, -1.2, 0] }, { type: 'cone', r: 1.4, hh: 1.9, offset: [0, 1.2, 0] }], mass: 400, size: [3, 5, 3], friction: 0.8, restitution: 0.1, material: 'wood', hardness: 2 };
}
export function buildHugeTree() { const t = buildTree(); t.group.scale.setScalar(2.2); t.shapes = t.shapes.map(s => scaleShape(s, 2.2)); t.mass = 3500; t.size = t.size.map(v => v * 2.2); t.scaled = 2.2; return t; }
export function buildSnowman() {
  const g = new THREE.Group();
  const s = M.snow();
  addSphere(g, 0.7, s, 0, -0.7, 0, 20); addSphere(g, 0.5, s, 0, 0.2, 0, 18); addSphere(g, 0.35, s, 0, 0.92, 0, 16);
  for (const x of [-0.12, 0.12]) addSphere(g, 0.04, M.rubber(), x, 1.0, 0.31, 6);
  const nose = new THREE.Mesh(geo('nose', () => new THREE.ConeGeometry(0.06, 0.3, 8)), mat('carrot', { color: 0xf08a1e, roughness: 0.6 })); nose.rotation.x = Math.PI / 2; nose.position.set(0, 0.92, 0.45); g.add(nose);
  for (let i = 0; i < 3; i++) addSphere(g, 0.05, M.rubber(), 0, 0.3 - i * 0.2, 0.47, 6);
  addCyl(g, 0.22, 0.22, 0.28, M.rubber(), 0, 1.38, 0, null, 12); addCyl(g, 0.34, 0.34, 0.04, M.rubber(), 0, 1.24, 0, null, 14);
  addBox(g, 0.7, 0.1, 0.2, M.paint(0xc4182a, 0, 0.8), 0, 0.62, 0.0).scale.set(1, 1, 1.9);
  return { group: g, shapes: [{ type: 'ball', r: 0.7, offset: [0, -0.7, 0] }, { type: 'ball', r: 0.5, offset: [0, 0.2, 0] }, { type: 'ball', r: 0.36, offset: [0, 0.92, 0] }], mass: 120, size: [1.4, 2.5, 1.4], friction: 0.8, restitution: 0.1, material: 'snow', hardness: 1 };
}
export function buildSnowGlobeSmall() {
  const g = new THREE.Group();
  const glass = new THREE.Mesh(geo('sgs', () => new THREE.SphereGeometry(0.6, 24, 18)), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 1, roughness: 0.03, thickness: 0.3, ior: 1.45, transparent: true }));
  glass.position.y = 0.15; g.add(glass);
  addCyl(g, 0.4, 0.5, 0.3, M.woodDark(), 0, -0.55, 0, null, 18);
  const c = new THREE.Mesh(geo('sgc', () => new THREE.ConeGeometry(0.2, 0.55, 8)), mat('treeLeaf', {})); c.position.y = 0.05; g.add(c);
  return { group: g, shapes: [{ type: 'ball', r: 0.6, offset: [0, 0.15, 0] }, { type: 'cyl', r: 0.45, hh: 0.15, offset: [0, -0.55, 0] }], mass: 12, size: [1.2, 1.5, 1.2], friction: 0.5, restitution: 0.3, material: 'glass', hardness: 0 };
}
export function buildCrystal(color = 0x6fd3ff) {
  const g = new THREE.Group();
  const cm = mat('crystal' + color, { color, emissive: color, emissiveIntensity: 0.35, metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.88 });
  const main = new THREE.Mesh(geo('crysM', () => new THREE.OctahedronGeometry(0.5, 0)), cm); main.scale.set(0.8, 1.9, 0.8); main.castShadow = true; g.add(main);
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(geo('crysS', () => new THREE.OctahedronGeometry(0.3, 0)), cm); const a = i * 1.6; m.scale.set(0.7, 1.4, 0.7); m.position.set(Math.cos(a) * 0.4, -0.35, Math.sin(a) * 0.4); m.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); g.add(m); }
  return { group: g, shapes: [{ type: 'cyl', r: 0.4, hh: 0.9 }], mass: 60, size: [1.2, 1.9, 1.2], friction: 0.4, restitution: 0.3, material: 'glass', hardness: 0 };
}
export function buildOrnamentBig(color = 0xd01c2a) {
  const g = new THREE.Group();
  addSphere(g, 0.6, M.paint(color, 0.9, 0.12), 0, 0, 0, 24); addCyl(g, 0.12, 0.12, 0.14, M.gold(), 0, 0.64, 0, null, 10);
  const loop = new THREE.Mesh(geo('oloop', () => new THREE.TorusGeometry(0.08, 0.015, 6, 12)), M.gold()); loop.position.y = 0.78; g.add(loop);
  return { group: g, shapes: [{ type: 'ball', r: 0.6 }], mass: 8, size: [1.2, 1.5, 1.2], friction: 0.4, restitution: 0.4, material: 'glass', hardness: 0 };
}
export function buildStar() {
  const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.3 : 0.75, a = (i / 10) * Math.PI * 2 + Math.PI / 2; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  const g = new THREE.Group(); const gm = new THREE.ExtrudeGeometry(sh, { depth: 0.25, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }); gm.center();
  const m = new THREE.Mesh(gm, mat('starM', { color: 0xffd45a, emissive: 0xffa800, emissiveIntensity: 0.6, metalness: 1, roughness: 0.3 })); m.castShadow = true; g.add(m);
  return { group: g, shapes: [{ type: 'cyl', r: 0.6, hh: 0.17, rotation: [0.7071, 0, 0, 0.7071] }], mass: 30, size: [1.5, 1.5, 0.4], friction: 0.5, restitution: 0.3, material: 'metal', hardness: 3, disposeGeos: [gm] };
}

// ---------- МЕБЕЛЬ ----------
export function buildChair() {
  const g = new THREE.Group(); const w = M.wood();
  addBox(g, 0.7, 0.08, 0.7, w, 0, 0, 0); addBox(g, 0.7, 0.9, 0.08, w, 0, 0.5, -0.31);
  for (const x of [-0.3, 0.3]) for (const z of [-0.3, 0.3]) addBox(g, 0.07, 0.6, 0.07, M.woodDark(), x, -0.34, z);
  return { group: g, shapes: [{ type: 'box', hx: 0.35, hy: 0.04, hz: 0.35 }, { type: 'box', hx: 0.35, hy: 0.45, hz: 0.04, offset: [0, 0.5, -0.31] }, { type: 'box', hx: 0.33, hy: 0.3, hz: 0.33, offset: [0, -0.34, 0] }], mass: 8, size: [0.7, 1.4, 0.7], friction: 0.7, restitution: 0.2, material: 'wood', hardness: 1 };
}
export function buildTable() {
  const g = new THREE.Group();
  addBox(g, 2.0, 0.1, 1.1, M.wood(), 0, 0.45, 0);
  for (const x of [-0.9, 0.9]) for (const z of [-0.45, 0.45]) addBox(g, 0.1, 0.85, 0.1, M.woodDark(), x, 0, z);
  return { group: g, shapes: [{ type: 'box', hx: 1.0, hy: 0.05, hz: 0.55, offset: [0, 0.45, 0] }, { type: 'box', hx: 0.95, hy: 0.4, hz: 0.5, offset: [0, 0, 0] }], mass: 30, size: [2, 1, 1.1], friction: 0.7, restitution: 0.2, material: 'wood', hardness: 1 };
}
export function buildSofa() {
  const g = new THREE.Group(); const f = M.paint(0x7a1d2a, 0, 0.9);
  addBox(g, 2.2, 0.45, 1.0, f, 0, -0.2, 0); addBox(g, 2.2, 0.75, 0.25, f, 0, 0.25, -0.4);
  for (const x of [-1, 1]) addBox(g, 0.25, 0.65, 1.0, f, x * 1.1, 0, 0);
  for (const x of [-0.5, 0.5]) addBox(g, 0.95, 0.15, 0.7, M.paint(0x9a2837, 0, 0.9), x, 0.1, 0.1);
  return { group: g, shapes: [{ type: 'box', hx: 1.2, hy: 0.4, hz: 0.5 }, { type: 'box', hx: 1.1, hy: 0.35, hz: 0.12, offset: [0, 0.3, -0.4] }], mass: 70, size: [2.4, 1.1, 1.0], friction: 0.8, restitution: 0.1, material: 'wood', hardness: 1 };
}
export function buildWardrobe() {
  const g = new THREE.Group();
  addBox(g, 1.6, 2.4, 0.7, M.woodDark(), 0, 0, 0);
  for (const x of [-0.4, 0.4]) { addBox(g, 0.75, 2.2, 0.04, M.wood(), x, 0, 0.36); addBox(g, 0.04, 0.3, 0.05, M.gold(), x * 0.4 + (x > 0 ? 0.25 : -0.25), 0, 0.4); }
  return { group: g, shapes: [{ type: 'box', hx: 0.8, hy: 1.2, hz: 0.35 }], mass: 120, size: [1.6, 2.4, 0.7], friction: 0.7, restitution: 0.1, material: 'wood', hardness: 2 };
}

// ---------- ГЕОМЕТРИЧЕСКИЕ ФИГУРЫ ----------
const solid = (name, make, shape, mass, color, size) => () => {
  const g = new THREE.Group(); const m = new THREE.Mesh(geo(name, make), M.paint(color, 0.3, 0.4)); m.castShadow = m.receiveShadow = true; g.add(m);
  return { group: g, shapes: [shape], mass, size, friction: 0.6, restitution: 0.35, material: 'stone', hardness: 3 };
};
export const buildCube = solid('shCube', () => new THREE.BoxGeometry(1, 1, 1), { type: 'box', hx: 0.5, hy: 0.5, hz: 0.5 }, 80, 0x4aa3ff, [1, 1, 1]);
export const buildSphereShape = solid('shSph', () => new THREE.SphereGeometry(0.5, 24, 16), { type: 'ball', r: 0.5 }, 60, 0xff6b4a, [1, 1, 1]);
export const buildCylinderShape = solid('shCyl', () => new THREE.CylinderGeometry(0.5, 0.5, 1, 24), { type: 'cyl', r: 0.5, hh: 0.5 }, 70, 0x7bd66a, [1, 1, 1]);
export const buildConeShape = solid('shCone', () => new THREE.ConeGeometry(0.5, 1, 24), { type: 'cone', r: 0.5, hh: 0.5 }, 50, 0xffc94a, [1, 1, 1]);
export const buildPrismShape = solid('shPrism', () => new THREE.CylinderGeometry(0.5, 0.5, 1, 3), { type: 'cyl', r: 0.5, hh: 0.5 }, 60, 0xc08aff, [1, 1, 1]);

// ---------- СТРОИТЕЛЬСТВО ----------
export function buildPlank() { const g = new THREE.Group(); addBox(g, 4, 0.2, 0.6, M.wood(), 0, 0, 0); return { group: g, shapes: [{ type: 'box', hx: 2, hy: 0.1, hz: 0.3 }], mass: 40, size: [4, 0.2, 0.6], friction: 0.8, restitution: 0.1, material: 'wood', hardness: 1 }; }
export function buildBrickWall() {
  const g = new THREE.Group(); const brick = M.paint(0xa8442b, 0, 0.9), mort = M.paint(0xc9c2b4, 0, 1);
  addBox(g, 3, 1.6, 0.35, mort, 0, 0, 0);
  const bg = geo('brick', () => new THREE.BoxGeometry(0.46, 0.18, 0.4)); const n = 6 * 8; const inst = new THREE.InstancedMesh(bg, brick, n); const m4 = new THREE.Matrix4(); let k = 0;
  for (let r = 0; r < 8; r++) for (let c = 0; c < 6; c++) { m4.setPosition(-1.2 + c * 0.48 + (r % 2) * 0.24, -0.7 + r * 0.2, 0.0); inst.setMatrixAt(k++, m4); }
  inst.castShadow = true; g.add(inst);
  return { group: g, shapes: [{ type: 'box', hx: 1.5, hy: 0.8, hz: 0.18 }], mass: 1500, size: [3, 1.6, 0.35], friction: 0.9, restitution: 0.05, material: 'concrete', hardness: 5 };
}
export function buildPillar() { const g = new THREE.Group(); addCyl(g, 0.4, 0.4, 3, M.concrete(), 0, 0, 0, null, 16); addCyl(g, 0.55, 0.55, 0.2, M.concrete(), 0, 1.5, 0, null, 16); addCyl(g, 0.55, 0.55, 0.2, M.concrete(), 0, -1.5, 0, null, 16); return { group: g, shapes: [{ type: 'cyl', r: 0.5, hh: 1.5 }], mass: 2500, size: [1.1, 3, 1.1], friction: 0.9, restitution: 0.05, material: 'concrete', hardness: 6 }; }
export function buildRoofHouseBlock() {
  const g = new THREE.Group(); addBox(g, 3, 2, 3, M.paint(0xe6d8bd, 0, 0.9), 0, 0, 0);
  const roof = new THREE.Mesh(geo('roof', () => new THREE.ConeGeometry(2.4, 1.3, 4)), M.paint(0x8c2f22, 0, 0.8)); roof.rotation.y = Math.PI / 4; roof.position.y = 1.65; roof.castShadow = true; g.add(roof);
  addBox(g, 0.7, 1.2, 0.06, M.woodDark(), 0, -0.4, 1.52); addBox(g, 0.6, 0.6, 0.06, M.glass(), 1.0, 0.2, 1.52); addBox(g, 0.6, 0.6, 0.06, M.glass(), -1.0, 0.2, 1.52);
  return { group: g, shapes: [{ type: 'box', hx: 1.5, hy: 1, hz: 1.5 }, { type: 'cone', r: 2.0, hh: 0.65, offset: [0, 1.65, 0] }], mass: 6000, size: [3, 3.3, 3], friction: 0.9, restitution: 0.05, material: 'concrete', hardness: 5 };
}

function scaleShape(s, k) {
  const o = { ...s };
  for (const key of ['hx', 'hy', 'hz', 'r', 'hh']) if (o[key] !== undefined) o[key] *= k;
  if (o.offset) o.offset = o.offset.map(v => v * k);
  return o;
}
