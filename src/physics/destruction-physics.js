import * as THREE from 'three';
import { M } from '../objects/common.js';

// Разрушение объектов: превращает объект в набор настоящих физических фрагментов (меши + тела Rapier).
// Поведение зависит от материала и силы удара. Число фрагментов ограничено бюджетом (слабые устройства).
const PROFILES = {
  glass:     { pieces: 14, kind: 'shard',  color: 0xcfe6ff, threshold: 0.12, transp: true, spark: false, dust: 0.5 },
  wood:      { pieces: 9,  kind: 'plank',  color: 0x8a5a2b, threshold: 0.35, spark: false, dust: 0.7 },
  cardboard: { pieces: 8,  kind: 'plank',  color: 0xc9a36a, threshold: 0.18, spark: false, dust: 0.4 },
  concrete:  { pieces: 10, kind: 'chunk',  color: 0x8f8f8a, threshold: 0.6,  spark: false, dust: 1.4 },
  stone:     { pieces: 8,  kind: 'chunk',  color: 0x6e6c68, threshold: 0.7,  spark: false, dust: 1.1 },
  snow:      { pieces: 12, kind: 'ball',   color: 0xf2f6fc, threshold: 0.25, spark: false, dust: 0.9 },
  metal:     { pieces: 0,  kind: 'dent',   color: 0xaaaaaa, threshold: 0.95, spark: true,  dust: 0.2 },   // металл деформируется визуально
};

