import * as THREE from '../vendor/three.module.js';
import { World, createAtlas, CHUNK, SEA_LEVEL } from './world.js';
import { Player } from './player.js';
import { isSolid, BLOCKS, BLOCK_COLORS, AIR } from './blocks.js';

// ============================================================
// Renderer / scène
// ============================================================
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const sky = new THREE.Color(0x88bbff);
scene.background = sky;
scene.fog = new THREE.Fog(sky, 45, 85);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);

const hemi = new THREE.HemisphereLight(0xffffff, 0x556633, 0.9);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 0.85);
sun.position.set(40, 80, 20);
scene.add(sun);

// ============================================================
// Monde
// ============================================================
const atlas = createAtlas();
const world = new World();
world.scene = scene;
world.buildMaterials(atlas);
const player = new Player(camera, world);
player.updateCamera();

// ============================================================
// Surbrillance du bloc visé
// ============================================================
const edges = new THREE.LineSegments(
  new THREE.EdgesGeometry(new THREE.BoxGeometry(1.002, 1.002, 1.002)),
  new THREE.LineBasicMaterial({ color: 0x000000 })
);
edges.visible = false;
scene.add(edges);

// ============================================================
// Sons (WebAudio, générés à la volée, aucun fichier)
// ============================================================
const Sound = (function () {
  let ctx = null, master = null;
  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      const lp = ctx.createBiquadFilter();   // adoucit l'ensemble
      lp.type = 'lowpass'; lp.frequency.value = 5500;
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
    o.type = type;
    o.frequency.setValueAtTime(freq, c.currentTime);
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
  };
})();

// ============================================================
// Inventaire + hotbar + craft
// ============================================================
const HOTBAR = [1, 3, 2, 5, 8, 10, 11, 4, 9, 6, 15, 16, 17, 18, 7, 13];
let selectedIndex = 0;
const inventory = new Map();
for (const id of HOTBAR) inventory.set(id, id === 7 ? 0 : 64); // l'eau n'est pas plaçable

const RECIPES = [
  { in: [[5, 1]], out: [8, 4], label: '1 Bois → 4 Planches' },
  { in: [[4, 4]], out: [9, 1], label: '4 Sable → 1 Verre' },
  { in: [[3, 4]], out: [10, 4], label: '4 Pierre → 4 Brique' },
  { in: [[1, 2]], out: [16, 1], label: '2 Herbe → 1 Laine' },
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
    const id = HOTBAR[i];
    const c = el.querySelector('.count');
    if (c) c.textContent = inventory.get(id) || 0;
  });
}
updateHotbar();

// Panneau de craft
const craftEl = document.getElementById('craft');
RECIPES.forEach((r, idx) => {
  const b = document.createElement('button');
  b.className = 'recipe';
  b.textContent = r.label;
  b.addEventListener('click', () => doCraft(idx));
  craftEl.querySelector('.recipes').appendChild(b);
});
function updateCraft() {
  [...craftEl.querySelectorAll('.recipe')].forEach((b, idx) => {
    const r = RECIPES[idx];
    const ok = r.in.every(([id, n]) => (inventory.get(id) || 0) >= n);
    b.classList.toggle('disabled', !ok);
  });
}
function doCraft(idx) {
  const r = RECIPES[idx];
  if (!r.in.every(([id, n]) => (inventory.get(id) || 0) >= n)) return;
  r.in.forEach(([id, n]) => inventory.set(id, (inventory.get(id) || 0) - n));
  r.out.forEach(([id, n]) => inventory.set(id, (inventory.get(id) || 0) + n));
  updateHotbar(); updateCraft(); Sound.craft();
}

// ============================================================
// Particules (cassure de bloc)
// ============================================================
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
    p.life -= dt;
    p.vel.y -= 12 * dt;
    p.mesh.position.addScaledVector(p.vel, dt);
    const s = Math.max(0.01, p.life * 2);
    p.mesh.scale.set(s, s, s);
    if (p.life <= 0) { scene.remove(p.mesh); particles.splice(i, 1); }
  }
}

