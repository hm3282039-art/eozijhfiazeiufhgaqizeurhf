import * as THREE from '../vendor/three.module.js';
import { World, createAtlas, WX, WZ } from './world.js';
import { Player } from './player.js';
import { isSolid, BLOCKS, BLOCK_COLORS, AIR } from './blocks.js';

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


// ----- Renderer / scène -----
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const sky = new THREE.Color(0x88bbff);
scene.background = sky;
scene.fog = new THREE.Fog(sky, 55, 150);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);

// ----- Lumières -----
scene.add(new THREE.HemisphereLight(0xffffff, 0x556633, 0.95));
const sun = new THREE.DirectionalLight(0xffffff, 0.85);
sun.position.set(40, 80, 20);
scene.add(sun);

// ----- Monde -----
const atlas = createAtlas();
const world = new World();
world.buildMaterials(atlas);
world.buildAll(scene);

const player = new Player(camera, world);
player.updateCamera(); // positionne la caméra au point d'apparition avant le 1er clic

// ----- Surbrillance du bloc visé -----
const edges = new THREE.LineSegments(
  new THREE.EdgesGeometry(new THREE.BoxGeometry(1.002, 1.002, 1.002)),
  new THREE.LineBasicMaterial({ color: 0x000000 })
);
edges.visible = false;
scene.add(edges);

// ----- Hotbar -----
const HOTBAR = [1, 3, 2, 5, 8, 10, 11, 4, 9, 6]; // herbe, pierre, terre, bois, planches, brique, pierre brute, sable, verre, feuilles
let selectedIndex = 0;
const hotbarEl = document.getElementById('hotbar');
HOTBAR.forEach((id, i) => {
  const d = document.createElement('div');
  d.className = 'slot' + (i === 0 ? ' selected' : '');
  d.style.background = BLOCK_COLORS[id];
  d.innerHTML = `<span class="num">${i < 9 ? i + 1 : 0}</span>`;
  d.title = BLOCKS[id].name;
  hotbarEl.appendChild(d);
});
function updateHotbar() {
  [...hotbarEl.children].forEach((el, i) => el.classList.toggle('selected', i === selectedIndex));
}

// ----- Raycast voxel (algorithme DDA) -----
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
  const max = 6;
  let t = 0;
  while (t <= max) {
    if (isSolid(world.get(x, y, z))) {
      return { x, y, z, normal, place: [x + normal[0], y + normal[1], z + normal[2]] };
    }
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

// ----- Entrées -----
const overlay = document.getElementById('overlay');
const hintEl = document.getElementById('hint');
let started = false;
let locked = false;
const isLocked = () => document.pointerLockElement === renderer.domElement;

function startGame() {
  started = true;
  overlay.style.display = 'none';
  // Tente le pointer lock (souvent bloqué dans un iframe de prévisualisation) ;
  // le jeu démarre quand même et on utilise le glisser-souris en repli.
  try { renderer.domElement.requestPointerLock(); } catch (e) { /* ignoré */ }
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
function doAction(button) {
  const hit = raycast();
  if (!hit) return;
  if (button === 0) { // casser
    world.set(hit.x, hit.y, hit.z, AIR);
    world.rebuildAround(scene, hit.x, hit.y, hit.z);
  } else if (button === 2) { // placer
    const [px, py, pz] = hit.place;
    if (world.get(px, py, pz) === AIR && !playerIntersects(px, py, pz)) {
      world.set(px, py, pz, HOTBAR[selectedIndex]);
      world.rebuildAround(scene, px, py, pz);
    }
  }
}
renderer.domElement.addEventListener('mousedown', (e) => {
  if (!started) { startGame(); return; }
  if (locked) doAction(e.button);
  else { dragging = true; dragButton = e.button; dragMoved = 0; }
});
window.addEventListener('mouseup', () => {
  if (!locked && dragging) {
    if (dragMoved < DRAG_THRESHOLD) doAction(dragButton); // clic simple = action
    dragging = false; // sinon c'était un glisser = regarder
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
});
window.addEventListener('keyup', (e) => { player.keys[e.code] = false; });
window.addEventListener('wheel', (e) => {
  if (!started) return;
  selectedIndex = (selectedIndex + (e.deltaY > 0 ? 1 : -1) + HOTBAR.length) % HOTBAR.length;
  updateHotbar();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ----- Boucle -----
const fpsEl = document.getElementById('fps');
const posEl = document.getElementById('pos');
let prev = performance.now();
let fpsTime = 0, fpsCount = 0;

function loop(now) {
  const dt = Math.min((now - prev) / 1000, 0.05);
  prev = now;

  if (started) player.update(dt);

  const hit = raycast();
  if (hit) { edges.visible = true; edges.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5); }
  else edges.visible = false;

  renderer.render(scene, camera);

  fpsCount++; fpsTime += dt;
  if (fpsTime >= 0.5) {
    fpsEl.textContent = Math.round(fpsCount / fpsTime) + ' FPS';
    fpsCount = 0; fpsTime = 0;
    posEl.textContent = `x:${player.pos.x.toFixed(0)} y:${player.pos.y.toFixed(0)} z:${player.pos.z.toFixed(0)} · ${BLOCKS[HOTBAR[selectedIndex]].name}`;
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
