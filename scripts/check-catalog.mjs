// Проверка каталога в Node: каждая модель должна собираться, иметь меши, shapes и массу.
import { CATALOG } from '../src/sandbox/object-library.js';
let bad = 0;
for (const def of CATALOG) {
  try {
    const m = def.build();
    let meshes = 0, tris = 0;
    m.group.traverse(o => { if (o.isMesh) { meshes++; const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); } });
    const okShapes = Array.isArray(m.shapes) && m.shapes.length > 0;
    const okMass = m.mass > 0 && Array.isArray(m.size) && m.size.length === 3;
    const status = okShapes && okMass && meshes > 0 ? 'ok ' : 'BAD';
    if (status === 'BAD') bad++;
    console.log(status, def.id.padEnd(12), def.name.padEnd(28), 'meshes', String(meshes).padStart(3), 'tris', String(Math.round(tris)).padStart(6), 'mass', m.mass);
  } catch (e) { bad++; console.log('ERR', def.id, e.message); }
}
console.log('TOTAL', CATALOG.length, 'BAD', bad);
process.exit(bad ? 1 : 0);
