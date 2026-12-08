import type { PlayerSave } from '../core/types';

export const AFK_MAX_SECONDS = 12 * 3600; // 12 heures max
export const AFK_MIN_CLAIM_SECONDS = 30; // Récoltable dès 30s
export const AFK_GEAR_THRESHOLD_SECONDS = 30 * 60; // Chance/garantie de gear dès 30 min
export const AFK_FAST_GOLD_COST = 120; // Coût en Or après l'accélération gratuite du jour
export const AFK_FAST_SECONDS = 2 * 3600; // +2 heures de gains instantanés

export interface AfkRates {
  goldPerHour: number;
  shardsPerHour: number;
  tierLevel: number;
  stagesCleared: number;
}

export interface AfkSnapshot {
  elapsedSec: number;
  cappedSec: number;
  fillPct: number; // 0..100
  isFull: boolean;
  canClaim: boolean;
  pendingGold: number;
  pendingShards: number;
  bonusGearCount: number; // 0..3 pièces selon le temps accumulé
  rates: AfkRates;
  freeFastAvailable: boolean;
  fastGoldReward: number;
  fastShardsReward: number;
}

export interface StarChestDef {
  id: string;
  chapterId: string;
  starsRequired: number;
  label: string;
  gold: number;
  shards: number;
  blitzKeys: number;
  gearId?: string;
}

export interface QuestDef {
  id: string;
  title: string;
  desc: string;
  icon: string;
  category: 'combat' | 'heros' | 'cite';
  target: number;
  rewardGold: number;
  rewardShards: number;
  rewardBlitzKeys?: number;
  rewardGearId?: string;
  getCurrent: (save: PlayerSave) => number;
}

export interface QuestProgressItem {
  def: QuestDef;
  current: number;
  target: number;
  pct: number;
  completed: boolean;
  claimed: boolean;
  claimable: boolean;
}

