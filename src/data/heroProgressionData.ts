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
  velian: 'ssr',
  elya: 'ssr',
  kael: 'r',
  solenne: 'ur',
  nael: 'ssr',
  thera: 'ur',
};

/** All heroes can be transcended R → SR → SSR → UR → MYTHIQUE (#094: "aucun starter inutile !"). */
export const HERO_CAN_PROMOTE_RARITY: Record<HeroId, boolean> = {
  sera: true,
  velian: true,
  elya: true,
  kael: true,
  solenne: true,
  nael: true,
  thera: true,
};

export interface RarityPromotionRule {
  from: HeroRarity;
  to: HeroRarity;
  reqAwakening: number;
  goldCost: number;
  shardCost: number;
}

export const RARITY_PROMOTIONS: ReadonlyArray<RarityPromotionRule> = [
  { from: 'r', to: 'sr', reqAwakening: MAX_AWAKENING_R, goldCost: 200, shardCost: 8 },
  { from: 'sr', to: 'ssr', reqAwakening: MAX_AWAKENING_SR, goldCost: 350, shardCost: 12 },
  { from: 'ssr', to: 'ur', reqAwakening: 20, goldCost: 900, shardCost: 24 },
  { from: 'ur', to: 'mythic', reqAwakening: 40, goldCost: 1800, shardCost: 42 },
];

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

