import type {
  ActiveSkinId,
  FamiliarId,
  HeroId,
  HeroRarity,
  HeroSpecId,
} from '../core/types';

// ══════════════════════════════════════════════════════════════════════════════
// #094 — HERO RARITIES (SR strictly capped at 3 Red Stars = Awakening 8!)
// ══════════════════════════════════════════════════════════════════════════════

export const MAX_AWAKENING_TOTAL = 100; // 20 color tiers × 5 stars = 100 massive awakening ranks!
export const MAX_AWAKENING_R = 5; // R heroes cap at 5★ Gold (Éveil 5)
export const MAX_AWAKENING_SR = 8; // 5 Gold (1..5) + 3 Red Stars (6..8) — HARD CAP FOR SR!
export const MAX_AWAKENING_SSR = 50; // Up to 5★ Imperial Ruby (50/100)
export const MAX_AWAKENING_UR = 75; // Up to 5★ Nébuleuse d’Or (75/100)
export const SPEC_UNLOCK_LEVEL = 30; // #095 Specialization tree unlocks at LV. 30
export const FOURTH_SLOT_UNLOCK_CHAPTER = 10; // #091 4th squad slot unlocks at Ch. 10

export interface HeroRarityMeta {
  id: HeroRarity;
  label: string;
  short: string;
  color: string;
  glow: string;
  bg: string;
  maxAwakening: number;
  maxLabel: string;
  statMult: number;
  advBonus: {
    critDmgPct: number;
    energyGainPct: number;
    armorPenPct: number;
    tenacityPct: number;
  };
}

export const HERO_RARITY_META: Record<HeroRarity, HeroRarityMeta> = {
  r: {
    id: 'r',
    label: 'R · Éclaireur',
    short: 'R',
    color: '#8fd8a8',
    glow: 'rgba(120, 220, 160, 0.5)',
    bg: 'rgba(60, 140, 90, 0.24)',
    maxAwakening: MAX_AWAKENING_R,
    maxLabel: '5★ Or Solaire (Éveil 5)',
    statMult: 0.82,
    advBonus: { critDmgPct: 0, energyGainPct: 0, armorPenPct: 0, tenacityPct: 0 },
  },
  sr: {
    id: 'sr',
    label: 'SR · Vaillant',
    short: 'SR',
    color: '#c4a6ff',
    glow: 'rgba(176, 132, 255, 0.55)',
    bg: 'rgba(118, 78, 198, 0.24)',
    maxAwakening: MAX_AWAKENING_SR,
    maxLabel: '3★ Rouge (Éveil 8)',
    statMult: 1.0,
    advBonus: { critDmgPct: 0, energyGainPct: 0, armorPenPct: 0, tenacityPct: 0 },
  },
  ssr: {
    id: 'ssr',
    label: 'SSR · Souverain',
    short: 'SSR',
    color: '#ffd452',
    glow: 'rgba(255, 204, 72, 0.65)',
    bg: 'rgba(218, 152, 26, 0.24)',
    maxAwakening: MAX_AWAKENING_SSR,
    maxLabel: '5★ Rubis Impérial (Éveil 50)',
    statMult: 1.18,
    advBonus: { critDmgPct: 12, energyGainPct: 6, armorPenPct: 5, tenacityPct: 5 },
  },
  ur: {
    id: 'ur',
    label: 'UR · Souverain Céleste',
    short: 'UR',
    color: '#ff7b9c',
    glow: 'rgba(255, 110, 160, 0.8)',
    bg: 'linear-gradient(120deg, rgba(255,123,156,0.3), rgba(196,140,255,0.3))',
    maxAwakening: MAX_AWAKENING_UR,
    maxLabel: '5★ Nébuleuse d’Or (Éveil 75)',
    statMult: 1.38,
    advBonus: { critDmgPct: 20, energyGainPct: 10, armorPenPct: 10, tenacityPct: 10 },
  },
  mythic: {
    id: 'mythic',
    label: 'MYTHIQUE · Soleil Fendu',
    short: 'MYTH',
    color: '#ff96e0',
    glow: 'rgba(255, 146, 224, 0.78)',
    bg: 'linear-gradient(120deg, rgba(255,198,92,0.28), rgba(255,112,208,0.28), rgba(102,228,255,0.28))',
    maxAwakening: MAX_AWAKENING_TOTAL,
    maxLabel: '✴5 Soleil Fendu (Éveil 100)',
    statMult: 1.48,
    advBonus: { critDmgPct: 28, energyGainPct: 14, armorPenPct: 14, tenacityPct: 14 },
  },
};

