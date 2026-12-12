import * as THREE from 'three';
import { GLOBE_RADIUS } from '../scene.js';
import { buildShards, makeCrackTexture } from './destruction.js';

/**
 * Контроллер разрушения шара. Состояния: intact → cracking → shattered → restoring → intact.
 * Осколки — настоящие меши (одна геометрия на осколок) + тела Rapier (выпуклая оболочка).
 */
export function createGlobeBreaker({ scene, globe, physics, particles, flash, audio, quality = 'high', onState }) {
  const R = GLOBE_RADIUS;
  const shardCount = { low: 36, medium: 60, high: 90, ultra: 130 }[quality] || 80;
  let state = 'intact';
  let shards = [];                 // { mesh, item, center, home: {pos, quat}, restoreFrom }
  let timers = [];
  let crackMesh = null, crackTex = null, shardData = null;
  let ground = null;

  const shardMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, metalness: 0, roughness: 0.04, transmission: 0.92, thickness: 0.25, ior: 1.5,
    transparent: true, opacity: 1, envMapIntensity: 1.4, side: THREE.DoubleSide, clearcoat: 0.6,
  });
  const edgeMat = new THREE.MeshBasicMaterial({ color: 0xbfe0ff, transparent: true, opacity: 0.0 });

  function ensureData() {
    if (!shardData) shardData = buildShards({ count: shardCount, seed: 11 });
    return shardData;
  }

  function setState(s) { state = s; onState?.(s); }

  /** Сеть трещин: сфера чуть большего радиуса с текстурой трещин, появляется за ~0.7 с. */
  function showCracks(point) {
    if (!crackTex) crackTex = makeCrackTexture(1024, 5);
    const m = new THREE.MeshBasicMaterial({ map: crackTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const g = new THREE.SphereGeometry(R * 1.004, 48, 32);
    crackMesh = new THREE.Mesh(g, m); crackMesh.renderOrder = 13;
    // поворачиваем так, чтобы центр трещин «смотрел» на камеру/точку удара
    const dir = (point || new THREE.Vector3(0, 0, 1)).clone().normalize();
    crackMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
    // UV сферы: центр текстуры = направление +X в локальных; подкручиваем
    crackMesh.rotateY(-Math.PI / 2);
    globe.group.add(crackMesh);
    return crackMesh;
  }
  function disposeCracks() {
    if (!crackMesh) return;
    globe.group.remove(crackMesh); crackMesh.geometry.dispose(); crackMesh.material.dispose(); crackMesh = null;
  }

  function shatter(cameraPos) {
    if (state !== 'intact') return;
    setState('cracking');
    const focus = (cameraPos || new THREE.Vector3(0, 0.5, 10)).clone().normalize().multiplyScalar(R);
    const cm = showCracks(focus);
    audio?.sfx?.('crack');
    // трещины проявляются
    const t0 = performance.now();
    const grow = () => {
      const k = Math.min(1, (performance.now() - t0) / 700);
      if (cm.material) cm.material.opacity = k;
      globe.glass.material.opacity = 1 - 0.0 * k;
      if (k < 1 && state === 'cracking') requestAnimationFrame(grow); else if (state === 'cracking') explode(focus);
    };
    grow();
  }

  function explode(focus) {
    const data = ensureData();
    disposeCracks();
    globe.glass.visible = false; globe.fresnelMat && (globe.fresnelMat.visible = false);
    globe.group.children.forEach(c => { if (c.userData?.billboard) c.visible = false; });
    // «земля» для осколков — чуть ниже основания шара
    if (!ground) ground = physics.addStaticBox(60, 0.5, 60, new THREE.Vector3(0, -R - 1.45 - 0.5 + 0.05, 0), 0.8, 0.25);

    const g = new THREE.Group(); g.name = 'shards'; scene.add(g);
    shards = data.map((sd, idx) => {
      const mesh = new THREE.Mesh(sd.geometry, shardMat); mesh.castShadow = true; mesh.receiveShadow = false; mesh.renderOrder = 10;
      mesh.position.copy(sd.center); g.add(mesh);
      const outward = sd.normal.clone();
      const body = physics.addBody({
        mesh, shapes: [{ type: 'hull', points: sd.hull }], position: sd.center, quaternion: new THREE.Quaternion(),
        mass: 6 + Math.random() * 3, friction: 0.5, restitution: 0.35, linearDamping: 0.1, angularDamping: 0.25, ccd: false, userData: { shard: true },
      });
      const speed = 2.5 + Math.random() * 4.5;
      const lv = outward.clone().multiplyScalar(speed).add(new THREE.Vector3((Math.random() - 0.5) * 2, 1 + Math.random() * 2.5, (Math.random() - 0.5) * 2));
      body.body.setLinvel({ x: lv.x, y: lv.y, z: lv.z }, true);
      body.body.setAngvel({ x: (Math.random() - 0.5) * 12, y: (Math.random() - 0.5) * 12, z: (Math.random() - 0.5) * 12 }, true);
      return { mesh, item: body, home: { pos: sd.center.clone(), quat: new THREE.Quaternion() } };
    });
    shards.group = g;

    // эффекты
    const origin = new THREE.Vector3(0, 0, 0);
    flash?.fire(origin, 0xcfe6ff, 120, 0.7);
    particles?.emit(160, origin, { speed: 7, spread: 1.2, color: [0.85, 0.93, 1], size: 2.2, life: 1.6, gravity: -3, dragK: 1.2 });       // стеклянная пыль
    particles?.emit(60, origin, { speed: 8, spread: 1.0, color: [1, 0.85, 0.5], size: 1.6, life: 0.9, gravity: -9, dragK: 0.4 });         // искры
    particles?.emit(50, new THREE.Vector3(0, -R + 0.3, 0), { speed: 3, spread: 1, color: [0.75, 0.75, 0.8], size: 4, life: 2.2, gravity: 0.3, dragK: 1.5 }); // пыль у земли
    audio?.sfx?.('glassBreak');
    setState('shattered');
    slowMotion(0.18, 1100);
  }

  let slowCb = null;
  function slowMotion(scale, ms) {
    physics.setTimeScale(scale);
    clearTimeout(slowCb);
    const t0 = performance.now();
    const ease = () => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      physics.setTimeScale(scale + (1 - scale) * k * k);
      if (k < 1) slowCb = requestAnimationFrame(ease);
    };
    slowCb = requestAnimationFrame(ease);
  }

  /** Сборка: осколки плавно летят обратно на место, затем возвращается целая сфера. */
  function restore() {
    if (state !== 'shattered') return;
    setState('restoring');
    audio?.sfx?.('restore');
    // отключаем физику осколков, анимируем возврат
    const t0 = performance.now(), dur = 1700;
    const from = shards.map(s => ({ p: s.mesh.position.clone(), q: s.mesh.quaternion.clone() }));
    shards.forEach(s => { physics.removeItem(s.item); });
    const tick = () => {
      const k = Math.min(1, (performance.now() - t0) / dur), e = k * k * (3 - 2 * k);
      shards.forEach((s, i) => { s.mesh.position.lerpVectors(from[i].p, s.home.pos, e); s.mesh.quaternion.slerpQuaternions(from[i].q, s.home.quat, e); });
      if (k < 1) requestAnimationFrame(tick); else finishRestore();
    };
    requestAnimationFrame(tick);
  }
  function finishRestore() {
    disposeShardMeshes();
    globe.glass.visible = true; globe.fresnelMat && (globe.fresnelMat.visible = true);
    globe.group.children.forEach(c => { if (c.userData?.billboard) c.visible = true; });
    flash?.fire(new THREE.Vector3(0, 0, 0), 0xffe8b0, 40, 0.5);
    particles?.emit(80, new THREE.Vector3(0, 0, 0), { speed: 4, color: [1, 0.9, 0.6], size: 1.8, life: 1.1, gravity: 0, dragK: 1.5 });
    audio?.sfx?.('chime');
    physics.setTimeScale(1);
    setState('intact');
  }
  function disposeShardMeshes() {
    if (shards.group) scene.remove(shards.group);
    shards.forEach(s => { physics.removeItem(s.item); });   // идемпотентно (alive-флаг)
    shards = [];
    // геометрии осколков переиспользуются (shardData) — не освобождаем между разбиениями
  }

  /** Мгновенный сброс (используется при смене режима/сброс сцены). */
  function reset() {
    cancelAnimationFrame(slowCb);
    disposeCracks();
    disposeShardMeshes();
    globe.glass.visible = true; globe.fresnelMat && (globe.fresnelMat.visible = true);
    globe.group.children.forEach(c => { if (c.userData?.billboard) c.visible = true; });
    physics.setTimeScale(1);
    setState('intact');
  }

  return {
    shatter, restore, reset,
    get state() { return state; },
    get shardCount() { return shards.length; },
    get shards() { return shards; },
    dispose() { reset(); shardData?.forEach(s => s.geometry.dispose()); shardMat.dispose(); edgeMat.dispose(); crackTex?.dispose(); },
  };
}
