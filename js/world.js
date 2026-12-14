import * as THREE from '../vendor/three.module.js';
import { BLOCKS, AIR, isSolid } from './blocks.js';
import { buildTextureAtlas, tileUV } from './textures.js';
import { makeNoise2D, makeNoise3D, mulberry32 } from './noise.js';

// Monde voxel infini : les chunks sont générés à la demande autour du joueur.
export const CHUNK = 16;
export const WY = 64;                 // hauteur du monde
export const SEA_LEVEL = 22;
export const RENDER_RADIUS = 4;       // chunks chargés autour du joueur

// Faces d'un cube voxel : direction, normale, 4 coins (winding CCW vu de l'extérieur), UV (0/1).
const FACES = {
  px: { dir: [1, 0, 0],  normal: [1, 0, 0],  corners: [[1, 1, 1], [1, 0, 1], [1, 1, 0], [1, 0, 0]], uv: [[0, 1], [0, 0], [1, 1], [1, 0]] },
  nx: { dir: [-1, 0, 0], normal: [-1, 0, 0], corners: [[0, 1, 0], [0, 0, 0], [0, 1, 1], [0, 0, 1]], uv: [[0, 1], [0, 0], [1, 1], [1, 0]] },
  py: { dir: [0, 1, 0],  normal: [0, 1, 0],  corners: [[0, 1, 1], [1, 1, 1], [0, 1, 0], [1, 1, 0]], uv: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  ny: { dir: [0, -1, 0], normal: [0, -1, 0], corners: [[1, 0, 1], [0, 0, 1], [1, 0, 0], [0, 0, 0]], uv: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  pz: { dir: [0, 0, 1],  normal: [0, 0, 1],  corners: [[0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], uv: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  nz: { dir: [0, 0, -1], normal: [0, 0, -1], corners: [[1, 0, 0], [0, 0, 0], [1, 1, 0], [0, 1, 0]], uv: [[1, 0], [0, 0], [1, 1], [0, 1]] },
};

function hash2(x, z) {
  let h = (x * 374761393 + z * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177 | 0;
  return (h ^ (h >>> 16)) >>> 0;
}

export const BIOME = { OCEAN: 0, PLAINS: 1, FOREST: 2, DESERT: 3, SNOW: 4 };
export const BIOME_NAMES = ['Océan', 'Plaine', 'Forêt', 'Désert', 'Neige'];

function classifyBiome(n) {
  if (n > 0.45) return BIOME.SNOW;
  if (n > 0.1) return BIOME.FOREST;
  if (n > -0.2) return BIOME.PLAINS;
  if (n > -0.55) return BIOME.DESERT;
  return BIOME.SNOW;
}

export class World {
  constructor() {
    this.scene = null;
    this.chunks = new Map();   // "cx,cz" -> Uint8Array(WY*CHUNK*CHUNK)
    this.meshes = new Map();   // "cx,cz" -> { opaque, trans }
    this.edits = new Map();    // "cx,cz" -> Map<localIndex, id>
    this.noise = makeNoise2D(2024);
    this.biomeNoise = makeNoise2D(7777);
    this.opaqueMaterial = null;
    this.transMaterial = null;
    this.loadEdits();
    this.caveNoise = makeNoise3D(4242);
  }

  // Grottes : feuillet de bruit 3D, |n| < seuil → tunnels (sous la surface seulement).
  caveAt(x, y, z) {
    const n = this.caveNoise(x * 0.05, y * 0.07, z * 0.05);
    return Math.abs(n) < 0.04;
  }

  key(cx, cz) { return cx + ',' + cz; }
  localIndex(lx, y, lz) { return lx + CHUNK * (lz + CHUNK * y); }

  heightAt(x, z) {
    let h = 0, amp = 1, freq = 0.012, sum = 0;
    for (let o = 0; o < 4; o++) { h += this.noise(x * freq, z * freq) * amp; sum += amp; amp *= 0.5; freq *= 2; }
    return Math.floor(SEA_LEVEL + 2 + (h / sum) * 16);
  }

  // Biome à partir d'un bruit de basse fréquence (continu d'un chunk à l'autre).
  biomeAt(x, z) {
    const n = this.biomeNoise(x * 0.012, z * 0.012);
    return classifyBiome(n);
  }

  // ---------- données de chunk ----------
  ensureChunk(cx, cz) {
    const k = this.key(cx, cz);
    let arr = this.chunks.get(k);
    if (arr) return arr;
    arr = new Uint8Array(WY * CHUNK * CHUNK);
    this.genChunk(cx, cz, arr);
    const ed = this.edits.get(k);
    if (ed) for (const [li, id] of ed) arr[li] = id;
    this.chunks.set(k, arr);
    return arr;
  }

  genChunk(cx, cz, arr) {
    const baseX = cx * CHUNK, baseZ = cz * CHUNK;
    for (let lx = 0; lx < CHUNK; lx++) for (let lz = 0; lz < CHUNK; lz++) {
      const x = baseX + lx, z = baseZ + lz;
      const h = this.heightAt(x, z);
      const biome = this.biomeAt(x, z);
      const desert = biome === BIOME.DESERT;
      const snow = biome === BIOME.SNOW;
      for (let y = 0; y <= h && y < WY; y++) {
        let id;
        if (y === 0) id = 12;
        else if (y < h - 3) id = 3;
        else if (y < h) id = desert ? 4 : 2;
        else id = desert ? 4 : (snow ? 17 : 1);
        // Grottes : on creuse sous la surface (2 couches supérieures intactes)
        if (y > 0 && y < h - 1 && this.caveAt(x, y, z)) { arr[this.localIndex(lx, y, lz)] = AIR; continue; }
        if (id === 3) {
          const r = hash2(x * 31 + 7 + y * 131, z * 17 + 3) % 1000;
          if (r < 40) id = 13;                                    // charbon 4 %
          else if (r < 56) id = 14;                               // fer 1.6 %
          else {
            const r2 = hash2(x * 57 + 11, z * 73 + 9 + y * 100003) % 10000;
            if (y < 14 && r2 < 10) id = 20;                       // diamant 0.1 % (profond, rare)
            else if (y < 26 && r2 < 25) id = 19;                  // or 0.25 %
          }
        }
        arr[this.localIndex(lx, y, lz)] = id;
      }
      if (h < SEA_LEVEL) for (let y = Math.max(1, h - 2); y <= h; y++) arr[this.localIndex(lx, y, lz)] = 4;
      for (let y = h + 1; y <= SEA_LEVEL && y < WY; y++) arr[this.localIndex(lx, y, lz)] = 7;
    }
    // Arbres : densité selon le biome
    for (let bx = baseX - 2; bx <= baseX + CHUNK + 1; bx++) {
      for (let bz = baseZ - 2; bz <= baseZ + CHUNK + 1; bz++) {
        const hh = this.heightAt(bx, bz);
        if (hh <= SEA_LEVEL + 2) continue;
        const biome = this.biomeAt(bx, bz);
        const chance = biome === BIOME.FOREST ? 0.06 : biome === BIOME.PLAINS ? 0.012 : biome === BIOME.SNOW ? 0.02 : 0;
        if (chance <= 0) continue;
        if (hash2(bx, bz) % 1000 >= chance * 1000) continue;
        const th = 4 + (hash2(bx + 99, bz + 7) % 3);
        const top = hh + 1 + th;
        for (let i = 0; i < th; i++) this.stamp(arr, bx, hh + 1 + i, bz, 5);
        for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (let dy = -2; dy <= 1; dy++) {
          if (Math.abs(dx) + Math.abs(dz) + Math.abs(dy) > 4) continue;
          this.stamp(arr, bx + dx, top + dy, bz + dz, 6);
        }
      }
    }
  }

  // Écrit uniquement si la cellule appartient à CE chunk et est vide.
  stamp(arr, x, y, z, id) {
    const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
    const lx = x - cx * CHUNK, lz = z - cz * CHUNK;
    if (lx < 0 || lx >= CHUNK || lz < 0 || lz >= CHUNK) return;
    if (y < 0 || y >= WY) return;
    const li = this.localIndex(lx, y, lz);
    if (arr[li] === AIR) arr[li] = id;
  }

  // ---------- lecture / écriture ----------
  get(wx, wy, wz) {
    if (wy < 0 || wy >= WY) return AIR;
    const cx = Math.floor(wx / CHUNK), cz = Math.floor(wz / CHUNK);
    const arr = this.ensureChunk(cx, cz);
    const lx = wx - cx * CHUNK, lz = wz - cz * CHUNK;
    return arr[this.localIndex(lx, wy, lz)];
  }

  set(wx, wy, wz, id) {
    if (wy < 0 || wy >= WY) return;
    const cx = Math.floor(wx / CHUNK), cz = Math.floor(wz / CHUNK);
    const arr = this.ensureChunk(cx, cz);
    const lx = wx - cx * CHUNK, lz = wz - cz * CHUNK;
    const li = this.localIndex(lx, wy, lz);
    if (arr[li] === id) return;
    arr[li] = id;
    const k = this.key(cx, cz);
    let ed = this.edits.get(k);
    if (!ed) { ed = new Map(); this.edits.set(k, ed); }
    ed.set(li, id);
    this.saveEdits();
    this.rebuildAround(wx, wy, wz);
  }

  // Explosion en masse : casse tous les blocs dans une sphère (sauf bedrock),
  // enregistré en une seule sauvegarde et en reconstruisant chaque chunk touché une fois.
  explode(wx, wy, wz, r) {
    const r2 = r * r;
    const dirty = new Set();
    const x0 = Math.floor(wx - r), x1 = Math.floor(wx + r);
    const y0 = Math.max(0, Math.floor(wy - r)), y1 = Math.min(WY - 1, Math.floor(wy + r));
    const z0 = Math.floor(wz - r), z1 = Math.floor(wz + r);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
      const dx = x - wx, dy = y - wy, dz = z - wz;
      if (dx * dx + dy * dy + dz * dz > r2) continue;
      const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
      const lx = x - cx * CHUNK, lz = z - cz * CHUNK;
      const arr = this.ensureChunk(cx, cz);
      const li = this.localIndex(lx, y, lz);
      if (arr[li] === AIR || arr[li] === 12) continue; // on garde l'air et le bedrock
      arr[li] = AIR;
      const k = this.key(cx, cz);
      let ed = this.edits.get(k);
      if (!ed) { ed = new Map(); this.edits.set(k, ed); }
      ed.set(li, AIR);
      dirty.add(k);
      if (lx === 0) dirty.add(this.key(cx - 1, cz));
      if (lx === CHUNK - 1) dirty.add(this.key(cx + 1, cz));
      if (lz === 0) dirty.add(this.key(cx, cz - 1));
      if (lz === CHUNK - 1) dirty.add(this.key(cx, cz + 1));
    }
    for (const k of dirty) {
      if (!this.meshes.has(k)) continue;
      const [cx, cz] = k.split(',').map(Number);
      this.buildChunkMesh(cx, cz);
    }
    this.saveEdits();
  }

  groundHeight(x, z) {
    for (let y = WY - 1; y >= 0; y--) if (isSolid(this.get(x, y, z))) return y;
    return 0;
  }

  // ---------- maillage ----------
  buildMaterials(atlas) {
    this.opaqueMaterial = new THREE.MeshLambertMaterial({ map: atlas, alphaTest: 0.5 });
    this.transMaterial = new THREE.MeshLambertMaterial({ map: atlas, transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide });
  }

  buildChunkMesh(cx, cz) {
    const opaque = { pos: [], norm: [], uv: [], idx: [] };
    const trans = { pos: [], norm: [], uv: [], idx: [] };
    const baseX = cx * CHUNK, baseZ = cz * CHUNK;
    for (let lx = 0; lx < CHUNK; lx++) for (let ly = 0; ly < WY; ly++) for (let lz = 0; lz < CHUNK; lz++) {
      const wx = baseX + lx, wy = ly, wz = baseZ + lz;
      const id = this.get(wx, wy, wz);
      if (id === AIR) continue;
      const b = BLOCKS[id];
      for (const key in FACES) {
        const f = FACES[key];
        const nid = this.get(wx + f.dir[0], wy + f.dir[1], wz + f.dir[2]);
        const nOpaque = nid === AIR ? false : (BLOCKS[nid] ? BLOCKS[nid].opaque : true);
        if (!(nid === AIR || b.opaque !== nOpaque)) continue;
        const tile = key === 'py' ? b.faces.top : key === 'ny' ? b.faces.bottom : b.faces.side;
        const t = tileUV(tile);
        const arr = b.opaque ? opaque : trans;
        const base = arr.pos.length / 3;
        for (let i = 0; i < 4; i++) {
          const c = f.corners[i];
          arr.pos.push(wx + c[0], wy + c[1], wz + c[2]);
          arr.norm.push(f.normal[0], f.normal[1], f.normal[2]);
          const u = f.uv[i][0], v = f.uv[i][1];
          arr.uv.push(t.u0 + u * (t.u1 - t.u0), t.v0 + v * (t.v1 - t.v0));
        }
        arr.idx.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
      }
    }
    const k = this.key(cx, cz);
    const old = this.meshes.get(k);
    if (old) {
      if (old.opaque) { this.scene.remove(old.opaque); old.opaque.geometry.dispose(); }
      if (old.trans) { this.scene.remove(old.trans); old.trans.geometry.dispose(); }
    }
    const meshes = {};
    if (opaque.pos.length) meshes.opaque = new THREE.Mesh(this.makeGeom(opaque), this.opaqueMaterial);
    if (trans.pos.length) meshes.trans = new THREE.Mesh(this.makeGeom(trans), this.transMaterial);
    if (meshes.opaque) this.scene.add(meshes.opaque);
    if (meshes.trans) this.scene.add(meshes.trans);
    this.meshes.set(k, meshes);
  }

  makeGeom(a) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(a.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(a.norm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(a.uv, 2));
    g.setIndex(a.idx);
    g.computeBoundingSphere();
    return g;
  }

  rebuildAround(x, y, z) {
    const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
    this.buildChunkMesh(cx, cz);
    if (x % CHUNK === 0) this.buildChunkMesh(cx - 1, cz);
    if (x % CHUNK === CHUNK - 1) this.buildChunkMesh(cx + 1, cz);
    if (z % CHUNK === 0) this.buildChunkMesh(cx, cz - 1);
    if (z % CHUNK === CHUNK - 1) this.buildChunkMesh(cx, cz + 1);
  }

  // ---------- streaming autour du joueur ----------
  stream(playerPos) {
    const pcx = Math.floor(playerPos.x / CHUNK), pcz = Math.floor(playerPos.z / CHUNK);
    const R = RENDER_RADIUS;
    for (let dx = -R; dx <= R; dx++) for (let dz = -R; dz <= R; dz++) {
      const cx = pcx + dx, cz = pcz + dz;
      this.ensureChunk(cx, cz);
      const k = this.key(cx, cz);
      if (!this.meshes.has(k)) this.buildChunkMesh(cx, cz);
    }
    // Décharger les chunks trop lointains (les données se régénèrent, les edits persistent)
    for (const k of [...this.meshes.keys()]) {
      const [cx, cz] = k.split(',').map(Number);
      if (Math.abs(cx - pcx) > R + 1 || Math.abs(cz - pcz) > R + 1) {
        const m = this.meshes.get(k);
        if (m.opaque) { this.scene.remove(m.opaque); m.opaque.geometry.dispose(); }
        if (m.trans) { this.scene.remove(m.trans); m.trans.geometry.dispose(); }
        this.meshes.delete(k);
        this.chunks.delete(k);
      }
    }
  }

  // ---------- sauvegarde (localStorage) ----------
  loadEdits() {
    try {
      const raw = localStorage.getItem('minicraft_edits');
      if (!raw) return;
      const data = JSON.parse(raw);
      for (const k in data) {
        const ed = new Map();
        for (const li in data[k]) ed.set(Number(li), data[k][li]);
        this.edits.set(k, ed);
      }
    } catch (e) { /* ignore */ }
  }

  saveEdits() {
    if (this._saveT) return;
    this._saveT = setTimeout(() => {
      this._saveT = null;
      const obj = {};
      for (const [k, ed] of this.edits) {
        if (!ed.size) continue;
        const m = {};
        for (const [li, id] of ed) m[li] = id;
        obj[k] = m;
      }
      try { localStorage.setItem('minicraft_edits', JSON.stringify(obj)); } catch (e) { /* ignore */ }
    }, 600);
  }

  clearSave() {
    this.edits.clear();
    try { localStorage.removeItem('minicraft_edits'); } catch (e) { /* ignore */ }
  }
}

export function createAtlas() { return buildTextureAtlas(); }