/** Default starting rarity per hero (Séra starts SR so player sees the 3★ Red SR cap right away, and all starters can ascend up to Mythic!). */
export const HERO_BASE_RARITY: Record<HeroId, HeroRarity> = {
  sera: 'sr',
  velian: 'sr',
  elya: 'ssr',
  kael: 'sr',
  solenne: 'ur',
  nael: 'ssr',
  thera: 'ssr',
  lyra: 'ssr',
  kaizer: 'ur',
  novaria: 'ur',
  argus: 'ur',
  nolan: 'ur',
  sinbad: 'ur',
  guts: 'ur',
};

/** All heroes can be transcended R → SR → SSR → UR → MYTHIQUE (#094: "aucun starter inutile !"). */
export const HERO_CAN_PROMOTE_RARITY: Record<HeroId, boolean> = {
  kaizer: true,
  sera: true,
  velian: true,
  elya: true,
  kael: true,
  solenne: true,
  nael: true,
  thera: true,
  lyra: true,
  novaria: true,
  argus: true,
  nolan: true,
  sinbad: true,
  guts: true,
};

export interface RarityPromotionRule {
  from: HeroRarity;
  to: HeroRarity;
  reqAwakening: number;
  goldCost: number;
  shardCost: number;
}

export const RARITY_PROMOTIONS: ReadonlyArray<RarityPromotionRule> = [];

export function getNextPromotion(
  heroId: HeroId,
  current: HeroRarity,
): RarityPromotionRule | null {
  if (!HERO_CAN_PROMOTE_RARITY[heroId]) return null;
  return RARITY_PROMOTIONS.find((r) => r.from === current) ?? null;
}

export function getTotalPromotionSpent(
  base: HeroRarity,
  current: HeroRarity,
): { gold: number; shards: number } {
  const order: HeroRarity[] = ['r', 'sr', 'ssr', 'ur', 'mythic'];
  const i0 = order.indexOf(base);
  const i1 = order.indexOf(current);
  let gold = 0;
  let shards = 0;
  for (let i = i0; i < i1; i++) {
    const rule = RARITY_PROMOTIONS.find((r) => r.from === order[i]);
    if (rule) {
      gold += rule.goldCost;
      shards += rule.shardCost;
    }
  }
  return { gold, shards };
}

// ══════════════════════════════════════════════════════════════════════════════
// #090 — MASSIVE 100-RANK AWAKENING SYSTEM (20 Tiers × 5 Stars = ★1 → ✴100!)
// ══════════════════════════════════════════════════════════════════════════════

export interface AwakeningTier {
  index: number; // 0..19
  minRank: number; // 1, 6, 11...
  maxRank: number; // 5, 10, 15...
  name: string;
  symbol: string;
  color: string;
  glow: string;
  borderClass: string;
  prismatic?: boolean;
}

export const AWAKENING_TIERS: ReadonlyArray<AwakeningTier> = [];

export interface AwakeningInfo {
  rank: number; // 0..100
  tier: AwakeningTier | null;
  starsInTier: number; // 0..5
  shortLabel: string;
  fullLabel: string;
  color: string;
  glow: string;
  borderClass: string;
  prismatic: boolean;
  statMult: number; // multiplicative HP/ATK/DEF bonus
  critPctBonus: number;
  critDmgBonus: number;
  lifestealBonus: number;
  tenacityBonus: number;
  energyGainBonus: number;
  armorPenBonus: number;
}

