import type {
  ActiveSetBonus,
  EquipmentDefinition,
  EquipmentRarity,
  EquipmentSetId,
  EquipmentSlot,
  EquipmentStatBlock,
  HeroId,
  OwnedEquipment,
  Realm,
} from '../core/types';
import { EQUIPMENT_CATALOG } from './equipmentCatalog';
import { EQUIPMENT_SETS } from './equipmentSets';

export { EQUIPMENT_CATALOG } from './equipmentCatalog';
export { EQUIPMENT_SETS } from './equipmentSets';

export const MAX_GEAR_LEVEL = 10;
export const AFFINITY_BONUS_MULT = 1.15; // +15% when matching hero realm

export const GOLD_CHEST_COST = 70; // OR
export const ASTRAL_CHEST_COST = 12; // Éclats Astraux

export const RARITY_ORDER: readonly EquipmentRarity[] = [
  'common',
  'uncommon',
  'rare',
  'epic',
  'legendary',
  'mythic',
];

export const EQUIPMENT_SLOTS: ReadonlyArray<{
  slot: EquipmentSlot;
  label: string;
  short: string;
}> = [
  { slot: 'weapon', label: 'Arme', short: 'ARME' },
  { slot: 'helm', label: 'Heaume', short: 'HEAUME' },
  { slot: 'armor', label: 'Armure', short: 'ARMURE' },
  { slot: 'relic', label: 'Relique', short: 'RELIQUE' },
];

export const RARITY_META: Record<
  EquipmentRarity,
  {
    label: string;
    short: string;
    color: string;
    glow: string;
    bg: string;
    rank: number;
    forgeBaseCost: number;
    sellBaseGold: number;
  }
> = {
  common: {
    label: 'COMMUN',
    short: 'COM',
    color: '#b8c4d9',
    glow: 'rgba(184, 196, 217, 0.26)',
    bg: 'rgba(126, 142, 170, 0.14)',
    rank: 1,
    forgeBaseCost: 20,
    sellBaseGold: 15,
  },
  uncommon: {
    label: 'INHABITUEL',
    short: 'INH',
    color: '#58e39a',
    glow: 'rgba(88, 227, 154, 0.36)',
    bg: 'rgba(42, 168, 108, 0.18)',
    rank: 2,
    forgeBaseCost: 28,
    sellBaseGold: 28,
  },
  rare: {
    label: 'RARE',
    short: 'RAR',
    color: '#5ec6ff',
    glow: 'rgba(94, 198, 255, 0.42)',
    bg: 'rgba(52, 148, 224, 0.2)',
    rank: 3,
    forgeBaseCost: 38,
    sellBaseGold: 48,
  },
  epic: {
    label: 'ÉPIQUE',
    short: 'ÉPI',
    color: '#c984ff',
    glow: 'rgba(201, 132, 255, 0.48)',
    bg: 'rgba(148, 76, 228, 0.22)',
    rank: 4,
    forgeBaseCost: 54,
    sellBaseGold: 85,
  },
  legendary: {
    label: 'LÉGENDAIRE',
    short: 'LÉG',
    color: '#ffc447',
    glow: 'rgba(255, 196, 71, 0.6)',
    bg: 'rgba(232, 148, 34, 0.24)',
    rank: 5,
    forgeBaseCost: 78,
    sellBaseGold: 165,
  },
  mythic: {
    label: 'MYTHIQUE',
    short: 'MYT',
    color: '#ff7098',
    glow: 'rgba(255, 112, 152, 0.72)',
    bg: 'rgba(220, 62, 128, 0.26)',
    rank: 6,
    forgeBaseCost: 115,
    sellBaseGold: 320,
  },
};

export const EQUIPMENT_MAP: Record<string, EquipmentDefinition> = Object.fromEntries(
  EQUIPMENT_CATALOG.map((item) => [item.id, item]),
);

