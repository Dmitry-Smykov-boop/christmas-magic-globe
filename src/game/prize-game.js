import * as THREE from 'three';
import { PRIZES, selectRandomPrize, getRarityColor, getRarityLabel } from './prizes.js';

// Мини-игра: разбивание шара нажатиями мышки/касаниями с выпадением приза.
// Состояния: ready → playing → broken → won → resetting

export function createPrizeGame({ scene, camera, globe, physics, particles, flash, audio, breaker, onStateChange }) {
  let state = 'ready';          // ready | playing | broken | won | resetting
  let hitCount = 0;
  const hitsNeeded = 15;
  let crackStage = 0;           // 0-4, визуальное повреждение
  let currentPrize = null;
  let prizeItem = null;
  let gameActive = true;
  const hits = [];
  
  const minClickDistance = 5;
  let pointerDown = { x: 0, y: 0, t: 0 };
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  function updateCracks(stage) {
    const glassMat = globe.glass.material;
    if (glassMat && stage > 0) {
      glassMat.opacity = Math.max(0.7, 1 - stage * 0.05);
      glassMat.needsUpdate = true;
    }
  }

  function registerHit(point) {
    if (!gameActive || state !== 'playing') return;
    hitCount++;
    crackStage = Math.min(4, Math.floor(hitCount / (hitsNeeded / 5)));
    updateCracks(crackStage);
    hits.push({ point, t: performance.now() });
    
    // Звук удара
    audio.sfx('impact', 'glass', Math.min(1, hitCount / hitsNeeded * 0.6));
    
    // Частицы каждый второй удар
    if (particles && hitCount % 2 === 0) {
      particles.emit(10, point, { speed: 3, spread: 1, color: [0.8, 0.9, 1], size: 1.2, life: 0.6, gravity: -4, dragK: 0.9 });
    }
    
    // Вспышка каждый 5-й удар
    if (hitCount % 5 === 0 && flash) {
      flash.fire(point, 0xaabbff, 20 + hitCount * 2, 0.3);
    }
    
    onStateChange?.({ hitCount, hitsNeeded, crackStage, state: 'playing' });
    
    // Проверка разбивания
    if (hitCount >= hitsNeeded && state === 'playing') {
      shattering();
    }
  }

  function shattering() {
    if (state !== 'playing') return;
    state = 'broken';
    gameActive = false;
    
    // Встроенное разбивание шара
    if (breaker && breaker.state === 'intact') {
      breaker.shatter(camera.position);
    }
    
    // Выпадение приза через 600ms
    setTimeout(() => spawnPrize(), 600);
  }

  function spawnPrize() {
    if (state !== 'broken') return;
    
    // Выбор случайного приза
    currentPrize = selectRandomPrize();
    
    // Создание 3D-модели
    const prizeModel = buildPrizeModelGeometry(currentPrize.id);
    if (!prizeModel) return;
    
    prizeModel.position.set(0, 1, 0);
    scene.add(prizeModel);
    
    // Добавление физики (если есть Rapier)
    if (physics) {
      prizeItem = physics.addBody({
        shapes: [{ type: 'ball', r: 0.5 }],
        position: new THREE.Vector3(0, 2, 0),
        mass: 50,
        friction: 0.6,
        restitution: 0.4,
      });
      
      // Импульс разлёта
      const dir = new THREE.Vector3(Math.random() - 0.5, 1, Math.random() - 0.5).normalize();
      prizeItem.body.setLinvel({ x: dir.x * 8, y: 6, z: dir.z * 8 }, true);
      prizeItem.body.setAngvel({ x: (Math.random() - 0.5) * 10, y: (Math.random() - 0.5) * 10, z: (Math.random() - 0.5) * 10 }, true);
      
      prizeModel.userData._physicsBody = prizeItem.body;
    } else {
      // Без физики — просто анимировать падение
      prizeModel.velocity = new THREE.Vector3(0, -2, 0);
    }
    
    // Эффекты
    if (particles) {
      particles.emit(100, new THREE.Vector3(0, 1, 0), { speed: 6, color: [1, 0.9, 0.5], size: 2, life: 1.4, gravity: -4, dragK: 1.2 });
    }
    if (flash) {
      flash.fire(new THREE.Vector3(0, 1, 0), 0xffdd00, 100, 0.8);
    }
    audio.sfx('chime');
    
    // Показ окна выигрыша
    setTimeout(() => showWinScreen(), 1500);
  }

  function showWinScreen() {
    state = 'won';
    onStateChange?.({ state: 'won', prize: currentPrize });
  }

  function resetGame() {
    if (state === 'resetting') return;
    state = 'resetting';
    gameActive = false;
    
    // Восстановление шара
    if (breaker && breaker.state === 'shattered') {
      breaker.restore();
    }
    
    // Удаление приза
    if (prizeItem?.model) {
      scene.remove(prizeItem.model);
      if (physics && prizeItem.body) {
        physics.removeItem(prizeItem.body);
      }
    }
    
    // Сброс состояния через 2 сек
    setTimeout(() => {
      hitCount = 0;
      crackStage = 0;
      hits.length = 0;
      currentPrize = null;
      prizeItem = null;
      state = 'playing';
      gameActive = true;
      updateCracks(0);
      
      // Восстановление полупрозрачности
      const glassMat = globe.glass.material;
      if (glassMat) {
        glassMat.opacity = 1;
        glassMat.needsUpdate = true;
      }
      
      onStateChange?.({ hitCount, hitsNeeded, crackStage, state: 'ready' });
    }, 2000);
  }

  function onPointerDown(e) {
    pointerDown = { x: e.clientX || e.touches?.[0]?.clientX || 0, y: e.clientY || e.touches?.[0]?.clientY || 0, t: performance.now() };
  }

  function onPointerUp(e) {
    const x = e.clientX || e.changedTouches?.[0]?.clientX || 0;
    const y = e.clientY || e.changedTouches?.[0]?.clientY || 0;
    const moved = Math.hypot(x - pointerDown.x, y - pointerDown.y);
    const time = performance.now() - pointerDown.t;
    
    if (moved > minClickDistance || time > 500) return;
    
    // Raycaster для попадания по шару
    const canvas = document.querySelector('#app canvas');
    if (!canvas) return;
    
    const rect = canvas.getBoundingClientRect();
    ndc.set(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    
    const hits = ray.intersectObject(globe.glass);
    if (hits.length > 0 && gameActive && state === 'playing') {
      registerHit(hits[0].point);
    }
  }

  // Привязка обработчиков
  const canvas = document.querySelector('#app canvas');
  if (canvas) {
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);
  }

  return {
    start() {
      hitCount = 0;
      crackStage = 0;
      hits.length = 0;
      state = 'playing';
      gameActive = true;
      onStateChange?.({ state: 'playing', hitCount: 0, hitsNeeded });
    },
    reset: resetGame,
    get state() { return state; },
    get hitCount() { return hitCount; },
    get hitsNeeded() { return hitsNeeded; },
    get currentPrize() { return currentPrize; },
    get crackStage() { return crackStage; },
    dispose() {
      const canvas = document.querySelector('#app canvas');
      if (canvas) {
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointerup', onPointerUp);
      }
    },
  };
}

