import * as THREE from 'three';

export function createLighting(scene) {
  const hemi = new THREE.HemisphereLight(0x9bb8ff, 0x201830, 0.45);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xfff0d8, 1.5);
  key.position.set(6, 10, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -6; key.shadow.camera.right = 6;
  key.shadow.camera.top = 6; key.shadow.camera.bottom = -6;
  key.shadow.camera.near = 1; key.shadow.camera.far = 30;
  key.shadow.bias = -0.0004;
  scene.add(key);

  const rim = new THREE.DirectionalLight(0x6f9cff, 1.0);
  rim.position.set(-8, 4, -8);
  scene.add(rim);

  // тёплое свечение от гирлянд внутри шара
  const warm = new THREE.PointLight(0xffaa55, 7, 12, 1.6);
  warm.position.set(0, 0.5, 1.5);
  scene.add(warm);

  const warm2 = new THREE.PointLight(0xff4455, 3, 8, 1.8);
  warm2.position.set(-1.8, -2.2, 1.6);
  scene.add(warm2);

  return { hemi, key, rim, warm, warm2 };
}
