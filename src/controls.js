import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

// Камера: OrbitControls + анимированные переходы + режимы вида. Два профиля: «шар» (вращение вокруг шара) и «песочница» (свободная).
export function createControls(camera, dom) {
  const controls = new OrbitControls(camera, dom);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.rotateSpeed = 0.7;
  controls.zoomSpeed = 0.9;
  controls.panSpeed = 0.9;
  controls.screenSpacePanning = true;
  controls.autoRotateSpeed = 1.2;
  // 1 палец — вращение, 2 пальца — масштаб и перемещение (в песочнице)
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
  controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
  controls.zoomToCursor = false;

  let profile = 'globe';
  const home = { globe: { pos: new THREE.Vector3(0, 2.2, 15), target: new THREE.Vector3(0, -0.4, 0) }, sandbox: { pos: new THREE.Vector3(0, 14, 30), target: new THREE.Vector3(0, 1, 0) } };
  let anim = null, moved = false;

  function applyProfile(p) {
    profile = p;
    if (p === 'globe') {
      controls.enablePan = false; controls.minDistance = 8; controls.maxDistance = 22;
      controls.minPolarAngle = 0.25; controls.maxPolarAngle = Math.PI - 0.45;
    } else {
      controls.enablePan = true; controls.minDistance = 2; controls.maxDistance = 140;
      controls.minPolarAngle = 0.02; controls.maxPolarAngle = Math.PI / 2 - 0.02;   // не уходим под землю
      controls.autoRotate = false;
    }
  }
  applyProfile('globe');
  controls.target.copy(home.globe.target); controls.update();

  // Подгон дистанции камеры шара под экран, чтобы шар (с основанием) целиком помещался в любой ориентации.
  function fit(aspect, uiBottomPx = 0) {
    if (profile !== 'globe') return 0;
    const vfov = camera.fov * Math.PI / 180;
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect);
    const needV = 7.4 / Math.tan(vfov / 2);
    const needH = 5.8 / Math.tan(hfov / 2);
    const dist = Math.max(needV, needH) * (1 + uiBottomPx / Math.max(innerHeight, 1) * 0.5);
    const dir = new THREE.Vector3(0, 0.16, 1).normalize();
    home.globe.pos = controls.target.clone().add(dir.multiplyScalar(dist));
    controls.maxDistance = Math.max(22, dist * 1.35);
    controls.minDistance = Math.min(8, dist * 0.55);
    return dist;
  }

  function flyTo(pos, target, ms = 900) {
    anim = { t0: performance.now(), ms, p0: camera.position.clone(), t0v: controls.target.clone(), p1: pos.clone(), t1: target.clone() };
  }
  const reset = () => { moved = false; flyTo(home[profile].pos, home[profile].target); };
  function zoomIn() {
    const dir = camera.position.clone().sub(controls.target);
    const d = Math.max(controls.minDistance, dir.length() * 0.7);
    flyTo(controls.target.clone().add(dir.setLength(d)), controls.target);
  }

  /** Режимы вида: top | side | front | free | object (нужен target). */
  function setView(kind, objectBox) {
    const t = controls.target.clone(); const d = Math.max(controls.minDistance + 4, camera.position.distanceTo(t));
    if (kind === 'top') flyTo(new THREE.Vector3(t.x, t.y + d, t.z + 0.01), t);
    else if (kind === 'side') flyTo(new THREE.Vector3(t.x + d, t.y + 2, t.z), t);
    else if (kind === 'front') flyTo(new THREE.Vector3(t.x, t.y + 2, t.z + d), t);
    else if (kind === 'object' && objectBox) {
      const c = objectBox.getCenter(new THREE.Vector3()), s = objectBox.getSize(new THREE.Vector3()).length();
      const dir = camera.position.clone().sub(controls.target).normalize();
      flyTo(c.clone().add(dir.multiplyScalar(Math.max(6, s * 1.8))), c);
    }
    else if (kind === 'home') reset();
  }

  function update() {
    if (anim) {
      let k = Math.min(1, (performance.now() - anim.t0) / anim.ms);
      k = k * k * (3 - 2 * k);
      camera.position.lerpVectors(anim.p0, anim.p1, k);
      controls.target.lerpVectors(anim.t0v, anim.t1, k);
      if (k >= 1) anim = null;
    }
    controls.update();
  }

  // Клавиатура (ПК): WASD / стрелки — перемещение цели камеры, Q/E — высота (песочница)
  const keys = new Set();
  const onKey = (e, down) => { if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') return; down ? keys.add(e.code) : keys.delete(e.code); };
  addEventListener('keydown', e => onKey(e, true)); addEventListener('keyup', e => onKey(e, false));
  addEventListener('blur', () => keys.clear());
  function keyboard(dt) {
    if (profile !== 'sandbox' || !keys.size) return;
    const f = new THREE.Vector3(); camera.getWorldDirection(f); f.y = 0; if (f.lengthSq() < 1e-6) f.set(0, 0, -1); f.normalize();
    const r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0));
    const sp = (keys.has('ShiftLeft') ? 30 : 12) * dt, mv = new THREE.Vector3();
    if (keys.has('KeyW') || keys.has('ArrowUp')) mv.add(f);
    if (keys.has('KeyS') || keys.has('ArrowDown')) mv.sub(f);
    if (keys.has('KeyD') || keys.has('ArrowRight')) mv.add(r);
    if (keys.has('KeyA') || keys.has('ArrowLeft')) mv.sub(r);
    if (keys.has('KeyE')) mv.y += 1; if (keys.has('KeyQ')) mv.y -= 1;
    if (mv.lengthSq()) { mv.normalize().multiplyScalar(sp); camera.position.add(mv); controls.target.add(mv); moved = true; }
  }

  const onDbl = () => reset();
  dom.addEventListener('dblclick', onDbl);
  controls.addEventListener('start', () => { anim = null; moved = true; });

  return {
    controls, reset, zoomIn, update: (dt = 1 / 60) => { keyboard(dt); update(); }, fit, setView, flyTo, applyProfile,
    setProfile(p) { applyProfile(p); controls.target.copy(home[p].target); camera.position.copy(home[p].pos); controls.update(); moved = false; },
    snapHome() { camera.position.copy(home[profile].pos); controls.target.copy(home[profile].target); controls.update(); },
    get moved() { return moved; }, set moved(v) { moved = v; },
    get profile() { return profile; },
    dispose() { dom.removeEventListener('dblclick', onDbl); controls.dispose(); },
  };
}