// ============================================================
// Cycle jour / nuit
// ============================================================
const DAY_LENGTH = 120; // secondes
let dayTime = 0.3;
const cDay = new THREE.Color(0x88bbff), cNight = new THREE.Color(0x0a0e1a), cDusk = new THREE.Color(0xff8a4c);
const tmp = new THREE.Color();
function updateLighting() {
  const ang = dayTime * Math.PI * 2;
  const sy = Math.sin(ang);              // -1 (minuit) .. 1 (midi)
  const day = Math.max(0, sy);
  // ciel : nuit -> aube/crépuscule -> jour
  tmp.copy(cNight).lerp(cDusk, Math.max(0, 1 - Math.abs(sy) * 3));
  if (sy > 0) tmp.lerp(cDay, Math.min(1, sy * 1.6));
  scene.background.copy(tmp);
  scene.fog.color.copy(tmp);
  sun.intensity = 0.12 + day * 0.85;
  sun.position.set(Math.cos(ang) * 60, sy * 80 + 10, 20);
  hemi.intensity = 0.22 + day * 0.7;
}

// ============================================================
// Raycast voxel (DDA)
// ============================================================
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
  const max = 6; let t = 0;
  while (t <= max) {
    if (isSolid(world.get(x, y, z))) return { x, y, z, normal, place: [x + normal[0], y + normal[1], z + normal[2]] };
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

function breakBlock() {
  const hit = raycast();
  if (!hit) return;
  const id = world.get(hit.x, hit.y, hit.z);
  if (id === AIR) return;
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
  updateHotbar();
  Sound.place();
}
function doAction(button) {
  if (button === 0) breakBlock();
  else if (button === 2) placeBlock();
}

// ============================================================
// Entrées (souris : pointer lock OU glisser-souris)
// ============================================================
const overlay = document.getElementById('overlay');
const hintEl = document.getElementById('hint');
let started = false, locked = false;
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
  if (locked) doAction(e.button);
  else { dragging = true; dragButton = e.button; dragMoved = 0; }
});
window.addEventListener('mouseup', () => {
  if (!locked && dragging) {
    if (dragMoved < DRAG_THRESHOLD) doAction(dragButton);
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
  if (e.code === 'KeyK') { world.clearSave(); location.reload(); }
});
window.addEventListener('keyup', (e) => { player.keys[e.code] = false; });
window.addEventListener('wheel', (e) => {
  if (!started) return;
  selectedIndex = (selectedIndex + (e.deltaY > 0 ? 1 : -1) + HOTBAR.length) % HOTBAR.length;
  updateHotbar();
});

// Petit message temporaire
const flashEl = document.getElementById('flash');
let flashT = 0;
function flash(msg) { if (flashEl) { flashEl.textContent = msg; flashEl.style.opacity = 1; flashT = 1.5; } }

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ============================================================
// Boucle
// ============================================================
const fpsEl = document.getElementById('fps');
const posEl = document.getElementById('pos');
const clockEl = null; // (l'heure est affichée dans le HUD)
let prev = performance.now();
let fpsTime = 0, fpsCount = 0, stepTimer = 0;

function loop(now) {
  const dt = Math.min((now - prev) / 1000, 0.05);
  prev = now;

  if (started) {
    player.update(dt);
    world.stream(player.pos);
    // bruit de pas
    const sp = Math.hypot(player.vel.x, player.vel.z);
    stepTimer -= dt;
    if (player.onGround && sp > 0.5 && stepTimer <= 0) { Sound.step(); stepTimer = 0.35; }
    dayTime = (dayTime + dt / DAY_LENGTH) % 1;
    updateLighting();
  }
  updateParticles(dt);

  const hit = raycast();
  if (hit) { edges.visible = true; edges.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5); }
  else edges.visible = false;

  if (flashT > 0) { flashT -= dt; if (flashT <= 0 && flashEl) flashEl.style.opacity = 0; }

  renderer.render(scene, camera);

  fpsCount++; fpsTime += dt;
  if (fpsTime >= 0.25) {
    fpsEl.textContent = Math.round(fpsCount / fpsTime) + ' FPS';
    fpsEl.textContent += ' · ' + (Math.round(dayTime * 24).toString().padStart(2, '0')) + 'h';
    posEl.textContent = `x:${player.pos.x.toFixed(0)} y:${player.pos.y.toFixed(0)} z:${player.pos.z.toFixed(0)} · ${BLOCKS[HOTBAR[selectedIndex]].name} (${inventory.get(HOTBAR[selectedIndex]) || 0})`;
    fpsTime = 0; fpsCount = 0;
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