export function clampAwakeningForRarity(rank: unknown, rarity: HeroRarity): number {
  const n = typeof rank === 'number' && Number.isFinite(rank) ? Math.floor(rank) : 0;
  return Math.max(0, Math.min(HERO_RARITY_META[rarity].maxAwakening, n));
}

export function describeAwakening(rank: number): AwakeningInfo {
  const r = Math.max(0, Math.min(MAX_AWAKENING_TOTAL, Math.floor(rank)));
  if (r === 0) {
    return {
      rank: 0,
      tier: null,
      starsInTier: 0,
      shortLabel: '☆0',
      fullLabel: 'Non éveillé (0/100)',
      color: '#a8a2bc',
      glow: 'transparent',
      borderClass: '',
      prismatic: false,
      statMult: 1,
      critPctBonus: 0,
      critDmgBonus: 0,
      lifestealBonus: 0,
      tenacityBonus: 0,
      energyGainBonus: 0,
      armorPenBonus: 0,
    };
  }
  const tierIdx = Math.min(AWAKENING_TIERS.length - 1, Math.floor((r - 1) / 5));
  const tier = AWAKENING_TIERS[tierIdx];
  const starsInTier = ((r - 1) % 5) + 1;
  // Rewarding smooth growth across all 100 ranks (+6.5% per rank + tier milestone bonuses)
  const statMult = +(1 + r * 0.065 + tierIdx * 0.14 + Math.max(0, r - 50) * 0.045).toFixed(3);

  return {
    rank: r,
    tier,
    starsInTier,
    shortLabel: `${tier.symbol.repeat(starsInTier)}`,
    fullLabel: `${starsInTier}${tier.symbol} ${tier.name} (Éveil ${r}/100)`,
    color: tier.color,
    glow: tier.glow,
    borderClass: tier.borderClass,
    prismatic: Boolean(tier.prismatic),
    statMult,
    critPctBonus: Math.floor(r / 4), // up to +25%
    critDmgBonus: r * 2, // up to +200%
    lifestealBonus: Math.floor(r / 8), // up to +12%
    tenacityBonus: Math.floor(r / 3), // up to +33%
    energyGainBonus: Math.floor(r / 4), // up to +25%
    armorPenBonus: Math.floor(r / 3), // up to +33%
  };
}

/** Smooth Gold + Éclats Astraux cost for ascending from `rank` -> `rank + 1`. */
export function getAwakeningUpgradeCost(currentRank: number): { gold: number; shards: number } {
  const r = Math.max(0, Math.floor(currentRank));
  const tier = Math.floor(r / 5);
  const gold = Math.round(55 + r * 34 + Math.pow(tier, 2.05) * 45);
  const shards = r < 5 ? 1 : r < 10 ? 2 : Math.round(2 + Math.floor(r / 4) + tier * 0.65);
  return { gold, shards };
}

export function getMultiAwakeningCost(
  currentRank: number,
  count: number,
  maxRank: number,
): { steps: number; gold: number; shards: number } {
  const steps = Math.max(0, Math.min(count, maxRank - currentRank));
  let gold = 0;
  let shards = 0;
  for (let i = 0; i < steps; i++) {
    const c = getAwakeningUpgradeCost(currentRank + i);
    gold += c.gold;
    shards += c.shards;
  }
  return { steps, gold, shards };
}

export function getTotalAwakeningSpent(rank: number): { gold: number; shards: number } {
  let gold = 0;
  let shards = 0;
  for (let i = 0; i < rank; i++) {
    const c = getAwakeningUpgradeCost(i);
    gold += c.gold;
    shards += c.shards;
  }
  return { gold, shards };
}

