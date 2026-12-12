import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export function createControls(camera, dom) {
  const controls = new OrbitControls(camera, dom);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.rotateSpeed = 0.7;
  controls.zoomSpeed = 0.8;
  controls.enablePan = false;
  controls.minDistance = 8;
  controls.maxDistance = 22;
  controls.minPolarAngle = 0.25;               // запрет переворота камеры
  controls.maxPolarAngle = Math.PI - 0.45;
  controls.autoRotateSpeed = 1.2;
  controls.touches = { ONE: 0, TWO: 2 };      // 1 палец — вращение, 2 пальца — масштаб
  controls.zoomToCursor = false;
  controls.target.set(0, -0.4, 0);
  controls.update();

  const home = { pos: camera.position.clone(), target: controls.target.clone() };
  let anim = null;

  // Подгон дистанции камеры, чтобы шар (с основанием) целиком помещался в любой ориентации.
  function fit(aspect, uiBottomPx = 0) {
    const vfov = camera.fov * Math.PI / 180;
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect);
    const needV = 7.4 / Math.tan(vfov / 2);          // высота сцены ~ 14.8 (шар + основание)
    const needH = 5.8 / Math.tan(hfov / 2);          // ширина ~ 11.6
    const dist = Math.max(needV, needH) * (1 + uiBottomPx / Math.max(innerHeight, 1) * 0.5);
    const dir = new camera.position.constructor(0, 0.16, 1).normalize();
    home.pos = controls.target.clone().add(dir.multiplyScalar(dist));
    controls.maxDistance = Math.max(22, dist * 1.35);
    controls.minDistance = Math.min(8, dist * 0.55);
    return dist;
  }

  function flyTo(pos, target, ms = 900) {
    anim = { t0: performance.now(), ms, p0: camera.position.clone(), t0v: controls.target.clone(), p1: pos.clone(), t1: target.clone() };
  }
  function reset() { flyTo(home.pos, home.target); }
  function zoomIn() {
    const dir = camera.position.clone().sub(controls.target);
    const d = Math.max(controls.minDistance, dir.length() * 0.7);
    flyTo(controls.target.clone().add(dir.setLength(d)), controls.target);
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
  dom.addEventListener('dblclick', reset);
  controls.addEventListener('start', () => { anim = null; });

  return { controls, reset, zoomIn, update, fit, snapHome() { camera.position.copy(home.pos); controls.update(); }, dispose() { dom.removeEventListener('dblclick', reset); controls.dispose(); } };
}