export const AWAKENING_TIERS: ReadonlyArray<AwakeningTier> = [
  { index: 0, minRank: 1, maxRank: 5, name: 'Or Solaire', symbol: '★', color: '#ffd85e', glow: 'rgba(255,216,94,0.65)', borderClass: 'awk-tier-gold' },
  { index: 1, minRank: 6, maxRank: 10, name: 'Rouge Pourpre', symbol: '★', color: '#ff4658', glow: 'rgba(255,70,88,0.75)', borderClass: 'awk-tier-red' },
  { index: 2, minRank: 11, maxRank: 15, name: 'Éclipse Violet', symbol: '★', color: '#c47dff', glow: 'rgba(196,125,255,0.72)', borderClass: 'awk-tier-violet' },
  { index: 3, minRank: 16, maxRank: 20, name: 'Saphir Azur', symbol: '★', color: '#4ee2ff', glow: 'rgba(78,226,255,0.72)', borderClass: 'awk-tier-sapphire' },
  { index: 4, minRank: 21, maxRank: 25, name: 'Émeraude Astral', symbol: '★', color: '#4dff9c', glow: 'rgba(77,255,156,0.7)', borderClass: 'awk-tier-emerald' },
  { index: 5, minRank: 26, maxRank: 30, name: 'Ambre Ardent', symbol: '★', color: '#ff9442', glow: 'rgba(255,148,66,0.72)', borderClass: 'awk-tier-amber' },
  { index: 6, minRank: 31, maxRank: 35, name: 'Cristal Rose', symbol: '★', color: '#ff78d4', glow: 'rgba(255,120,212,0.75)', borderClass: 'awk-tier-rose' },
  { index: 7, minRank: 36, maxRank: 40, name: 'Obsidienne Lunaire', symbol: '★', color: '#9eb6ff', glow: 'rgba(158,182,255,0.78)', borderClass: 'awk-tier-lunar' },
  { index: 8, minRank: 41, maxRank: 45, name: 'Platine Céleste', symbol: '★', color: '#f2f7ff', glow: 'rgba(235,244,255,0.82)', borderClass: 'awk-tier-celestial' },
  { index: 9, minRank: 46, maxRank: 50, name: 'Rubis Impérial', symbol: '★', color: '#ff2f7a', glow: 'rgba(255,47,122,0.82)', borderClass: 'awk-tier-ruby' },
  { index: 10, minRank: 51, maxRank: 55, name: 'Opale Boréale', symbol: '✦', color: '#a8fff4', glow: 'rgba(168,255,244,0.82)', borderClass: 'awk-tier-opal' },
  { index: 11, minRank: 56, maxRank: 60, name: 'Turquoise Brèche', symbol: '✦', color: '#38f2d8', glow: 'rgba(56,242,216,0.82)', borderClass: 'awk-tier-rift' },
  { index: 12, minRank: 61, maxRank: 65, name: 'Améthyste Divine', symbol: '✦', color: '#e08cff', glow: 'rgba(224,140,255,0.85)', borderClass: 'awk-tier-amethyst' },
  { index: 13, minRank: 66, maxRank: 70, name: 'Aurore Dorée', symbol: '✦', color: '#ffe88a', glow: 'rgba(255,232,138,0.88)', borderClass: 'awk-tier-aurora', prismatic: true },
  { index: 14, minRank: 71, maxRank: 75, name: 'Nébuleuse d’Or', symbol: '◆', color: '#ffc25c', glow: 'rgba(255,194,92,0.88)', borderClass: 'awk-tier-nebula', prismatic: true },
  { index: 15, minRank: 76, maxRank: 80, name: 'Prismatique', symbol: '◆', color: '#ff96e0', glow: 'rgba(148,236,255,0.9)', borderClass: 'awk-tier-prism', prismatic: true },
  { index: 16, minRank: 81, maxRank: 85, name: 'Couronne Solaire', symbol: '♛', color: '#ffdf6b', glow: 'rgba(255,223,107,0.92)', borderClass: 'awk-tier-crown-sun', prismatic: true },
  { index: 17, minRank: 86, maxRank: 90, name: 'Couronne d’Éclipse', symbol: '♛', color: '#8ad8ff', glow: 'rgba(138,216,255,0.92)', borderClass: 'awk-tier-crown-moon', prismatic: true },
  { index: 18, minRank: 91, maxRank: 95, name: 'Séraphin Cosmique', symbol: '✧', color: '#fff8db', glow: 'rgba(255,220,255,0.95)', borderClass: 'awk-tier-seraph', prismatic: true },
  { index: 19, minRank: 96, maxRank: 100, name: 'Soleil Fendu Absolu', symbol: '✴', color: '#fff6c4', glow: 'rgba(255,214,122,1)', borderClass: 'awk-tier-eternal', prismatic: true },
];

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
  sera: [
    {
      id: 'sera_bastion',
      heroId: 'sera',
      branch: 'A',
      name: 'Rempart Sacré',
      icon: '🏛',
      tag: 'SUPER TANK',
      color: '#ffe078',
      summary: 'PV +18% · DÉF +22% · Ténacité +25%',
      hpPct: 18,
      defPct: 22,
      tenacityPct: 25,
      combatEffect: 'Bouclier de l’Ultime +35 % et Serment du Pont se déclenche dès 60 % PV.',
    },
    {
      id: 'sera_zenith',
      heroId: 'sera',
      branch: 'B',
      name: 'Paladine du Zénith',
      icon: '☀',
      tag: 'CONTRE SOLAIRE',
      color: '#ff9d47',
      summary: 'ATK +20% · CRIT +10% · Pén. +15%',
      atkPct: 20,
      critPct: 10,
      armorPenPct: 15,
      combatEffect: 'Riposte d’un rayon solaire (45 % ATK) lorsqu’elle est touchée (CD 2,5 s).',
    },
  ],
  velian: [
    {
      id: 'velian_phantom',
      heroId: 'velian',
      branch: 'A',
      name: 'Faucheur Fantôme',
      icon: '🌙',
      tag: 'BURST CRIT',
      color: '#6ce2ff',
      summary: 'CRIT +14% · Dég. CRIT +35% · Pén. +20%',
      critPct: 14,
      critDmgPct: 35,
      armorPenPct: 20,
      combatEffect: 'Les coups critiques ignorent un bonus supplémentaire de défense.',
    },
    {
      id: 'velian_crimson',
      heroId: 'velian',
      branch: 'B',
      name: 'Lame Sanguine',
      icon: '🩸',
      tag: 'VOL DE VIE',
      color: '#ff5d7d',
      summary: 'ATK +16% · Vol de vie +14% · VIT +12%',
      atkPct: 16,
      lifestealPct: 14,
      speedPct: 12,
      combatEffect: 'Récupère +12 % d’énergie à chaque élimination ennemie.',
    },
  ],
  elya: [
    {
      id: 'elya_oracle',
      heroId: 'elya',
      branch: 'A',
      name: 'Oracle du Zénith',
      icon: '🕊',
      tag: 'SOUTIEN & SOIN',
      color: '#a8f2ff',
      summary: 'Énergie +25% · PV +14% · Ténacité +15%',
      energyGainPct: 25,
      hpPct: 14,
      tenacityPct: 15,
      combatEffect: 'Les soins de l’Ultime sont augmentés de +35 %.',
    },
    {
      id: 'elya_empress',
      heroId: 'elya',
      branch: 'B',
      name: 'Impératrice de la Brèche',
      icon: '✴',
      tag: 'MAGE DPS',
      color: '#d88aff',
      summary: 'ATK +22% · Dég. CRIT +28% · Pén. +18%',
      atkPct: 22,
      critDmgPct: 28,
      armorPenPct: 18,
      combatEffect: 'Battement Astral inflige aussi 85 % ATK en dégâts stellaires à tous les ennemis.',
    },
  ],
  kael: [
    {
      id: 'kael_hunter',
      heroId: 'kael',
      branch: 'A',
      name: 'Chasseur du Méridien',
      icon: '🏹',
      tag: 'TIREUR D’ÉLITE',
      color: '#7df2c8',
      summary: 'CRIT +12% · Dég. CRIT +30% · Pén. +16%',
      critPct: 12,
      critDmgPct: 30,
      armorPenPct: 16,
      combatEffect: 'Flèche du Zénith ignore +20 % de défense supplémentaire.',
    },
    {
      id: 'kael_sentinel',
      heroId: 'kael',
      branch: 'B',
      name: 'Sentinelle du Parvis',
      icon: '🛡',
      tag: 'ÉCLAIREUR VIVE',
      color: '#ffe078',
      summary: 'PV +16% · VIT +14% · Énergie +18%',
      hpPct: 16,
      speedPct: 14,
      energyGainPct: 18,
      combatEffect: 'Visée du Zénith confère aussi +10 % de vitesse d’attaque.',
    },
  ],
  solenne: [
    {
      id: 'solenne_eclipse',
      heroId: 'solenne',
      branch: 'A',
      name: 'Prêtresse d’Éclipse',
      icon: '🌙',
      tag: 'SOUTIEN & SOIN',
      color: '#ff8fb0',
      summary: 'Énergie +22% · PV +16% · Ténacité +18%',
      energyGainPct: 22,
      hpPct: 16,
      tenacityPct: 18,
      combatEffect: 'Éclipse Solaire soigne +35 % de plus et applique FAILLE aux ennemis.',
    },
    {
      id: 'solenne_dawn',
      heroId: 'solenne',
      branch: 'B',
      name: 'Aube Cramoisie',
      icon: '🌅',
      tag: 'MAGE ÉQUILIBRE',
      color: '#ffb37d',
      summary: 'ATK +18% · Dég. CRIT +24% · Pén. +14%',
      atkPct: 18,
      critDmgPct: 24,
      armorPenPct: 14,
      combatEffect: 'Halo d’Éclipse régénère 5 % PV / 6 s au lieu de 3 %.',
    },
  ],
  nael: [
    {
      id: 'nael_inferno',
      heroId: 'nael',
      branch: 'A',
      name: 'Fournaise Vive',
      icon: '🔥',
      tag: 'BERSERKER',
      color: '#ff9a52',
      summary: 'ATK +22% · CRIT +8% · Vol de vie +8%',
      atkPct: 22,
      critPct: 8,
      lifestealPct: 8,
      combatEffect: 'Cœur de Braise s’active dès 70 % PV au lieu de 60 %.',
    },
    {
      id: 'nael_zenith',
      heroId: 'nael',
      branch: 'B',
      name: 'Rempart de Braise',
      icon: '🛡',
      tag: 'JUGGERNAUT',
      color: '#ffc06a',
      summary: 'PV +16% · DÉF +12% · Énergie +18%',
      hpPct: 16,
      defPct: 12,
      energyGainPct: 18,
      combatEffect: 'Météore d’Ambre accorde un bouclier supplémentaire à toute l’équipe.',
    },
  ],
  thera: [
    {
      id: 'thera_tide',
      heroId: 'thera',
      branch: 'A',
      name: 'Gardienne des Marées',
      icon: '💧',
      tag: 'SOIN & PROTECTION',
      color: '#77e8ff',
      summary: 'PV +16% · Énergie +20% · Ténacité +15%',
      hpPct: 16,
      energyGainPct: 20,
      tenacityPct: 15,
      combatEffect: 'Hymne des Marées restaure 3 % PV au lieu de 2 %.',
    },
    {
      id: 'thera_dawn',
      heroId: 'thera',
      branch: 'B',
      name: 'Oracle de l’Aurore',
      icon: '🌅',
      tag: 'LUMIÈRE OFFENSIVE',
      color: '#ffe39a',
      summary: 'ATK +20% · Dég. CRIT +20% · Pén. +12%',
      atkPct: 20,
      critDmgPct: 20,
      armorPenPct: 12,
      combatEffect: 'Chœur de l’Aurore inflige aussi une puissante onde de lumière.',
    },
  ],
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