export function createDestruction({ scene, physics, particles, flash, audio, getBudget }) {
  const debris = [];                       // { item, mesh, ttl }
  const root = new THREE.Group(); root.name = 'debris'; scene.add(root);
  const shared = {
    box: new THREE.BoxGeometry(1, 1, 1), tetra: new THREE.TetrahedronGeometry(0.6, 0), ball: new THREE.SphereGeometry(0.5, 10, 8),
    mats: new Map(),
  };
  const matFor = (hex, transp) => { const k = hex + (transp ? 't' : ''); if (!shared.mats.has(k)) shared.mats.set(k, new THREE.MeshStandardMaterial({ color: hex, roughness: transp ? 0.05 : 0.85, metalness: transp ? 0.1 : 0.1, transparent: !!transp, opacity: transp ? 0.6 : 1, flatShading: true })); return shared.mats.get(k); };

  function material(obj) { return PROFILES[obj.material] ? obj.material : 'wood'; }
  /** Порог хрупкости зависит от «твёрдости» и силы (нормированная сила 0..1). */
  function shouldBreak(obj, normForce) {
    const p = PROFILES[material(obj)];
    if (!p || obj.locked) return false;
    const bonus = (obj.hardness ?? 3) / 10;                  // чем твёрже, тем выше порог
    return normForce > p.threshold + bonus * 0.4 && p.pieces > 0;
  }

  /** Разрушить объект. Возвращает число созданных фрагментов. */
  function destroy(obj, { force = 0.8, point } = {}) {
    const mat = material(obj), p = PROFILES[mat];
    const body = obj.item.body, t = body.translation(), q = body.rotation(), lv = body.linvel();
    const origin = new THREE.Vector3(t.x, t.y, t.z);
    const size = new THREE.Vector3(...obj.def.size).multiplyScalar(obj.scale);
    // количество фрагментов с учётом бюджета
    const free = Math.max(0, getBudget() - debris.length);
    const n = Math.min(Math.round(p.pieces * (0.8 + force * 0.8)), free);
    const color = obj.group.userData.baseColor || p.color;
    for (let i = 0; i < n; i++) {
      const s = Math.max(0.12, Math.min(size.x, size.y, size.z) * (0.2 + Math.random() * 0.25));
      const geo = p.kind === 'ball' ? shared.ball : (p.kind === 'shard' || p.kind === 'chunk') ? shared.tetra : shared.box;
      const mesh = new THREE.Mesh(geo, matFor(i % 3 === 0 && obj.def.group ? 0x6b3f1c : p.color, p.transp));
      const sc = p.kind === 'plank' ? new THREE.Vector3(s * 2.2, s * 0.35, s * 0.6) : new THREE.Vector3(s, s, s);
      mesh.scale.copy(sc); mesh.castShadow = true;
      const off = new THREE.Vector3((Math.random() - 0.5) * size.x, (Math.random() - 0.5) * size.y, (Math.random() - 0.5) * size.z).multiplyScalar(0.8);
      off.applyQuaternion(new THREE.Quaternion(q.x, q.y, q.z, q.w));
      const pos = origin.clone().add(off);
      root.add(mesh);
      const shape = p.kind === 'ball' ? { type: 'ball', r: s * 0.5 } : p.kind === 'plank' ? { type: 'box', hx: sc.x / 2, hy: sc.y / 2, hz: sc.z / 2 } : p.kind === 'shard' || p.kind === 'chunk' ? { type: 'ball', r: s * 0.4 } : { type: 'box', hx: s / 2, hy: s / 2, hz: s / 2 };
      const item = physics.addBody({ mesh, shapes: [shape], position: pos, mass: Math.max(0.2, (obj.props.mass / Math.max(1, p.pieces)) * 0.6), friction: 0.6, restitution: 0.3, ccd: false, userData: { debris: true, material: mat } });
      const v = off.clone().normalize().multiplyScalar(2 + force * 6).add(new THREE.Vector3(lv.x, lv.y, lv.z).multiplyScalar(0.4));
      v.y += 1.5 + force * 2;
      item.body.setLinvel(v, true);
      item.body.setAngvel({ x: (Math.random() - 0.5) * 14, y: (Math.random() - 0.5) * 14, z: (Math.random() - 0.5) * 14 }, true);
      debris.push({ item, mesh, ttl: 14 + Math.random() * 6 });
    }
    // эффекты
    const k = Math.min(1, 0.4 + force);
    if (p.dust) particles?.emit(Math.round(30 * p.dust * k), origin, { speed: 3.5, color: mat === 'glass' ? [0.85, 0.93, 1] : [0.7, 0.68, 0.64], size: 4, life: 1.8, gravity: 0.2, dragK: 1.4 });
    if (p.spark) particles?.emit(Math.round(40 * k), origin, { speed: 7, color: [1, 0.8, 0.4], size: 1.4, life: 0.8, gravity: -9, dragK: 0.3 });
    else particles?.emit(Math.round(14 * k), origin, { speed: 5, color: [1, 0.9, 0.7], size: 1.2, life: 0.6, gravity: -9, dragK: 0.3 });
    flash?.fire(origin, mat === 'glass' ? 0xcfe6ff : 0xffd9a0, 18 + force * 30, 0.35);
    audio?.sfx?.('destroy', mat);
    return n;
  }

  /** Визуальная «вмятина» для металла: слегка сжимаем и смещаем меш, добавляем искры. */
  function dent(obj, force, point) {
    if (obj._dents >= 3) return;
    obj._dents = (obj._dents || 0) + 1;
    const k = 1 - Math.min(0.08, force * 0.06);
    obj.group.children.forEach(c => { if (c.isMesh && !c.isInstancedMesh && Math.random() < 0.3) { c.scale.multiplyScalar(k); c.rotation.x += (Math.random() - 0.5) * 0.05; c.rotation.z += (Math.random() - 0.5) * 0.05; } });
    const t = obj.item.body.translation();
    particles?.emit(18, new THREE.Vector3(t.x, t.y, t.z), { speed: 6, color: [1, 0.8, 0.4], size: 1.2, life: 0.5, gravity: -9, dragK: 0.3 });
  }

  function update(dt) {
    for (let i = debris.length - 1; i >= 0; i--) {
      const d = debris[i]; d.ttl -= dt;
      if (d.ttl < 1.5 && d.mesh) { const k = Math.max(0.02, d.ttl / 1.5); d.mesh.scale.multiplyScalar(0.985); }
      if (d.ttl <= 0 || d.item.body.translation().y < -50) { removeDebris(i); }
    }
  }
  function removeDebris(i) { const d = debris[i]; physics.removeItem(d.item); root.remove(d.mesh); debris.splice(i, 1); }
  function clear() { for (let i = debris.length - 1; i >= 0; i--) removeDebris(i); }
  function dispose() { clear(); scene.remove(root); shared.box.dispose(); shared.tetra.dispose(); shared.ball.dispose(); shared.mats.forEach(m => m.dispose()); }

  return { destroy, dent, shouldBreak, update, clear, dispose, get count() { return debris.length; }, profile: PROFILES };
}
