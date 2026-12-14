import * as THREE from '../vendor/three.module.js';
import { World, createAtlas, BIOME_NAMES } from './world.js';
import { Player } from './player.js';
import { isSolid, BLOCKS, BLOCK_COLORS, AIR, breakTime, TOOL_MAX, usesTool, PICKAXE, SWORD, AXE, MEAT_RAW, MEAT_COOKED, FURNACE } from './blocks.js';

// ----- Vérification WebGL (message clair si non supporté) -----
(function checkWebGL() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl') || c.getContext('experimental-webgl');
    if (!gl) throw new Error('no webgl');
  } catch (e) {
    const ov = document.getElementById('overlay');
    if (ov) ov.innerHTML = '<div class="panel"><h1>WebGL indisponible</h1><p>Ce navigateur ne semble pas prendre en charge WebGL, requis pour le jeu 3D.</p></div>';
    throw new Error('WebGL indisponible');
  }
})();

// ============================================================ Renderer / scène
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const sky = new THREE.Color(0x88bbff);
scene.background = sky;
scene.fog = new THREE.Fog(sky, 45, 90);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);

const hemi = new THREE.HemisphereLight(0xffffff, 0x556633, 0.9);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 0.85);
sun.position.set(40, 80, 20);
scene.add(sun);

// ============================================================ Monde
const atlas = createAtlas();
const world = new World();
world.scene = scene;
world.buildMaterials(atlas);
const player = new Player(camera, world);
player.updateCamera();

// ============================================================ Surbrillance + ombre projetée
const edges = new THREE.LineSegments(
  new THREE.EdgesGeometry(new THREE.BoxGeometry(1.002, 1.002, 1.002)),
  new THREE.LineBasicMaterial({ color: 0x000000 })
);
edges.visible = false;
scene.add(edges);

const blob = new THREE.Mesh(
  new THREE.CircleGeometry(0.5, 16),
  new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false })
);
blob.rotation.x = -Math.PI / 2;
scene.add(blob);

// ============================================================ Sons (WebAudio)
const Sound = (function () {
  let ctx = null, master = null;
  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.5;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5500;
      master.connect(lp); lp.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function env(g, t, attack, dur, vol) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  function tone(freq, dur, type, vol, glideTo) {
    const c = ensure(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, c.currentTime);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, c.currentTime + dur);
    o.connect(g); g.connect(master);
    env(g, c.currentTime, 0.005, dur, vol);
    o.start(c.currentTime); o.stop(c.currentTime + dur + 0.02);
  }
  function noiseBurst(dur, vol, filterFreq, sweepTo) {
    const c = ensure(); if (!c) return;
    const n = (c.sampleRate * dur) | 0;
    const buf = c.createBuffer(1, n, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = c.createBufferSource(); s.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'lowpass';
    f.frequency.setValueAtTime(filterFreq, c.currentTime);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, c.currentTime + dur);
    const g = c.createGain();
    s.connect(f); f.connect(g); g.connect(master);
    env(g, c.currentTime, 0.004, dur, vol);
    s.start();
  }
  return {
    init() { ensure(); },
    break() { noiseBurst(0.16, 0.32, 2400, 500); tone(150, 0.12, 'triangle', 0.16, 80); },
    place() { tone(200, 0.13, 'triangle', 0.24, 120); noiseBurst(0.045, 0.10, 1600); },
    step() { noiseBurst(0.05, 0.10, 320); },
    craft() { tone(523, 0.12, 'triangle', 0.18); setTimeout(() => tone(784, 0.15, 'triangle', 0.18), 90); },
    thunder() { noiseBurst(0.9, 0.32, 600, 80); },
    boom() { noiseBurst(0.9, 0.5, 500, 60); tone(60, 0.5, 'sine', 0.4, 30); },
    hurt() { tone(200, 0.18, 'sawtooth', 0.28, 90); },
    swing() { noiseBurst(0.07, 0.16, 2600, 700); },
    hiss() { noiseBurst(0.35, 0.12, 5000, 9000); },
    groan() { tone(85, 0.5, 'sawtooth', 0.1, 60); },
  };
})();

// ============================================================ Inventaire + hotbar + craft
const HOTBAR = [1, 3, 2, 5, 8, 10, 11, 4, 9, 6, 15, 16, 17, 18, FURNACE, 13];
let selectedIndex = 0;
const inventory = new Map();
for (const id of HOTBAR) inventory.set(id, id === FURNACE ? 0 : 64);