const ITEMS_BY_RARITY: Record<EquipmentRarity, EquipmentDefinition[]> = {
  common: [],
  uncommon: [],
  rare: [],
  epic: [],
  legendary: [],
  mythic: [],
};
for (const item of EQUIPMENT_CATALOG) {
  ITEMS_BY_RARITY[item.rarity].push(item);
}

export const STARTER_GEAR_BY_HERO: Record<HeroId, Record<EquipmentSlot, string>> = {
  sera: {
    weapon: 'w_sera_init',
    helm: 'h_sera_init',
    armor: 'a_sera_init',
    relic: 'r_sera_init',
  },
  velian: {
    weapon: 'w_velian_init',
    helm: 'h_velian_init',
    armor: 'a_velian_init',
    relic: 'r_velian_init',
  },
  elya: {
    weapon: 'w_elya_init',
    helm: 'h_elya_init',
    armor: 'a_elya_init',
    relic: 'r_elya_init',
  },
  kael: {
    weapon: '',
    helm: '',
    armor: '',
    relic: '',
  },
  solenne: {
    weapon: '',
    helm: '',
    armor: '',
    relic: '',
  },
  nael: {
    weapon: '',
    helm: '',
    armor: '',
    relic: '',
  },
  thera: {
    weapon: '',
    helm: '',
    armor: '',
    relic: '',
  },
};

/** Discovery pieces added once to the bag so players immediately see & compare multiple rarities. */
export const STARTER_BONUS_IDS: readonly string[] = [
  'w_emerald_daggers', // Inhabituel (Arme · Obscurité)
  'a_emerald_plate', // Inhabituel (Armure · Lumière)
  'h_warden_rare', // Rare (Heaume · Obscurité)
  'r_solar_chalice', // Rare (Relique · Lumière)
];

export function clampGearLevel(level: number): number {
  if (!Number.isFinite(level)) return 0;
  return Math.max(0, Math.min(MAX_GEAR_LEVEL, Math.floor(level)));
}

export function getGearUpgradeCost(rarity: EquipmentRarity, currentLevel: number): number {
  const lv = clampGearLevel(currentLevel);
  if (lv >= MAX_GEAR_LEVEL) return 0;
  const base = RARITY_META[rarity].forgeBaseCost;
  return Math.round(base * Math.pow(1.34, lv));
}

/** Gold returned when selling / recycling an unequipped item (includes partial forge refund). */
export function getGearSellValue(item: OwnedEquipment): number {
  const def = EQUIPMENT_MAP[item.defId];
  if (!def) return 0;
  const meta = RARITY_META[def.rarity];
  let forgeRefund = 0;
  for (let i = 0; i < item.level; i++) {
    forgeRefund += Math.round(getGearUpgradeCost(def.rarity, i) * 0.5);
  }
  return meta.sellBaseGold + forgeRefund;
}

export interface ResolvedGearStats {
  hp: number;
  atk: number;
  def: number;
  critPct: number;
  speed: number;
  affinityActive: boolean;
  score: number;
}

export function computeGearStats(
  item: OwnedEquipment,
  heroRealm?: Realm,
  overrideLevel?: number,
): ResolvedGearStats {
  const def = EQUIPMENT_MAP[item.defId];
  if (!def) {
    return { hp: 0, atk: 0, def: 0, critPct: 0, speed: 0, affinityActive: false, score: 0 };
  }
  const lv = clampGearLevel(overrideLevel ?? item.level);
  const affinityActive = Boolean(def.realm && heroRealm && def.realm === heroRealm);
  const mult = affinityActive ? AFFINITY_BONUS_MULT : 1;

  const raw = (k: keyof EquipmentStatBlock) =>
    (def.baseStats[k] ?? 0) + (def.perLevelStats[k] ?? 0) * lv;

  const hp = Math.round(raw('hp') * mult);
  const atk = Math.round(raw('atk') * mult);
  const defVal = Math.round(raw('def') * mult);
  const critPct = Math.round(raw('critPct') * mult);
  const speed = Math.round(raw('speed') * mult);
  const score = Math.round(hp * 0.35 + atk * 4.2 + defVal * 3.1 + critPct * 4 + speed * 5);

  return { hp, atk, def: defVal, critPct, speed, affinityActive, score };
}

