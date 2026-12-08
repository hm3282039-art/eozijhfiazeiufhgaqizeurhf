import type { EquipmentIconId } from '../core/types';

/**
 * Crisp 16×16 pixel-art SVG icon library (`shape-rendering="crispEdges"`).
 * Zero network cost, unified 32-bit RPG aesthetic across all 6 rarities & 4 slots.
 */
function pxGrid(rows: string[], palette: Record<string, string>): string {
  const rects: string[] = [];
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y];
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      const fill = palette[ch];
      if (!fill) {
        x++;
        continue;
      }
      let w = 1;
      while (x + w < row.length && row[x + w] === ch) w++;
      rects.push(`<rect x="${x}" y="${y}" width="${w}" height="1" fill="${fill}"/>`);
      x += w;
    }
  }
  return `<svg class="gear-px-svg" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">${rects.join('')}</svg>`;
}

// ---- WEAPON SILHOUETTES ----
const SWORD_SHAPE = [
  '.............oo.',
  '............oWWo',
  '...........oWGWo',
  '..........oWGGWo',
  '.........oWGgGo.',
  '........oWGgGo..',
  '.......oWGgGo...',
  '......oWGgGo....',
  '...oo.oWgGo.....',
  '..oAAoWgGo......',
  '...oAAggo.......',
  '...oHAAo........',
  '..oHHAoAAo......',
  '.oHBo..oo.......',
  '.oBo............',
  '..o.............',
];

const GREATSWORD_SHAPE = [
  '............ooo.',
  '...........oWWWo',
  '..........oWCWWo',
  '.........oWGCCWo',
  '........oWGWCWo.',
  '.......oWGWCGo..',
  '......oWGWCGo...',
  '.....oWGWCGo....',
  '..oooWGWCGo.....',
  '.oAAAWGggo......',
  '..oAAWCAo.......',
  '...oHAAoAAo.....',
  '..oHHAo.oAAo....',
  '.oHHo....oo.....',
  '.oBBo...........',
  '..oo............',
];

const SPEAR_SHAPE = [
  '.............ooo',
  '............oWWo',
  '...........oWCCo',
  '..........oWGWGo',
  '.........oWGGGo.',
  '.........oAAAo..',
  '........oHGo....',
  '.......oHGo.....',
  '......oHGo......',
  '.....oHGo.......',
  '....oHGo........',
  '...oHGo.........',
  '..oHGo..........',
  '.oHGo...........',
  '.oBo............',
  '..o.............',
];

const AXE_SHAPE = [
  '..........oooo..',
  '........ooWWWWo.',
  '.......oWWGGGGWo',
  '......oWGGCCCCGo',
  '......oWGGgGGGGo',
  '......oWgGoGWWo.',
  '.......oooHGo...',
  '........oHGo....',
  '.......oHGo.....',
  '......oHGo......',
  '.....oHGo.......',
  '....oHGo........',
  '...oHGo.........',
  '..oHGo..........',
  '.oBBo...........',
  '..oo............',
];

const KATANA_SHAPE = [
  '..............oo',
  '.............oWo',
  '............oWCo',
  '...........oWCo.',
  '..........oWCco.',
  '.........oWCco..',
  '........oWCco...',
  '.......oWCco....',
  '......oWCco.....',
  '....ooWCco......',
  '...oAAcco.......',
  '...oHAAo........',
  '..oHHAo.........',
  '.oHBo...........',
  '.oBo............',
  '..o.............',
];

const DAGGERS_SHAPE = [
  '.............oo.',
  '..oo........oWWo',
  '.oWWo......oWCWo',
  '.oWCWo....oWCco.',
  '..oWCco..oWCco..',
  '...oWCcooWCco...',
  '....oWCCWCco....',
  '...ooAAcAAoo....',
  '..oAAoHHAoAAo...',
  '...oooHHoooo....',
  '....oHooHo......',
  '...oHo..oHo.....',
  '..oBo....oBo....',
  '...o......o.....',
  '................',
  '................',
];

const STAFF_SHAPE = [
  '..........oooo..',
  '.........oGGGGoo',
  '........oGWWWWGo',
  '.......oGWCCCWGo',
  '.......oGWCWCWGo',
  '.......oGWCCCWGo',
  '........oGWWWGGo',
  '.......oGgGGGGoo',
  '......oHGo..oo..',
  '.....oHGo.......',
  '....oHGo........',
  '...oHGo.........',
  '..oHGo..........',
  '.oHGo...........',
  '.oGo............',
  '..o.............',
];

