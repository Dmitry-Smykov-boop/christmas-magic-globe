import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';

// Обёртка над Rapier: мир, тела, синхронизация с Three.js, события столкновений, пауза/шаг/замедление.
export const GRAVITY_PRESETS = { weak: -2.5, normal: -9.81, strong: -25, zero: 0 };

export async function createPhysicsWorld() {
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: GRAVITY_PRESETS.normal, z: 0 });
  world.timestep = 1 / 60;
  const eventQueue = new RAPIER.EventQueue(true);

  const items = new Map();        // collider.handle -> item
  const bodies = new Set();       // item
  let paused = false, timeScale = 1, acc = 0, stepOnce = false;
  const impactListeners = [];

  const _p = new THREE.Vector3(), _q = new THREE.Quaternion();

  /** Создать динамическое/статическое тело. shape: {type:'box'|'ball'|'cyl'|'hull', ...}. */
  function addBody({ mesh, shapes, position, quaternion, mass = 100, friction = 0.7, restitution = 0.2, fixed = false, linearDamping = 0.05, angularDamping = 0.1, ccd = true, userData = {} }) {
    const rbDesc = fixed ? RAPIER.RigidBodyDesc.fixed() : RAPIER.RigidBodyDesc.dynamic();
    rbDesc.setTranslation(position.x, position.y, position.z);
    if (quaternion) rbDesc.setRotation({ x: quaternion.x, y: quaternion.y, z: quaternion.z, w: quaternion.w });
    rbDesc.setLinearDamping(linearDamping).setAngularDamping(angularDamping).setCcdEnabled(ccd && !fixed);
    const body = world.createRigidBody(rbDesc);

    // общий объём для расчёта плотности по заданной массе
    const volumes = shapes.map(s => shapeVolume(s));
    const totalVol = Math.max(1e-4, volumes.reduce((a, b) => a + b, 0));
    const colliders = [];
    shapes.forEach((s, i) => {
      const cd = makeColliderDesc(s);
      if (!cd) return;
      if (s.offset) cd.setTranslation(s.offset[0], s.offset[1], s.offset[2]);
      if (s.rotation) cd.setRotation({ x: s.rotation[0], y: s.rotation[1], z: s.rotation[2], w: s.rotation[3] });
      cd.setFriction(friction).setRestitution(restitution);
      cd.setDensity(fixed ? 1 : mass / totalVol);
      cd.setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS | RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS);
      cd.setContactForceEventThreshold(2000);
      const col = world.createCollider(cd, body);
      colliders.push(col);
    });
    const item = { mesh, body, colliders, mass, fixed, userData, alive: true, friction, restitution };
    colliders.forEach(c => items.set(c.handle, item));
    bodies.add(item);
    syncItem(item);
    return item;
  }

  function shapeVolume(s) {
    switch (s.type) {
      case 'box': return 8 * s.hx * s.hy * s.hz;
      case 'ball': return (4 / 3) * Math.PI * s.r ** 3;
      case 'cyl': return Math.PI * s.r * s.r * 2 * s.hh;
      case 'cone': return (Math.PI * s.r * s.r * 2 * s.hh) / 3;
      default: return 1;
    }
  }
  function makeColliderDesc(s) {
    switch (s.type) {
      case 'box': return RAPIER.ColliderDesc.cuboid(s.hx, s.hy, s.hz);
      case 'ball': return RAPIER.ColliderDesc.ball(s.r);
      case 'cyl': return RAPIER.ColliderDesc.cylinder(s.hh, s.r);
      case 'cone': return RAPIER.ColliderDesc.cone(s.hh, s.r);
      case 'hull': return RAPIER.ColliderDesc.convexHull(s.points) || RAPIER.ColliderDesc.ball(0.5);
      default: return null;
    }
  }

  function syncItem(item) {
    if (!item.mesh) return;
    const t = item.body.translation(), r = item.body.rotation();
    item.mesh.position.set(t.x, t.y, t.z);
    item.mesh.quaternion.set(r.x, r.y, r.z, r.w);
  }

  function removeItem(item) {
    if (!item.alive) return;
    item.alive = false;
    item.colliders.forEach(c => items.delete(c.handle));
    world.removeRigidBody(item.body);
    bodies.delete(item);
  }

  /** Статический пол (плоский бокс). */
  function addStaticBox(hx, hy, hz, pos, friction = 0.8, restitution = 0.1) {
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(pos.x, pos.y, pos.z));
    const col = world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setFriction(friction).setRestitution(restitution), body);
    const item = { body, colliders: [col], fixed: true, alive: true, userData: { static: true } };
    items.set(col.handle, item); bodies.add(item);
    return item;
  }
  /** Статическая сфера-чаша не нужна: пол плоский, а «стенки шара» — статические боксы при необходимости. */

  function step(dt) {
    if (paused && !stepOnce) return;
    const scaled = Math.min(dt, 1 / 20) * timeScale;
    acc += stepOnce ? world.timestep : scaled;
    stepOnce = false;
    let n = 0;
    while (acc >= world.timestep && n < 4) {
      world.step(eventQueue);
      acc -= world.timestep; n++;
      eventQueue.drainContactForceEvents(ev => {
        const a = items.get(ev.collider1()), b = items.get(ev.collider2());
        const f = ev.totalForceMagnitude();
        impactListeners.forEach(fn => fn({ a, b, force: f }));
      });
    }
    if (n === 4) acc = 0;
    for (const it of bodies) if (!it.fixed && it.mesh) syncItem(it);
  }

  return {
    RAPIER, world, addBody, addStaticBox, removeItem, syncItem, step,
    get items() { return bodies; },
    get bodyCount() { return bodies.size; },
    setGravity(v) { world.gravity = { x: 0, y: v, z: 0 }; wakeAll(); },
    setGravityPreset(k) { this.setGravity(GRAVITY_PRESETS[k]); },
    setPaused(v) { paused = v; }, get paused() { return paused; },
    setTimeScale(s) { timeScale = s; }, get timeScale() { return timeScale; },
    step1() { stepOnce = true; },
    onImpact(fn) { impactListeners.push(fn); },
    wakeAll,
    findItem(handle) { return items.get(handle); },
    dispose() { eventQueue.free(); world.free(); items.clear(); bodies.clear(); },
  };

  function wakeAll() { for (const it of bodies) if (!it.fixed) it.body.wakeUp(); }
}
