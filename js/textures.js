import * as THREE from '../vendor/three.module.js';

// Atlas de textures généré procéduralement (aucun fichier externe requis).
// 16x16 px par tuile, grille 5x5 (25 tuiles max).

export const TILE = 16;
export const TILES_PER_ROW = 5;
export const ATLAS_SIZE = TILE * TILES_PER_ROW;

export const TILES = {
  GRASS_TOP: 0, GRASS_SIDE: 1, DIRT: 2, STONE: 3, SAND: 4,
  WOOD_TOP: 5, WOOD_SIDE: 6, LEAVES: 7, PLANKS: 8, GLASS: 9,
  BRICK: 10, COBBLE: 11, WATER: 12, COAL_ORE: 13, IRON_ORE: 14, BEDROCK: 15,
  TORCH: 16, WOOL: 17, SNOW: 18, TNT: 19,
  GOLD_ORE: 20, DIAMOND_ORE: 21, FURNACE: 22,
};

const clamp = v => (v < 0 ? 0 : v > 255 ? 255 : v);

export function buildTextureAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_SIZE;
  canvas.height = ATLAS_SIZE;
  const ctx = canvas.getContext('2d');

  let seed = 987654321;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };

  const tileOrigin = index => {
    const col = index % TILES_PER_ROW, row = Math.floor(index / TILES_PER_ROW);
    return { ox: col * TILE, oy: row * TILE };
  };

  const fill = (index, r, g, b, varr, alpha) => {
    alpha = alpha === undefined ? 255 : alpha;
    const { ox, oy } = tileOrigin(index);
    for (let i = 0; i < TILE; i++) for (let j = 0; j < TILE; j++) {
      const n = (rnd() - 0.5) * varr;
      ctx.fillStyle = `rgba(${clamp(r + n) | 0},${clamp(g + n) | 0},${clamp(b + n) | 0},${alpha})`;
      ctx.fillRect(ox + i, oy + j, 1, 1);
    }
  };

  // Herbe (dessus)
  fill(TILES.GRASS_TOP, 70, 140, 45, 30);
  // Terre
  fill(TILES.DIRT, 125, 85, 55, 22);
  // Herbe (côté)
  fill(TILES.GRASS_SIDE, 125, 85, 55, 22);
  {
    const { ox, oy } = tileOrigin(TILES.GRASS_SIDE);
    for (let i = 0; i < TILE; i++) for (let j = 0; j < 4; j++) {
      const n = (rnd() - 0.5) * 30;
      ctx.fillStyle = `rgb(${clamp(70 + n) | 0},${clamp(140 + n) | 0},${clamp(45 + n) | 0})`;
      ctx.fillRect(ox + i, oy + j, 1, 1);
    }
    for (let k = 0; k < 12; k++) {
      const i = Math.floor(rnd() * TILE), j = 4 + Math.floor(rnd() * 3);
      const n = (rnd() - 0.5) * 30;
      ctx.fillStyle = `rgb(${clamp(70 + n) | 0},${clamp(140 + n) | 0},${clamp(45 + n) | 0})`;
      ctx.fillRect(ox + i, oy + j, 1, 1);
    }
  }
  // Pierre
  fill(TILES.STONE, 125, 125, 128, 26);
  // Sable
  fill(TILES.SAND, 220, 205, 150, 18);
  // Bois (dessus) : anneaux
  {
    const { ox, oy } = tileOrigin(TILES.WOOD_TOP);
    const cx = 7.5, cy = 7.5;
    for (let i = 0; i < TILE; i++) for (let j = 0; j < TILE; j++) {
      const d = Math.sqrt((i - cx) ** 2 + (j - cy) ** 2) + rnd() * 1.5;
      const ring = Math.floor(d) % 2 === 0;
      const base = ring ? [150, 110, 60] : [120, 85, 45];
      const n = (rnd() - 0.5) * 18;
      ctx.fillStyle = `rgb(${clamp(base[0] + n) | 0},${clamp(base[1] + n) | 0},${clamp(base[2] + n) | 0})`;
      ctx.fillRect(ox + i, oy + j, 1, 1);
    }
  }
  // Bois (côté)
  {
    const { ox, oy } = tileOrigin(TILES.WOOD_SIDE);
    for (let i = 0; i < TILE; i++) {
      const shade = (i % 4 === 0) ? -22 : 0;
      for (let j = 0; j < TILE; j++) {
        const n = (rnd() - 0.5) * 16;
        ctx.fillStyle = `rgb(${clamp(120 + shade + n) | 0},${clamp(85 + shade + n) | 0},${clamp(50 + shade + n) | 0})`;
        ctx.fillRect(ox + i, oy + j, 1, 1);
      }
    }
  }
  // Feuilles
  {
    const { ox, oy } = tileOrigin(TILES.LEAVES);
    for (let i = 0; i < TILE; i++) for (let j = 0; j < TILE; j++) {
      if (rnd() < 0.12) { ctx.clearRect(ox + i, oy + j, 1, 1); continue; }
      const n = (rnd() - 0.5) * 40;
      ctx.fillStyle = `rgb(${clamp(45 + n) | 0},${clamp(120 + n) | 0},${clamp(35 + n) | 0})`;
      ctx.fillRect(ox + i, oy + j, 1, 1);
    }
  }
  // Planches
  {
    const { ox, oy } = tileOrigin(TILES.PLANKS);
    for (let i = 0; i < TILE; i++) for (let j = 0; j < TILE; j++) {
      const rowLine = (j % 4 === 0);
      const seam = (i === 0 && j < 4);
      let base = [170, 130, 80];
      if (rowLine) base = [140, 100, 55];
      if (seam) base = [150, 110, 65];
      const n = (rnd() - 0.5) * 16;
      ctx.fillStyle = `rgb(${clamp(base[0] + n) | 0},${clamp(base[1] + n) | 0},${clamp(base[2] + n) | 0})`;
      ctx.fillRect(ox + i, oy + j, 1, 1);
    }
  }
  // Verre
  {
    const { ox, oy } = tileOrigin(TILES.GLASS);
    ctx.clearRect(ox, oy, TILE, TILE);
    for (let i = 0; i < TILE; i++) for (let j = 0; j < TILE; j++) {
      const border = (i === 0 || j === 0 || i === TILE - 1 || j === TILE - 1);
      ctx.fillStyle = border ? 'rgba(200,230,240,0.9)' : 'rgba(190,225,235,0.16)';
      ctx.fillRect(ox + i, oy + j, 1, 1);
    }
  }
  // Brique
  {
    const { ox, oy } = tileOrigin(TILES.BRICK);
    for (let i = 0; i < TILE; i++) for (let j = 0; j < TILE; j++) {
      const rowIdx = Math.floor(j / 4);
      const offset = (rowIdx % 2) * 4;
      const mortar = (j % 4 === 0) || (((i + offset) % 8) === 0);
      const base = mortar ? [210, 205, 200] : [165, 55, 45];
      const n = (rnd() - 0.5) * 14;
      ctx.fillStyle = `rgb(${clamp(base[0] + n) | 0},${clamp(base[1] + n) | 0},${clamp(base[2] + n) | 0})`;
      ctx.fillRect(ox + i, oy + j, 1, 1);
    }
  }
  // Pierre brute
  {
    const { ox, oy } = tileOrigin(TILES.COBBLE);
    for (let i = 0; i < TILE; i++) for (let j = 0; j < TILE; j++) {
      const blob = (Math.floor(i / 3) + Math.floor(j / 3)) % 2 === 0;
      const base = blob ? [140, 140, 145] : [110, 110, 115];
      const n = (rnd() - 0.5) * 26;
      ctx.fillStyle = `rgb(${clamp(base[0] + n) | 0},${clamp(base[1] + n) | 0},${clamp(base[2] + n) | 0})`;
      ctx.fillRect(ox + i, oy + j, 1, 1);
    }
  }
  // Eau
  fill(TILES.WATER, 50, 90, 200, 20, 205);
  // Minerais
  const addOre = (index, r, g, b) => {
    const { ox, oy } = tileOrigin(index);
    for (let k = 0; k < 14; k++) {
      const i = Math.floor(rnd() * TILE), j = Math.floor(rnd() * TILE);
      const n = (rnd() - 0.5) * 20;
      ctx.fillStyle = `rgb(${clamp(r + n) | 0},${clamp(g + n) | 0},${clamp(b + n) | 0})`;
      ctx.fillRect(ox + i, oy + j, 1, 1);
    }
  };
  fill(TILES.COAL_ORE, 125, 125, 128, 26); addOre(TILES.COAL_ORE, 30, 30, 35);
  fill(TILES.IRON_ORE, 125, 125, 128, 26); addOre(TILES.IRON_ORE, 190, 170, 120);
  // Bedrock
  fill(TILES.BEDROCK, 55, 55, 58, 30);

  // --- Nouveaux blocs ---
  // Torche
  {
    const { ox, oy } = tileOrigin(TILES.TORCH);
    for (let j = 6; j < 16; j++) for (let i = 6; i < 10; i++) {
      const n = (rnd() - 0.5) * 20;
      ctx.fillStyle = `rgb(${clamp(110 + n) | 0},${clamp(75 + n) | 0},${clamp(40 + n) | 0})`;
      ctx.fillRect(ox + i, oy + j, 1, 1);
    }
    for (let j = 0; j < 9; j++) for (let i = 4; i < 12; i++) {
      const dx = i - 8, dy = j - 4;
      const d = Math.sqrt(dx * dx + (dy * 1.2) * (dy * 1.2));
      if (d < 5) {
        const f = d < 2.5 ? [255, 240, 130] : [230, 130, 30];
        const n = (rnd() - 0.5) * 30;
        ctx.fillStyle = `rgb(${clamp(f[0] + n) | 0},${clamp(f[1] + n) | 0},${clamp(f[2] + n) | 0})`;
        ctx.fillRect(ox + i, oy + j, 1, 1);
      }
    }
  }
  // Laine
  fill(TILES.WOOL, 232, 232, 236, 12);
  // Neige
  fill(TILES.SNOW, 240, 246, 255, 10);
  // TNT
  {
    const { ox, oy } = tileOrigin(TILES.TNT);
    for (let i = 0; i < TILE; i++) for (let j = 0; j < TILE; j++) {
      const n = (rnd() - 0.5) * 16;
      ctx.fillStyle = `rgb(${clamp(195 + n) | 0},${clamp(45 + n) | 0},${clamp(40 + n) | 0})`;
      ctx.fillRect(ox + i, oy + j, 1, 1);
    }
    for (let i = 0; i < TILE; i++) for (let j = 6; j < 10; j++) {
      ctx.fillStyle = 'rgb(40,40,45)'; ctx.fillRect(ox + i, oy + j, 1, 1);
    }
    ctx.fillStyle = '#fff'; ctx.font = '5px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('TNT', ox + 8, oy + 9);
  }
  // Minerais rares : or et diamant
  fill(TILES.GOLD_ORE, 125, 125, 128, 26); addOre(TILES.GOLD_ORE, 250, 205, 50);
  fill(TILES.DIAMOND_ORE, 125, 125, 128, 26); addOre(TILES.DIAMOND_ORE, 95, 235, 230);
  // Four
  {
    const { ox, oy } = tileOrigin(TILES.FURNACE);
    fill(TILES.FURNACE, 112, 112, 116, 22);
    ctx.fillStyle = 'rgb(150,150,155)'; ctx.fillRect(ox, oy, TILE, 3);
    ctx.fillStyle = 'rgb(30,30,34)'; ctx.fillRect(ox + 3, oy + 6, 10, 8);
    for (let i = 4; i < 12; i++) for (let j = 10; j < 14; j++) {
      const glow = j > 11 ? [255, 170, 40] : [235, 110, 25];
      const n = (rnd() - 0.5) * 40;
      ctx.fillStyle = `rgb(${clamp(glow[0] + n) | 0},${clamp(glow[1] + n) | 0},${clamp(glow[2] + n) | 0})`;
      ctx.fillRect(ox + i, oy + j, 1, 1);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  return tex;
}

export function tileUV(index) {
  const col = index % TILES_PER_ROW, row = Math.floor(index / TILES_PER_ROW);
  const u0 = col / TILES_PER_ROW;
  const v1 = 1 - row / TILES_PER_ROW;
  const u1 = (col + 1) / TILES_PER_ROW;
  const v0 = 1 - (row + 1) / TILES_PER_ROW;
  return { u0, v0, u1, v1 };
}
