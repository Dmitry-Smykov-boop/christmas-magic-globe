import * as THREE from 'three';
import { GLOBE_RADIUS } from './scene.js';

// Стеклянная сфера + основание. Шар физически корректное стекло (transmission, thickness, IOR).
export function createGlobe(quality = 'high') {
  const group = new THREE.Group();
  const R = GLOBE_RADIUS;

  const seg = quality === 'high' ? 80 : 40;
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0,
    roughness: 0.02,
    transmission: 1,
    thickness: 0.6,
    ior: 1.45,
    attenuationColor: new THREE.Color(0xdbe9ff),
    attenuationDistance: 12,
    specularIntensity: 1,
    envMapIntensity: 0.9,
    clearcoat: 0.6,
    clearcoatRoughness: 0.02,
    transparent: true,
    side: THREE.FrontSide,
  });
  const glass = new THREE.Mesh(new THREE.SphereGeometry(R, seg, seg), glassMat);
  glass.renderOrder = 10;
  group.add(glass);

  // Френель-оболочка: мягкие блики по краю, лёгкая радужная дисперсия
  const fresnelMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide,
    uniforms: { uTime: { value: 0 }, uStrength: { value: 0.45 } },
    vertexShader: `
      varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position,1.);
        vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vP = position;
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `
      uniform float uTime; uniform float uStrength; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){
        float f = pow(1. - max(dot(normalize(vN), normalize(vV)), 0.), 3.2);
        vec3 rainbow = .5 + .5*cos(6.283*(vec3(0.,.33,.67) + f*.8 + vP.y*.05 + uTime*.02));
        vec3 col = mix(vec3(.55,.75,1.), rainbow, .35) * f;
        gl_FragColor = vec4(col * .75 * uStrength, f * .6 * uStrength); }`,
  });
  const fresnel = new THREE.Mesh(new THREE.SphereGeometry(R * 1.003, 64, 64), fresnelMat);
  fresnel.renderOrder = 11;
  group.add(fresnel);

  // Мягкие блики-«окна» на стекле
  const hlMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.0, depthWrite: false });
  const makeHighlight = (w, h, pos, rotZ, op) => {
    const g = new THREE.PlaneGeometry(w, h);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({
      map: highlightTexture(), transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    m.position.copy(pos); m.rotation.z = rotZ; m.userData.billboard = true; m.renderOrder = 12;
    return m;
  };
  const hl1 = makeHighlight(3.2, 1.5, new THREE.Vector3(-2.6, 3.2, 3.2), 0.6, 0.28);
  const hl2 = makeHighlight(1.0, 0.5, new THREE.Vector3(3.0, -1.0, 3.8), -0.4, 0.15);
  group.add(hl1, hl2);
  hlMat.dispose();

  // Основание: золотое кольцо + тёмное дерево
  const baseGroup = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x2a1410, roughness: 0.45, metalness: 0.2 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.25, metalness: 1 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4.2, 1.1, 64), wood);
  base.position.y = -R - 0.35; base.receiveShadow = true;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.35, 0.14, 24, 96), gold);
  ring.rotation.x = Math.PI / 2; ring.position.y = -R + 0.12;
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(4.15, 0.1, 16, 96), gold);
  ring2.rotation.x = Math.PI / 2; ring2.position.y = -R - 0.88;
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.6, 0.25, 64), wood);
  foot.position.y = -R - 1.05;
  baseGroup.add(base, ring, ring2, foot);
  group.add(baseGroup);

  const hlBase = [0.28, 0.15];
  function setReflections(k) { glassMat.envMapIntensity = 1.5 * k; fresnelMat.uniforms.uStrength.value = 0.75 * k; hl1.material.opacity = hlBase[0] * k * 1.5; hl2.material.opacity = hlBase[1] * k * 1.5; }
  return { group, glass, fresnelMat, highlights: [hl1, hl2], base: baseGroup, setReflections };
}

function highlightTexture() {
  if (highlightTexture._t) return highlightTexture._t;
  const c = document.createElement('canvas'); c.width = 128; c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 32, 2, 64, 32, 60);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.save(); g.scale(1, 0.5); g.translate(0, 32); g.fillStyle = grd; g.fillRect(0, 0, 128, 128); g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return (highlightTexture._t = t);
}

