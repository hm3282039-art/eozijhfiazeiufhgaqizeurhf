/**
 * Feuille de route in-game — mise à jour à chaque lot pour que le joueur voie que la MAJ est passée.
 * Le commit hash est injecté au build (voir vite.config define) et affiché dans le hub.
 */
export const GAME_VERSION = {
  commit: '9c69d15',
  shortCommit: '9c69d15',
  date: '2026-12-11',
  lots: [
    { id: 1, range: '1-20', title: 'Rayons + brume + oiseaux', status: 'done' as const, commit: 'a7c3705' },
    { id: 2, range: '21-40', title: 'Feuilles, aurore, soleil, lune, phare, cristal', status: 'done' as const, commit: '9c69d15' },
    { id: 3, range: '41-60', title: 'Fissure, lave, givre, bloom, grain', status: 'done' as const, commit: '9c69d15' },
    { id: 4, range: '61-80', title: 'Herbe, fleur, nuages, arc-en-ciel, feu & fumée', status: 'done' as const, commit: '9c69d15' },
    { id: 5, range: '81-100', title: 'Corde, papier, fil or, constellations, météore, dragon', status: 'done' as const, commit: '9c69d15' },
  ],
  next: 'Graphismes 101-200 : VFX combat + UI polish — Campagne & Invocation PREMIUM fait ✅',
} as const;

export const GITHACK_URL = `https://rawcdn.githack.com/hm3282039-art/eozijhfiazeiufhgaqizeurhf/${GAME_VERSION.commit}/dist/index.html`;
