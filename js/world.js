import * as THREE from '../vendor/three.module.js';
import { BLOCKS, AIR, isSolid } from './blocks.js';
import { buildTextureAtlas, tileUV } from './textures.js';
import { makeNoise2D, mulberry32 } from './noise.js';

// Dimensions du monde (en blocs).
export const CHUNK = 16;
export const CHUNKS_X = 8, CHUNKS_Z = 8;
export const WX = CHUNK * CHUNKS_X;     // 128
export const WZ = CHUNK * CHUNKS_Z;     // 128
export const WY = 64;                   // hauteur
export const SEA_LEVEL = 22;

// Faces d'un cube voxel : direction, normale, 4 coins (winding CCW vu de l'extérieur),
// et mapping UV (u,v en 0/1) pour garder le "haut" du bloc vers le haut.
const FACES = {
  px: { dir: [1, 0, 0],  normal: [1, 0, 0],  corners: [[1, 1, 1], [1, 0, 1], [1, 1, 0], [1, 0, 0]], uv: [[0, 1], [0, 0], [1, 1], [1, 0]] },
  nx: { dir: [-1, 0, 0], normal: [-1, 0, 0], corners: [[0, 1, 0], [0, 0, 0], [0, 1, 1], [0, 0, 1]], uv: [[0, 1], [0, 0], [1, 1], [1, 0]] },
  py: { dir: [0, 1, 0],  normal: [0, 1, 0],  corners: [[0, 1, 1], [1, 1, 1], [0, 1, 0], [1, 1, 0]], uv: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  ny: { dir: [0, -1, 0], normal: [0, -1, 0], corners: [[1, 0, 1], [0, 0, 1], [1, 0, 0], [0, 0, 0]], uv: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  pz: { dir: [0, 0, 1],  normal: [0, 0, 1],  corners: [[0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], uv: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  nz: { dir: [0, 0, -1], normal: [0, 0, -1], corners: [[1, 0, 0], [0, 0, 0], [1, 1, 0], [0, 1, 0]], uv: [[1, 0], [0, 0], [1, 1], [0, 1]] },
};

export class World {
  constructor() {
    this.data = new Uint8Array(WX * WY * WZ);
    this.opaqueMaterial = null;
    this.transMaterial = null;
    this.meshes = new Map();   // "cx,cz" -> { opaque, trans }
    this.generate();
  }

  idx(x, y, z) { return x + WX * (z + WZ * y); }

  get(x, y, z) {
    if (x < 0 || y < 0 || z < 0 || x >= WX || y >= WY || z >= WZ) return AIR;
    return this.data[this.idx(x, y, z)];
  }

  set(x, y, z, id) {
    if (x < 0 || y < 0 || z < 0 || x >= WX || y >= WY || z >= WZ) return;
    this.data[this.idx(x, y, z)] = id;
  }

  generate() {
    const noise = makeNoise2D(2024);
    const rng = mulberry32(777);
    const heightAt = (x, z) => {
      let h = 0, amp = 1, freq = 0.012, sum = 0;
      for (let o = 0; o < 4; o++) { h += noise(x * freq, z * freq) * amp; sum += amp; amp *= 0.5; freq *= 2; }
      // Amplitude 16, moyenne ~+2 au-dessus de la mer : collines, lacs et plages.
      return Math.floor(SEA_LEVEL + 2 + (h / sum) * 16);
    };

    for (let x = 0; x < WX; x++) for (let z = 0; z < WZ; z++) {
      const h = heightAt(x, z);
      for (let y = 0; y <= h; y++) {
        let id;
        if (y === 0) id = 12;            // bedrock
        else if (y < h - 3) id = 3;      // pierre
        else if (y < h) id = 2;          // terre
        else id = 1;                     // herbe
        if (id === 3 && rng() < 0.04) id = rng() < 0.6 ? 13 : 14; // minerais
        this.set(x, y, z, id);
      }
      // Plage de sable uniquement sur les colonnes sous le niveau de l'eau
      if (h < SEA_LEVEL) {
        for (let y = Math.max(1, h - 2); y <= h; y++) this.set(x, y, z, 4);
      }
      // Eau jusqu'au niveau de la mer
      for (let y = h + 1; y <= SEA_LEVEL; y++) this.set(x, y, z, 7);
    }

    // Arbres
    for (let x = 3; x < WX - 3; x++) for (let z = 3; z < WZ - 3; z++) {
      if (rng() < 0.018) {
        const h = heightAt(x, z);
        if (this.get(x, h, z) === 1 && h > SEA_LEVEL + 2) this.placeTree(x, h + 1, z, rng);
      }
    }
  }

  placeTree(x, y, z, rng) {
    const th = 4 + Math.floor(rng() * 3);
    for (let i = 0; i < th; i++) this.set(x, y + i, z, 5);
    const top = y + th;
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (let dy = -2; dy <= 1; dy++) {
      if (Math.abs(dx) + Math.abs(dz) + Math.abs(dy) > 4) continue;
      const xx = x + dx, yy = top + dy, zz = z + dz;
      if (this.get(xx, yy, zz) === AIR) this.set(xx, yy, zz, 6);
    }
  }

  buildMaterials(atlas) {
    this.opaqueMaterial = new THREE.MeshLambertMaterial({ map: atlas, alphaTest: 0.5 });
    this.transMaterial = new THREE.MeshLambertMaterial({ map: atlas, transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide });
  }

  buildAll(scene) {
    for (let cx = 0; cx < CHUNKS_X; cx++) for (let cz = 0; cz < CHUNKS_Z; cz++) this.buildChunk(scene, cx, cz);
  }

  buildChunk(scene, cx, cz) {
    const opaque = { pos: [], norm: [], uv: [], idx: [] };
    const trans = { pos: [], norm: [], uv: [], idx: [] };

    for (let x = 0; x < CHUNK; x++) for (let y = 0; y < WY; y++) for (let z = 0; z < CHUNK; z++) {
      const wx = cx * CHUNK + x, wz = cz * CHUNK + z;
      const id = this.get(wx, y, wz);
      if (id === AIR) continue;
      const b = BLOCKS[id];

      for (const key in FACES) {
        const f = FACES[key];
        const nid = this.get(wx + f.dir[0], y + f.dir[1], wz + f.dir[2]);
        const nOpaque = nid === AIR ? false : (BLOCKS[nid] ? BLOCKS[nid].opaque : true);
        // On dessine la face si le voisin est de l'air, ou si l'opacité diffère.
        if (!(nid === AIR || b.opaque !== nOpaque)) continue;

        const tile = key === 'py' ? b.faces.top : key === 'ny' ? b.faces.bottom : b.faces.side;
        const t = tileUV(tile);
        const arr = b.opaque ? opaque : trans;
        const base = arr.pos.length / 3;

        for (let i = 0; i < 4; i++) {
          const c = f.corners[i];
          arr.pos.push(wx + c[0], y + c[1], wz + c[2]);
          arr.norm.push(f.normal[0], f.normal[1], f.normal[2]);
          const u = f.uv[i][0], v = f.uv[i][1];
          arr.uv.push(t.u0 + u * (t.u1 - t.u0), t.v0 + v * (t.v1 - t.v0));
        }
        arr.idx.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
      }
    }

    const key = cx + ',' + cz;
    if (this.meshes.has(key)) {
      const m = this.meshes.get(key);
      if (m.opaque) { scene.remove(m.opaque); m.opaque.geometry.dispose(); }
      if (m.trans) { scene.remove(m.trans); m.trans.geometry.dispose(); }
    }
    const meshes = {};
    if (opaque.pos.length) meshes.opaque = new THREE.Mesh(this.makeGeom(opaque), this.opaqueMaterial);
    if (trans.pos.length) meshes.trans = new THREE.Mesh(this.makeGeom(trans), this.transMaterial);
    if (meshes.opaque) scene.add(meshes.opaque);
    if (meshes.trans) scene.add(meshes.trans);
    this.meshes.set(key, meshes);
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

  rebuildAround(scene, x, y, z) {
    const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
    this.buildChunk(scene, cx, cz);
    if (x % CHUNK === 0 && cx > 0) this.buildChunk(scene, cx - 1, cz);
    if (x % CHUNK === CHUNK - 1 && cx < CHUNKS_X - 1) this.buildChunk(scene, cx + 1, cz);
    if (z % CHUNK === 0 && cz > 0) this.buildChunk(scene, cx, cz - 1);
    if (z % CHUNK === CHUNK - 1 && cz < CHUNKS_Z - 1) this.buildChunk(scene, cx, cz + 1);
  }

  groundHeight(x, z) {
    for (let y = WY - 1; y >= 0; y--) if (isSolid(this.get(x, y, z))) return y;
    return 0;
  }
}

// Réutilisé par game.js pour générer l'atlas une seule fois.
export function createAtlas() { return buildTextureAtlas(); }
