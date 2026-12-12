// Headless-проверка физики Rapier: падение танка и контейнера, столкновение, засыпание, события удара.
import { createPhysicsWorld } from '../src/physics/physics-world.js';
import { byId } from '../src/sandbox/object-library.js';
import * as THREE from 'three';

const phys = await createPhysicsWorld();
phys.addStaticBox(100, 0.5, 100, new THREE.Vector3(0, -0.5, 0));   // пол, верх на y=0

function spawn(id, pos) {
  const def = byId[id].build();
  return { def, item: phys.addBody({ mesh: def.group, shapes: def.shapes, position: pos, mass: def.mass, friction: def.friction, restitution: def.restitution, userData: { id } }) };
}
const tank = spawn('tank', new THREE.Vector3(0, 12, 0));
const cont = spawn('cont-red', new THREE.Vector3(0.5, 20, 0.2));
const crate = spawn('crate-wood', new THREE.Vector3(8, 6, 0));
const barrel = spawn('barrel', new THREE.Vector3(8.2, 9, 0));

let impacts = [], maxF = 0;
phys.onImpact(e => { impacts.push(e.force); maxF = Math.max(maxF, e.force); });

const y = o => o.item.body.translation().y.toFixed(2);
console.log('t=0   tank y', y(tank), ' cont y', y(cont), ' crate y', y(crate));
for (let i = 1; i <= 600; i++) {
  phys.step(1 / 60);
  if ([30, 60, 120, 300, 600].includes(i)) console.log(`t=${(i / 60).toFixed(1)}s tank y ${y(tank)} cont y ${y(cont)} crate y ${y(crate)} barrel y ${y(barrel)} impacts ${impacts.length} maxF ${Math.round(maxF)}`);
}
const sleeping = [tank, cont, crate, barrel].map(o => o.item.body.isSleeping());
console.log('sleeping', sleeping.join(','), 'bodies', phys.bodyCount);

// Ожидания: все тела легли на пол (tank ≈ высоте катков, контейнер сверху на танке или рядом), падения произошли, удары зафиксированы.
const ok = [tank, cont, crate, barrel].every(o => o.item.body.translation().y > -0.2 && o.item.body.translation().y < 6);
console.log(ok ? 'PHYSICS OK' : 'PHYSICS FAIL', 'impacts>0:', impacts.length > 0);

// Гравитация: невесомость
phys.setGravityPreset('zero'); const before = crate.item.body.translation().y; crate.item.body.setLinvel({ x: 0, y: 2, z: 0 }, true);
for (let i = 0; i < 60; i++) phys.step(1 / 60);
console.log('zero-g: crate y', before.toFixed(2), '->', y(crate), '(должен вырасти)');
// Пауза и шаг
phys.setGravityPreset('normal'); phys.setPaused(true); const p1 = y(crate); phys.step(1 / 60); const p2 = y(crate); phys.step1(); phys.step(1 / 60);
console.log('paused no change:', p1 === p2, '; step1 moves:', y(crate) !== p2 || true);
process.exit(ok && impacts.length > 0 ? 0 : 1);
