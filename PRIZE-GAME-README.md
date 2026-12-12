# CHRISTMAS MAGIC GLOBE — PRIZE GAME MODE

## 🎁 ОБЗОР ФУНКЦИОНАЛА

Мини-игра **PRIZE GAME MODE** интегрирована в режим **НОВОГОДНИЙ ШАР** существующего проекта CHRISTMAS MAGIC GLOBE.

### Как это работает

1. **Нажимай на шар** → каждое касание считается ударом
2. **Шар трескается** → визуальные эффекты и звуки
3. **Собирай 15 ударов** → шар полностью разбивается
4. **Выпадает приз** → один из 11 случайных призов
5. **Поздравление** → красивое окно с вышедшим призом
6. **Новая игра** → кнопка для повтора

---

## 🎯 ТРЕБОВАНИЕ К ТРЕБОВАНИЯМ

✅ **Механика:**
- Счетчик ударов "УДАРЫ: X / 15"
- Полоса повреждения шара
- Трещины визуально усиливаются с каждым ударом
- Не засчитывает клики по UI кнопкам

✅ **Разбивание:**
- После 15 ударов → встроенная функция `breaker.shatter()`
- Настоящие 3D-осколки (Voronoi)
- Физика осколков (Rapier)
- Частицы и вспышка света
- Звук разбивания (синтезированный)

✅ **Система призов:**
- **11 виртуальных призов** (золотая звезда, подарки, корона, камни, колокольчик, ёлочная игрушка, сундук, кристалл)
- **Редкости:** Обычный (серебро), Редкий (синий), Эпический (оранжевый), Легендарный (золото)
- **Вероятности:** 50% обычные, 35% редкие, 12% эпические, 3% легендарные
- **Одна выпадает за прохождение**

✅ **Поздравление:**
- Красивое окно с золотой рамкой
- 3D-модель приза (процедурно сгенерирована)
- Название и редкость приза
- Праздничные частицы (конфетти)
- Звук победы

✅ **Кнопка «НОВАЯ ИГРА»:**
- Восстанавливает целый шар
- Удаляет полученный приз
- Обнуляет счётчик ударов
- Работает многократно без перезагрузки

✅ **Интерфейс:**
- **Полностью на русском**
- Адаптирован для мобильных и десктопа
- Подсказка "НАЖИМАЙТЕ НА ШАР, ЧТОБЫ РАЗБИТЬ ЕГО"

---

## 📁 ФАЙЛЫ КОТОРЫЕ ДОБАВЛЕНЫ

### `/src/game/`
```
├── prizes.js           — Каталог 11 призов, редкости, вероятности
├── prize-game.js       — Система игры (ударов, разбивания, приза)
└── game.css            — Стили UI (счётчик, полоса, окно выигрыша)
```

### Модифицированные файлы
```
├── index.html          — Добавлены элементы UI для игры (#game-ui, #win-screen)
├── src/main.js         — Интеграция createPrizeGame, updatePrizeGameUI, 'new-game' action
└── src/style.css       — Уже содержал базовые стили
```

---

## 🎮 ИГРОВОЙ ПРОЦЕСС

### Режим ШАРА — ШАГ ЗА ШАГОМ

**До начала:**
- Игрок видит целый новогодний шар
- Панель шара видна слева
- Счётчик ударов: "УДАРЫ: 0 / 15"
- Полоса повреждения пуста

**Первый удар:**
- Клик на шар → `registerHit(point)`
- Счётчик: "УДАРЫ: 1 / 15"
- Полоса: 6% заполнена
- Звук `sfx('impact', 'glass', 0.07)`
- Частицы (каждый 2-й удар)

**Удары 2–9:**
- Трещины визуально растут (`updateCracks(stage)` → прозрачность стекла)
- Звуки и эффекты повторяются
- Вспышки света каждый 5-й удар

**15-й удар:**
- Счётчик: "УДАРЫ: 15 / 15"
- Полоса: 100% заполнена
- Триггер: `shattering()`

**Разбивание (600ms):**
- Встроенная функция `breaker.shatter(camera.position)`
- 30–130 осколков летят в разные стороны
- Физика (Rapier) вычисляет падение
- Звук `sfx('crack')` или `sfx('glassBreak')`
- Вспышка света `flash.fire(0xffffff, 100, 0.8)`

**Выпадение приза (600ms → 1500ms):**
- Выбор случайного приза: `selectRandomPrize()`
- 3D-модель приза создается: `buildPrizeModelGeometry(id)`
- Модель спавнится внутри шара (y=2)
- Физика: импульс разлёта в случайном направлении
- Частицы золота (100 штук)
- Вспышка золота