const RECIPES = [
  { in: [[5, 1]], out: [[8, 4]], label: '1 Bois → 4 Planches' },
  { in: [[4, 4]], out: [[9, 1]], label: '4 Sable → 1 Verre' },
  { in: [[3, 4]], out: [[10, 4]], label: '4 Pierre → 4 Brique' },
  { in: [[1, 2]], out: [[16, 1]], label: '2 Herbe → 1 Laine' },
  { in: [[5, 1]], out: [[24, 4]], label: '1 Bois → 4 Bâtons' },
  { in: [[3, 2], [24, 2]], out: [[21, 1]], label: '3 Pierre + 2 Bâtons → Pioche ⛏' },
  { in: [[3, 2], [24, 2]], out: [[23, 1]], label: '3 Pierre + 2 Bâtons → Hache 🪓' },
  { in: [[3, 2], [24, 1]], out: [[22, 1]], label: '2 Pierre + 1 Bâton → Épée ⚔' },
  { in: [[3, 4]], out: [[27, 1]], label: '4 Pierre → 1 Four' },
  { in: [[25, 1]], out: [[26, 1]], label: '1 Viande crue → 1 Viande cuite 🔥', station: 'four' },
];

const hotbarEl = document.getElementById('hotbar');
HOTBAR.forEach((id, i) => {
  const d = document.createElement('div');
  d.className = 'slot' + (i === 0 ? ' selected' : '');
  d.style.background = BLOCK_COLORS[id];
  d.innerHTML = `<span class="num">${i < 9 ? i + 1 : 0}</span><span class="count"></span>`;
  d.title = BLOCKS[id].name;
  hotbarEl.appendChild(d);
});
function updateHotbar() {
  [...hotbarEl.children].forEach((el, i) => {
    el.classList.toggle('selected', i === selectedIndex);
    const c = el.querySelector('.count');
    if (c) c.textContent = inventory.get(HOTBAR[i]) || 0;
  });
  const fe = document.getElementById('food');
  if (fe) fe.textContent = '🍗 ' + ((inventory.get(MEAT_RAW) || 0) + (inventory.get(MEAT_COOKED) || 0));
  const te = document.getElementById('tools');
  if (te) {
    const parts = [];
    if (inventory.get(PICKAXE)) parts.push('⛏ ' + inventory.get(PICKAXE));
    if (inventory.get(SWORD)) parts.push('⚔ ' + inventory.get(SWORD));
    if (inventory.get(AXE)) parts.push('🪓 ' + inventory.get(AXE));
    te.textContent = parts.join(' · ');
  }
}
updateHotbar();

const craftEl = document.getElementById('craft');
RECIPES.forEach((r, idx) => {
  const b = document.createElement('button');
  b.className = 'recipe';
  b.textContent = r.label;
  b.addEventListener('click', () => doCraft(idx));
  craftEl.querySelector('.recipes').appendChild(b);
});
// Vrai si un four est posé à proximité du joueur (pour la cuisson).
function nearFurnace() {
  const px = Math.floor(player.pos.x), py = Math.floor(player.pos.y), pz = Math.floor(player.pos.z);
  for (let dx = -5; dx <= 5; dx++) for (let dy = -3; dy <= 3; dy++) for (let dz = -5; dz <= 5; dz++) {
    if (world.get(px + dx, py + dy, pz + dz) === FURNACE) return true;
  }
  return false;
}
function canCraft(r) {
  if (r.station === 'four' && !nearFurnace()) return false;
  return r.in.every(([id, n]) => (inventory.get(id) || 0) >= n);
}
function updateCraft() {
  [...craftEl.querySelectorAll('.recipe')].forEach((b, idx) => {
    b.classList.toggle('disabled', !canCraft(RECIPES[idx]));
  });
}
function doCraft(idx) {
  const r = RECIPES[idx];
  if (!canCraft(r)) return;
  r.in.forEach(([id, n]) => inventory.set(id, (inventory.get(id) || 0) - n));
  r.out.forEach(([id, n]) => {
    if (TOOL_MAX[id]) inventory.set(id, TOOL_MAX[id]); // outil neuf = durabilité max
    else inventory.set(id, (inventory.get(id) || 0) + n);
  });
  updateHotbar(); updateCraft(); Sound.craft();
}

// ============================================================ Particules
const particleGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
const particleMats = {};
function particleMat(id) {
  if (!particleMats[id]) particleMats[id] = new THREE.MeshLambertMaterial({ color: new THREE.Color(BLOCK_COLORS[id] || '#888') });
  return particleMats[id];
}
const particles = [];
function spawnParticles(x, y, z, id) {
  if (particles.length > 200) return;
  for (let i = 0; i < 8; i++) {
    const m = new THREE.Mesh(particleGeo, particleMat(id));
    m.position.set(x + 0.5 + (Math.random() - 0.5) * 0.6, y + 0.5 + (Math.random() - 0.5) * 0.6, z + 0.5 + (Math.random() - 0.5) * 0.6);
    scene.add(m);
    particles.push({ mesh: m, vel: new THREE.Vector3((Math.random() - 0.5) * 3, Math.random() * 3 + 1, (Math.random() - 0.5) * 3), life: 0.5 });
  }
}
function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt; p.vel.y -= 12 * dt;
    p.mesh.position.addScaledVector(p.vel, dt);
    const s = Math.max(0.01, p.life * 2); p.mesh.scale.set(s, s, s);
    if (p.life <= 0) { scene.remove(p.mesh); particles.splice(i, 1); }
  }
}

