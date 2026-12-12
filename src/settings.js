// Настройки с сохранением в localStorage + определение возможностей устройства.
const KEY = 'cmg-settings-v2';

export const DEFAULTS = {
  // sound (проценты 0..200)
  master: 100, music: 100, bells: 100, muted: false,
  // display
  brightness: 70, bloom: 0.25, exposure: 0.85, lights: 65, reflections: 60,
  // render
  quality: 'auto',
};

export function loadSettings() {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; }
  catch { return { ...DEFAULTS }; }
}
export function saveSettings(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* приватный режим */ }
}

export function isMobileDevice() {
  const coarse = matchMedia('(pointer: coarse)').matches;
  return coarse || /Android|iPhone|iPad|iPod|Mobi|Opera Mini/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

// Авто-определение LOW / MEDIUM / HIGH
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

// Параметры качества
export const QUALITY = {
  low:    { snow: 1500, pr: 1,   bloom: false, shadows: false, geo: 'low',  samples: 0 },
  medium: { snow: 3000, pr: 1.5, bloom: true,  shadows: false, geo: 'low',  samples: 0, bloomScale: 0.5 },
  high:   { snow: 5000, pr: 2,   bloom: true,  shadows: true,  geo: 'high', samples: 4, bloomScale: 1 },
};