export function renderAwakeningStarsHtml(rank: number, compact = false): string {
  const info = describeAwakening(rank);
  if (info.rank === 0) {
    return `<span class="awk-stars is-zero${compact ? ' is-compact' : ''}">☆☆☆☆☆</span>`;
  }
  const filled = info.tier!.symbol.repeat(info.starsInTier);
  const empty = '☆'.repeat(5 - info.starsInTier);
  return `<span class="awk-stars${info.prismatic ? ' is-prism' : ''}${compact ? ' is-compact' : ''}" style="--awk-col:${info.color};--awk-glow:${info.glow}" title="${info.fullLabel}">${filled}<i class="awk-empty">${empty}</i>${compact ? ` <b class="awk-num">E${info.rank}</b>` : ''}</span>`;
}

// ══════════════════════════════════════════════════════════════════════════════
// #089 — UNIQUE HERO PASSIVE ABILITIES (Displayed in HÉROS + Live in Combat!)
// ══════════════════════════════════════════════════════════════════════════════

export interface HeroPassiveDef {
  id: string;
  name: string;
  icon: string;
  shortDesc: string;
  desc: string;
  accent: string;
}

export const HERO_PASSIVES: Record<HeroId, HeroPassiveDef> = {
  sera: {
    id: 'oath_of_the_bridge',
    name: 'Serment du Pont',
    icon: '🛡',
    shortDesc: 'DÉF +30% si allié < 50% PV',
    desc: 'Confère DÉF +30 % à Séra tant qu’au moins un allié vivant est sous 50 % de ses PV.',
    accent: '#ffd86b',
  },
  velian: {
    id: 'eclipse_thirst',
    name: 'Soif d’Éclipse',
    icon: '⚡',
    shortDesc: 'CRIT → +6% VIT (×5)',
    desc: 'Chaque coup critique octroie +6 % de vitesse d’attaque pendant 4 s (cumulable jusqu’à ×5 = +30 %).',
    accent: '#7cd8ff',
  },
  elya: {
    id: 'astral_pulse',
    name: 'Battement Astral',
    icon: '✦',
    shortDesc: '+12% énergie équipe / 10s',
    desc: 'Génère +12 % d’énergie bonus pour toute l’escouade toutes les 10 s de combat.',
    accent: '#d89eff',
  },
  kael: {
    id: 'zenith_aim',
    name: 'Visée du Zénith',
    icon: '🎯',
    shortDesc: 'ATK +12% · CRIT +8% (toujours)',
    desc: 'L’œil de l’archer ne tremble jamais : +12 % d’attaque et +8 % de chance de critique en permanence.',
    accent: '#7df2c8',
  },
  solenne: {
    id: 'eclipse_halo',
    name: 'Halo d’Éclipse',
    icon: '🌑',
    shortDesc: 'PV +14% · DÉF +10% · Régén. 3%/6s',
    desc: 'Le halo cramoisi de Solenne renforce son corps (+14 % PV, +10 % DÉF) et régénère 3 % de ses PV toutes les 6 s.',
    accent: '#ff8fb0',
  },
  nael: {
    id: 'ember_rage',
    name: 'Cœur de Braise',
    icon: '🔥',
    shortDesc: 'Dégâts +18% sous 60% PV',
    desc: 'Quand Naél passe sous 60 % de ses PV, sa braise intérieure augmente tous ses dégâts de 18 %.',
    accent: '#ff9a52',
  },
  thera: {
    id: 'tidal_hymn',
    name: 'Hymne des Marées',
    icon: '💧',
    shortDesc: 'Équipe +2% PV toutes les 8s',
    desc: 'Le chant de Théra restaure 2 % des PV maximaux de toute l’escouade toutes les 8 secondes.',
    accent: '#77e8ff',
  },
  lyra: {
    id: 'prism_guard',
    name: 'Gardienne du Prisme',
    icon: '🔮',
    shortDesc: 'Purifie 1 affaiblissement / 12s',
    desc: 'Toutes les 12s, Lyra purifie l’affaiblissement le plus récent de l’allié le plus blessé et lui rend 8% de ses PV.',
    accent: '#ffb7e5',
  },
  kaizer: {
    id: 'kaiser_rosen',
    name: 'Rose Impitoyable',
    icon: '🥀',
    shortDesc: 'CRIT +25% sur cible <50% PV',
    desc: 'Kaizer inflige +25% de dégâts critiques contre les cibles sous 50% PV. Son Kaiser Impact ignore 30% de la défense.',
    accent: '#3a8cff',
  },
  novaria: {
    id: 'stellar_sight',
    name: 'Œil Stellaire',
    icon: '✦',
    shortDesc: 'Portée +30% · Révèle invisibles',
    desc: 'Novaria voit à travers les dimensions : +30% de portée, révèle les ennemis camouflés et +18% de dégâts critiques à distance max.',
    accent: '#a48fff',
  },
  argus: {
    id: 'eternal_legion',
    name: 'Éternel Maléfique',
    icon: '🩸',
    shortDesc: 'Immunité mort 4s <25% PV · CD 60s',
    desc: 'Quand Argus tombe sous 25% PV, il devient invulnérable à la mort pendant 4s (PV bloqués à 1) — 1 fois par combat.',
    accent: '#c81e4a',
  },
  nolan: {
    id: 'rift_gauge',
    name: 'Jauge Dimensionnelle',
    icon: '🌀',
    shortDesc: 'Clone copie 35% des dégâts',
    desc: 'Chaque compétence laisse un clone qui copie 35% des dégâts de la suivante pendant 2s.',
    accent: '#00d1ff',
  },
  sinbad: {
    id: 'king_vessel',
    name: 'Vaisseau du Roi',
    icon: '🐉',
    shortDesc: '7 Djinn · +5% stats par Djinn',
    desc: 'Possède 7 Djinn : +5% ATK/DEF par Djinn maîtrisé (vu en collection).',
    accent: '#2aa8ff',
  },
  guts: {
    id: 'brand_sacrifice',
    name: 'Marque du Sacrifice',
    icon: '🗡️',
    shortDesc: 'Dégâts +1% par 2% PV perdus',
    desc: 'La souffrance le renforce : +1% de dégâts pour chaque 2% de PV manquants (max +35%).',
    accent: '#e02020',
  },
};