// ============================================================ Jour / nuit
const DAY_LENGTH = 120;
let dayTime = 0.08;
const cDay = new THREE.Color(0x88bbff), cNight = new THREE.Color(0x0a0e1a), cDusk = new THREE.Color(0xff8a4c);
const tmpC = new THREE.Color();
let lightFlash = 0;
function updateLighting() {
  const ang = dayTime * Math.PI * 2;
  const sy = Math.sin(ang);
  const day = Math.max(0, sy);
  tmpC.copy(cNight).lerp(cDusk, Math.max(0, 1 - Math.abs(sy) * 3));
  if (sy > 0) tmpC.lerp(cDay, Math.min(1, sy * 1.6));
  scene.background.copy(tmpC);
  scene.fog.color.copy(tmpC);
  sun.intensity = 0.12 + day * 0.85;
  sun.position.set(Math.cos(ang) * 60, sy * 80 + 10, 20);
  hemi.intensity = 0.22 + day * 0.7;
  if (lightFlash > 0) { sun.intensity += lightFlash * 2.5; hemi.intensity += lightFlash; lightFlash = Math.max(0, lightFlash - 0.016 * 3); }
}

// ============================================================ Nuages
const cloudGroup = new THREE.Group();
(function initClouds() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 32;
  const x = c.getContext('2d');
  for (let i = 0; i < 60; i++) {
    const px = Math.random() * 64, py = 8 + Math.random() * 16, r = 6 + Math.random() * 10;
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.85, depthWrite: false, fog: false });
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(28, 16), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set((Math.random() - 0.5) * 180, 78 + Math.random() * 8, (Math.random() - 0.5) * 180);
    cloudGroup.add(m);
  }
  scene.add(cloudGroup);
})();
function updateClouds(dt) {
  cloudGroup.position.set(player.pos.x, 0, player.pos.z);
  cloudGroup.children.forEach(c => { c.position.x += dt * 0.6; if (c.position.x > 95) c.position.x = -95; });
}

// ============================================================ Météo
let weather = 'clear';
const WEATHER_N = 1800;
let weatherPoints, weatherGeo, weatherPos;
(function initWeather() {
  weatherGeo = new THREE.BufferGeometry();
  weatherPos = new Float32Array(WEATHER_N * 3);
  for (let i = 0; i < WEATHER_N; i++) {
    weatherPos[i * 3] = (Math.random() - 0.5) * 50;
    weatherPos[i * 3 + 1] = (Math.random() - 0.5) * 40;
    weatherPos[i * 3 + 2] = (Math.random() - 0.5) * 50;
  }
  weatherGeo.setAttribute('position', new THREE.BufferAttribute(weatherPos, 3));
  const mat = new THREE.PointsMaterial({ color: 0xaaccff, size: 0.12, transparent: true, opacity: 0.7, depthWrite: false });
  weatherPoints = new THREE.Points(weatherGeo, mat);
  weatherPoints.visible = false;
  scene.add(weatherPoints);
})();
function setWeather(w) {
  weather = w;
  if (w === 'clear') { weatherPoints.visible = false; return; }
  weatherPoints.visible = true;
  const snow = w === 'snow';
  weatherPoints.material.color.set(snow ? 0xffffff : 0x99bbff);
  weatherPoints.material.size = snow ? 0.18 : 0.1;
}
function updateWeather(dt) {
  if (weather === 'clear') return;
  const snow = weather === 'snow';
  const fall = snow ? 6 : 26, drift = snow ? 1.2 : 3;
  weatherPoints.position.set(player.pos.x, player.pos.y, player.pos.z);
  for (let i = 0; i < WEATHER_N; i++) {
    weatherPos[i * 3 + 1] -= fall * dt;
    weatherPos[i * 3] += drift * dt * 0.3;
    if (weatherPos[i * 3 + 1] < -20) {
      weatherPos[i * 3 + 1] = 20;
      weatherPos[i * 3] = (Math.random() - 0.5) * 50;
      weatherPos[i * 3 + 2] = (Math.random() - 0.5) * 50;
    }
  }
  weatherGeo.attributes.position.needsUpdate = true;
  if (Math.random() < dt * 0.03) { lightFlash = 1.2; Sound.thunder(); }
}

