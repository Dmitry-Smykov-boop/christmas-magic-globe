// Система случайных призов для мини-игры разбивания шара.
// Каждый приз: название, редкость, вероятность.

export const RARITY = {
  common: 'Обычный',
  rare: 'Редкий',
  epic: 'Эпический',
  legendary: 'Легендарный',
};

export const RARITY_COLORS = {
  common: 0xc0c0c0,
  rare: 0x4169ff,
  epic: 0xffa500,
  legendary: 0xffd700,
};

export const PRIZES = [
  { id: 'gold-star', name: 'Золотая звезда', rarity: 'common', chance: 0.15 },
  { id: 'red-gift', name: 'Красный подарок', rarity: 'common', chance: 0.15 },
  { id: 'blue-gift', name: 'Синий подарок', rarity: 'common', chance: 0.15 },
  { id: 'gold-crown', name: 'Золотая корона', rarity: 'rare', chance: 0.12 },
  { id: 'diamond', name: 'Алмаз', rarity: 'rare', chance: 0.12 },
  { id: 'ruby', name: 'Рубин', rarity: 'rare', chance: 0.11 },
  { id: 'emerald', name: 'Изумруд', rarity: 'rare', chance: 0.10 },
  { id: 'silver-bell', name: 'Серебряный колокольчик', rarity: 'epic', chance: 0.08 },
  { id: 'ornament', name: 'Ёлочная игрушка', rarity: 'epic', chance: 0.04 },
  { id: 'gold-chest', name: 'Золотой сундук', rarity: 'legendary', chance: 0.025 },
  { id: 'legend-crystal', name: 'Легендарный кристалл', rarity: 'legendary', chance: 0.025 },
];

// Сумма вероятностей должна быть ~1.0
const totalChance = PRIZES.reduce((s, p) => s + p.chance, 0);
if (Math.abs(totalChance - 1.0) > 0.001) {
  console.warn(`Prize chances total: ${totalChance}, should be 1.0`);
}

export function selectRandomPrize() {
  let rand = Math.random();
  for (const prize of PRIZES) {
    rand -= prize.chance;
    if (rand <= 0) return prize;
  }
  return PRIZES[0]; // fallback
}

export function getRarityColor(rarity) {
  return RARITY_COLORS[rarity] || 0xffffff;
}

export function getRarityLabel(rarity) {
  return RARITY[rarity] || 'Неизвестно';
}