// ══════════════════════════════════════════════════════════════════════════════
// #098 — BASE ADVANCED HERO STATS (Crit Dmg, Lifesteal, Tenacity, Energy, Pen)
// ══════════════════════════════════════════════════════════════════════════════

export interface HeroAdvancedStats {
  critDmgPct: number; // e.g. 155 = 1.55× crit multiplier
  lifestealPct: number; // % of damage dealt healed back
  tenacityPct: number; // % stun/debuff duration reduction & resist
  energyGainPct: number; // % bonus energy multiplier (100 = base, 125 = +25%)
  armorPenPct: number; // % enemy defense ignored
}

export const HERO_BASE_ADVANCED_STATS: Record<HeroId, HeroAdvancedStats> = {
  sera: { critDmgPct: 150, lifestealPct: 2, tenacityPct: 20, energyGainPct: 100, armorPenPct: 5 },
  velian: { critDmgPct: 175, lifestealPct: 6, tenacityPct: 8, energyGainPct: 104, armorPenPct: 14 },
  elya: { critDmgPct: 158, lifestealPct: 0, tenacityPct: 12, energyGainPct: 112, armorPenPct: 8 },
  kael: { critDmgPct: 165, lifestealPct: 3, tenacityPct: 10, energyGainPct: 102, armorPenPct: 10 },
  solenne: { critDmgPct: 160, lifestealPct: 4, tenacityPct: 16, energyGainPct: 108, armorPenPct: 9 },
  nael: { critDmgPct: 182, lifestealPct: 7, tenacityPct: 12, energyGainPct: 104, armorPenPct: 15 },
  thera: { critDmgPct: 156, lifestealPct: 2, tenacityPct: 18, energyGainPct: 116, armorPenPct: 7 },
  lyra: { critDmgPct: 162, lifestealPct: 3, tenacityPct: 14, energyGainPct: 114, armorPenPct: 8 },
  kaizer: { critDmgPct: 188, lifestealPct: 5, tenacityPct: 10, energyGainPct: 106, armorPenPct: 18 },
  novaria: { critDmgPct: 190, lifestealPct: 4, tenacityPct: 10, energyGainPct: 108, armorPenPct: 22 },
  argus: { critDmgPct: 192, lifestealPct: 8, tenacityPct: 22, energyGainPct: 106, armorPenPct: 20 },
  nolan: { critDmgPct: 194, lifestealPct: 4, tenacityPct: 12, energyGainPct: 112, armorPenPct: 24 },
  sinbad: { critDmgPct: 186, lifestealPct: 5, tenacityPct: 18, energyGainPct: 108, armorPenPct: 16 },
  guts: { critDmgPct: 196, lifestealPct: 6, tenacityPct: 24, energyGainPct: 102, armorPenPct: 28 },
};