// ============================================================ Animaux (mobs)
const MOB_DEFS = [
  { type: 'chicken', color: 0xf5f5f5, w: 0.4, h: 0.5, speed: 2.4, drop: 1, hp: 2 },
  { type: 'sheep', color: 0xeeeeee, w: 0.6, h: 0.8, speed: 1.6, drop: 2, hp: 2 },
  { type: 'cow', color: 0x7a4a25, w: 0.7, h: 1.0, speed: 1.8, drop: 3, hp: 4 },
];
const ZOMBIE_DEF = { type: 'zombie', color: 0x4d8a2f, w: 0.6, h: 1.9, speed: 1.9, drop: 1, hp: 10, damage: 3, hostile: true };
const mobs = [];
function makeMobMesh(def) {
  const g = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color: def.color });
  const body = new THREE.Mesh(new THREE.BoxGeometry(def.w, def.h * 0.6, def.w * 0.8), mat);
  body.position.y = def.h * 0.3;
  const head = new THREE.Mesh(new THREE.BoxGeometry(def.w * 0.6, def.h * 0.4, def.w * 0.6), mat);
  head.position.y = def.h * 0.75;
  const mb = new THREE.Mesh(new THREE.CircleGeometry(Math.max(def.w, 0.5), 16),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false }));
  mb.rotation.x = -Math.PI / 2; mb.position.y = 0.02;
  g.add(body); g.add(head); g.add(mb);
  return g;
}
function spawnMobNear(pos) {
  const a = Math.random() * Math.PI * 2, d = 8 + Math.random() * 18;
  const x = Math.floor(pos.x + Math.cos(a) * d), z = Math.floor(pos.z + Math.sin(a) * d);
  const gy = world.groundHeight(x, z);
  // Pas dans l'eau, ni sur les arbres
  if (gy < 1 || world.get(x, gy, z) === 6 || world.get(x, gy + 1, z) !== AIR) return;
  const def = MOB_DEFS[Math.floor(Math.random() * MOB_DEFS.length)];
  const m = { def, pos: new THREE.Vector3(x + 0.5, gy + 1.001, z + 0.5), yaw: Math.random() * 6, dirT: 0, hp: def.hp, hitT: 0, hostile: false, mesh: makeMobMesh(def) };
  scene.add(m.mesh); mobs.push(m);
}
function spawnZombieNear() {
  const a = Math.random() * Math.PI * 2, d = 16 + Math.random() * 14;
  const x = Math.floor(player.pos.x + Math.cos(a) * d), z = Math.floor(player.pos.z + Math.sin(a) * d);
  const gy = world.groundHeight(x, z);
  if (gy < 1 || world.get(x, gy, z) === 6 || world.get(x, gy + 1, z) !== AIR) return;
  const def = ZOMBIE_DEF;
  const m = { def, pos: new THREE.Vector3(x + 0.5, gy + 1.001, z + 0.5), yaw: 0, dirT: 0, hp: def.hp, hitT: 0, atkT: 0, hostile: true, mesh: makeMobMesh(def) };
  scene.add(m.mesh); mobs.push(m);
  Sound.groan();
}
// Déplacement d'un zombie : poursuit le joueur, grimpe aux marchepieds d'1 bloc.
function moveZombie(m, dt) {
  const step = m.def.speed * dt;
  const dx = Math.cos(m.yaw) * step, dz = Math.sin(m.yaw) * step;
  const feet = Math.floor(m.pos.y + 0.1);
  const blocked = (x, z) =>
    isSolid(world.get(Math.floor(x), feet, Math.floor(z))) ||
    isSolid(world.get(Math.floor(x), feet + 1, Math.floor(z)));
  let moved = false;
  if (!blocked(m.pos.x + dx, m.pos.z)) { m.pos.x += dx; moved = true; }
  if (!blocked(m.pos.x, m.pos.z + dz)) { m.pos.z += dz; moved = true; }
  if (!moved) {
    const tx = Math.floor(m.pos.x + dx * 2), tz = Math.floor(m.pos.z + dz * 2);
    const tgy = world.groundHeight(tx, tz);
    if (tgy + 1 > feet && tgy + 1 - feet <= 1.05 &&
        !isSolid(world.get(tx, tgy + 1, tz)) && !isSolid(world.get(tx, tgy + 2, tz))) {
      m.pos.x += dx; m.pos.z += dz; m.pos.y = tgy + 1.001;
    }
  }
  const gy = world.groundHeight(Math.floor(m.pos.x), Math.floor(m.pos.z)) + 1;
  if (m.pos.y <= gy + 0.001) m.pos.y = gy; else m.pos.y -= 22 * dt;
}
function updateMobs(dt) {
  const night = Math.sin(dayTime * Math.PI * 2) < -0.03;
  let passiveN = 0, zombieN = 0;
  for (const m of mobs) { if (m.hostile) zombieN++; else passiveN++; }
  if (passiveN < 8 && Math.random() < dt * 0.6) spawnMobNear(player.pos);
  if (night && zombieN < 5 && Math.random() < dt * 0.35) spawnZombieNear();

  for (let i = mobs.length - 1; i >= 0; i--) {
    const m = mobs[i];
    // Flash rouge quand touché
    if (m.hitT > 0) {
      m.hitT -= dt;
      m.mesh.children[0].material.color.setHex(m.hitT > 0 ? 0xff4040 : m.def.color);
    }
    const dx = player.pos.x - m.pos.x, dz = player.pos.z - m.pos.z;
    const dist = Math.hypot(dx, dz);

    if (m.hostile) {
      // Brûle au lever du jour
      if (!night) {
        m.hp -= dt * 4;
        if (Math.random() < dt * 5) spawnParticles(Math.floor(m.pos.x), Math.floor(m.pos.y + 1), Math.floor(m.pos.z), 1);
        if (m.hp <= 0) { scene.remove(m.mesh); mobs.splice(i, 1); continue; }
      }
      // Poursuit le joueur et l'attaque au corps à corps
      m.yaw = Math.atan2(dz, dx);
      moveZombie(m, dt);
      m.atkT -= dt;
      if (dist < 1.5 && m.atkT <= 0 && Math.abs(player.pos.y - m.pos.y) < 2) {
        m.atkT = 1.1;
        hurtPlayer(m.def.damage);
      }
      if (dist > 90) { scene.remove(m.mesh); mobs.splice(i, 1); continue; }
    } else {
      // Animal errant
      m.dirT -= dt;
      if (m.dirT <= 0) { m.yaw = Math.random() * Math.PI * 2; m.dirT = 1 + Math.random() * 2; }
      m.pos.x += Math.cos(m.yaw) * m.def.speed * dt;
      if (isSolid(world.get(Math.floor(m.pos.x), Math.floor(m.pos.y + 0.3), Math.floor(m.pos.z)))) { m.pos.x -= Math.cos(m.yaw) * m.def.speed * dt; m.yaw += Math.PI / 2; }
      m.pos.z += Math.sin(m.yaw) * m.def.speed * dt;
      if (isSolid(world.get(Math.floor(m.pos.x), Math.floor(m.pos.y + 0.3), Math.floor(m.pos.z)))) { m.pos.z -= Math.sin(m.yaw) * m.def.speed * dt; m.yaw += Math.PI / 2; }
      const gy = world.groundHeight(Math.floor(m.pos.x), Math.floor(m.pos.z)) + 1;
      if (m.pos.y <= gy + 0.001) m.pos.y = gy; else m.pos.y -= 22 * dt;
      if (dist > 70) { scene.remove(m.mesh); mobs.splice(i, 1); continue; }
    }
    m.mesh.position.copy(m.pos); m.mesh.rotation.y = m.yaw;
  }
}
function killMob(m) {
  scene.remove(m.mesh);
  const idx = mobs.indexOf(m); if (idx >= 0) mobs.splice(idx, 1);
  const meat = m.hostile ? (Math.random() < 0.5 ? 1 : 0) : m.def.drop;
  if (meat > 0) inventory.set(MEAT_RAW, (inventory.get(MEAT_RAW) || 0) + meat);
  updateHotbar(); Sound.break();
  spawnParticles(Math.floor(m.pos.x), Math.floor(m.pos.y), Math.floor(m.pos.z), 6);
}
function raycastMob(maxDist) {
  const origin = player.camera.position.clone();
  const d = new THREE.Vector3(); player.camera.getWorldDirection(d);
  let best = null, bestT = Infinity;
  for (const m of mobs) {
    const center = m.pos.clone(); center.y += m.def.h * 0.5;
    const oc = center.clone().sub(origin);
    const t = oc.dot(d);
    if (t < 0 || t > maxDist) continue;
    const perp = oc.clone().sub(d.clone().multiplyScalar(t)).length();
    if (perp < Math.max(m.def.w, 0.5) && t < bestT) { bestT = t; best = m; }
  }
  return best ? { mob: best, t: bestT } : null;
}