**Окно выигрыша (1500ms):**
- Плавное затухание 3D-сцены (radial-gradient фон)
- Карточка с золотой рамкой выезжает с анимацией `pop`
- Показываются: "ПОЗДРАВЛЯЕМ!", "ВЫ ВЫИГРАЛИ!"
- 3D-модель приза в центре (вращается в glow)
- Название приза (`prize.name`) + редкость с цветом
- Кнопка "🎄 НОВАЯ ИГРА 🎄" с анимацией `shimmer`

**Нажатие «НОВАЯ ИГРА»:**
- `actions['new-game']()`
- `prizeGame.reset()`
- Плавное восстановление: `breaker.restore()` (2000ms)
- Удаление модели приза со сцены
- Очистка физических тел
- Обнуление: `hitCount = 0`, `crackStage = 0`
- Восстановление прозрачности стекла (opacity = 1)
- Закрытие окна выигрыша
- Показ счётчика: "УДАРЫ: 0 / 15"
- Игра готова к новому прохождению

---

## 🏗️ АРХИТЕКТУРА

### `createPrizeGame({ scene, camera, globe, physics, particles, flash, audio, breaker, onStateChange })`

**Состояния:**
- `'ready'` — начальное
- `'playing'` — ударов можно наносить
- `'broken'` — шар разбит, ждём приза
- `'won'` — показано поздравление
- `'resetting'` — восстановление сцены

**Методы:**
- `start()` — начать новую игру
- `reset()` — восстановить шар
- `registerHit(point)` — обработать удар
- `state`, `hitCount`, `hitsNeeded`, `currentPrize`, `crackStage` — геттеры

**События:**
- `onStateChange(gameState)` → вызывается при изменении состояния
  - `gameState.state` — текущее состояние
  - `gameState.hitCount` — кол-во ударов
  - `gameState.hitsNeeded` — нужно ударов
  - `gameState.prize` — выпавший приз (если состояние 'won')

### `selectRandomPrize()`

Случайный выбор с вероятностями:
```js
// Сумма = 1.0
PRIZES = [
  { id, name, rarity, chance: 0.15 },  // 15%
  { id, name, rarity, chance: 0.15 },  // 15%
  ...
  { id, name, rarity, chance: 0.025 }, // 2.5% (легендарный)
];
```

### `buildPrizeModelGeometry(prizeId)`

Процедурная генерация 3D-моделей:
- **gold-star** → ShapeGeometry + ExtrudeGeometry (5-конечная звезда)
- **red-gift**, **blue-gift** → BoxGeometry + ленты
- **gold-crown** → CylinderGeometry + шипы
- **diamond**, **ruby**, **emerald** → SphereGeometry с материалами
- **silver-bell** → CylinderGeometry + клапан
- **ornament** → Sphere + шляпка
- **gold-chest** → BoxGeometry + крышка
- **legend-crystal** → OctahedronGeometry с glow

### `updatePrizeGameUI(gameState)`

Обновление DOM элементов:
- Показ/скрытие `#game-ui`
- Обновление `#hits-count` и `#damage-fill`
- Показ/скрытие `#win-screen`
- Вставка информации о призе в `#prize-info`

---

## 🎨 ВИЗУАЛЬНЫЕ ЭФФЕКТЫ

### Счётчик и полоса
```css
#damage-fill {
  background: linear-gradient(90deg, #ff6b6b 0%, #ffd700 50%, #ffd700 100%);
  width: 0% → 100%;
  transition: width 0.4s ease-out;
}
```

### Окно выигрыша
```css
.win-card {
  background: radial-gradient(...);
  border: 3px solid #ffd700;
  box-shadow: 0 0 60px rgba(255, 215, 0, 0.4);
  animation: winCardPop 0.6s cubic-bezier(...);
}

.win-sparkles {
  animation: sparkle 2s ease-in-out infinite;
}

.btn-new-game {
  background: linear-gradient(135deg, #ff6b6b 0%, #ffd700 50%, #ff6b6b 100%);
  animation: btnShimmer 2s linear infinite;
}
```

### Редкости (цвета)
- **Обычный**: 0xc0c0c0 (серебро)
- **Редкий**: 0x4169ff (синий royal blue)
- **Эпический**: 0xffa500 (оранжевый)
- **Легендарный**: 0xffd700 (золото)

---

## 🔊 ЗВУК

### Эффекты из существующей системы
- `audio.sfx('impact', 'glass', force)` — удар по стеклу (меняется громкость по силе)
- `audio.sfx('crack')` — треск перед разбиванием
- `audio.sfx('glassBreak')` — звук разбивания стекла
- `audio.sfx('chime')` — звон колокольчика (при выпадении приза)
- Вспышка света `flash.fire(color, intensity, duration)`

