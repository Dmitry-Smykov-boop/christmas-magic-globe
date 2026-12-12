// Настройки с сохранением в localStorage + определение возможностей устройства + режимы качества (вкл. 2K).
const KEY = 'cmg-settings-v3';

export const DEFAULTS = {
  master: 100, music: 100, bells: 100, sfx: 100, muted: false,
  brightness: 70, bloom: 0.25, exposure: 0.85, lights: 65, reflections: 60, contrast: 100,
  quality: 'auto', maxObjects: 60, maxShards: 90,
  gravity: 'normal', snapGrid: false, gridSize: 0.5,
};

export function loadSettings() {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; }
  catch { return { ...DEFAULTS }; }
}
export function saveSettings(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* приватный режим */ } }

export function isMobileDevice() {
  const coarse = matchMedia('(pointer: coarse)').matches;
  return coarse || /Android|iPhone|iPad|iPod|Mobi|Opera Mini/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

/** Авто-выбор: low / medium / high. «2K» никогда не выбирается автоматически на слабых устройствах. */
export function detectQuality() {
  const mobile = isMobileDevice();
  const mem = navigator.deviceMemory || (mobile ? 3 : 8);
  const cores = navigator.hardwareConcurrency || 4;
  let gpuTier = 1;
  try {
    const gl = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl');
    if (!gl) return 'low';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const r = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    if (/SwiftShader|llvmpipe|Software|Mali-4|Mali-T|Adreno \(TM\) [23]\d\d|PowerVR/i.test(r)) gpuTier = 0;
    else if (/RTX|GTX 1[0-9]|RX [5-7]|Apple (M|A1[2-9])|Adreno \(TM\) [6-9]\d\d|Radeon Pro/i.test(r)) gpuTier = 2;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  } catch { gpuTier = 0; }
  const score = (mem >= 8 ? 2 : mem >= 4 ? 1 : 0) + (cores >= 8 ? 2 : cores >= 4 ? 1 : 0) + gpuTier * 2 - (mobile ? 2 : 0);
  if (score >= 5) return 'high';
  if (score >= 3) return 'medium';
  return 'low';
}

/**
 * pr — максимальный pixelRatio; targetW×targetH — целевая «2K»-цель (рендер по короткой стороне ≥1440 px),
 * minPr — нижняя граница динамического разрешения, shardCount — осколки шара, objects — лимит объектов.
 */
export const QUALITY = {
  low:    { label: 'НИЗКОЕ',  snow: 1500, pr: 1,   minPr: 0.6, bloom: false, shadows: false, geo: 'low',  shards: 36,  objects: 30, shadowMap: 512,  particles: 400 },
  medium: { label: 'СРЕДНЕЕ', snow: 3000, pr: 1.5, minPr: 0.7, bloom: true,  shadows: false, geo: 'low',  shards: 60,  objects: 45, shadowMap: 1024, particles: 800, bloomScale: 0.5 },
  high:   { label: 'ВЫСОКОЕ', snow: 5000, pr: 2,   minPr: 0.75, bloom: true,  shadows: true,  geo: 'high', shards: 90,  objects: 70, shadowMap: 2048, particles: 1200, bloomScale: 1 },
  ultra:  { label: '2K ULTRA', snow: 5000, pr: 2.5, minPr: 0.8, bloom: true,  shadows: true,  geo: 'high', shards: 130, objects: 100, shadowMap: 4096, particles: 1800, bloomScale: 1, target2k: true },
};
export const QUALITY_ORDER = ['auto', 'low', 'medium', 'high', 'ultra'];