// ============================================================ Raycast voxel (DDA)
function raycast() {
  const origin = player.camera.position.clone();
  const d = new THREE.Vector3();
  player.camera.getWorldDirection(d);
  let x = Math.floor(origin.x), y = Math.floor(origin.y), z = Math.floor(origin.z);
  const stepX = Math.sign(d.x), stepY = Math.sign(d.y), stepZ = Math.sign(d.z);
  const tDX = d.x !== 0 ? Math.abs(1 / d.x) : 1e9;
  const tDY = d.y !== 0 ? Math.abs(1 / d.y) : 1e9;
  const tDZ = d.z !== 0 ? Math.abs(1 / d.z) : 1e9;
  let tMX = d.x !== 0 ? ((stepX > 0 ? (x + 1 - origin.x) : (origin.x - x)) * tDX) : 1e9;
  let tMY = d.y !== 0 ? ((stepY > 0 ? (y + 1 - origin.y) : (origin.y - y)) * tDY) : 1e9;
  let tMZ = d.z !== 0 ? ((stepZ > 0 ? (z + 1 - origin.z) : (origin.z - z)) * tDZ) : 1e9;
  let normal = [0, 0, 0];
  let t = 0; const max = 6;
  while (t <= max) {
    if (isSolid(world.get(x, y, z))) return { x, y, z, t, normal, place: [x + normal[0], y + normal[1], z + normal[2]] };
    if (tMX < tMY && tMX < tMZ) { x += stepX; t = tMX; tMX += tDX; normal = [-stepX, 0, 0]; }
    else if (tMY < tMZ) { y += stepY; t = tMY; tMY += tDY; normal = [0, -stepY, 0]; }
    else { z += stepZ; t = tMZ; tMZ += tDZ; normal = [0, 0, -stepZ]; }
  }
  return null;
}
function playerIntersects(bx, by, bz) {
  const w = player.width / 2;
  const px0 = player.pos.x - w, px1 = player.pos.x + w;
  const py0 = player.pos.y, py1 = player.pos.y + player.height;
  const pz0 = player.pos.z - w, pz1 = player.pos.z + w;
  return px1 > bx && px0 < bx + 1 && py1 > by && py0 < by + 1 && pz1 > bz && pz0 < bz + 1;
}