/** Computes active 2-piece and 4-piece set bonuses from a hero's equipped items. */
export function computeActiveSetBonuses(
  equippedItems: readonly OwnedEquipment[],
  basePlusGear: { hp: number; atk: number; def: number },
): {
  activeSets: ActiveSetBonus[];
  bonusHp: number;
  bonusAtk: number;
  bonusDef: number;
  bonusCritPct: number;
  bonusSpeed: number;
} {
  const counts = new Map<EquipmentSetId, number>();
  for (const item of equippedItems) {
    const setId = EQUIPMENT_MAP[item.defId]?.setId;
    if (setId) counts.set(setId, (counts.get(setId) ?? 0) + 1);
  }

  const activeSets: ActiveSetBonus[] = [];
  let bonusHp = 0;
  let bonusAtk = 0;
  let bonusDef = 0;
  let bonusCritPct = 0;
  let bonusSpeed = 0;

  for (const [setId, count] of counts.entries()) {
    const spec = EQUIPMENT_SETS[setId];
    if (!spec) continue;
    const bonus2Active = count >= 2;
    const bonus4Active = count >= 4;

    if (bonus2Active) {
      bonusHp += Math.round(basePlusGear.hp * (spec.bonus2.hpPct ?? 0)) + (spec.bonus2.flat?.hp ?? 0);
      bonusAtk += Math.round(basePlusGear.atk * (spec.bonus2.atkPct ?? 0)) + (spec.bonus2.flat?.atk ?? 0);
      bonusDef += Math.round(basePlusGear.def * (spec.bonus2.defPct ?? 0)) + (spec.bonus2.flat?.def ?? 0);
      bonusCritPct += spec.bonus2.flat?.critPct ?? 0;
      bonusSpeed += spec.bonus2.flat?.speed ?? 0;
    }
    if (bonus4Active) {
      bonusHp += Math.round(basePlusGear.hp * (spec.bonus4.hpPct ?? 0)) + (spec.bonus4.flat?.hp ?? 0);
      bonusAtk += Math.round(basePlusGear.atk * (spec.bonus4.atkPct ?? 0)) + (spec.bonus4.flat?.atk ?? 0);
      bonusDef += Math.round(basePlusGear.def * (spec.bonus4.defPct ?? 0)) + (spec.bonus4.flat?.def ?? 0);
      bonusCritPct += spec.bonus4.flat?.critPct ?? 0;
      bonusSpeed += spec.bonus4.flat?.speed ?? 0;
    }

    if (bonus2Active) {
      activeSets.push({
        setId,
        name: spec.name,
        accent: spec.accent,
        count,
        bonus2Active,
        bonus4Active,
        bonus2Label: spec.bonus2.label,
        bonus4Label: spec.bonus4.label,
      });
    }
  }

  activeSets.sort((a, b) => b.count - a.count);
  return { activeSets, bonusHp, bonusAtk, bonusDef, bonusCritPct, bonusSpeed };
}

function pickWeightedRarity(weights: ReadonlyArray<[EquipmentRarity, number]>): EquipmentRarity {
  const total = weights.reduce((acc, [, w]) => acc + w, 0);
  let r = Math.random() * total;
  for (const [rarity, w] of weights) {
    r -= w;
    if (r <= 0) return rarity;
  }
  return weights[weights.length - 1][0];
}

function pickRandomOfRarity(rarity: EquipmentRarity): EquipmentDefinition {
  const pool = ITEMS_BY_RARITY[rarity];
  return pool[Math.floor(Math.random() * pool.length)] ?? EQUIPMENT_CATALOG[0];
}

export type ChestKind = 'gold' | 'astral';

