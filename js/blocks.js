// Définition des blocs. Les tuiles sont les indices dans l'atlas de textures.
// faces: { top, bottom, side } -> index de tuile (voir textures.js).
// solid  : bloque le joueur (collision)
// opaque : utilisé pour le culling des faces (un bloc opaque masque ses voisins)

export const AIR = 0;

export const BLOCKS = [
  null, // 0
  { name: 'Herbe',      solid: true,  opaque: true,  faces: { top: 0,  bottom: 2, side: 1 } },
  { name: 'Terre',      solid: true,  opaque: true,  faces: { top: 2,  bottom: 2, side: 2 } },
  { name: 'Pierre',     solid: true,  opaque: true,  faces: { top: 3,  bottom: 3, side: 3 } },
  { name: 'Sable',      solid: true,  opaque: true,  faces: { top: 4,  bottom: 4, side: 4 } },
  { name: 'Bois',       solid: true,  opaque: true,  faces: { top: 5,  bottom: 5, side: 6 } },
  { name: 'Feuilles',   solid: true,  opaque: false, faces: { top: 7,  bottom: 7, side: 7 } },
  { name: 'Eau',        solid: false, opaque: false, faces: { top: 12, bottom: 12, side: 12 } },
  { name: 'Planches',   solid: true,  opaque: true,  faces: { top: 8,  bottom: 8, side: 8 } },
  { name: 'Verre',      solid: true,  opaque: false, faces: { top: 9,  bottom: 9, side: 9 } },
  { name: 'Brique',     solid: true,  opaque: true,  faces: { top: 10, bottom: 10, side: 10 } },
  { name: 'Pierre brute', solid: true, opaque: true, faces: { top: 11, bottom: 11, side: 11 } },
  { name: 'Bedrock',    solid: true,  opaque: true,  faces: { top: 15, bottom: 15, side: 15 } },
  { name: 'Charbon',    solid: true,  opaque: true,  faces: { top: 13, bottom: 13, side: 13 } },
  { name: 'Fer',        solid: true,  opaque: true,  faces: { top: 14, bottom: 14, side: 14 } },
  { name: 'Torche',     solid: false, opaque: false, faces: { top: 16, bottom: 16, side: 16 } },
  { name: 'Laine',      solid: true,  opaque: true,  faces: { top: 17, bottom: 17, side: 17 } },
  { name: 'Neige',      solid: true,  opaque: true,  faces: { top: 18, bottom: 18, side: 18 } },
  { name: 'TNT',        solid: true,  opaque: true,  faces: { top: 19, bottom: 19, side: 19 } },
];

// Couleur de preview pour la hotbar (HTML).
export const BLOCK_COLORS = {
  1: '#4a8c2c', 2: '#7d5537', 3: '#7d7d80', 4: '#dccd96', 5: '#78552d',
  6: '#2f7823', 7: '#325ac8', 8: '#aa8250', 9: '#bfe1eb', 10: '#a5372d',
  11: '#8c8c8f', 12: '#37373a', 13: '#4a4a4d', 14: '#beaa78',
  15: '#ffcc55', 16: '#eeeeee', 17: '#f5f9ff', 18: '#cc2222',
};

export function isSolid(id) { return id !== AIR && BLOCKS[id].solid; }
export function isOpaque(id) { return id !== AIR && BLOCKS[id].opaque; }
