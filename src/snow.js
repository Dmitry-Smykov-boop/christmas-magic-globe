import * as THREE from 'three';
import { GLOBE_RADIUS } from './scene.js';

const MAX = 5000;

// Снег внутри шара: THREE.Points + BufferGeometry, анимация в вершинном шейдере (CPU почти не нагружен).
export function createSnow(count = MAX) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(MAX * 3);
  const seed = new Float32Array(MAX * 4); // x: phase, y: speed, z: size, w: sway
  const R = GLOBE_RADIUS - 0.35;
  for (let i = 0; i < MAX; i++) {
    // равномерно по объёму сферы
    let x, y, z;
    do { x = (Math.random() * 2 - 1); y = (Math.random() * 2 - 1); z = (Math.random() * 2 - 1); } while (x * x + y * y + z * z > 1);
    pos.set([x * R, y * R, z * R], i * 3);
    seed.set([Math.random() * 100, 0.4 + Math.random() * 0.9, 0.5 + Math.random() * 1.6, 0.2 + Math.random() * 0.6], i * 4);
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  geo.setDrawRange(0, Math.min(count, MAX));

  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 }, uSpeed: { value: 1 }, uR: { value: R },
      uPx: { value: Math.min(devicePixelRatio, 2) }, uAmount: { value: 1 },
    },
    vertexShader: `
      attribute vec4 aSeed; uniform float uTime, uSpeed, uR, uPx, uAmount; varying float vA;
      void main(){
        vec3 p = position;
        float H = uR * 2.;
        // падение вниз с зацикливанием по высоте
        p.y = mod(p.y + uR - uTime * aSeed.y * uSpeed * .6, H) - uR;
        p.x += sin(uTime * .7 + aSeed.x) * aSeed.w * .35;
        p.z += cos(uTime * .5 + aSeed.x * 1.3) * aSeed.w * .35;
        // не выходить за пределы шара: сжимаем в сферу
        float l = length(p); float lim = uR * .985;
        if (l > lim) p *= lim / l;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aSeed.z * 5.5 * uPx * (10. / -mv.z);
        // плавное исчезновение у стенок, и ограничение количества по uAmount
        float edge = smoothstep(uR, uR * .8, l);
        float idx = fract(aSeed.x * 0.61803);
        vA = edge * step(idx, uAmount) * (.55 + .45 * aSeed.z / 2.1);
      }`,
    fragmentShader: `
      varying float vA;
      void main(){
        vec2 c = gl_PointCoord - .5; float d = length(c);
        float a = smoothstep(.5, .0, d) * vA;
        if (a < .01) discard;
        gl_FragColor = vec4(vec3(.92), a * .85); }`,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 5;
  function setCount(n) { geo.setDrawRange(0, Math.min(n, MAX)); }
  return { points, mat, setCount };
}

// Снег на фоне (2D canvas, вне шара)
export function startBackgroundSnow() {
  const cv = document.getElementById('bg-snow');
  const ctx = cv.getContext('2d');
  let w, h, flakes = [], running = true, raf;
  const resize = () => {
    w = cv.width = innerWidth; h = cv.height = innerHeight;
    const n = Math.min(140, Math.floor(w * h / 14000));
    flakes = Array.from({ length: n }, () => ({
      x: Math.random() * w, y: Math.random() * h, r: .6 + Math.random() * 2.2, s: .3 + Math.random() * 1, p: Math.random() * 6,
    }));
  };
  resize(); addEventListener('resize', resize);
  const tick = (t) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    for (const f of flakes) {
      f.y += f.s; f.x += Math.sin(t * .001 + f.p) * .35;
      if (f.y > h + 5) { f.y = -5; f.x = Math.random() * w; }
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill();
    }
    if (running) raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return { stop() { running = false; cancelAnimationFrame(raf); } };
}
