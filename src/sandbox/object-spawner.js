import * as THREE from 'three';
import { byId } from './object-library.js';

// Менеджер объектов сцены: создание, удаление, дублирование, фиксация, размер, свойства физики, сериализация.
// Все объекты — { id, def, group, item(Rapier), locked, scale, props, uid }.
let UID = 1;

export function createObjectManager({ scene, physics, particles, audio, getLimit, onChange }) {
  const objects = new Map();         // uid -> obj
  const root = new THREE.Group(); root.name = 'sandbox-objects'; scene.add(root);

  const stats = { created: 0 };

  function count() { return objects.size; }

  /** Создаёт объект по id каталога. opts: position, quaternion, scale, mass, friction, restitution, locked, velocity, angvel */
  function spawn(id, opts = {}) {
    const entry = byId[id]; if (!entry) return null;
    if (objects.size >= getLimit()) return { error: 'limit' };
    const def = entry.build();
    const scale = opts.scale ?? 1;
    const group = def.group;
    group.scale.multiplyScalar(scale);
    root.add(group);

    const shapes = def.shapes.map(s => scaleShape(s, scale));
    const pos = opts.position || new THREE.Vector3(0, ((def.size[1] * scale) / 2) + 0.05, 0);
    const props = { mass: opts.mass ?? def.mass * scale ** 3, friction: opts.friction ?? def.friction, restitution: opts.restitution ?? def.restitution };
    const item = physics.addBody({
      mesh: group, shapes, position: pos, quaternion: opts.quaternion, mass: props.mass, friction: props.friction, restitution: props.restitution,
      fixed: !!opts.locked, userData: { id, uid: UID },
    });
    if (opts.velocity) item.body.setLinvel(opts.velocity, true);
    if (opts.angvel) item.body.setAngvel(opts.angvel, true);
    const obj = { uid: UID++, id, name: entry.name, def, group, item, locked: !!opts.locked, scale, props, material: def.material, hardness: def.hardness ?? 3, health: 100, entry };
    group.userData.uid = obj.uid;
    item.userData.uid = obj.uid;
    objects.set(obj.uid, obj);
    stats.created++;
    onChange?.('spawn', obj);
    return obj;
  }

  function remove(obj, { silent = false } = {}) {
    if (!obj || !objects.has(obj.uid)) return;
    physics.removeItem(obj.item);
    root.remove(obj.group);
    disposeGroup(obj.group);
    objects.delete(obj.uid);
    if (!silent) onChange?.('remove', obj);
  }

  /** Освобождает только уникальные ресурсы; геометрии/материалы из кэша common.js — общие, их не трогаем. */
  function disposeGroup(g) {
    g.traverse(o => { if (o.isInstancedMesh) o.dispose?.(); if (o.userData?.ownGeo && o.geometry) o.geometry.dispose(); });
    obj_disposeGeos(g);
  }
  function obj_disposeGeos(g) { (g.userData.disposeGeos || []).forEach(x => x.dispose()); }

  function duplicate(obj, offset = new THREE.Vector3(1.5, 0.5, 1.5)) {
    const t = obj.item.body.translation(), r = obj.item.body.rotation();
    return spawn(obj.id, { position: new THREE.Vector3(t.x + offset.x, t.y + offset.y, t.z + offset.z), quaternion: new THREE.Quaternion(r.x, r.y, r.z, r.w), scale: obj.scale, locked: obj.locked, mass: obj.props.mass, friction: obj.props.friction, restitution: obj.props.restitution });
  }

  /** Меняет масштаб: пересоздаёт физическое тело с теми же позой и свойствами. */
  function setScale(obj, s) {
    s = THREE.MathUtils.clamp(s, 0.2, 6);
    const t = obj.item.body.translation(), r = obj.item.body.rotation();
    const lv = obj.item.body.linvel(), av = obj.item.body.angvel();
    physics.removeItem(obj.item);
    const ratio = s / obj.scale;
    obj.group.scale.multiplyScalar(ratio);
    const fresh = obj.entry.build();            // эталонные shapes
    obj.props.mass = Math.max(0.5, (obj.props.mass / obj.scale ** 3) * s ** 3);
    obj.item = physics.addBody({
      mesh: obj.group, shapes: fresh.shapes.map(sh => scaleShape(sh, s)), position: new THREE.Vector3(t.x, t.y + (ratio > 1 ? 0.2 * s : 0), t.z),
      quaternion: new THREE.Quaternion(r.x, r.y, r.z, r.w), mass: obj.props.mass, friction: obj.props.friction, restitution: obj.props.restitution, fixed: obj.locked, userData: { id: obj.id, uid: obj.uid },
    });
    disposeFresh(fresh);
    obj.item.userData.uid = obj.uid; obj.scale = s;
    if (!obj.locked) { obj.item.body.setLinvel(lv, true); obj.item.body.setAngvel(av, true); }
    onChange?.('scale', obj);
  }
  function disposeFresh(f) { f.group.traverse(o => { if (o.isInstancedMesh) o.dispose?.(); }); (f.disposeGeos || []).forEach(g => g.dispose()); }

  function setLocked(obj, locked) {
    if (obj.locked === locked) return;
    const t = obj.item.body.translation(), r = obj.item.body.rotation();
    physics.removeItem(obj.item);
    const fresh = obj.entry.build();
    obj.item = physics.addBody({ mesh: obj.group, shapes: fresh.shapes.map(sh => scaleShape(sh, obj.scale)), position: new THREE.Vector3(t.x, t.y, t.z), quaternion: new THREE.Quaternion(r.x, r.y, r.z, r.w), mass: obj.props.mass, friction: obj.props.friction, restitution: obj.props.restitution, fixed: locked, userData: { id: obj.id, uid: obj.uid } });
    disposeFresh(fresh);
    obj.item.userData.uid = obj.uid; obj.locked = locked;
    onChange?.('lock', obj);
  }

  /** Применить изменённые свойства к коллайдерам. */
  function applyProps(obj) {
    obj.item.colliders.forEach(c => { c.setFriction(obj.props.friction); c.setRestitution(obj.props.restitution); });
    const totalVol = obj.item.colliders.reduce((a, c) => a + Math.max(1e-4, c.volume?.() ?? 1), 0);
    if (!obj.locked && totalVol > 0) obj.item.colliders.forEach(c => c.setDensity(obj.props.mass / totalVol));
    obj.item.body.wakeUp();
  }

  /** Сохранить позу из физического тела (при переносе трансформом). */
  function teleport(obj, pos, quat) {
    const b = obj.item.body;
    b.setTranslation({ x: pos.x, y: pos.y, z: pos.z }, true);
    if (quat) b.setRotation({ x: quat.x, y: quat.y, z: quat.z, w: quat.w }, true);
    b.setLinvel({ x: 0, y: 0, z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true);
    physics.syncItem(obj.item);
  }

  function clear() { [...objects.values()].forEach(o => remove(o, { silent: true })); onChange?.('clear'); }
  function all() { return [...objects.values()]; }
  function get(uid) { return objects.get(uid); }
  function fromMesh(o) { while (o) { if (o.userData?.uid && objects.has(o.userData.uid)) return objects.get(o.userData.uid); o = o.parent; } return null; }

  return { root, spawn, remove, duplicate, setScale, setLocked, applyProps, teleport, clear, all, get, fromMesh, count, stats };
}

export function scaleShape(s, k) {
  const o = { ...s };
  if (k === 1) return o;
  for (const key of ['hx', 'hy', 'hz', 'r', 'hh']) if (o[key] !== undefined) o[key] *= k;
  if (o.offset) o.offset = o.offset.map(v => v * k);
  if (o.points) o.points = o.points.map(v => v * k);
  return o;
}