const GRIMOIRE_SHAPE = [
  '................',
  '...oooooooooo...',
  '..oGGGGGGGGWWo..',
  '..oGMMMMMMGWWo..',
  '..oGMCCCCMGPPo..',
  '..oGMCWWCMGWWo..',
  '..oGMCWWCMGPPo..',
  '..oGMCCCCMGWWo..',
  '..oGMmGGmMGPPo..',
  '..oGMmGGmMGWWo..',
  '..oGmmGGmmGPPo..',
  '..oGmmmmmmGWWo..',
  '..oGGGGGGGGWWo..',
  '...ooooooooooo..',
  '................',
  '................',
];

const HAMMER_SHAPE = [
  '........oooooo..',
  '.......oGGGGGGoo',
  '......oGWWFFWWGo',
  '.....oGWFFGGFFGo',
  '.....oGFFGGGGFFo',
  '......oGWWFFWWGo',
  '......oGGGGGGGo.',
  '.....oHGoGooo...',
  '....oHGo........',
  '...oHGo.........',
  '..oHGo..........',
  '.oHGo...........',
  '.oGo............',
  '.oBo............',
  '..o.............',
  '................',
];

// ---- ARMOR SILHOUETTES ----
const ARMOR_SHAPE = [
  '....oo....oo....',
  '...oAAooooAAo...',
  '..oAWWAAAAWWAo..',
  '.oAWMMAGGGAMWAo.',
  '.oAMMMGWWGMMMAo.',
  '.oAmmMGCCGMMmAo.',
  '..oooMGWWGMooo..',
  '....oMGGGGMo....',
  '....oMMMMMMo....',
  '....oMGmmGMo....',
  '....oAAmmAAo....',
  '...oAMMGmMMAo...',
  '...oAmMGGMmAo...',
  '...oAmmGGmmAo...',
  '....ooo..ooo....',
  '................',
];

const ROBE_SHAPE = [
  '.....oo..oo.....',
  '....oAAooAAo....',
  '...oAWWAAWWAo...',
  '..oAMMMGGMMMAo..',
  '.oAMmmGWWGmmMAo.',
  '.oAm.oMGGMo.mAo.',
  '..o..oMCCMo..o..',
  '....oAMGGMAo....',
  '....oAMMMMAo....',
  '...oAMMGGMMAo...',
  '...oAmMGWGmAo...',
  '..oAmmMGWGmmAo..',
  '..oAAmMGGMmAAo..',
  '..oWWAmGGmAWWo..',
  '...oooooooooo...',
  '................',
];

// ---- HELM SILHOUETTES ----
const HELM_SHAPE = [
  '......oooo......',
  '....ooAAAAoo....',
  '...oAWWWWWWAo...',
  '..oAWMMMMMMWAo..',
  '.oAMMMGGGGMMMAo.',
  '.oAMMGWWWWGMMAo.',
  '.oAMmGCCCCGmMAo.',
  '.oAMmMGGGGMmMAo.',
  '.oAMmmooooomMAo.',
  '.oAMmo....omMAo.',
  '..oAMo....oMAo..',
  '..oAAo....oAAo..',
  '...oo......oo...',
  '................',
  '................',
  '................',
];

const VISOR_SHAPE = [
  '...oo......oo...',
  '..oWWo.oo.oWWo..',
  '..oAAooAAooAAo..',
  '...oAWWWWWWAo...',
  '..oAMMMGGMMMAo..',
  '.oAMmGCCCCGmMAo.',
  '.oAMmCWCCWCmMAo.',
  '.oAMmmGGGGmmMAo.',
  '..oAMmooooomAo..',
  '..oAMo.oo.oMAo..',
  '...oAo....oAo...',
  '....o......o....',
  '................',
  '................',
  '................',
  '................',
];

const CIRCLET_SHAPE = [
  '................',
  '.......oo.......',
  '......oWWo......',
  '....ooWCCWoo....',
  '...oAAWCCWAAo...',
  '..oAWWAAAAWWAo..',
  '.oAGMMGGGGMMGAo.',
  '.oAGmMooooMmGAo.',
  '.oAGoo....ooGAo.',
  '..oAo......oAo..',
  '..oAo......oAo..',
  '...o........o...',
  '................',
  '................',
  '................',
  '................',
];

