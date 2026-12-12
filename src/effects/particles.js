import * as THREE from 'three';

// Лёгкая система частиц на THREE.Points с пулом: пыль, искры, стеклянная пыль. Один draw call на тип.
export function createParticles(maxCount = 1500) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(maxCount * 3), col = new Float32Array(maxCount * 3), size = new Float32Array(maxCount), life = new Float32Array(maxCount);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aLife', new THREE.BufferAttribute(life, 1));
  const vel = new Float32Array(maxCount * 3), maxLife = new Float32Array(maxCount), grav = new Float32Array(maxCount), drag = new Float32Array(maxCount);
  let cursor = 0, active = 0;

  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
    uniforms: { uPx: { value: Math.min(devicePixelRatio || 1, 2) }, uGlobal: { value: 1 } },
    vertexShader: `attribute float aSize; attribute float aLife; uniform float uPx; varying vec3 vC; varying float vA;
      void main(){ vC = color; vA = aLife; vec4 mv = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*mv;
        gl_PointSize = aSize * uPx * (30. / -mv.z) * step(0.001, aLife); }`,
    fragmentShader: `uniform float uGlobal; varying vec3 vC; varying float vA; void main(){ float d = length(gl_PointCoord-.5); float a = smoothstep(.5,.0,d)*vA*uGlobal; if(a<.01) discard; gl_FragColor = vec4(vC, a); }`,
  });
  const points = new THREE.Points(geo, mat); points.frustumCulled = false; points.renderOrder = 20;

  function emit(n, p, { speed = 3, spread = 1, color = [1, 1, 1], size: s = 2, life: l = 1, gravity = -4, dragK = 0.8, dir } = {}) {
    for (let i = 0; i < n; i++) {
      const k = cursor; cursor = (cursor + 1) % maxCount;
      const ix = k * 3;
      pos[ix] = p.x + (Math.random() - 0.5) * 0.3; pos[ix + 1] = p.y + (Math.random() - 0.5) * 0.3; pos[ix + 2] = p.z + (Math.random() - 0.5) * 0.3;
      let vx = (Math.random() - 0.5) * 2, vy = (Math.random() - 0.3) * 2, vz = (Math.random() - 0.5) * 2;
      const len = Math.hypot(vx, vy, vz) || 1; const sp = speed * (0.4 + Math.random() * 0.8) * spread;
      vx = vx / len * sp; vy = vy / len * sp; vz = vz / len * sp;
      if (dir) { vx += dir.x * speed; vy += dir.y * speed; vz += dir.z * speed; }
      vel[ix] = vx; vel[ix + 1] = vy; vel[ix + 2] = vz;
      const j = 0.85 + Math.random() * 0.3; col[ix] = color[0] * j; col[ix + 1] = color[1] * j; col[ix + 2] = color[2] * j;
      size[k] = s * (0.6 + Math.random() * 0.8); maxLife[k] = l * (0.6 + Math.random() * 0.8); life[k] = 1; grav[k] = gravity; drag[k] = dragK;
    }
    geo.attributes.color.needsUpdate = true; geo.attributes.aSize.needsUpdate = true;
  }

  function update(dt) {
    active = 0;
    for (let k = 0; k < maxCount; k++) {
      if (life[k] <= 0) continue;
      const ix = k * 3;
      life[k] -= dt / maxLife[k];
      if (life[k] <= 0) { life[k] = 0; continue; }
      const d = Math.max(0, 1 - drag[k] * dt);
      vel[ix] *= d; vel[ix + 1] = vel[ix + 1] * d + grav[k] * dt; vel[ix + 2] *= d;
      pos[ix] += vel[ix] * dt; pos[ix + 1] += vel[ix + 1] * dt; pos[ix + 2] += vel[ix + 2] * dt;
      active++;
    }
    geo.attributes.position.needsUpdate = true; geo.attributes.aLife.needsUpdate = true;
  }
  return { points, emit, update, clear() { life.fill(0); geo.attributes.aLife.needsUpdate = true; }, get active() { return active; }, mat, dispose() { geo.dispose(); mat.dispose(); } };
}

/** Короткая световая вспышка (PointLight + спрайт-ореол). */
export function createFlash(scene) {
  const light = new THREE.PointLight(0xcfe6ff, 0, 40, 1.5); light.visible = false; scene.add(light);
  let t = 0, dur = 0.5, peak = 60;
  return {
    fire(pos, color = 0xcfe6ff, p = 60, d = 0.5) { light.position.copy(pos); light.color.set(color); peak = p; dur = d; t = d; light.visible = true; },
    update(dt) { if (t <= 0) return; t -= dt; const k = Math.max(0, t / dur); light.intensity = peak * k * k; if (t <= 0) light.visible = false; },
    dispose() { scene.remove(light); light.dispose?.(); },
  };
}