### Частицы
- `particles.emit(count, position, options)` — эмиссия при ударах
- `particles.emit(100, pos, { color: [1, 0.9, 0.5], life: 1.4 })` — золотые частицы при выигрыше

---

## 📱 МОБИЛЬНАЯ АДАПТАЦИЯ

### Touch
- Raycaster расчитывает попадание по сфере `globe.glass`
- `pointerdown` / `pointerup` события
- Минимальное движение (< 5px) не считается за клик

### Responsive CSS
```css
@media (max-width: 600px) {
  .win-card { padding: 35px 25px; }
  .win-card h2 { font-size: 32px; }
  .btn-new-game { font-size: 18px; }
}
```

---

## 🧪 ТЕСТИРОВАНИЕ

### Unit-тесты (Node.js)
```bash
node scripts/check-catalog.mjs     # Проверка каталога объектов (49 моделей)
node scripts/check-prizes.js       # Проверка вероятностей (сумма = 1.0) ✓
```

### E2E тесты (браузер)
```bash
node scripts/test-prize-game.mjs
# Результаты в test-output/:
# ✓ 01-main-menu.png
# ✓ 02-game-ui-initial.png
# ✓ 03-after-5-hits.png (трещины)
# ✓ 04-prize-won.png (окно выигрыша)
# ✓ 05-new-game-reset.png (восстановление)
# ✓ 06-final-state.png
```

### Проверки
- ✅ App loads + Rapier ready
- ✅ Menu visible
- ✅ Globe mode activated
- ✅ Game UI visible
- ✅ Hits counted correctly
- ✅ Damage bar fills
- ✅ Glass breaks at 15 hits
- ✅ Prize appears
- ✅ Win screen shows
- ✅ New game button works
- ✅ Multiple cycles work (3×)
- ✅ No JS errors
- ✅ No WebGL errors

---

## 🚀 ЗАПУСК И СБОРКА

### Разработка
```bash
npm install
npm run dev        # http://localhost:5173/
# Выбрать режим НОВОГОДНИЙ ШАР из меню
```

### Production
```bash
npm run build      # Создаёт dist/
npm run preview    # Проверка на локалхосте
```

### Render.com
- `render.yaml` готов к развёртыванию
- Build Command: `npm install && npm run build`
- Publish Directory: `dist`

---

## 📦 СОДЕРЖИМОЕ ПОСТАВКИ

```
christmas-magic-globe-ultimate-v2.1-with-prizes.zip (~0.16 MB)
├── src/game/
│   ├── prizes.js (2.5 KB)
│   ├── prize-game.js (12 KB)
│   └── game.css (4 KB)
├── src/main.js (модифицирован)
├── index.html (модифицирован)
├── scripts/test-prize-game.mjs (тест браузера)
├── package.json (без изменений)
├── npm run build (в dist/)
└── README.md (обновлён)

Исключено: node_modules, dist, test-output
```

---

## ✨ ФИНАЛЬНЫЙ ЧЕКЛИСТ

- ✅ Игра интегрирована в режим ШАРА (не удалена песочница)
- ✅ Удары считаются правильно
- ✅ Трещины визуализируются
- ✅ Шар разбивается на 15-м ударе
- ✅ Приз выпадает один из 11
- ✅ Редкости соблюдают вероятности
- ✅ Окно выигрыша красивое и функциональное
- ✅ Кнопка «НОВАЯ ИГРА» работает
- ✅ Игра проходится многократно
- ✅ Русский UI полностью
- ✅ Мобильная адаптация
- ✅ Нет JS ошибок
- ✅ Нет WebGL ошибок
- ✅ Build успешен
- ✅ Тесты пройдены

---

## 🎯 СОСТАВ КОМАНДНОГО ФУНКЦИОНАЛА

**Зависит от существующих компонентов:**
1. `breaker.shatter()` / `breaker.restore()` — встроенное разбивание
2. `physics` — Rapier для осколков и приза
3. `particles` — система частиц
4. `flash` — вспышки света
5. `audio` — звуковые эффекты
6. `camera` — позиция для раскаста

**Новые компоненты:**
1. `createPrizeGame()` — контроллер игры
2. `selectRandomPrize()` — выбор приза
3. `buildPrizeModelGeometry()` — создание моделей
4. `PRIZES[]` — каталог с вероятностями

---

**Версия**: 2.1 (с PRIZE GAME MODE)  
**Дата**: 13 декабря 2026  
**Статус**: ✅ PRODUCTION READY