function buildPrizeModelGeometry(prizeId) {
  const g = new THREE.Group();
  
  const addBox = (w, h, d, m, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    g.add(mesh);
  };

  const addSphere = (r, m, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 20), m);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    g.add(mesh);
  };

  const addCyl = (rt, rb, h, m, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 16), m);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    g.add(mesh);
  };

  const M = {
    gold: () => new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 1, roughness: 0.25 }),
    red: () => new THREE.MeshStandardMaterial({ color: 0xd01820, metalness: 0.3, roughness: 0.5 }),
    blue: () => new THREE.MeshStandardMaterial({ color: 0x1f4fa3, metalness: 0.3, roughness: 0.5 }),
    silver: () => new THREE.MeshStandardMaterial({ color: 0xc0c0c0, metalness: 0.9, roughness: 0.3 }),
    ruby: () => new THREE.MeshStandardMaterial({ color: 0xe0073e, metalness: 0.2, roughness: 0.1, emissive: 0x700020, emissiveIntensity: 0.3 }),
    emerald: () => new THREE.MeshStandardMaterial({ color: 0x50c878, metalness: 0.2, roughness: 0.1, emissive: 0x204030, emissiveIntensity: 0.2 }),
  };

  switch (prizeId) {
    case 'gold-star': {
      const sh = new THREE.Shape();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 0.3 : 0.75, a = (i / 10) * Math.PI * 2 + Math.PI / 2;
        i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      const gm = new THREE.ExtrudeGeometry(sh, { depth: 0.2, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 });
      gm.center();
      const m = new THREE.Mesh(gm, M.gold());
      m.castShadow = true;
      g.add(m);
      break;
    }
    case 'red-gift': {
      addBox(0.8, 0.8, 0.8, M.red());
      addBox(0.8, 0.12, 0.8, M.gold(), 0, 0.4, 0);
      addBox(0.12, 0.8, 0.8, M.gold(), 0, 0, 0);
      break;
    }
    case 'blue-gift': {
      addBox(0.8, 0.8, 0.8, M.blue());
      addBox(0.8, 0.12, 0.8, M.silver(), 0, 0.4, 0);
      addBox(0.12, 0.8, 0.8, M.silver(), 0, 0, 0);
      break;
    }
    case 'gold-crown': {
      addCyl(0.5, 0.5, 0.3, M.gold());
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        addCyl(0.08, 0.08, 0.6, M.gold(), Math.cos(a) * 0.3, 0.45, Math.sin(a) * 0.3);
      }
      break;
    }
    case 'diamond': {
      addSphere(0.5, new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.1, roughness: 0.05, emissive: 0x88aaff, emissiveIntensity: 0.2 }));
      break;
    }
    case 'ruby': {
      addSphere(0.5, M.ruby());
      break;
    }
    case 'emerald': {
      addSphere(0.5, M.emerald());
      break;
    }
    case 'silver-bell': {
      addCyl(0.3, 0.3, 0.4, M.silver());
      addCyl(0.08, 0.08, 0.6, M.gold(), 0, 0.3, 0);
      break;
    }
    case 'ornament': {
      addSphere(0.4, M.red());
      addCyl(0.08, 0.08, 0.3, M.gold(), 0, 0.4, 0);
      break;
    }
    case 'gold-chest': {
      addBox(1, 0.7, 0.8, M.gold());
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 16, 1, false, 0, Math.PI), M.gold());
      lid.rotation.z = Math.PI / 2;
      lid.position.set(0, 0.35, 0);
      lid.castShadow = true;
      g.add(lid);
      break;
    }
    case 'legend-crystal': {
      const cm = new THREE.MeshStandardMaterial({ color: 0x6fd3ff, emissive: 0x6fd3ff, emissiveIntensity: 0.4, metalness: 0.1, roughness: 0.05 });
      const main = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), cm);
      main.scale.set(0.8, 1.9, 0.8);
      main.castShadow = true;
      g.add(main);
      break;
    }
    default: addSphere(0.5, M.gold());
  }

  return g;
}
