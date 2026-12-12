import * as V from '../objects/vehicles.js';
import * as C from '../objects/containers.js';

// Каталог: id → { name, cat, build }. build() возвращает { group, shapes, mass, size, ... }.
export const CATEGORIES = [
  { id: 'transport', name: 'Транспорт' },
  { id: 'containers', name: 'Контейнеры' },
  { id: 'build', name: 'Строительство' },
  { id: 'nature', name: 'Природа' },
  { id: 'furniture', name: 'Мебель' },
  { id: 'decor', name: 'Декорации' },
  { id: 'shapes', name: 'Фигуры' },
  { id: 'xmas', name: 'Новогодние' },
];

export const CATALOG = [
  // Транспорт
  { id: 'tank', name: 'Танк', cat: 'transport', build: V.buildTank },
  { id: 'truck', name: 'Грузовик', cat: 'transport', build: () => V.buildTruck(false) },
  { id: 'army-truck', name: 'Военный грузовик', cat: 'transport', build: () => V.buildTruck(true) },
  { id: 'sedan', name: 'Легковой автомобиль', cat: 'transport', build: V.buildSedan },
  { id: 'sports', name: 'Спортивный автомобиль', cat: 'transport', build: V.buildSportsCar },
  { id: 'suv', name: 'Внедорожник', cat: 'transport', build: V.buildSUV },
  { id: 'bus', name: 'Автобус', cat: 'transport', build: V.buildBus },
  { id: 'moto', name: 'Мотоцикл', cat: 'transport', build: V.buildMotorcycle },
  { id: 'plane', name: 'Самолёт', cat: 'transport', build: V.buildPlane },
  { id: 'heli', name: 'Вертолёт', cat: 'transport', build: V.buildHelicopter },
  // Контейнеры и грузы
  { id: 'cont-red', name: 'Красный морской контейнер', cat: 'containers', build: C.buildContainerRed },
  { id: 'cont-blue', name: 'Синий морской контейнер', cat: 'containers', build: C.buildContainerBlue },
  { id: 'cont-green', name: 'Зелёный морской контейнер', cat: 'containers', build: C.buildContainerGreen },
  { id: 'cont-big', name: 'Большой грузовой контейнер', cat: 'containers', build: C.buildContainerBig },
  { id: 'crate-metal', name: 'Металлический ящик', cat: 'containers', build: C.buildMetalCrate },
  { id: 'crate-wood', name: 'Деревянный ящик', cat: 'containers', build: C.buildWoodCrate },
  { id: 'pallet', name: 'Паллета с грузом', cat: 'containers', build: C.buildPallet },
  { id: 'gift', name: 'Подарочная коробка', cat: 'containers', build: () => C.buildGiftBox() },
  { id: 'gift-blue', name: 'Подарок синий', cat: 'containers', build: () => C.buildGiftBox(0x1c5fd0, 0xe8eef8) },
  { id: 'gift-chest', name: 'Сундук с подарками', cat: 'containers', build: C.buildGiftChest },
  // Строительство
  { id: 'concrete', name: 'Бетонный блок', cat: 'build', build: C.buildConcreteBlock },
  { id: 'wall', name: 'Кирпичная стена', cat: 'build', build: C.buildBrickWall },
  { id: 'pillar', name: 'Колонна', cat: 'build', build: C.buildPillar },
  { id: 'plank', name: 'Доска', cat: 'build', build: C.buildPlank },
  { id: 'house', name: 'Домик', cat: 'build', build: C.buildRoofHouseBlock },
  // Природа
  { id: 'rock1', name: 'Камень', cat: 'nature', build: () => C.buildRock(1) },
  { id: 'rock2', name: 'Валун', cat: 'nature', build: () => { const r = C.buildRock(7); r.group.scale.setScalar(1.6); r.shapes[0].r *= 1.6; r.mass *= 3; r.size = r.size.map(v => v * 1.6); return r; } },
  { id: 'tree', name: 'Дерево', cat: 'nature', build: C.buildTree },
  { id: 'huge-tree', name: 'Огромная ёлка', cat: 'nature', build: C.buildHugeTree },
  { id: 'snowman', name: 'Снеговик', cat: 'nature', build: C.buildSnowman },
  { id: 'crystal', name: 'Кристалл', cat: 'nature', build: () => C.buildCrystal() },
  { id: 'crystal-pink', name: 'Розовый кристалл', cat: 'nature', build: () => C.buildCrystal(0xff6bd6) },
  // Мебель
  { id: 'chair', name: 'Стул', cat: 'furniture', build: C.buildChair },
  { id: 'table', name: 'Стол', cat: 'furniture', build: C.buildTable },
  { id: 'sofa', name: 'Диван', cat: 'furniture', build: C.buildSofa },
  { id: 'wardrobe', name: 'Шкаф', cat: 'furniture', build: C.buildWardrobe },
  // Декорации
  { id: 'barrel', name: 'Бочка', cat: 'decor', build: () => C.buildBarrel() },
  { id: 'barrel-blue', name: 'Синяя бочка', cat: 'decor', build: () => C.buildBarrel(0x2457a8) },
  { id: 'snowglobe', name: 'Снежный шар', cat: 'decor', build: C.buildSnowGlobeSmall },
  // Фигуры
  { id: 'cube', name: 'Куб', cat: 'shapes', build: C.buildCube },
  { id: 'sphere', name: 'Шар', cat: 'shapes', build: C.buildSphereShape },
  { id: 'cylinder', name: 'Цилиндр', cat: 'shapes', build: C.buildCylinderShape },
  { id: 'cone', name: 'Конус', cat: 'shapes', build: C.buildConeShape },
  { id: 'prism', name: 'Призма', cat: 'shapes', build: C.buildPrismShape },
  // Новогодние
  { id: 'ornament', name: 'Большая ёлочная игрушка', cat: 'xmas', build: () => C.buildOrnamentBig() },
  { id: 'ornament-gold', name: 'Золотой шар-игрушка', cat: 'xmas', build: () => C.buildOrnamentBig(0xe0ae48) },
  { id: 'star', name: 'Золотая звезда', cat: 'xmas', build: C.buildStar },
  { id: 'xgift', name: 'Новогодний подарок', cat: 'xmas', build: () => C.buildGiftBox(0x2aa05a, 0xc4182a) },
];

export const byId = Object.fromEntries(CATALOG.map(o => [o.id, o]));
export const search = (q, cat) => CATALOG.filter(o => (!cat || o.cat === cat) && (!q || o.name.toLowerCase().includes(q.toLowerCase())));

// Подсчёт полуразмера для позиционирования «чтобы стоял на земле»
export function halfHeight(def) { return (def.size?.[1] ?? 1) / 2; }