// ══════════════════════════════════════════════════════════════════════════════
// #095 — SPECIALIZATION TREE (2 Branches unlocked at LV. 30!)
// ══════════════════════════════════════════════════════════════════════════════

export interface HeroSpecDef {
  id: HeroSpecId;
  heroId: HeroId;
  branch: 'A' | 'B';
  name: string;
  icon: string;
  tag: string;
  color: string;
  summary: string;
  hpPct?: number;
  atkPct?: number;
  defPct?: number;
  critPct?: number;
  speedPct?: number;
  critDmgPct?: number;
  lifestealPct?: number;
  tenacityPct?: number;
  energyGainPct?: number;
  armorPenPct?: number;
  combatEffect: string;
}

export const HERO_SPECS: Record<HeroId, [HeroSpecDef, HeroSpecDef]> = {
  sera: [{ id: 'sera_a' as HeroSpecId, heroId: 'sera', branch: 'A', name: 'A', icon: 'A', tag: 'A', color: '#fff', summary: '', combatEffect: '' }, { id: 'sera_b' as HeroSpecId, heroId: 'sera', branch: 'B', name: 'B', icon: 'B', tag: 'B', color: '#fff', summary: '', combatEffect: '' }],
  velian: [{ id: 'velian_a' as HeroSpecId, heroId: 'velian', branch: 'A', name: 'A', icon: 'A', tag: 'A', color: '#fff', summary: '', combatEffect: '' }, { id: 'velian_b' as HeroSpecId, heroId: 'velian', branch: 'B', name: 'B', icon: 'B', tag: 'B', color: '#fff', summary: '', combatEffect: '' }],
  elya: [{ id: 'elya_a' as HeroSpecId, heroId: 'elya', branch: 'A', name: 'A', icon: 'A', tag: 'A', color: '#fff', summary: '', combatEffect: '' }, { id: 'elya_b' as HeroSpecId, heroId: 'elya', branch: 'B', name: 'B', icon: 'B', tag: 'B', color: '#fff', summary: '', combatEffect: '' }],
  kael: [{ id: 'kael_a' as HeroSpecId, heroId: 'kael', branch: 'A', name: 'A', icon: 'A', tag: 'A', color: '#fff', summary: '', combatEffect: '' }, { id: 'kael_b' as HeroSpecId, heroId: 'kael', branch: 'B', name: 'B', icon: 'B', tag: 'B', color: '#fff', summary: '', combatEffect: '' }],
  solenne: [{ id: 'solenne_a' as HeroSpecId, heroId: 'solenne', branch: 'A', name: 'A', icon: 'A', tag: 'A', color: '#fff', summary: '', combatEffect: '' }, { id: 'solenne_b' as HeroSpecId, heroId: 'solenne', branch: 'B', name: 'B', icon: 'B', tag: 'B', color: '#fff', summary: '', combatEffect: '' }],
  nael: [{ id: 'nael_a' as HeroSpecId, heroId: 'nael', branch: 'A', name: 'A', icon: 'A', tag: 'A', color: '#fff', summary: '', combatEffect: '' }, { id: 'nael_b' as HeroSpecId, heroId: 'nael', branch: 'B', name: 'B', icon: 'B', tag: 'B', color: '#fff', summary: '', combatEffect: '' }],
  thera: [{ id: 'thera_a' as HeroSpecId, heroId: 'thera', branch: 'A', name: 'A', icon: 'A', tag: 'A', color: '#fff', summary: '', combatEffect: '' }, { id: 'thera_b' as HeroSpecId, heroId: 'thera', branch: 'B', name: 'B', icon: 'B', tag: 'B', color: '#fff', summary: '', combatEffect: '' }],
  lyra: [{ id: 'lyra_prism' as HeroSpecId, heroId: 'lyra', branch: 'A', name: 'Prisme Sacré', icon: '🔮', tag: 'Soin+', color: '#ffb7e5', summary: 'Renforce le bouclier prismatique de 40%', combatEffect: 'Bouclier +40%' }, { id: 'lyra_veil' as HeroSpecId, heroId: 'lyra', branch: 'B', name: 'Voile d\'Opale', icon: '✨', tag: 'VIT+', color: '#a0f0ff', summary: 'Vite +12% équipe après purification', combatEffect: 'VIT +12% 6s' }],
  kaizer: [{ id: 'kaizer_rose' as HeroSpecId, heroId: 'kaizer', branch: 'A', name: 'Rose de la Couronne', icon: 'R', tag: 'CRIT', color: '#3a8cff', summary: 'Crit +18% et Kaiser Impact +25%', combatEffect: 'Crit/Magnus' }, { id: 'kaizer_magnus' as HeroSpecId, heroId: 'kaizer', branch: 'B', name: 'Magnus Bastard', icon: 'M', tag: 'PERFO', color: '#8b6cff', summary: 'Penetration +20% et saignement', combatEffect: 'Pen/Saignement' }],
  novaria: [{ id: 'novaria_stellar' as HeroSpecId, heroId: 'novaria', branch: 'A', name: 'Stellaire Absolue', icon: '✦', tag: 'SNIPER', color: '#a48fff', summary: 'Astral Recall +35% dégâts et double tir', combatEffect: 'Recall ×2' }, { id: 'novaria_void' as HeroSpecId, heroId: 'novaria', branch: 'B', name: 'Vide Astral', icon: '◉', tag: 'PERFO', color: '#7bb4ff', summary: 'Pénétration +28% et aveugle 5s', combatEffect: 'Pen/Aveugle' }],
  argus: [{ id: 'argus_fallen' as HeroSpecId, heroId: 'argus', branch: 'A', name: 'Ange Déchu', icon: '🪽', tag: 'IMMORTEL', color: '#c81e4a', summary: 'Éternel Maléfique +2s immunité + bouclier 20% PV', combatEffect: 'Immortal+2s' }, { id: 'argus_eternal' as HeroSpecId, heroId: 'argus', branch: 'B', name: 'Légion Éternelle', icon: '🩸', tag: 'VOL VIE', color: '#8a102e', summary: 'Fauchaisons +18% dégâts + vol vie 15%', combatEffect: 'Dmg+Lifesteal' }],
  nolan: [{ id: 'nolan_rift' as HeroSpecId, heroId: 'nolan', branch: 'A', name: 'Faille Stable', icon: '🌀', tag: 'CLONE', color: '#00d1ff', summary: 'Clone dure +3s et copie 60% dégâts', combatEffect: 'Clone+3s' }, { id: 'nolan_cosmic' as HeroSpecId, heroId: 'nolan', branch: 'B', name: 'Chasseur Cosmique', icon: '☄', tag: 'CRIT', color: '#8a5cff', summary: 'Fauchages +22% crit + ignore 20% DEF', combatEffect: 'Crit+Pen' }],
  sinbad: [{ id: 'sinbad_djinn' as HeroSpecId, heroId: 'sinbad', branch: 'A', name: 'Baal Tonnerre', icon: '⚡', tag: 'FOUDRE', color: '#2aa8ff', summary: 'Extase Divine +30% dégâts + étourdi 2s', combatEffect: 'Foudre+Stun' }, { id: 'sinbad_king' as HeroSpecId, heroId: 'sinbad', branch: 'B', name: 'Roi d’Sindria', icon: '👑', tag: 'ROI', color: '#ffd86b', summary: 'Auras roi : équipe +18% ATK/DEF', combatEffect: 'Buff équipe' }],
  guts: [{ id: 'guts_berserk' as HeroSpecId, heroId: 'guts', branch: 'A', name: 'Armure Berserk', icon: '🔥', tag: 'RAGE', color: '#e02020', summary: 'Berserker +15% dégâts + résist mort 1 fois', combatEffect: 'Berserk++' }, { id: 'guts_dragonslayer' as HeroSpecId, heroId: 'guts', branch: 'B', name: 'Tueur de Dragons', icon: '🐉', tag: 'BRUTAL', color: '#7a0a0a', summary: 'Dragonslayer ignore 30% DEF + saignement 12s', combatEffect: 'Brise-DEF' }],
};

