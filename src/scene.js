import * as THREE from 'three';

export const GLOBE_RADIUS = 5;

export function createScene() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 100);
  camera.position.set(0, 2.2, 15);

  const renderer = new THREE.WebGLRenderer({
    antialias: !/Android|iPhone|iPad|Mobi/i.test(navigator.userAgent),
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.85;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const dom = renderer.domElement;
  dom.style.touchAction = 'none';
  document.getElementById('app').appendChild(dom);

  return { scene, camera, renderer };
}

// Процедурная environment map без внешних файлов; панели света приглушены
export function createEnvironment(renderer, scene) {
  const envScene = new THREE.Scene();
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(50, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 p; void main(){
        vec3 top = vec3(.10,.16,.40), mid = vec3(.05,.07,.18), bot = vec3(.02,.03,.07);
        vec3 c = p.y>0. ? mix(mid, top, p.y) : mix(mid, bot, -p.y);
        gl_FragColor = vec4(c,1.); }`,
    })
  );
  envScene.add(sky);
  const panel = (color, intensity, pos, size) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide }));
    m.position.copy(pos); m.lookAt(0, 0, 0); envScene.add(m);
  };
  panel(0xffffff, 2.6, new THREE.Vector3(-20, 25, 20), 18);
  panel(0xffc27a, 2.2, new THREE.Vector3(25, 8, 15), 14);
  panel(0x7aa8ff, 2.0, new THREE.Vector3(0, 10, -30), 22);
  panel(0xff5560, 1.5, new THREE.Vector3(-28, -2, -10), 10);
  panel(0xffffff, 1.4, new THREE.Vector3(15, 30, -10), 12);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(envScene, 0.02);
  scene.environment = rt.texture;
  pmrem.dispose();
  sky.geometry.dispose(); sky.material.dispose();
  return rt.texture;
}