function breakBlock(hit) {
  const id = world.get(hit.x, hit.y, hit.z);
  if (id === AIR) return;
  // Usure de l'outil adapté
  const tool = usesTool(id);
  if (tool && hasTool(tool)) useTool(tool);
  spawnParticles(hit.x, hit.y, hit.z, id);
  world.set(hit.x, hit.y, hit.z, AIR);
  if (BLOCKS[id] && BLOCKS[id].solid) { inventory.set(id, (inventory.get(id) || 0) + 1); updateHotbar(); }
  Sound.break();
}
function placeBlock() {
  const hit = raycast();
  if (!hit) return;
  const [px, py, pz] = hit.place;
  const id = HOTBAR[selectedIndex];
  if (world.get(px, py, pz) !== AIR) return;
  if (playerIntersects(px, py, pz)) return;
  if ((inventory.get(id) || 0) <= 0) { flash('Plus de ' + BLOCKS[id].name); return; }
  inventory.set(id, (inventory.get(id) || 0) - 1);
  world.set(px, py, pz, id);
  updateHotbar(); Sound.place();
}
// ---------- Outils : possession / usure ----------
function hasTool(id) { return (inventory.get(id) || 0) > 0; }
function useTool(id) {
  const d = (inventory.get(id) || 0) - 1;
  if (d <= 0) { inventory.delete(id); flash('Ton outil s\'est cassé ! 💥'); Sound.break(); }
  else inventory.set(id, d);
  updateHotbar();
}

// ---------- Attaque des mobs (clic gauche) ----------
function attackMob(m) {
  let dmg = 2, tool = null;
  if (hasTool(SWORD)) { dmg = 6; tool = SWORD; }
  else if (hasTool(AXE)) { dmg = 4; tool = AXE; }
  m.hp -= dmg;
  Sound.swing();
  if (tool) useTool(tool);
  m.hitT = 0.25;
  if (m.hp <= 0) killMob(m);
}

// ---------- Minage : maintiens le clic gauche ----------
let mining = false, mineTarget = '', mineProgress = 0;
function beginAction() {
  const mobHit = raycastMob(3.5);
  if (mobHit) { attackMob(mobHit.mob); return; }
  const hit = raycast();
  if (!hit) return;
  const id = world.get(hit.x, hit.y, hit.z);
  if (id === 18) { igniteTnt(hit); return; } // TNT : on allume au clic
  if (breakTime(id) === Infinity) { flash('Bedrock : indestructible'); return; }
  mining = true; mineTarget = ''; mineProgress = 0;
}
function endAction() {
  mining = false; mineProgress = 0; mineTarget = '';
  if (mineBarEl) { mineBarEl.style.opacity = 0; mineFillEl.style.width = '0%'; }
}
function updateMining(dt) {
  if (!mining) return;
  const hit = raycast();
  if (!hit) { endAction(); return; }
  const key = hit.x + ',' + hit.y + ',' + hit.z;
  if (key !== mineTarget) { mineTarget = key; mineProgress = 0; }
  const id = world.get(hit.x, hit.y, hit.z);
  const t = breakTime(id, { pick: hasTool(PICKAXE), axe: hasTool(AXE) });
  if (t === Infinity) { endAction(); return; }
  mineProgress += dt / t;
  if (mineProgress >= 1) { breakBlock(hit); endAction(); return; }
  if (mineBarEl) { mineBarEl.style.opacity = 1; mineFillEl.style.width = Math.min(100, mineProgress * 100) + '%'; }
}

