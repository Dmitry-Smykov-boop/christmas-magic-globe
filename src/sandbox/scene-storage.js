// Хранилище сцен: localStorage + экспорт/импорт JSON. Импорт проходит строгую валидацию (белый список полей и типов),
// никакой код из JSON не исполняется.
const KEY = 'cmg-scenes-v1';
const FORMAT = 'cmg-scene';
const VERSION = 1;
const MAX_OBJECTS = 400;

const num = (v, d = 0, lo = -1e4, hi = 1e4) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const vec = (a, n, d = 0) => Array.from({ length: n }, (_, i) => num(a?.[i], d));

/** Сериализация текущей сцены песочницы. */
export function serializeScene(objects, meta = {}) {
  return {
    format: FORMAT, version: VERSION, name: String(meta.name || 'Сцена').slice(0, 60), created: Date.now(),
    gravity: meta.gravity || 'normal',
    objects: objects.map(o => {
      const t = o.item.body.translation(), r = o.item.body.rotation();
      return {
        id: o.id, pos: [t.x, t.y, t.z], rot: [r.x, r.y, r.z, r.w], scale: o.scale, locked: !!o.locked,
        mass: o.props.mass, friction: o.props.friction, restitution: o.props.restitution,
      };
    }),
  };
}

/** Валидация и очистка импортируемых данных. Возвращает { ok, scene?, error? }. knownIds — допустимые id объектов каталога. */
export function validateScene(raw, knownIds) {
  let data = raw;
  if (typeof raw === 'string') { if (raw.length > 2_000_000) return { ok: false, error: 'Файл слишком большой' }; try { data = JSON.parse(raw); } catch { return { ok: false, error: 'Некорректный JSON' }; } }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return { ok: false, error: 'Неверный формат' };
  if (data.format !== FORMAT) return { ok: false, error: 'Это не файл сцены CHRISTMAS MAGIC GLOBE' };
  if (num(data.version, 0) > VERSION) return { ok: false, error: 'Файл создан в более новой версии' };
  if (!Array.isArray(data.objects)) return { ok: false, error: 'Нет списка объектов' };
  const gravities = ['weak', 'normal', 'strong', 'zero'];
  const objects = [];
  for (const o of data.objects.slice(0, MAX_OBJECTS)) {
    if (!o || typeof o !== 'object') continue;
    if (typeof o.id !== 'string' || !knownIds.has(o.id)) continue;     // неизвестные типы пропускаем
    let q = vec(o.rot, 4); const ql = Math.hypot(...q);
    q = ql < 1e-6 ? [0, 0, 0, 1] : q.map(v => v / ql);
    objects.push({
      id: o.id, pos: vec(o.pos, 3), rot: q, scale: num(o.scale, 1, 0.2, 6), locked: o.locked === true,
      mass: num(o.mass, 0, 0, 1e6), friction: num(o.friction, 0.7, 0, 5), restitution: num(o.restitution, 0.2, 0, 1.5),
    });
  }
  return { ok: true, scene: { name: String(data.name || 'Сцена').replace(/[<>]/g, '').slice(0, 60), gravity: gravities.includes(data.gravity) ? data.gravity : 'normal', objects, skipped: data.objects.length - objects.length } };
}

function readAll() { try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } }
function writeAll(a) { try { localStorage.setItem(KEY, JSON.stringify(a)); return true; } catch { return false; } }

export const sceneStorage = {
  list() { return readAll().map(({ name, created, objects }) => ({ name, created, count: objects?.length || 0 })); },
  save(scene) {
    const all = readAll(); const i = all.findIndex(s => s.name === scene.name);
    if (i >= 0) all[i] = scene; else all.push(scene);
    return writeAll(all);
  },
  load(name, knownIds) { const s = readAll().find(s => s.name === name); return s ? validateScene(s, knownIds) : { ok: false, error: 'Сцена не найдена' }; },
  remove(name) { writeAll(readAll().filter(s => s.name !== name)); },
  exportJson(scene) { return JSON.stringify(scene, null, 1); },
};