export function findSpecById(specId: HeroSpecId | null | undefined): HeroSpecDef | null {
  if (!specId) return null;
  for (const list of Object.values(HERO_SPECS)) {
    const found = list.find((s) => s.id === specId);
    if (found) return found;
  }
  return null;
}

// ══════════════════════════════════════════════════════════════════════════════
// #093 — PIXEL ART ALTERNATE SKINS / COSTUMES
// ══════════════════════════════════════════════════════════════════════════════

export interface HeroSkinDef {
  id: ActiveSkinId;
  heroId: HeroId;
  name: string;
  tag: string;
  accent: string;
  image?: string; // Alternate full-body HD pixel art PNG32 (when present)
  cssFilter?: string; // Optional chromatic shader aura for Astral editions
  unlockStageId?: string; // Free boss/challenge unlock
  unlockHint: string;
  goldCost: number; // Optional fast Gold unlock (0 = free default)
  atkBonusPct: number; // Tiny stylish +2% / +3% prestige bonus when unlocked
}

export const HERO_SKINS: Record<HeroId, ReadonlyArray<HeroSkinDef>> = { sera:[], velian:[], elya:[], kael:[], solenne:[], nael:[], thera:[], lyra:[], kaizer:[], novaria:[], argus:[], nolan:[], sinbad:[], guts:[] };

export function getHeroSkinDef(heroId: HeroId, skinId: ActiveSkinId | undefined): HeroSkinDef {
  const list = HERO_SKINS[heroId];
  return list.find((s) => s.id === skinId) ?? list[0];
}

// ══════════════════════════════════════════════════════════════════════════════
// #099 — SQUAD FAMILIARS / SPIRITS (Float over squad & cast every 15s!)
// ══════════════════════════════════════════════════════════════════════════════

export interface FamiliarDef {
  id: FamiliarId;
  name: string;
  species: string;
  image: string;
  accent: string;
  glow: string;
  cooldownSec: number; // 15s
  skillName: string;
  skillDesc: string;
  unlockStageId?: string;
  unlockHint: string;
  goldCost: number;
}

export const FAMILIARS: ReadonlyArray<FamiliarDef> = [];

export const FAMILIAR_MAP: Record<FamiliarId, FamiliarDef> = {} as any;
