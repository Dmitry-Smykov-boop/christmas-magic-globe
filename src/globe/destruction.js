import * as THREE from 'three';
import { GLOBE_RADIUS } from '../scene.js';

// Осколки сферы: разбиение по ближайшей «семени» (Вороной на сфере) → каждая плитка — отдельный выпуклый фрагмент
// с внешней и внутренней стенкой и боковыми гранями. Это настоящая геометрия, а не исчезновение сферы.

/** Равномерные семена на сфере (спираль Фибоначчи) с небольшим дрожанием. */
function seeds(n, rnd) {
  const pts = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2, r = Math.sqrt(Math.max(0, 1 - y * y)), a = golden * i;
    const p = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    p.add(new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.18)).normalize();
    pts.push(p);
  }
  return pts;
}
function mulberry(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/**
 * Строит осколки: для каждой семени берёт треугольники сферы, чей центр ближе всего к этому семени.
 * Возвращает [{ geometry (в локальных координатах центра осколка), center: Vector3, normal: Vector3, area, hull: Float32Array }]
 */
export function buildShards({ count = 90, radius = GLOBE_RADIUS, thickness = 0.12, segW = 64, segH = 48, seed = 7 } = {}) {
  const rnd = mulberry(seed);
  const sd = seeds(count, rnd);
  const base = new THREE.SphereGeometry(radius, segW, segH).toNonIndexed();
  const pos = base.attributes.position;
  const buckets = Array.from({ length: count }, () => []);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), mid = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
    mid.copy(a).add(b).add(c).divideScalar(3).normalize();
    let best = 0, bd = -2;
    for (let k = 0; k < count; k++) { const d = mid.dot(sd[k]); if (d > bd) { bd = d; best = k; } }
    buckets[best].push(a.clone(), b.clone(), c.clone());
  }

  const shards = [];
  for (let k = 0; k < count; k++) {
    const tris = buckets[k]; if (tris.length < 3) continue;
    // центр осколка
    const center = new THREE.Vector3(); tris.forEach(v => center.add(v)); center.divideScalar(tris.length);
    const normal = center.clone().normalize();
    const verts = [], hullPts = [];
    const inner = radius - thickness;
    const edgeCount = new Map();
    const key = (p, q) => { const f = v => `${Math.round(v.x * 1e4)},${Math.round(v.y * 1e4)},${Math.round(v.z * 1e4)}`; const A = f(p), B = f(q); return A < B ? A + '|' + B : B + '|' + A; };
    for (let t = 0; t < tris.length; t += 3) {
      const [p0, p1, p2] = [tris[t], tris[t + 1], tris[t + 2]];
      // внешняя поверхность
      verts.push(p0.x - center.x, p0.y - center.y, p0.z - center.z, p1.x - center.x, p1.y - center.y, p1.z - center.z, p2.x - center.x, p2.y - center.y, p2.z - center.z);
      // внутренняя (меньший радиус, обратная ориентация)
      const q0 = p0.clone().multiplyScalar(inner / radius), q1 = p1.clone().multiplyScalar(inner / radius), q2 = p2.clone().multiplyScalar(inner / radius);
      verts.push(q0.x - center.x, q0.y - center.y, q0.z - center.z, q2.x - center.x, q2.y - center.y, q2.z - center.z, q1.x - center.x, q1.y - center.y, q1.z - center.z);
      for (const [u, v] of [[p0, p1], [p1, p2], [p2, p0]]) { const kk = key(u, v); edgeCount.set(kk, (edgeCount.get(kk) || 0) + 1); }
      [p0, p1, p2, q0, q1, q2].forEach(p => hullPts.push(p.x - center.x, p.y - center.y, p.z - center.z));
    }
    // боковые грани по граничным рёбрам (рёбра, встретившиеся один раз)
    for (let t = 0; t < tris.length; t += 3) {
      const ps = [tris[t], tris[t + 1], tris[t + 2]];
      for (let e = 0; e < 3; e++) {
        const u = ps[e], v = ps[(e + 1) % 3];
        if (edgeCount.get(key(u, v)) !== 1) continue;
        const uu = u.clone().multiplyScalar(inner / radius), vv = v.clone().multiplyScalar(inner / radius);
        const P = (w) => [w.x - center.x, w.y - center.y, w.z - center.z];
        verts.push(...P(u), ...P(uu), ...P(v), ...P(v), ...P(uu), ...P(vv));
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.computeVertexNormals();
    // для выпуклой оболочки берём подвыборку (лимит точек)
    const hull = decimate(hullPts, 60);
    shards.push({ geometry: g, center, normal, hull, tris: tris.length / 3 });
  }
  base.dispose();
  return shards;
}
function decimate(arr, maxPts) {
  const n = arr.length / 3; if (n <= maxPts) return new Float32Array(arr);
  const out = []; const step = n / maxPts;
  for (let i = 0; i < maxPts; i++) { const j = Math.floor(i * step) * 3; out.push(arr[j], arr[j + 1], arr[j + 2]); }
  return new Float32Array(out);
}

/** Текстура сети трещин (рисуется на канвасе: радиальные трещины + концентрические дуги). */
export function makeCrackTexture(size = 1024, seed = 3) {
  const rnd = mulberry(seed);
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  g.clearRect(0, 0, size, size);
  g.lineCap = 'round';
  const cx = size * 0.5, cy = size * 0.5;
  const rays = 22;
  for (let i = 0; i < rays; i++) {
    let ang = (i / rays) * Math.PI * 2 + (rnd() - 0.5) * 0.25, x = cx, y = cy, len = size * (0.35 + rnd() * 0.2);
    let w = 2.6;
    g.beginPath(); g.moveTo(x, y);
    const steps = 14;
    for (let s = 0; s < steps; s++) {
      ang += (rnd() - 0.5) * 0.45; const l = len / steps;
      x += Math.cos(ang) * l; y += Math.sin(ang) * l; g.lineTo(x, y);
      if (rnd() < 0.3) { // ответвление
        const a2 = ang + (rnd() - 0.5) * 1.6; g.moveTo(x, y); g.lineTo(x + Math.cos(a2) * l * 2.2, y + Math.sin(a2) * l * 2.2); g.moveTo(x, y);
      }
    }
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = w; g.stroke();
  }
  for (let r = 1; r <= 5; r++) {
    g.beginPath(); const rad = r * size * 0.075; let first = true;
    for (let a = 0; a <= Math.PI * 2 + 0.1; a += 0.12) { const rr = rad * (0.9 + rnd() * 0.2); const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr; first ? g.moveTo(x, y) : g.lineTo(x, y); first = false; }
    g.strokeStyle = 'rgba(220,235,255,0.55)'; g.lineWidth = 1.4; g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
