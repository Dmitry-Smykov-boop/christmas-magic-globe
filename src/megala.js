import * as THREE from 'three';

// «Мегала» — праздничный хрустальный маяк-фонарь: ступенчатое золотое основание, красно-белая башня-колонна,
// светящееся ядро в хрустальной линзе, вращающиеся золотые кольца, колокольчики, венок и снежная крыша со звездой.
export function createMegala(floorY = 0, quality = 'high') {
  const g = new THREE.Group();
  g.name = 'Megala';

  const gold = new THREE.MeshStandardMaterial({ color: 0xe0ae48, metalness: 1, roughness: 0.22, envMapIntensity: 1.8 });
  const red = new THREE.MeshStandardMaterial({ color: 0xb3121f, metalness: 0.3, roughness: 0.35 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf6f8ff, roughness: 0.4 });
  const snow = new THREE.MeshStandardMaterial({ color: 0xe6ecf5, roughness: 0.95 });
  const green = new THREE.MeshStandardMaterial({ color: 0x1a7a3e, roughness: 0.8 });
  const seg = quality === 'high' ? 32 : 16;

  // основание, три ступени
  [[0.75, 0.16], [0.62, 0.14], [0.5, 0.12]].forEach(([r, h], i) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.06, h, seg), i % 2 ? gold : white);
    m.position.y = [0.08, 0.23, 0.36][i]; m.castShadow = true; g.add(m);
  });

  // башня: красно-белые полосы
  let y = 0.42;
  for (let i = 0; i < 5; i++) {
    const r0 = 0.42 - i * 0.025, r1 = r0 - 0.025;
    const seg_ = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, 0.24, seg), i % 2 ? white : red);
    seg_.position.y = y + 0.12; seg_.castShadow = true; g.add(seg_);
    y += 0.24;
  }
  const bandY = y;
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.04, 12, seg * 2), gold);
  band.rotation.x = Math.PI / 2; band.position.y = bandY; g.add(band);

  // хрустальная линза с ядром
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xe8c987 });
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 1), coreMat);
  core.position.y = bandY + 0.35; g.add(core);
  const lens = new THREE.Mesh(
    new THREE.SphereGeometry(0.3, seg, seg),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 1, thickness: 0.4, roughness: 0.03, ior: 1.5, transparent: true, envMapIntensity: 2 })
  );
  lens.position.copy(core.position); g.add(lens);

  // вращающиеся кольца
  const rings = [];
  [[0.42, 0.018, 0.0], [0.5, 0.014, 1.0], [0.36, 0.012, 2.0]].forEach(([r, t, ph], i) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, t, 10, 64), gold);
    ring.position.copy(core.position); ring.rotation.set(ph, i * 0.6, 0); g.add(ring); rings.push(ring);
  });

  // колпак-крыша со снегом и ёлочной звездой
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.5, seg), red);
  roof.position.y = core.position.y + 0.55; roof.castShadow = true; g.add(roof);
  const roofSnow = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.2, seg), snow);
  roofSnow.position.y = core.position.y + 0.72; g.add(roofSnow);
  const topStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), new THREE.MeshStandardMaterial({ color: 0xffd45a, emissive: 0xffaa00, emissiveIntensity: 1.1, metalness: 1, roughness: 0.25 }));
  topStar.scale.y = 1.6; topStar.position.y = core.position.y + 0.95; g.add(topStar);

  // колокольчики на ободке (Instanced)
  const bellN = 6;
  const bellGeo = new THREE.SphereGeometry(0.05, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.8);
  const bells = new THREE.InstancedMesh(bellGeo, gold, bellN);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < bellN; i++) {
    const a = (i / bellN) * Math.PI * 2;
    m4.setPosition(Math.cos(a) * 0.41, core.position.y + 0.4, Math.sin(a) * 0.41); bells.setMatrixAt(i, m4);
  }
  g.add(bells);

  // венок у основания (Instanced шарики хвои + красные ягоды)
  const wreathN = quality === 'high' ? 40 : 22;
  const leaf = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.06, 0), green, wreathN);
  const berry = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshStandardMaterial({ color: 0xff2030, roughness: 0.2 }), 10);
  for (let i = 0; i < wreathN; i++) {
    const a = (i / wreathN) * Math.PI * 2;
    m4.setPosition(Math.cos(a) * 0.68, 0.2 + Math.sin(i * 3) * 0.02, Math.sin(a) * 0.68); leaf.setMatrixAt(i, m4);
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.15;
    m4.setPosition(Math.cos(a) * 0.7, 0.26, Math.sin(a) * 0.7); berry.setMatrixAt(i, m4);
  }
  g.add(leaf, berry);

  // свет
  const light = new THREE.PointLight(0xffc880, 3, 5, 1.8);
  light.position.copy(core.position); g.add(light);

  // подпись «Мегала» на табличке (CanvasTexture)
  const c = document.createElement('canvas'); c.width = 256; c.height = 80;
  const x = c.getContext('2d');
  x.fillStyle = '#7a1018'; x.fillRect(0, 0, 256, 80);
  x.strokeStyle = '#e0ae48'; x.lineWidth = 6; x.strokeRect(5, 5, 246, 70);
  x.fillStyle = '#ffe7b0'; x.font = '44px "Great Vibes", Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText('Мегала', 128, 42);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.16), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 }));
  plate.position.set(0, 0.25, 0.64); plate.rotation.x = -0.25; g.add(plate);

  const megala = { k: 1 };
  g.position.set(1.75, floorY, -0.9);
  g.scale.setScalar(1.35);

  function update(t) {
    rings.forEach((r, i) => { r.rotation.x += 0.01 * (i + 1); r.rotation.y += 0.008 * (3 - i); });
    core.scale.setScalar(1 + Math.sin(t * 3) * 0.08);
    topStar.rotation.y = t * 1.5;
    light.intensity = (2.8 + Math.sin(t * 2.2) * 0.7) * megala.k;
  }
  function setLightsOn(on) { light.visible = on; coreMat.color.set(on ? 0xe8c987 : 0x7a6a50); }
  function setBrightness(k) { megala.k = k; }
  return { group: g, update, setLightsOn, setBrightness };
}