// ---------- TNT : s'allume au clic, explose après 1,6 s ----------
const primed = [];
function igniteTnt(hit) {
  world.set(hit.x, hit.y, hit.z, AIR);
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.03, 1.03, 1.03),
    new THREE.MeshBasicMaterial({ color: 0xff2222, transparent: true, opacity: 0.85 })
  );
  mesh.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
  scene.add(mesh);
  primed.push({ x: hit.x + 0.5, y: hit.y + 0.5, z: hit.z + 0.5, fuse: 1.6, mesh });
  Sound.hiss();
}
function updateTnt(dt) {
  for (let i = primed.length - 1; i >= 0; i--) {
    const t = primed[i];
    t.fuse -= dt;
    t.mesh.visible = Math.floor(t.fuse * 6) % 2 === 0;
    if (t.fuse <= 0) {
      scene.remove(t.mesh); t.mesh.geometry.dispose(); t.mesh.material.dispose();
      primed.splice(i, 1);
      explodeAt(t.x, t.y, t.z);
    }
  }
}
function explodeAt(x, y, z) {
  Sound.boom(); lightFlash = 1.4; flash('BOOM ! 💥');
  for (let k = 0; k < 4; k++) spawnParticles(Math.floor(x), Math.floor(y), Math.floor(z), [1, 3, 10, 18][k % 4]);
  world.explode(Math.floor(x), Math.floor(y), Math.floor(z), 4.5);
  const d = Math.hypot(player.pos.x - x, player.pos.y + 0.9 - y, player.pos.z - z);
  if (d < 6) hurtPlayer(Math.max(1, Math.round((6 - d) * 2.5)));
  for (let i = mobs.length - 1; i >= 0; i--) {
    const m = mobs[i];
    if (Math.hypot(m.pos.x - x, m.pos.y - y, m.pos.z - z) < 5.5) killMob(m);
  }
}

// ---------- Dégâts ----------
function hurtPlayer(dmg) {
  if (dmg <= 0) return;
  health = Math.max(0, health - dmg);
  Sound.hurt();
  hurtT = 0.6;
  if (health <= 0) respawn();
}

// ============================================================ Mode survie
let health = 20, hunger = 20;
const MAXS = 20;
const heartCells = [], hungerCells = [];
(function buildStats() {
  const h = document.getElementById('hearts'), hu = document.getElementById('hunger');
  for (let i = 0; i < 10; i++) {
    const a = document.createElement('div'); a.className = 'cell'; h.appendChild(a); heartCells.push(a);
    const b = document.createElement('div'); b.className = 'cell'; hu.appendChild(b); hungerCells.push(b);
  }
})();
function updateStats() {
  const hc = Math.ceil(health / 2), nc = Math.ceil(hunger / 2);
  heartCells.forEach((c, i) => c.classList.toggle('on', i < hc));
  hungerCells.forEach((c, i) => c.classList.toggle('on', i < nc));
  const be = document.getElementById('biome');
  if (be) be.textContent = 'Biome : ' + BIOME_NAMES[world.biomeAt(Math.floor(player.pos.x), Math.floor(player.pos.z))];
}
function updateSurvival(dt) {
  hunger -= dt * 0.04; if (hunger < 0) hunger = 0;
  if (hunger === 0) health -= dt * 0.4;
  else if (hunger > 15 && health < MAXS && player.onGround) health += dt * 0.25;
  if (player.lastFall > 0) { const dmg = Math.floor(player.lastFall - 4); if (dmg > 0) hurtPlayer(dmg); player.lastFall = 0; }
  health = Math.max(0, Math.min(MAXS, health));
  hunger = Math.max(0, Math.min(MAXS, hunger));
  if (health <= 0) { Sound.hurt(); respawn(); }
  updateStats();
}
function respawn() {
  player.spawn(); player.updateCamera();
  health = MAXS; hunger = MAXS;
  flash('Tu es mort — réapparition');
}
function eat() {
  if (hunger >= MAXS) { flash('Faim déjà pleine'); return; }
  const cooked = inventory.get(MEAT_COOKED) || 0, raw = inventory.get(MEAT_RAW) || 0;
  if (cooked > 0) { inventory.set(MEAT_COOKED, cooked - 1); hunger = Math.min(MAXS, hunger + 8); }
  else if (raw > 0) { inventory.set(MEAT_RAW, raw - 1); hunger = Math.min(MAXS, hunger + 4); }
  else { flash('Pas de viande — chasse un animal 🐔'); return; }
  updateHotbar(); Sound.place();
}

// ============================================================ Entrées
const overlay = document.getElementById('overlay');
const hintEl = document.getElementById('hint');
const flashEl = document.getElementById('flash');
const lightningEl = document.getElementById('lightning');
const hurtEl = document.getElementById('hurt');
const mineBarEl = document.getElementById('minebar');
const mineFillEl = document.getElementById('minefill');
let started = false, locked = false;
let hurtT = 0;
const isLocked = () => document.pointerLockElement === renderer.domElement;

function startGame() {
  started = true;
  overlay.style.display = 'none';
  Sound.init();
  world.stream(player.pos);
  try { renderer.domElement.requestPointerLock(); } catch (e) { /* iframe */ }
}
overlay.addEventListener('click', startGame);
document.addEventListener('pointerlockchange', () => {
  locked = isLocked();
  if (hintEl) hintEl.style.display = (locked || !started) ? 'none' : 'block';
});

