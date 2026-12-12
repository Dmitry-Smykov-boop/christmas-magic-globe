import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

export function createEffects(renderer, scene, camera) {
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.25, 0.5, 0.88);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  let enabled = true;
  return {
    composer, bloom,
    setEnabled(v) { enabled = v; },
    get enabled() { return enabled; },
    setBloom(v) { bloom.strength = v; },
    resize(w, h, pr, scale = 1) { composer.setPixelRatio(pr * scale); composer.setSize(w, h); },
    render() { enabled && bloom.strength > 0.001 ? composer.render() : renderer.render(scene, camera); },
    dispose() { composer.dispose(); },
  };
}