// ---- RELIC SILHOUETTES ----
const RING_SHAPE = [
  '......oooo......',
  '.....oWWWWo.....',
  '....oWCCCCWo....',
  '....oWCWWCWo....',
  '.....oWCCWo.....',
  '....ooGGGGoo....',
  '...oGGWWWWGGo...',
  '..oGGoo..ooGGo..',
  '..oGo......oGo..',
  '..oGo......oGo..',
  '..oGgo....ogGo..',
  '...oGggooggGo...',
  '....ooGGGGoo....',
  '......oooo......',
  '................',
  '................',
];

const CHALICE_SHAPE = [
  '....oooooooo....',
  '...oGGWWWWGGo...',
  '...oGWWCCWWGo...',
  '...oGGCCCCGGo...',
  '....oGWWWWGo....',
  '....oGGggGGo....',
  '.....oGggGo.....',
  '......oGGo......',
  '......oGGo......',
  '.....oGWWGo.....',
  '....oGGggGGo....',
  '...oGGGGGGGGo...',
  '...oooooooooo...',
  '................',
  '................',
  '................',
];

const ORB_SHAPE = [
  '.....oooooo.....',
  '...ooGGGGGGoo...',
  '..oGGWWWWCCGGoo.',
  '.oGWWCCCWWCCGGoo',
  '.oGWCCWWWWCCCGo.',
  '.oGCCCWWWWCCCGo.',
  '.oGCCCCCCCCccGo.',
  '.oGCCcCCCCcccGo.',
  '..oGGccccccGGo..',
  '...ooGGGGGGoo...',
  '....oGWWWWGo....',
  '...oGGGGGGGGo...',
  '....oooooooo....',
  '................',
  '................',
  '................',
];

const ASTROLABE_SHAPE = [
  '......oooo......',
  '....ooGGGGoo....',
  '...oGGoWWoGGo...',
  '..oGo.oCCo.oGo..',
  '.oGo.oGWWGo.oGo.',
  '.oGooGWCCWGooGo.',
  'oGGWWWCWWCWWWGG.',
  'oGGo.oWCCWo.oGGo',
  '.oGo.oGWWGo.oGo.',
  '.oGo..oGGo..oGo.',
  '..oGoo.oo.ooGo..',
  '...oGGo..oGGo...',
  '....ooGGGGoo....',
  '......oGGo......',
  '.......oo.......',
  '................',
];

const PRISM_SHAPE = [
  '.......oo.......',
  '......oWWo......',
  '.....oWPPWo.....',
  '....oWPPCCWo....',
  '...oWPPWWCCWo...',
  '..oWGGPWWCCGWo..',
  '.oWGGPPWWCCGGWo.',
  '.oWGPPPWWCCCGWo.',
  '..oWGGPWWCCGWo..',
  '...oWGGPPGGWo...',
  '....oWGGGGWo....',
  '.....oWGgWo.....',
  '......oGGo......',
  '.......oo.......',
  '................',
  '................',
];