export function getTodayDayKey(now = Date.now()): string {
  const d = new Date(now);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function computeAfkRates(save: PlayerSave): AfkRates {
  const stagesCleared = save.clearedStages.length;
  const tierLevel = 1 + stagesCleared;
  const goldPerHour = Math.round(180 + stagesCleared * 68 + Math.pow(stagesCleared, 1.38) * 14);
  const shardsPerHour = Math.round((4 + stagesCleared * 1.45) * 10) / 10;
  return { goldPerHour, shardsPerHour, tierLevel, stagesCleared };
}

export function computeAfkSnapshot(save: PlayerSave, now = Date.now()): AfkSnapshot {
  const rates = computeAfkRates(save);
  const elapsedSec = Math.max(0, Math.floor((now - (save.lastAfkClaimTs || now)) / 1000));
  const cappedSec = Math.min(AFK_MAX_SECONDS, elapsedSec);
  const hours = cappedSec / 3600;
  const pendingGold = Math.floor(rates.goldPerHour * hours);
  const pendingShards = Math.floor(rates.shardsPerHour * hours);
  const bonusGearCount =
    cappedSec >= 8 * 3600 ? 3 : cappedSec >= 3 * 3600 ? 2 : cappedSec >= AFK_GEAR_THRESHOLD_SECONDS ? 1 : 0;
  const canClaim = cappedSec >= AFK_MIN_CLAIM_SECONDS && (pendingGold > 0 || pendingShards > 0);
  const freeFastAvailable = save.lastFastAfkDay !== getTodayDayKey(now);

  return {
    elapsedSec,
    cappedSec,
    fillPct: Math.min(100, (cappedSec / AFK_MAX_SECONDS) * 100),
    isFull: elapsedSec >= AFK_MAX_SECONDS,
    canClaim,
    pendingGold,
    pendingShards,
    bonusGearCount,
    rates,
    freeFastAvailable,
    fastGoldReward: Math.max(40, Math.round(rates.goldPerHour * (AFK_FAST_SECONDS / 3600))),
    fastShardsReward: Math.max(2, Math.round(rates.shardsPerHour * (AFK_FAST_SECONDS / 3600))),
  };
}

export function formatDurationCompact(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  if (m > 0) return `${m}m ${String(rem).padStart(2, '0')}s`;
  return `${rem}s`;
}

/** 3 star-milestone chests per chapter (10★ / 20★ / 30★) */
export const CHAPTER_STAR_CHESTS: readonly StarChestDef[] = [
  // Chapitre I — Les Marches Solaires
  {
    id: 'ch1_10',
    chapterId: 'ch1-solar',
    starsRequired: 10,
    label: 'Coffre de l’Aube',
    gold: 260,
    shards: 8,
    blitzKeys: 2,
    gearId: 'r_solar_chalice',
  },
  {
    id: 'ch1_20',
    chapterId: 'ch1-solar',
    starsRequired: 20,
    label: 'Coffre du Zénith',
    gold: 520,
    shards: 16,
    blitzKeys: 3,
    gearId: 'w_zenith_epic',
  },
  {
    id: 'ch1_30',
    chapterId: 'ch1-solar',
    starsRequired: 30,
    label: 'Reliquaire d’Albâtre',
    gold: 950,
    shards: 28,
    blitzKeys: 4,
    gearId: 'h_alabaster_leg',
  },

  // Chapitre II — La Citadelle d'Éclipse
  {
    id: 'ch2_10',
    chapterId: 'ch2-eclipse',
    starsRequired: 10,
    label: 'Coffre du Crépuscule',
    gold: 640,
    shards: 16,
    blitzKeys: 2,
    gearId: 'h_eclipse_epic',
  },
  {
    id: 'ch2_20',
    chapterId: 'ch2-eclipse',
    starsRequired: 20,
    label: 'Coffre Nocturne',
    gold: 1180,
    shards: 26,
    blitzKeys: 3,
    gearId: 'a_noctis_leg',
  },
  {
    id: 'ch2_30',
    chapterId: 'ch2-eclipse',
    starsRequired: 30,
    label: 'Reliquaire de Noctis',
    gold: 1950,
    shards: 42,
    blitzKeys: 5,
    gearId: 'w_noctis_leg',
  },

  // Chapitre III — Le Cœur de la Brèche
  {
    id: 'ch3_10',
    chapterId: 'ch3-rift',
    starsRequired: 10,
    label: 'Coffre de la Faille',
    gold: 1500,
    shards: 32,
    blitzKeys: 3,
    gearId: 'r_astral_compass_leg',
  },
  {
    id: 'ch3_20',
    chapterId: 'ch3-rift',
    starsRequired: 20,
    label: 'Coffre Armillaire',
    gold: 2600,
    shards: 52,
    blitzKeys: 4,
    gearId: 'h_mythic_splitsun',
  },
  {
    id: 'ch3_30',
    chapterId: 'ch3-rift',
    starsRequired: 30,
    label: 'Trône du Soleil Fendu',
    gold: 4200,
    shards: 85,
    blitzKeys: 6,
    gearId: 'a_mythic_splitsun',
  },
];

export const CHAPTER_STAR_CHEST_MAP: Readonly<Record<string, StarChestDef>> = Object.fromEntries(
  CHAPTER_STAR_CHESTS.map((c) => [c.id, c]),
);

function maxHeroLevel(save: PlayerSave): number {
  return Math.max(save.heroLevels.sera, save.heroLevels.velian, save.heroLevels.elya);
}

function maxHeroAwakening(save: PlayerSave): number {
  return Math.max(save.heroAwakenings.sera, save.heroAwakenings.velian, save.heroAwakenings.elya);
}

/** 12 Progression Quests & Achievements */
export const PROGRESSION_QUESTS: readonly QuestDef[] = [
  {
    id: 'q_win_1',
    title: 'Premier Éclat',
    desc: 'Remporter votre premier combat en Campagne.',
    icon: '⚔',
    category: 'combat',
    target: 1,
    rewardGold: 160,
    rewardShards: 6,
    rewardBlitzKeys: 2,
    getCurrent: (s) => Math.max(s.lifetimeWins, s.clearedStages.length),
  },
  {
    id: 'q_afk_1',
    title: 'Tribut de la Cité',
    desc: 'Récolter le Coffre AFK au moins une fois.',
    icon: '⏳',
    category: 'cite',
    target: 1,
    rewardGold: 180,
    rewardShards: 6,
    getCurrent: (s) => s.lifetimeAfkClaims,
  },
  {
    id: 'q_lv_5',
    title: 'Entraînement Solaire',
    desc: 'Monter un héros au niveau 5.',
    icon: '★',
    category: 'heros',
    target: 5,
    rewardGold: 240,
    rewardShards: 8,
    getCurrent: maxHeroLevel,
  },
  {
    id: 'q_forge_1',
    title: 'Marteau de l’Astrolabe',
    desc: 'Améliorer un équipement à la Forge (×3).',
    icon: '⚒',
    category: 'heros',
    target: 3,
    rewardGold: 320,
    rewardShards: 10,
    rewardGearId: 'w_solar_rare',
    getCurrent: (s) => s.lifetimeGearUpgrades,
  },
  {
    id: 'q_resonance_1',
    title: 'Résonance Céleste',
    desc: 'Déclencher une Résonance d’équipe (2 ou 3 Ultimes enchaînés).',
    icon: '✦',
    category: 'combat',
    target: 1,
    rewardGold: 380,
    rewardShards: 14,
    rewardBlitzKeys: 2,
    getCurrent: (s) => s.lifetimeResonances,
  },
  {
    id: 'q_win_5',
    title: 'Avant-Garde Fendue',
    desc: 'Cumuler 5 victoires (combats ou Blitz).',
    icon: '🛡',
    category: 'combat',
    target: 5,
    rewardGold: 420,
    rewardShards: 14,
    getCurrent: (s) => Math.max(s.lifetimeWins, s.clearedStages.length),
  },
  {
    id: 'q_awk_3',
    title: 'Éveil Primordial',
    desc: 'Éveiller un héros au rang 3 ou plus.',
    icon: '✧',
    category: 'heros',
    target: 3,
    rewardGold: 550,
    rewardShards: 18,
    getCurrent: maxHeroAwakening,
  },
  {
    id: 'q_boss_ch1',
    title: 'Chute du Colosse',
    desc: 'Vaincre le Colosse d’Albâtre (étape I · 10).',
    icon: '☀',
    category: 'cite',
    target: 1,
    rewardGold: 800,
    rewardShards: 24,
    rewardBlitzKeys: 3,
    rewardGearId: 'a_solar_epic',
    getCurrent: (s) => (s.clearedStages.includes('1-10') ? 1 : 0),
  },
  {
    id: 'q_lv_15',
    title: 'Légende Naissante',
    desc: 'Monter un héros au niveau 15.',
    icon: '♛',
    category: 'heros',
    target: 15,
    rewardGold: 1100,
    rewardShards: 28,
    getCurrent: maxHeroLevel,
  },
  {
    id: 'q_win_20',
    title: 'Conquérant Astral',
    desc: 'Cumuler 20 victoires en Campagne.',
    icon: '⚡',
    category: 'combat',
    target: 20,
    rewardGold: 1350,
    rewardShards: 32,
    rewardBlitzKeys: 4,
    getCurrent: (s) => Math.max(s.lifetimeWins, s.clearedStages.length),
  },
  {
    id: 'q_boss_ch2',
    title: 'Aube sur l’Éclipse',
    desc: 'Vaincre le Seigneur Noctis (étape II · 10).',
    icon: '☾',
    category: 'cite',
    target: 1,
    rewardGold: 1800,
    rewardShards: 44,
    rewardBlitzKeys: 4,
    rewardGearId: 'h_noctis_leg',
    getCurrent: (s) => (s.clearedStages.includes('2-10') ? 1 : 0),
  },
  {
    id: 'q_boss_ch3',
    title: 'Souverain du Soleil Fendu',
    desc: 'Triompher du Duo du Soleil Fendu (étape III · 10).',
    icon: '❖',
    category: 'cite',
    target: 1,
    rewardGold: 3600,
    rewardShards: 80,
    rewardBlitzKeys: 6,
    rewardGearId: 'r_mythic_splitsun',
    getCurrent: (s) => (s.clearedStages.includes('3-10') ? 1 : 0),
  },
];

export const QUEST_MAP: Readonly<Record<string, QuestDef>> = Object.fromEntries(
  PROGRESSION_QUESTS.map((q) => [q.id, q]),
);