export const HERO_SKINS: Record<HeroId, ReadonlyArray<HeroSkinDef>> = {
  sera: [
    {
      id: 'default',
      heroId: 'sera',
      name: 'Armure Solaire',
      tag: 'CLASSIQUE',
      accent: '#f5c762',
      unlockHint: 'Tenue de base',
      goldCost: 0,
      atkBonusPct: 0,
    },
    {
      id: 'sera_eclipse',
      heroId: 'sera',
      name: 'Séra d’Éclipse',
      tag: 'HD PIXEL',
      accent: '#7cd0ff',
      image: './assets/heroes/sera-skin-eclipse.png?v=px6',
      unlockStageId: '1-5',
      unlockHint: 'Vaincre l’Élite 1-5 (ou 380 OR)',
      goldCost: 380,
      atkBonusPct: 3,
    },
    {
      id: 'sera_astral',
      heroId: 'sera',
      name: 'Valhalla d’Or Pur',
      tag: 'PRESTIGE',
      accent: '#fff2a6',
      cssFilter: 'brightness(1.12) saturate(1.38) contrast(1.06)',
      unlockStageId: '1-10',
      unlockHint: 'Vaincre le Boss 1-10 (ou 650 OR)',
      goldCost: 650,
      atkBonusPct: 2,
    },
  ],
  velian: [
    {
      id: 'default',
      heroId: 'velian',
      name: 'Manteau d’Éclipse',
      tag: 'CLASSIQUE',
      accent: '#78beff',
      unlockHint: 'Tenue de base',
      goldCost: 0,
      atkBonusPct: 0,
    },
    {
      id: 'velian_solar',
      heroId: 'velian',
      name: 'Vélian Solaire',
      tag: 'HD PIXEL',
      accent: '#ffd866',
      image: './assets/heroes/velian-skin-solar.png?v=px6',
      unlockStageId: '1-10',
      unlockHint: 'Vaincre le Boss 1-10 (ou 480 OR)',
      goldCost: 480,
      atkBonusPct: 3,
    },
    {
      id: 'velian_crimson',
      heroId: 'velian',
      name: 'Ombre Cramoisie',
      tag: 'PRESTIGE',
      accent: '#ff6496',
      cssFilter: 'hue-rotate(115deg) saturate(1.35) brightness(1.06)',
      unlockStageId: '2-5',
      unlockHint: 'Vaincre l’Élite 2-5 (ou 750 OR)',
      goldCost: 750,
      atkBonusPct: 2,
    },
  ],
  elya: [
    {
      id: 'default',
      heroId: 'elya',
      name: 'Tisseuse de Brèche',
      tag: 'CLASSIQUE',
      accent: '#d09eff',
      unlockHint: 'Tenue de base',
      goldCost: 0,
      atkBonusPct: 0,
    },
    {
      id: 'elya_dawn',
      heroId: 'elya',
      name: 'Impératrice de l’Aube',
      tag: 'HD PIXEL',
      accent: '#ffadcb',
      image: './assets/heroes/elya-skin-dawn.png?v=px6',
      unlockStageId: '2-10',
      unlockHint: 'Vaincre le Boss 2-10 (ou 580 OR)',
      goldCost: 580,
      atkBonusPct: 3,
    },
    {
      id: 'elya_nebula',
      heroId: 'elya',
      name: 'Souveraine Boréale',
      tag: 'PRESTIGE',
      accent: '#70f8e8',
      cssFilter: 'hue-rotate(-75deg) saturate(1.32) brightness(1.08)',
      unlockStageId: '2-10',
      unlockHint: 'Vaincre le Boss 2-10 (ou 820 OR)',
      goldCost: 820,
      atkBonusPct: 2,
    },
  ],
  kael: [
    {
      id: 'default',
      heroId: 'kael',
      name: 'Tenue du Guetteur',
      tag: 'CLASSIQUE',
      accent: '#7df2c8',
      cssFilter: 'hue-rotate(95deg) saturate(1.25) brightness(1.06)',
      unlockHint: 'Tenue de base',
      goldCost: 0,
      atkBonusPct: 0,
    },
    {
      id: 'kael_zenith',
      heroId: 'kael',
      name: 'Kael du Zénith',
      tag: 'HD PIXEL',
      accent: '#ffe078',
      cssFilter: 'hue-rotate(35deg) saturate(1.3) brightness(1.08)',
      unlockStageId: '1-5',
      unlockHint: 'Vaincre l’Élite 1-5 (ou 420 OR)',
      goldCost: 420,
      atkBonusPct: 3,
    },
    {
      id: 'kael_dusk',
      heroId: 'kael',
      name: 'Kael du Crépuscule',
      tag: 'PRESTIGE',
      accent: '#8ad8ff',
      cssFilter: 'hue-rotate(-60deg) saturate(1.35) brightness(1.05)',
      unlockStageId: '2-5',
      unlockHint: 'Vaincre l’Élite 2-5 (ou 680 OR)',
      goldCost: 680,
      atkBonusPct: 2,
    },
  ],
  solenne: [
    {
      id: 'default',
      heroId: 'solenne',
      name: 'Voile d’Éclipse',
      tag: 'CLASSIQUE',
      accent: '#ff8fb0',
      unlockHint: 'Tenue de base',
      goldCost: 0,
      atkBonusPct: 0,
    },
    {
      id: 'solenne_crimson',
      heroId: 'solenne',
      name: 'Solenne Cramoisie',
      tag: 'HD PIXEL',
      accent: '#ff5d7d',
      cssFilter: 'hue-rotate(120deg) saturate(1.35) brightness(1.06)',
      unlockStageId: '2-10',
      unlockHint: 'Vaincre le Boss 2-10 (ou 720 OR)',
      goldCost: 720,
      atkBonusPct: 3,
    },
    {
      id: 'solenne_astral',
      heroId: 'solenne',
      name: 'Solenne Astrale',
      tag: 'PRESTIGE',
      accent: '#c4a8ff',
      cssFilter: 'hue-rotate(-40deg) saturate(1.3) brightness(1.1)',
      unlockStageId: '3-5',
      unlockHint: 'Vaincre l’Élite 3-5 (ou 950 OR)',
      goldCost: 950,
      atkBonusPct: 2,
    },
  ],
  nael: [
    {
      id: 'default',
      heroId: 'nael',
      name: 'Armure de Cendre',
      tag: 'CLASSIQUE',
      accent: '#ff9a52',
      unlockHint: 'Tenue de base',
      goldCost: 0,
      atkBonusPct: 0,
    },
    {
      id: 'nael_solar',
      heroId: 'nael',
      name: 'Naél du Zénith',
      tag: 'PRESTIGE',
      accent: '#ffd36a',
      cssFilter: 'hue-rotate(28deg) saturate(1.35) brightness(1.1)',
      unlockStageId: '4-10',
      unlockHint: 'Vaincre le Boss 4-10 (ou 1 200 OR)',
      goldCost: 1200,
      atkBonusPct: 3,
    },
  ],
  thera: [
    {
      id: 'default',
      heroId: 'thera',
      name: 'Voile de l’Aurore',
      tag: 'CLASSIQUE',
      accent: '#77e8ff',
      unlockHint: 'Tenue de base',
      goldCost: 0,
      atkBonusPct: 0,
    },
    {
      id: 'thera_lunar',
      heroId: 'thera',
      name: 'Théra Lunaire',
      tag: 'PRESTIGE',
      accent: '#b7b5ff',
      cssFilter: 'hue-rotate(45deg) saturate(1.2) brightness(1.08)',
      unlockStageId: '5-10',
      unlockHint: 'Vaincre le Boss 5-10 (ou 1 500 OR)',
      goldCost: 1500,
      atkBonusPct: 3,
    },
  ],
};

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

