import * as THREE from 'three';

// Ёлка, игрушки, гирлянды, звезда, подарки, снег на земле, маленькие ёлочки
export function createChristmasTree(quality = 'high') {
  const group = new THREE.Group();
  const lightMats = []; // материалы гирлянд (управляются ползунком)
  const twinkles = [];

  const needleMat = new THREE.MeshStandardMaterial({ color: 0x0f5a2e, roughness: 0.85, flatShading: true });
  const needleMat2 = new THREE.MeshStandardMaterial({ color: 0x167a3d, roughness: 0.85, flatShading: true });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xe6ecf5, roughness: 0.95 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a2a14, roughness: 0.9 });

  // --- земля / сугробы ---
  const R = 5;
  const groundGeo = new THREE.SphereGeometry(R * 0.985, 64, 32, 0, Math.PI * 2, Math.PI * 0.62, Math.PI * 0.38);
  const ground = new THREE.Mesh(groundGeo, snowMat);
  ground.receiveShadow = true;
  group.add(ground);
  const groundY = -R * Math.cos(Math.PI * 0.62) * -1; // y поверхности у центра
  const floorY = -R * 0.985 * Math.cos(Math.PI * 0.62 - Math.PI); // placeholder, пересчитаем ниже
  const topY = -R * 0.985 * Math.cos(Math.PI - Math.PI * 0.62); // не используется напрямую
  const baseY = -R * 0.985 * Math.sin(Math.PI * 0.62 - Math.PI / 2); // высота обрезки по краю
  // плоский диск-снег сверху чаши
  const discR = R * 0.985 * Math.sin(Math.PI * 0.62);
  const discY = R * 0.985 * Math.cos(Math.PI * 0.62);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(discR, 64), snowMat);
  disc.rotation.x = -Math.PI / 2; disc.position.y = discY; disc.receiveShadow = true;
  group.add(disc);
  const FLOOR = discY;

  // сугробы
  const driftGeo = new THREE.SphereGeometry(1, 20, 12);
  const driftN = quality === 'high' ? 16 : 9;
  const drifts = new THREE.InstancedMesh(driftGeo, snowMat, driftN);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3();
  for (let i = 0; i < driftN; i++) {
    const a = (i / driftN) * Math.PI * 2 + Math.random() * 0.3;
    const r = discR * (0.55 + Math.random() * 0.4);
    const s = 0.35 + Math.random() * 0.55;
    ps.set(Math.cos(a) * r, FLOOR - s * 0.25, Math.sin(a) * r);
    sc.set(s * 1.5, s * 0.5, s * 1.2);
    q.setFromEuler(new THREE.Euler(0, Math.random() * 6, 0));
    m4.compose(ps, q, sc); drifts.setMatrixAt(i, m4);
  }
  drifts.receiveShadow = true; drifts.castShadow = true;
  group.add(drifts);

  // --- ёлка ---
  const tree = new THREE.Group();
  tree.position.set(-0.6, FLOOR, -0.2);
  group.add(tree);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 0.8, 12), trunkMat);
  trunk.position.y = 0.4; trunk.castShadow = true; tree.add(trunk);

  const tiers = quality === 'high' ? 7 : 5;
  const ornamentPoints = [];
  let y = 0.6;
  const seg = quality === 'high' ? 14 : 10;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const rad = 1.75 * (1 - t * 0.82) + 0.15;
    const h = 1.15 + (1 - t) * 0.25;
    const geo = new THREE.ConeGeometry(rad, h, seg, 3, false);
    // неровность ветвей
    const p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const px = p.getX(k), py = p.getY(k), pz = p.getZ(k);
      const rr = Math.hypot(px, pz);
      if (rr > 0.01 && py < h * 0.45) {
        const wob = 1 + Math.sin(Math.atan2(pz, px) * 7 + i) * 0.06 + (Math.random() - 0.5) * 0.06;
        p.setXYZ(k, px * wob, py - Math.abs(Math.sin(Math.atan2(pz, px) * 7 + i * 2)) * 0.1 * (rr / rad), pz * wob);
      }
    }
    geo.computeVertexNormals();
    const cone = new THREE.Mesh(geo, i % 2 ? needleMat : needleMat2);
    cone.position.y = y + h / 2; cone.castShadow = true; cone.receiveShadow = true;
    tree.add(cone);
    // снежная шапка-кайма
    const cap = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.55, h * 0.4, seg, 1), snowMat);
    cap.position.y = y + h * 0.82; tree.add(cap);
    // точки для украшений по поверхности яруса
    for (let k = 0; k < 9; k++) {
      const a = Math.random() * Math.PI * 2, f = 0.25 + Math.random() * 0.7;
      const rr = rad * (1 - f) * 1.02 + 0.08;
      ornamentPoints.push(new THREE.Vector3(Math.cos(a) * (rr + 0.05), y + h * (f * 0.95) + 0.02, Math.sin(a) * (rr + 0.05)));
    }
    y += h * 0.68;
  }
  const treeTop = y + 0.5;

  // игрушки (InstancedMesh): красные, золотые, серебряные
  const ballGeo = new THREE.SphereGeometry(0.1, 16, 12);
  const defs = [
    { color: 0xd01c2a, metal: 0.6, rough: 0.15 },
    { color: 0xe6b34a, metal: 1.0, rough: 0.2 },
    { color: 0xdfe6f2, metal: 1.0, rough: 0.12 },
  ];
  const per = Math.floor(ornamentPoints.length / 3);
  defs.forEach((d, idx) => {
    const mat = new THREE.MeshStandardMaterial({ color: d.color, metalness: d.metal, roughness: d.rough, envMapIntensity: 1.8 });
    const im = new THREE.InstancedMesh(ballGeo, mat, per);
    for (let i = 0; i < per; i++) {
      const pt = ornamentPoints[idx * per + i];
      const s = 0.9 + Math.random() * 0.8;
      m4.compose(pt, q.identity(), sc.set(s, s, s)); im.setMatrixAt(i, m4);
    }
    im.castShadow = true;
    tree.add(im);
  });

  // гирлянды: спираль из светящихся лампочек (InstancedMesh) + провод
  const bulbCount = quality === 'high' ? 120 : 70;
  const bulbGeo = new THREE.SphereGeometry(0.045, 8, 6);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, bulbCount);
  const palette = [0xff3b3b, 0xffc83d, 0x55ff9a, 0x4fa8ff, 0xff7be5].map(c => new THREE.Color(c));
  const spiralPts = [];
  for (let i = 0; i < bulbCount; i++) {
    const t = i / bulbCount;
    const yy = 0.75 + t * (treeTop - 1.5);
    const rr = (1.75 * (1 - t * 0.9) + 0.18) * (1 - (yy - 0.6) / (treeTop + 0.2) * 0.1) * 0.95 + 0.06;
    const a = t * Math.PI * 2 * 7;
    const pt = new THREE.Vector3(Math.cos(a) * rr, yy, Math.sin(a) * rr);
    spiralPts.push(pt);
    m4.compose(pt, q.identity(), sc.set(1, 1, 1)); bulbs.setMatrixAt(i, m4);
    bulbs.setColorAt(i, palette[i % palette.length]);
  }
  tree.add(bulbs);
  const wire = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spiralPts), 240, 0.012, 4, false),
    new THREE.MeshBasicMaterial({ color: 0x223322 })
  );
  tree.add(wire);

  // ореолы лампочек (Points с аддитивным свечением) — для Bloom и мерцания
  const glowGeo = new THREE.BufferGeometry().setFromPoints(spiralPts);
  const glowCols = new Float32Array(bulbCount * 3);
  const phase = new Float32Array(bulbCount);
  spiralPts.forEach((_, i) => { const c = palette[i % palette.length]; glowCols.set([c.r, c.g, c.b], i * 3); phase[i] = Math.random() * 6.28; });
  glowGeo.setAttribute('color', new THREE.BufferAttribute(glowCols, 3));
  glowGeo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
  const glowMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
    uniforms: { uTime: { value: 0 }, uBright: { value: 0.9 }, uPx: { value: Math.min(devicePixelRatio, 2) } },
    vertexShader: `attribute float aPhase; uniform float uTime,uPx,uBright; varying vec3 vC; varying float vI;
      void main(){ vC = color; vI = (.6 + .4*sin(uTime*2.6 + aPhase)) * uBright;
        vec4 mv = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*mv;
        gl_PointSize = 26.*uPx*(10./-mv.z); }`,
    fragmentShader: `varying vec3 vC; varying float vI; void main(){ float d = length(gl_PointCoord-.5);
      float a = pow(smoothstep(.5,0.,d), 2.2); gl_FragColor = vec4(vC*vI, a*clamp(vI,0.,1.)); }`,
  });
  const glow = new THREE.Points(glowGeo, glowMat);
  glow.frustumCulled = false;
  tree.add(glow);
  lightMats.push(glowMat);

  // звезда
  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.17 : 0.4, a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    i ? starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r) : starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.12, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 });
  starGeo.center();
  const starMat = new THREE.MeshStandardMaterial({ color: 0xffd45a, emissive: 0xffa800, emissiveIntensity: 0.9, metalness: 1, roughness: 0.3 });
  const star = new THREE.Mesh(starGeo, starMat);
  star.position.y = treeTop + 0.15; tree.add(star);
  const starLight = new THREE.PointLight(0xffcc66, 3, 6, 1.8);
  starLight.position.copy(star.position); tree.add(starLight);

  // подарки (InstancedMesh с цветами) + ленты
  const giftGroup = new THREE.Group(); giftGroup.position.y = FLOOR; group.add(giftGroup);
  const giftDefs = [
    [1.15, 0.0, 0.7, 0.55, 0.45, 0xc4182a, 0xffd45a, 0.3],
    [1.65, 0.3, 0.9, 0.4, 0.4, 0x1c5fd0, 0xe8eef8, -0.2],
    [0.7, 0.9, 0.5, 0.4, 0.4, 0xffd45a, 0xc4182a, 0.5],
    [-1.2, 1.1, 0.4, 0.35, 0.5, 0x2aa05a, 0xffffff, 0.1],
    [0.2, 1.3, 0.35, 0.3, 0.3, 0x9a2bd0, 0xffd45a, 0.8],
    [1.0, 1.0, 0.3, 0.3, 0.3, 0xe0e6f0, 0xc4182a, 0.0],
  ];
  const ribbonMat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.3, metalness: 0.6 });
  for (const [gx, gz, w, h, d, c, rc, rot] of giftDefs) {
    const g = new THREE.Group(); g.position.set(gx, h / 2, gz); g.rotation.y = rot;
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: c, roughness: 0.4, metalness: 0.1 }));
    box.castShadow = true; box.receiveShadow = true; g.add(box);
    const r1 = new THREE.Mesh(new THREE.BoxGeometry(w * 1.02, h * 1.01, d * 0.16), ribbonMat(rc));
    const r2 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.16, h * 1.01, d * 1.02), ribbonMat(rc));
    g.add(r1, r2);
    const bowGeo = new THREE.TorusGeometry(Math.min(w, d) * 0.16, 0.025, 8, 16);
    const b1 = new THREE.Mesh(bowGeo, ribbonMat(rc)); b1.position.y = h / 2 + 0.05; b1.rotation.y = 0.8;
    const b2 = b1.clone(); b2.rotation.y = -0.8;
    g.add(b1, b2);
    giftGroup.add(g);
  }

  // маленькие заснеженные ёлочки (Instanced)
  const miniN = quality === 'high' ? 9 : 5;
  const miniCone = new THREE.ConeGeometry(0.28, 0.8, 8);
  const miniCap = new THREE.ConeGeometry(0.16, 0.3, 8);
  const minis = new THREE.InstancedMesh(miniCone, needleMat, miniN);
  const miniCaps = new THREE.InstancedMesh(miniCap, snowMat, miniN);
  const miniTrunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.04, 0.05, 0.2, 6), trunkMat, miniN);
  for (let i = 0; i < miniN; i++) {
    const a = 0.4 + (i / miniN) * Math.PI * 2 + Math.random() * 0.2;
    if (Math.abs(((a % (Math.PI * 2)) - Math.PI * 1.2)) < 0.35) { /* слот Мегалы остаётся свободным */ }
    const r = discR * (0.62 + Math.random() * 0.25);
    const s = 0.7 + Math.random() * 0.8;
    const px = Math.cos(a) * r, pz = Math.sin(a) * r;
    m4.compose(ps.set(px, FLOOR + 0.2 * s + 0.4 * s, pz), q.identity(), sc.set(s, s, s)); minis.setMatrixAt(i, m4);
    m4.compose(ps.set(px, FLOOR + 0.2 * s + 0.62 * s + 0.1, pz), q.identity(), sc.set(s, s, s)); miniCaps.setMatrixAt(i, m4);
    m4.compose(ps.set(px, FLOOR + 0.1 * s, pz), q.identity(), sc.set(s, s, s)); miniTrunk.setMatrixAt(i, m4);
  }
  minis.castShadow = true;
  group.add(minis, miniCaps, miniTrunk);

  // леденцы/декор-свечки вокруг (красно-белые трости, Instanced)
  const caneN = 6;
  const caneGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.55, 8);
  const caneMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
  const canes = new THREE.InstancedMesh(caneGeo, caneMat, caneN);
  for (let i = 0; i < caneN; i++) {
    const a = 2.2 + i * 0.5; const r = discR * 0.88;
    m4.compose(ps.set(Math.cos(a) * r, FLOOR + 0.25, Math.sin(a) * r), q.setFromEuler(new THREE.Euler(0.12, 0, 0.12)), sc.set(1, 1, 1));
    canes.setMatrixAt(i, m4); canes.setColorAt(i, new THREE.Color(i % 2 ? 0xff2a3a : 0xffffff));
  }
  group.add(canes);

  function update(t) {
    glowMat.uniforms.uTime.value = t;
    star.rotation.y = t * 0.8;
    starMat.emissiveIntensity = 0.8 + Math.sin(t * 3) * 0.2;
  }
  function setLightsOn(on) { glow.visible = on; bulbs.visible = on; wire.visible = on; starLight.visible = on; }
  function setLightBrightness(v) { glowMat.uniforms.uBright.value = v * 1.4; starLight.intensity = 4.5 * v; }

  return { group, update, setLightsOn, setLightBrightness, floorY: FLOOR, discR };
}
