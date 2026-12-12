import * as THREE from 'three';

// Общий кэш материалов и геометрий — повторное использование, чтобы не плодить ресурсы.
const matCache = new Map();
export function mat(key, params) {
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial(params));
  return matCache.get(key);
}
const geoCache = new Map();
export function geo(key, make) {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key);
}

export const M = {
  steel: () => mat('steel', { color: 0x8a929c, metalness: 0.9, roughness: 0.38 }),
  darkSteel: () => mat('darkSteel', { color: 0x2f353c, metalness: 0.85, roughness: 0.45 }),
  rubber: () => mat('rubber', { color: 0x16181b, metalness: 0.1, roughness: 0.9 }),
  glass: () => mat('carglass', { color: 0x1c2a3a, metalness: 0.2, roughness: 0.08 }),
  chrome: () => mat('chrome', { color: 0xdfe6ee, metalness: 1, roughness: 0.12 }),
  gold: () => mat('goldM', { color: 0xe0ae48, metalness: 1, roughness: 0.25 }),
  wood: () => mat('wood', { color: 0xa56a35, roughness: 0.8 }),
  woodDark: () => mat('woodDark', { color: 0x6b3f1c, roughness: 0.85 }),
  concrete: () => mat('concrete', { color: 0x9a9a96, roughness: 0.95 }),
  stone: () => mat('stone', { color: 0x6e6c68, roughness: 0.95, flatShading: true }),
  snow: () => mat('snowM', { color: 0xeef3fa, roughness: 0.95 }),
  light: () => mat('headlight', { color: 0xfff2c0, emissive: 0xffe08a, emissiveIntensity: 1.2 }),
  tail: () => mat('taillight', { color: 0xaa1111, emissive: 0xff2020, emissiveIntensity: 0.9 }),
  paint: (hex, metal = 0.55, rough = 0.32) => mat('paint' + hex + metal + rough, { color: hex, metalness: metal, roughness: rough }),
};

export function addBox(group, w, h, d, material, x = 0, y = 0, z = 0, rot) {
  const m = new THREE.Mesh(geo(`b${w}_${h}_${d}`, () => new THREE.BoxGeometry(w, h, d)), material);
  m.position.set(x, y, z); if (rot) m.rotation.set(...rot);
  m.castShadow = m.receiveShadow = true; group.add(m); return m;
}
export function addCyl(group, rt, rb, h, material, x = 0, y = 0, z = 0, rot, seg = 16) {
  const m = new THREE.Mesh(geo(`c${rt}_${rb}_${h}_${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg)), material);
  m.position.set(x, y, z); if (rot) m.rotation.set(...rot);
  m.castShadow = m.receiveShadow = true; group.add(m); return m;
}
export function addSphere(group, r, material, x = 0, y = 0, z = 0, seg = 16) {
  const m = new THREE.Mesh(geo(`s${r}_${seg}`, () => new THREE.SphereGeometry(r, seg, Math.max(8, seg / 2))), material);
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; group.add(m); return m;
}
export function wheel(group, r, w, x, y, z, rimMat) {
  const g = new THREE.Group();
  addCyl(g, r, r, w, M.rubber(), 0, 0, 0, [0, 0, Math.PI / 2], 20);
  addCyl(g, r * 0.6, r * 0.6, w * 1.02, rimMat || M.chrome(), 0, 0, 0, [0, 0, Math.PI / 2], 14);
  addCyl(g, r * 0.18, r * 0.18, w * 1.06, M.darkSteel(), 0, 0, 0, [0, 0, Math.PI / 2], 8);
  g.position.set(x, y, z); group.add(g); return g;
}