export const FAMILIARS: ReadonlyArray<FamiliarDef> = [
  {
    id: 'astrolabe',
    name: 'Aurelion',
    species: 'Astrolabe Ailé',
    image: './assets/pets/pet-astrolabe.png?v=px6',
    accent: '#ffe078',
    glow: 'rgba(255, 224, 120, 0.65)',
    cooldownSec: 15,
    skillName: 'Onde d’Harmonie',
    skillDesc: 'Toutes les 15 s : +18 % d’énergie à toute l’escouade et un bouclier astral (+10 % PV).',
    unlockHint: 'Esprit de départ',
    goldCost: 0,
  },
  {
    id: 'phoenix',
    name: 'Pyra',
    species: 'Phénix Miniature',
    image: './assets/pets/pet-phoenix.png?v=px6',
    accent: '#ff8c42',
    glow: 'rgba(255, 134, 60, 0.72)',
    cooldownSec: 15,
    skillName: 'Pluie de Braises',
    skillDesc: 'Toutes les 15 s : frappe tous les ennemis (115 % ATK moyenne) et applique BRÛLURE.',
    unlockStageId: '1-5',
    unlockHint: 'Battre 1-5 (ou 320 OR)',
    goldCost: 320,
  },
  {
    id: 'raven',
    name: 'Umbra',
    species: 'Corbeau Saphir',
    image: './assets/pets/pet-raven.png?v=px6',
    accent: '#82d4ff',
    glow: 'rgba(130, 196, 255, 0.75)',
    cooldownSec: 15,
    skillName: 'Plume d’Éclipse',
    skillDesc: 'Toutes les 15 s : soigne l’allié le plus blessé (16 % PV) et inflige FAILLE au Boss/cible.',
    unlockStageId: '1-10',
    unlockHint: 'Battre 1-10 (ou 520 OR)',
    goldCost: 520,
  },
];

export const FAMILIAR_MAP: Record<FamiliarId, FamiliarDef> = {
  astrolabe: FAMILIARS[0],
  phoenix: FAMILIARS[1],
  raven: FAMILIARS[2],
};