const ICONS: Record<EquipmentIconId, string> = {
  // Weapons
  sword_solar: pxGrid(SWORD_SHAPE, {
    o: '#1b1108', W: '#fffbe6', G: '#f5c762', g: '#c88b2a', A: '#ffe294', H: '#7d2828', B: '#f5c762',
  }),
  sword_emerald: pxGrid(SWORD_SHAPE, {
    o: '#081b12', W: '#ebfff5', G: '#5ce39d', g: '#269460', A: '#e2c978', H: '#2b4738', B: '#7ef7b8',
  }),
  sword_zenith: pxGrid(SWORD_SHAPE, {
    o: '#220b06', W: '#ffffff', G: '#ffae38', g: '#e65a1c', A: '#fff0a8', H: '#a62828', B: '#ffe27a',
  }),
  greatsword_mythic: pxGrid(GREATSWORD_SHAPE, {
    o: '#1f0716', W: '#ffffff', C: '#ff749c', G: '#ffd262', g: '#80eaff', A: '#ffe8a3', H: '#4a1738', B: '#ff7aa8',
  }),
  spear_sun: pxGrid(SPEAR_SHAPE, {
    o: '#1d1206', W: '#fffce8', C: '#ffdf78', G: '#f0b13a', A: '#ffe8a8', H: '#8c5324', B: '#ffd262',
  }),
  axe_alabaster: pxGrid(AXE_SHAPE, {
    o: '#1f1008', W: '#ffffff', G: '#f2c96b', g: '#b87d28', C: '#ff8a36', H: '#6e4020', B: '#ffe08a',
  }),
  katana_eclipse: pxGrid(KATANA_SHAPE, {
    o: '#0c0b1e', W: '#e8fbff', C: '#6ed0ff', c: '#4e67d4', A: '#b99cff', H: '#271f4d', B: '#82d0ff',
  }),
  daggers_emerald: pxGrid(DAGGERS_SHAPE, {
    o: '#071a14', W: '#ecfff8', C: '#58e3a8', c: '#258768', A: '#b8e8d4', H: '#1d3830', B: '#6ff7bc',
  }),
  blade_saphir: pxGrid(KATANA_SHAPE, {
    o: '#081326', W: '#f0fbff', C: '#5cc8ff', c: '#1f6fd4', A: '#a8e4ff', H: '#16315e', B: '#70d8ff',
  }),
  blade_noctis: pxGrid(KATANA_SHAPE, {
    o: '#110620', W: '#ffffff', C: '#d6a4ff', c: '#7f42e6', A: '#7ef2ff', H: '#1e1038', B: '#ffe28a',
  }),
  staff_rift: pxGrid(STAFF_SHAPE, {
    o: '#140c24', G: '#f0c462', g: '#a67622', W: '#f4f0ff', C: '#8bf2e6', H: '#5b3ea8',
  }),
  staff_emerald: pxGrid(STAFF_SHAPE, {
    o: '#081a12', G: '#72e3a4', g: '#2d8a5b', W: '#f2fff8', C: '#a8ffda', H: '#52402a',
  }),
  staff_prism: pxGrid(STAFF_SHAPE, {
    o: '#1c081a', G: '#ffd26e', g: '#ff749c', W: '#ffffff', C: '#7ff2ff', H: '#7a3ec9',
  }),
  grimoire_rift: pxGrid(GRIMOIRE_SHAPE, {
    o: '#140b24', G: '#f2c862', M: '#5f3ea8', m: '#38216e', C: '#7ff2e8', W: '#fff9ec', P: '#d4c8b4',
  }),
  hammer_alabaster: pxGrid(HAMMER_SHAPE, {
    o: '#210e06', G: '#f5cf6e', W: '#fff8e0', F: '#ff6c24', H: '#995c24', B: '#ffd978',
  }),

  // Armors
  plate_solar: pxGrid(ARMOR_SHAPE, {
    o: '#1c1208', A: '#f5c762', W: '#fff8e0', M: '#ded6c8', m: '#9e9280', G: '#e6a832', C: '#ffae38',
  }),
  plate_emerald: pxGrid(ARMOR_SHAPE, {
    o: '#091a12', A: '#68e3a2', W: '#eafff3', M: '#3b6e55', m: '#234736', G: '#e0c26c', C: '#7fffc0',
  }),
  plate_saphir: pxGrid(ARMOR_SHAPE, {
    o: '#081224', A: '#68cbff', W: '#ebf8ff', M: '#3a5c91', m: '#213961', G: '#b0d8ff', C: '#70e0ff',
  }),
  plate_alabaster: pxGrid(ARMOR_SHAPE, {
    o: '#1d100a', A: '#ffe285', W: '#ffffff', M: '#f2eadc', m: '#b8aa96', G: '#ff962e', C: '#fff2a6',
  }),
  plate_mythic: pxGrid(ARMOR_SHAPE, {
    o: '#1f0818', A: '#ffd56b', W: '#ffffff', M: '#5e234e', m: '#361230', G: '#ff7098', C: '#7cf2ff',
  }),
  coat_eclipse: pxGrid(ROBE_SHAPE, {
    o: '#0b0a1a', A: '#82c8ff', W: '#d8f4ff', M: '#2d2952', m: '#191633', G: '#9e7aff', C: '#64d8ff',
  }),
  coat_emerald: pxGrid(ROBE_SHAPE, {
    o: '#081812', A: '#72e8ae', W: '#ebfff6', M: '#214d3d', m: '#143026', G: '#d8bc68', C: '#66f2b2',
  }),
  coat_noctis: pxGrid(ROBE_SHAPE, {
    o: '#10061e', A: '#d49cff', W: '#ffffff', M: '#361c61', m: '#1f0e3d', G: '#ffd26a', C: '#7cf0ff',
  }),
  robe_rift: pxGrid(ROBE_SHAPE, {
    o: '#110d24', A: '#f2c866', W: '#fff7e0', M: '#e8e4f5', m: '#a29cc2', G: '#8f72e8', C: '#7ef2d4',
  }),
  robe_astral: pxGrid(ROBE_SHAPE, {
    o: '#0b1026', A: '#7ee6ff', W: '#ffffff', M: '#3b4a8f', m: '#222b5e', G: '#c98aff', C: '#ffe285',
  }),

  // Helms
  helm_solar: pxGrid(HELM_SHAPE, {
    o: '#1c1208', A: '#f7cc68', W: '#fff9e6', M: '#e3dac8', m: '#9c8f7a', G: '#e09b28', C: '#ffdf78',
  }),
  helm_emerald: pxGrid(HELM_SHAPE, {
    o: '#091a12', A: '#68e3a2', W: '#ecfff4', M: '#3a6e54', m: '#214734', G: '#d9be6c', C: '#82ffbf',
  }),
  helm_warden: pxGrid(HELM_SHAPE, {
    o: '#081426', A: '#6cc8ff', W: '#f0faff', M: '#456a9e', m: '#27426b', G: '#b8dcff', C: '#75e8ff',
  }),
  helm_alabaster: pxGrid(VISOR_SHAPE, {
    o: '#1f1108', A: '#ffd268', W: '#ffffff', M: '#f0e7d6', m: '#ad9e88', G: '#ff9632', C: '#ffe98a',
  }),
  hood_eclipse: pxGrid(HELM_SHAPE, {
    o: '#0a0918', A: '#8ecfff', W: '#e0f6ff', M: '#2d2654', m: '#181433', G: '#a57dff', C: '#6be6ff',
  }),
  hood_emerald: pxGrid(HELM_SHAPE, {
    o: '#081711', A: '#64e0a4', W: '#e8fff4', M: '#1e4a39', m: '#112e23', G: '#9cf2c8', C: '#7affc8',
  }),
  circlet_rift: pxGrid(CIRCLET_SHAPE, {
    o: '#120c22', A: '#f2cb6c', W: '#ffffff', C: '#88f5df', G: '#d8a642', M: '#b49aff', m: '#6d54b8',
  }),
  crown_sun: pxGrid(CIRCLET_SHAPE, {
    o: '#221104', A: '#ffe078', W: '#ffffff', C: '#ff8a2e', G: '#f5b832', M: '#ffcf5c', m: '#b56e14',
  }),
  crown_noctis: pxGrid(CIRCLET_SHAPE, {
    o: '#130722', A: '#ffe082', W: '#ffffff', C: '#c98aff', G: '#ffae42', M: '#7ef0ff', m: '#4a2b82',
  }),
  visor_mythic: pxGrid(VISOR_SHAPE, {
    o: '#1e0717', A: '#ffd86e', W: '#ffffff', M: '#692252', m: '#3b1130', G: '#ff6e96', C: '#7af4ff',
  }),

  // Relics
  ring_solar: pxGrid(RING_SHAPE, {
    o: '#1c1206', W: '#fffbe6', C: '#ffae38', G: '#f5c762', g: '#a86e1c',
  }),
  ring_emerald: pxGrid(RING_SHAPE, {
    o: '#081a12', W: '#eafff4', C: '#58e39a', G: '#d9c472', g: '#8a7632',
  }),
  amulet_eclipse: pxGrid(RING_SHAPE, {
    o: '#0c0b1e', W: '#ecfcff', C: '#6ed8ff', G: '#b8b2e8', g: '#675fa8',
  }),
  amulet_saphir: pxGrid(ORB_SHAPE, {
    o: '#071224', G: '#c2e2ff', W: '#ffffff', C: '#5ec8ff', c: '#2369c4',
  }),
  chalice_solar: pxGrid(CHALICE_SHAPE, {
    o: '#1f1206', G: '#f7c95c', g: '#a87018', W: '#fffbe8', C: '#ff9233',
  }),
  orb_void: pxGrid(ORB_SHAPE, {
    o: '#120722', G: '#c9a6ff', W: '#ffffff', C: '#a86bff', c: '#4b1f8c',
  }),
  astrolabe_rift: pxGrid(ASTROLABE_SHAPE, {
    o: '#120d22', G: '#f5c964', W: '#ffffff', C: '#86f2df',
  }),
  seal_colossus: pxGrid(ASTROLABE_SHAPE, {
    o: '#240f06', G: '#ffbf47', W: '#fffbe0', C: '#ff6e2b',
  }),
  prism_mythic: pxGrid(PRISM_SHAPE, {
    o: '#1f0718', W: '#ffffff', P: '#ff6e98', C: '#7cf4ff', G: '#ffd666', g: '#ba8226',
  }),
};

export function renderEquipmentIcon(icon: EquipmentIconId): string {
  return ICONS[icon] ?? ICONS.ring_solar;
}
