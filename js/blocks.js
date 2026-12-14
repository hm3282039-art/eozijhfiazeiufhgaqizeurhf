// Définition des blocs. Les tuiles sont les indices dans l'atlas de textures.
// faces: { top, bottom, side } -> index de tuile (voir textures.js).
// solid  : bloque le joueur (collision)
// opaque : utilisé pour le culling des faces (un bloc opaque masque ses voisins)
// item   : objet non posable (outils, nourriture, bâtons)

export const AIR = 0;

// Identifiants utiles
export const GOLD_ORE = 19, DIAMOND_ORE = 20;
export const PICKAXE = 21, SWORD = 22, AXE = 23;
export const STICK = 24, MEAT_RAW = 25, MEAT_COOKED = 26, FURNACE = 27;

export const BLOCKS = [
  null, // 0
  { name: 'Herbe',      solid: true,  opaque: true,  faces: { top: 0,  bottom: 2,  side: 1 } },
  { name: 'Terre',      solid: true,  opaque: true,  faces: { top: 2,  bottom: 2,  side: 2 } },
  { name: 'Pierre',     solid: true,  opaque: true,  faces: { top: 3,  bottom: 3,  side: 3 } },
  { name: 'Sable',      solid: true,  opaque: true,  faces: { top: 4,  bottom: 4,  side: 4 } },
  { name: 'Bois',       solid: true,  opaque: true,  faces: { top: 5,  bottom: 5,  side: 6 } },
  { name: 'Feuilles',   solid: true,  opaque: false, faces: { top: 7,  bottom: 7,  side: 7 } },
  { name: 'Eau',        solid: false, opaque: false, faces: { top: 12, bottom: 12, side: 12 } },
  { name: 'Planches',   solid: true,  opaque: true,  faces: { top: 8,  bottom: 8,  side: 8 } },
  { name: 'Verre',      solid: true,  opaque: false, faces: { top: 9,  bottom: 9,  side: 9 } },
  { name: 'Brique',     solid: true,  opaque: true,  faces: { top: 10, bottom: 10, side: 10 } },
  { name: 'Pierre brute', solid: true, opaque: true, faces: { top: 11, bottom: 11, side: 11 } },
  { name: 'Bedrock',    solid: true,  opaque: true,  faces: { top: 15, bottom: 15, side: 15 } },
  { name: 'Charbon',    solid: true,  opaque: true,  faces: { top: 13, bottom: 13, side: 13 } },
  { name: 'Fer',        solid: true,  opaque: true,  faces: { top: 14, bottom: 14, side: 14 } },
  { name: 'Torche',     solid: false, opaque: false, faces: { top: 16, bottom: 16, side: 16 } },
  { name: 'Laine',      solid: true,  opaque: true,  faces: { top: 17, bottom: 17, side: 17 } },
  { name: 'Neige',      solid: true,  opaque: true,  faces: { top: 18, bottom: 18, side: 18 } },
  { name: 'TNT',        solid: true,  opaque: true,  faces: { top: 19, bottom: 19, side: 19 } },
  { name: 'Or',         solid: true,  opaque: true,  faces: { top: 20, bottom: 20, side: 20 } },
  { name: 'Diamant',    solid: true,  opaque: true,  faces: { top: 21, bottom: 21, side: 21 } },
  { name: 'Pioche',     item: true, solid: false, opaque: false },
  { name: 'Épée',       item: true, solid: false, opaque: false },
  { name: 'Hache',      item: true, solid: false, opaque: false },
  { name: 'Bâton',      item: true, solid: false, opaque: false },
  { name: 'Viande crue',  item: true, solid: false, opaque: false },
  { name: 'Viande cuite', item: true, solid: false, opaque: false },
  { name: 'Four',       solid: true,  opaque: true,  faces: { top: 22, bottom: 22, side: 22 } },
];

// Couleur de preview pour la hotbar (HTML).
export const BLOCK_COLORS = {
  1: '#4a8c2c', 2: '#7d5537', 3: '#7d7d80', 4: '#dccd96', 5: '#78552d',
  6: '#2f7823', 7: '#325ac8', 8: '#aa8250', 9: '#bfe1eb', 10: '#a5372d',
  11: '#8c8c8f', 12: '#37373a', 13: '#4a4a4d', 14: '#beaa78',
  15: '#ffcc55', 16: '#eeeeee', 17: '#f5f9ff', 18: '#cc2222',
  19: '#f2d33c', 20: '#5ee6dd', 21: '#a8a8ac', 22: '#c9c9ce', 23: '#a5814f',
  24: '#8a6a3a', 25: '#e07a7a', 26: '#b07040', 27: '#7a7a80',
};

// Durabilité maximale des outils.
export const TOOL_MAX = { [PICKAXE]: 120, [SWORD]: 90, [AXE]: 110 };

// Temps de casse (secondes) par bloc — Infinity = indestructible.
export const HARDNESS = {
  1: 0.4, 2: 0.45, 3: 2.2, 4: 0.4, 5: 1.0, 6: 0.15, 7: 0.4, 8: 1.0,
  9: 0.5, 10: 1.2, 11: 2.4, 12: Infinity, 13: 2.6, 14: 3.0, 15: 0.25,
  16: 0.4, 17: 0.3, 18: 0.2, 19: 2.8, 20: 3.2, 27: 1.5,
};
const PICKAXE_BLOCKS = new Set([3, 10, 11, 13, 14, 19, 20, 27]);
const AXE_BLOCKS = new Set([5, 8]);

// Quel outil ce bloc use-t-il ? (pour l'usure à la casse)
export function usesTool(id) {
  if (PICKAXE_BLOCKS.has(id)) return PICKAXE;
  if (AXE_BLOCKS.has(id)) return AXE;
  return null;
}

// Temps de casse avec les outils possédés : tools = { pick, axe }.
export function breakTime(id, tools) {
  let t = HARDNESS[id] !== undefined ? HARDNESS[id] : 0.5;
  if (t === Infinity) return Infinity;
  if (tools) {
    if (tools.pick && PICKAXE_BLOCKS.has(id)) t *= 0.3;
    if (tools.axe && AXE_BLOCKS.has(id)) t *= 0.4;
  }
  return Math.max(0.05, t);
}

export function isSolid(id) { return id !== AIR && BLOCKS[id].solid; }
export function isOpaque(id) { return id !== AIR && BLOCKS[id].opaque; }