export const CHEST_RATES: Record<ChestKind, ReadonlyArray<[EquipmentRarity, number]>> = {
  gold: [
    ['uncommon', 45],
    ['rare', 35],
    ['epic', 17],
    ['legendary', 2.9],
    ['mythic', 0.1],
  ],
  astral: [
    ['rare', 38],
    ['epic', 45],
    ['legendary', 16.5],
    ['mythic', 0.5],
  ],
};

/** Forges a random piece of equipment from a Gold or Astral Chest. */
export function rollChestEquipment(kind: ChestKind): EquipmentDefinition {
  const rarity = pickWeightedRarity(CHEST_RATES[kind]);
  return pickRandomOfRarity(rarity);
}

/** Drop chance on every victory (even replays!) based on chapter & boss/elite status. */
export function getStageDropChancePct(isBoss: boolean, isElite?: boolean): number {
  if (isBoss) return 75;
  if (isElite) return 55;
  return 32;
}

/** Rolls an optional bonus random equipment drop at the end of a battle. */
export function rollStageBonusDrop(
  chapterNumber: number,
  isBoss: boolean,
  isElite?: boolean,
): EquipmentDefinition | null {
  const chance = getStageDropChancePct(isBoss, isElite) / 100;
  if (Math.random() > chance) return null;

  if (chapterNumber <= 1) {
    const weights: ReadonlyArray<[EquipmentRarity, number]> = isBoss
      ? [
          ['rare', 62],
          ['epic', 33],
          ['legendary', 4.9],
          ['mythic', 0.1],
        ]
      : isElite
        ? [
            ['uncommon', 25],
            ['rare', 58],
            ['epic', 16.5],
            ['legendary', 0.5],
          ]
        : [
            ['common', 25],
            ['uncommon', 55],
            ['rare', 19.5],
            ['epic', 0.5],
          ];
    return pickRandomOfRarity(pickWeightedRarity(weights));
  }

  // Chapter 2+ — Legendary stays rare, Mythic is exceptionally scarce.
  const weights: ReadonlyArray<[EquipmentRarity, number]> = isBoss
    ? [
        ['epic', 63],
        ['legendary', 36.5],
        ['mythic', 0.5],
      ]
    : isElite
      ? [
          ['rare', 30],
          ['epic', 59],
          ['legendary', 10.8],
          ['mythic', 0.2],
        ]
      : [
          ['uncommon', 18],
          ['rare', 60],
          ['epic', 21.5],
          ['legendary', 0.5],
        ];
  return pickRandomOfRarity(pickWeightedRarity(weights));
}

export function buildStarterInventory(): {
  inventory: OwnedEquipment[];
  equipped: Record<HeroId, Record<EquipmentSlot, string | null>>;
} {
  const inventory: OwnedEquipment[] = [];
  const equipped: Record<HeroId, Record<EquipmentSlot, string | null>> = {
    sera: { weapon: null, helm: null, armor: null, relic: null },
    velian: { weapon: null, helm: null, armor: null, relic: null },
    elya: { weapon: null, helm: null, armor: null, relic: null },
    kael: { weapon: null, helm: null, armor: null, relic: null },
    solenne: { weapon: null, helm: null, armor: null, relic: null },
    nael: { weapon: null, helm: null, armor: null, relic: null },
    thera: { weapon: null, helm: null, armor: null, relic: null },
  };
  for (const heroId of ['sera', 'velian', 'elya'] as const) {
    const slots = STARTER_GEAR_BY_HERO[heroId];
    for (const slot of ['weapon', 'helm', 'armor', 'relic'] as const) {
      const defId = slots[slot];
      const uid = `init_${heroId}_${slot}`;
      inventory.push({ uid, defId, level: 0 });
      equipped[heroId][slot] = uid;
    }
  }
  for (const defId of STARTER_BONUS_IDS) {
    inventory.push({ uid: `bonus_v2_${defId}`, defId, level: 0 });
  }
  return { inventory, equipped };
}

export function formatRealmLabel(realm?: Realm): string {
  if (realm === 'light') return 'Lumière';
  if (realm === 'dark') return 'Obscurité';
  if (realm === 'rift') return 'Brèche';
  return 'Universel';
}
