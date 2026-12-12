# Christmas Magic Globe

Интерактивный 3D-шар (Three.js + Vite) с PWA-поддержкой: стеклянная сфера (MeshPhysicalMaterial, transmission), внутри — ёлка с игрушками и гирляндами, объект «Мегала», подарки, сугробы, мини-ёлочки и снегопад на `THREE.Points`.

## Запуск

```
npm install
npm run dev        # http://localhost:5173 (также доступен по IP в локальной сети для теста на телефоне)
npm run build      # production-сборка в dist/
npm run preview    # просмотр dist/ на http://localhost:4173
```

## Управление
- **Мышь:** вращение 360°, колесо — масштаб, двойной клик — сброс ракурса.
- **Телефон:** один палец — вращение, два пальца — масштаб (щипок), страница не прокручивается.
- **Кнопки:** SNOW, LIGHTS, AUTO ROTATE, RESET VIEW, ZOOM, FULLSCREEN (клавиша F), SOUND, DISPLAY, QUALITY, INSTALL.
- **Ползунки:** количество снега, скорость снега, яркость гирлянд.
- На телефоне панель сворачивается кнопкой ☰, чтобы не закрывать шар.

## SOUND SETTINGS
Master / Music / Bells — каждая 0–200 %, кнопки MUTE и PLAY/PAUSE. Значения сохраняются в `localStorage`.
Web Audio: отдельные `GainNode` для музыки и колокольчиков → общий master `GainNode` → мягкий клиппер (WaveShaper) → `DynamicsCompressor` (лимитер). Громкость меняется плавно (`setTargetAtTime`).
Звук запускается только после нажатия PLAY. **200 % — усиление внутри приложения**, а не гарантированное удвоение физической громкости; системную громкость телефона браузер обойти не может.

## DISPLAY SETTINGS
Brightness 30–100 % (по умолчанию 70 %), Bloom (0.25), Exposure (0.85), Light glow (65 %), Glass reflections (60 %), RESET SETTINGS. Регулируется яркость **изображения приложения**; яркость экрана устройства браузер менять не может.

## Качество (авто-определение)
| Режим | Снежинок | Pixel ratio | Bloom | Тени |
|---|---|---|---|---|
| LOW | 1500 | 1 | нет | нет |
| MEDIUM | 3000 | ≤1.5 | половинное разрешение | нет |
| HIGH | 5000 | ≤2 | полный | да |

Кнопка QUALITY переключает AUTO → LOW → MEDIUM → HIGH. AUTO учитывает тип устройства, память, ядра CPU и GPU (по `WEBGL_debug_renderer_info`).

## PWA
`public/manifest.webmanifest`, иконки в `public/icons/` (192, 512, maskable, 180 для iOS), `public/sw.js` (офлайн-кэш). Режим `fullscreen` после установки.
- **Android/Chrome/Opera:** кнопка INSTALL или меню браузера → «Установить приложение».
- **iPhone/Safari:** «Поделиться» → «На экран Домой».
Иконки можно пересоздать: `npm run icons` (Windows PowerShell).

## Публикация на Render.com (Static Site)
Способ 1 — Blueprint:
1. Загрузите проект в репозиторий GitHub/GitLab (`node_modules` и `dist` исключены через `.gitignore`).
2. Render → **New → Blueprint** → выберите репозиторий; `render.yaml` подхватится автоматически.

Способ 2 — вручную:
1. Render → **New → Static Site** → выберите репозиторий.
2. **Build Command:** `npm install && npm run build`
3. **Publish Directory:** `dist`
4. Нажмите **Create Static Site**.

HTTPS выдаётся Render автоматически (нужен для service worker и PWA). Пути в сборке относительные (`base: './'`), `localhost` в production-коде не используется. Google Fonts подгружаются по HTTPS; если шрифт недоступен, используется запасной.

## Структура
```
index.html, vite.config.js, render.yaml, package.json
public/  manifest.webmanifest, sw.js, icons/
src/     main, scene, globe, christmas-tree, megala, snow, controls, lighting, effects, audio, settings, style.css
scripts/ make-icons.ps1 (иконки), e2e-test.mjs (автотест в Edge/Chrome)
```
