import * as THREE from '../vendor/three.module.js';
import { World, createAtlas, WX, WZ, AIR } from './world.js';
import { Player } from './player.js';
import { isSolid, BLOCKS, BLOCK_COLORS } from './blocks.js';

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
function requestLock() { renderer.domElement.requestPointerLock(); }
overlay.addEventListener('click', requestLock);
renderer.domElement.addEventListener('click', () => {
  if (document.pointerLockElement !== renderer.domElement) renderer.domElement.requestPointerLock();
});
document.addEventListener('pointerlockchange', () => {
  overlay.style.display = (document.pointerLockElement === renderer.domElement) ? 'none' : 'flex';
});
document.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== renderer.domElement) return;
  player.yaw -= e.movementX * 0.0025;
  player.pitch -= e.movementY * 0.0025;
  player.pitch = Math.max(-1.55, Math.min(1.55, player.pitch));
});
renderer.domElement.addEventListener('contextmenu', e => e.preventDefault());
renderer.domElement.addEventListener('mousedown', (e) => {
  if (document.pointerLockElement !== renderer.domElement) return;
  const hit = raycast();
  if (!hit) return;
  if (e.button === 0) { // casser
    world.set(hit.x, hit.y, hit.z, AIR);
    world.rebuildAround(scene, hit.x, hit.y, hit.z);
  } else if (e.button === 2) { // placer
    const [px, py, pz] = hit.place;
    if (world.get(px, py, pz) === AIR && !playerIntersects(px, py, pz)) {
      world.set(px, py, pz, HOTBAR[selectedIndex]);
      world.rebuildAround(scene, px, py, pz);
    }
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
  if (document.pointerLockElement !== renderer.domElement) return;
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

  if (document.pointerLockElement === renderer.domElement) player.update(dt);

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
