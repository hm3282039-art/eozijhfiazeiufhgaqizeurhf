import type { HeroId, HeroRarity } from '../core/types';

// ══════════════════════════════════════════════════════════════════════════════
// SYSTÈME D'INVOCATION — "Portail du Soleil Fendu"
// R 60 % · SR 28 % · SSR 10 % · UR 2 % — Pity SSR 30 / UR 50
// ══════════════════════════════════════════════════════════════════════════════

export const SUMMON_COST_SHARDS_SINGLE = 3;
export const SUMMON_COST_SHARDS_TEN = 25;
export const SUMMON_PITY_SSR = 30;
export const SUMMON_PITY_UR = 50;

export interface SummonRarityMeta {
  id: HeroRarity;
  label: string;
  short: string;
  rate: number; // % chance
  color: string;
  glow: string;
  duplicateShards: number;
  duplicateGold: number;
}

export const SUMMON_RARITY_RATES: ReadonlyArray<SummonRarityMeta> = [
  { id: 'r', label: 'R · Éclaireur', short: 'R', rate: 60, color: '#8fd8a8', glow: 'rgba(143,216,168,0.55)', duplicateShards: 4, duplicateGold: 80 },
  { id: 'sr', label: 'SR · Vaillant', short: 'SR', rate: 28, color: '#c4a6ff', glow: 'rgba(196,166,255,0.6)', duplicateShards: 12, duplicateGold: 160 },
  { id: 'ssr', label: 'SSR · Mythique', short: 'SSR', rate: 10, color: '#ffd66e', glow: 'rgba(255,214,110,0.72)', duplicateShards: 40, duplicateGold: 420 },
  { id: 'ur', label: 'UR · Souverain Céleste', short: 'UR', rate: 2, color: '#ff7b9c', glow: 'rgba(255,123,156,0.9)', duplicateShards: 160, duplicateGold: 1600 },
];

export interface SummonPoolEntry {
  heroId: HeroId;
  rarity: HeroRarity;
  weight: number;
  rateUp?: boolean;
}

/** Pool ordered by rarity. New heroes Kael (R) & Solenne (UR) have rate-up banners. */
export const SUMMON_POOL: readonly SummonPoolEntry[] = [
  { heroId: 'kael', rarity: 'r', weight: 90, rateUp: true },
  { heroId: 'sera', rarity: 'sr', weight: 10 },
  { heroId: 'sera', rarity: 'sr', weight: 72 },
  { heroId: 'kael', rarity: 'sr', weight: 28, rateUp: true },
  { heroId: 'velian', rarity: 'ssr', weight: 46 },
  { heroId: 'elya', rarity: 'ssr', weight: 46 },
  { heroId: 'solenne', rarity: 'ur', weight: 5, rateUp: true },
  { heroId: 'solenne', rarity: 'ur', weight: 70, rateUp: true },
  { heroId: 'sera', rarity: 'ur', weight: 12 },
  { heroId: 'velian', rarity: 'ur', weight: 7 },
  { heroId: 'elya', rarity: 'ur', weight: 6 },
];

export function summonRarityMeta(id: HeroRarity): SummonRarityMeta {
  return SUMMON_RARITY_RATES.find((r) => r.id === id) ?? SUMMON_RARITY_RATES[0];
}

/** Deterministic-ish roll passed a random value in [0,1). Pity forces SSR+ / UR. */
export function rollSummonRarity(rand: number, pity: number, pityUr: number): HeroRarity {
  if (pityUr + 1 >= SUMMON_PITY_UR) return 'ur';
  if (pity + 1 >= SUMMON_PITY_SSR) {
    // Pity guarantees SSR minimum, with a small UR chance
    if (rand < 0.18) return 'ur';
    if (rand < 0.62) return 'ssr';
    return 'sr';
  }
  if (rand < 0.02) return 'ur';
  if (rand < 0.12) return 'ssr';
  if (rand < 0.40) return 'sr';
  return 'r';
}

export function pickSummonHero(rarity: HeroRarity, rand: number): HeroId {
  const pool = SUMMON_POOL.filter((p) => p.rarity === rarity);
  if (pool.length === 0) return 'kael';
  const total = pool.reduce((s, p) => s + p.weight, 0);
  let roll = rand * total;
  for (const entry of pool) {
    roll -= entry.weight;
    if (roll <= 0) return entry.heroId;
  }
  return pool[pool.length - 1].heroId;
}

export interface SummonPullResult {
  heroId: HeroId;
  rarity: HeroRarity;
  isNew: boolean;
  duplicateShards: number;
  duplicateGold: number;
  awakeningApplied: boolean;
  pityBefore: number;
  pityUrBefore: number;
}

export interface SummonMultiResult {
  pulls: SummonPullResult[];
  totalShardsGained: number;
  totalGoldGained: number;
  newHeroes: HeroId[];
}