function applyLook(dx, dy) {
  player.yaw -= dx * 0.0025;
  player.pitch -= dy * 0.0025;
  player.pitch = Math.max(-1.55, Math.min(1.55, player.pitch));
}
let dragging = false, dragButton = 0, dragMoved = 0;
const DRAG_THRESHOLD = 6;
document.addEventListener('mousemove', (e) => {
  if (!started) return;
  if (locked) applyLook(e.movementX, e.movementY);
  else if (dragging) { dragMoved += Math.abs(e.movementX) + Math.abs(e.movementY); applyLook(e.movementX, e.movementY); }
});
renderer.domElement.addEventListener('contextmenu', e => e.preventDefault());
renderer.domElement.addEventListener('mousedown', (e) => {
  if (!started) { startGame(); return; }
  if (e.button === 0) {
    dragging = !locked; dragButton = 0; dragMoved = 0;
    beginAction();
  } else if (e.button === 2) {
    if (locked) placeBlock();
    else { dragging = true; dragButton = 2; dragMoved = 0; }
  }
});
window.addEventListener('mouseup', () => {
  if (mining) endAction();
  if (!locked && dragging) {
    if (dragMoved < DRAG_THRESHOLD && dragButton === 2) placeBlock();
    dragging = false;
  }
});

window.addEventListener('keydown', (e) => {
  player.keys[e.code] = true;
  if (e.code === 'Space') e.preventDefault();
  if (e.code.startsWith('Digit')) {
    const n = parseInt(e.code.slice(5), 10);
    if (n >= 1 && n <= 9) selectedIndex = n - 1;
    else if (n === 0) selectedIndex = 9;
    updateHotbar();
  }
  if (e.code === 'KeyE') {
    const open = craftEl.style.display !== 'block';
    craftEl.style.display = open ? 'block' : 'none';
    if (open) { updateCraft(); if (isLocked()) document.exitPointerLock(); }
  }
  if (e.code === 'KeyP') { setWeather(weather === 'clear' ? 'rain' : weather === 'rain' ? 'snow' : 'clear'); }
  if (e.code === 'KeyF') eat();
  if (e.code === 'KeyK') { world.clearSave(); location.reload(); }
});
window.addEventListener('keyup', (e) => { player.keys[e.code] = false; });
window.addEventListener('wheel', (e) => {
  if (!started) return;
  selectedIndex = (selectedIndex + (e.deltaY > 0 ? 1 : -1) + HOTBAR.length) % HOTBAR.length;
  updateHotbar();
});

const flashEl2 = flashEl;
let flashT = 0;
function flash(msg) { if (flashEl2) { flashEl2.textContent = msg; flashEl2.style.opacity = 1; flashT = 2; } }

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ============================================================ Boucle
const fpsEl = document.getElementById('fps');
const posEl = document.getElementById('pos');
let prev = performance.now();
let fpsTime = 0, fpsCount = 0, stepTimer = 0;

function loop(now) {
  const dt = Math.min((now - prev) / 1000, 0.05);
  prev = now;

  if (started) {
    player.update(dt);
    world.stream(player.pos);
    const sp = Math.hypot(player.vel.x, player.vel.z);
    stepTimer -= dt;
    if (player.onGround && sp > 0.5 && stepTimer <= 0) { Sound.step(); stepTimer = 0.35; }
    dayTime = (dayTime + dt / DAY_LENGTH) % 1;
    updateLighting();
    updateMobs(dt);
    updateWeather(dt);
    updateClouds(dt);
    updateMining(dt);
    updateTnt(dt);
    const gx = Math.floor(player.pos.x), gz = Math.floor(player.pos.z);
    blob.position.set(player.pos.x, world.groundHeight(gx, gz) + 1.02, player.pos.z);
    updateSurvival(dt);
  }
  updateParticles(dt);

  if (lightningEl) lightningEl.style.opacity = lightFlash;
  if (hurtEl) hurtEl.style.opacity = hurtT > 0 ? Math.min(0.65, hurtT * 1.4) : 0;
  if (hurtT > 0) hurtT -= dt;

  const hit = raycast();
  if (hit) { edges.visible = true; edges.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5); }
  else edges.visible = false;

  if (flashT > 0) { flashT -= dt; if (flashT <= 0 && flashEl2) flashEl2.style.opacity = 0; }

  renderer.render(scene, camera);

  fpsCount++; fpsTime += dt;
  if (fpsTime >= 0.25) {
    fpsEl.textContent = Math.round(fpsCount / fpsTime) + ' FPS · ' + (Math.round(dayTime * 24).toString().padStart(2, '0')) + 'h';
    posEl.textContent = `x:${player.pos.x.toFixed(0)} y:${player.pos.y.toFixed(0)} z:${player.pos.z.toFixed(0)} · ${BLOCKS[HOTBAR[selectedIndex]].name} (${inventory.get(HOTBAR[selectedIndex]) || 0})`;
    fpsTime = 0; fpsCount = 0;
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
