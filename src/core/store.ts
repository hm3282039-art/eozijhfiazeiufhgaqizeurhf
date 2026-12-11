import type {
  ActiveSkinId,
  BattleSpeed,
  ChapterDefinition,
  ComputedHeroStats,
  EquipmentDefinition,
  EquipmentRarity,
  EquipmentSlot,
  FamiliarId,
  FormationOrder,
  GraphicsQuality,
  HeroDefinition,
  HeroId,
  HeroRarity,
  HeroSpecId,
  OwnedEquipment,
  PlayerSave,
  StageDefinition,
} from './types';
import { HEROES, HERO_MAP } from '../data/heroesData';
import {
  FAMILIARS,
  HERO_BASE_ADVANCED_STATS,
  HERO_BASE_RARITY,
  HERO_RARITY_META,
  HERO_SKINS,
  HERO_SPECS,
  SPEC_UNLOCK_LEVEL,
  clampAwakeningForRarity,
  describeAwakening,
  findSpecById,
  getAwakeningUpgradeCost,
  getHeroSkinDef,
  getMultiAwakeningCost,
  getNextPromotion,
  getTotalAwakeningSpent,
  getTotalPromotionSpent,
} from '../data/heroProgressionData';
import {
  ASTRAL_CHEST_COST,
  EQUIPMENT_MAP,
  GOLD_CHEST_COST,
  MAX_GEAR_LEVEL,
  RARITY_META,
  STARTER_BONUS_IDS,
  buildStarterInventory,
  clampGearLevel,
  computeActiveSetBonuses,
  computeGearStats,
  getGearSellValue,
  getGearUpgradeCost,
  rollChestEquipment,
  rollStageBonusDrop,
  type ChestKind,
} from '../data/equipmentData';
import {
  MAX_ULTI_LEVEL,
  clampUltiLevel,
  computeUltiMetrics,
  getUltiUpgradeCost,
  type UltiMetrics,
} from '../data/ultiScaling';
import {
  CHAPTERS,
  findChapterUnlockedByStage,
  isChapterUnlocked as checkChapterUnlocked,
  isStageUnlocked as checkStageUnlocked,
} from '../data/campaignData';
import {
  AFK_FAST_GOLD_COST,
  CHAPTER_STAR_CHESTS,
  CHAPTER_STAR_CHEST_MAP,
  PROGRESSION_QUESTS,
  QUEST_MAP,
  computeAfkSnapshot,
  getTodayDayKey,
  type AfkSnapshot,
  type QuestProgressItem,
} from '../data/questsAndRewardsData';
import {
  SUMMON_COST_SHARDS_SINGLE,
  SUMMON_COST_SHARDS_TEN,
  SUMMON_PITY_SSR,
  SUMMON_PITY_UR,
  pickSummonHero,
  rollSummonRarity,
  summonRarityMeta,
  type SummonMultiResult,
  type SummonPullResult,
} from '../data/summonData';
import { computeWorldStanding, type WorldStanding } from '../data/worldRankingData';
import { FEATURE_FLAGS, MAX_SQUAD_SIZE } from './featureFlags';

const SAVE_KEY = 'cite_soleil_fendu_save_v1';
const HERO_IDS: readonly HeroId[] = ['sera', 'velian', 'elya', 'kael', 'solenne', 'nael', 'thera'];
const SLOTS: readonly EquipmentSlot[] = ['weapon', 'helm', 'armor', 'relic'];
const DEFAULT_SQUAD_ORDER: FormationOrder = ['elya', 'sera', 'velian', 'kael', 'solenne']; // [back-left, back-right, mid, front-left, front-right]
export const MAX_BLITZ_KEYS = 15;
export const BLITZ_REGEN_MS = 15 * 60 * 1000; // +1 key every 15 minutes

let uidCounter = 1;
function makeUid(prefix: string, defId: string): string {
  uidCounter += 1;
  return `${prefix}_${defId}_${Date.now().toString(36)}_${uidCounter.toString(36)}`;
}

function createDefaultSave(): PlayerSave {
  const starter = buildStarterInventory();
  return {
    gold: 200,
    astralShards: 50, // New-player summon pack: enough for a first ×10 UR-guaranteed portal
    blitzKeys: 8,
    lastBlitzRegenTs: Date.now(),
    heroLevels: {
      sera: 1,
      velian: 1,
      elya: 1,
      kael: 1,
      solenne: 1,
      nael: 1,
      thera: 1,
    },
    heroUltiLevels: {
      sera: 1,
      velian: 1,
      elya: 1,
      kael: 1,
      solenne: 1,
      nael: 1,
      thera: 1,
    },
    heroRarities: { ...HERO_BASE_RARITY },
    heroAwakenings: {
      sera: 0,
      velian: 0,
      elya: 0,
      kael: 0,
      solenne: 0,
      nael: 0,
      thera: 0,
    },
    heroSpecs: {
      sera: null,
      velian: null,
      elya: null,
      kael: null,
      solenne: null,
      nael: null,
      thera: null,
    },
    heroSkins: {
      sera: 'default',
      velian: 'default',
      elya: 'default',
      kael: 'default',
      solenne: 'default',
      nael: 'default',
      thera: 'default',
    },
    unlockedSkins: ['default'],
    activeSquad: ['sera', 'velian', 'elya'],
    activeFamiliar: 'astrolabe',
    unlockedFamiliars: ['astrolabe'],
    squadOrder: [...DEFAULT_SQUAD_ORDER] as FormationOrder,
    inventory: starter.inventory,
    equipped: starter.equipped,
    clearedStages: [],
    stageStars: {},
    starterBonusV2: true,
    battleSpeed: 1,
    autoUlti: false,
    muted: false,
    musicVolume: 0.7,
    sfxVolume: 0.8,
    graphicsQuality: 'high',
    pixelCrisp: false,
    hubRealTimeTint: true,
    // Pre-seed 12 minutes so players can feel the AFK chest reward right away
    lastAfkClaimTs: Date.now() - 12 * 60 * 1000,
    lastFastAfkDay: '',
    claimedStarChests: [],
    claimedQuests: [],
    lifetimeWins: 0,
    lifetimeResonances: 0,
    lifetimeGearUpgrades: 0,
    lifetimeAfkClaims: 0,
    unlockedHeroes: ['sera', 'velian', 'elya'],
    summonPity: 0,
    summonPityUr: 0,
    totalSummons: 0,
    lifetimeSummons: 0,
  };
}

type SaveListener = (save: PlayerSave) => void;

export const MAX_HERO_LEVEL = 100;

/**
 * Coût polynomial : la progression reste lisible sur les 30 chapitres.
 * L’ancien coût exponentiel (×1,38 par niveau) rendait les niveaux 40+
 * inaccessibles malgré le farming illimité.
 */
export function getLevelUpgradeCost(level: number): number {
  const lv = Math.max(1, Math.min(MAX_HERO_LEVEL, Math.floor(level)));
  return Math.round(18 * Math.pow(lv, 1.48));
}

export function getMultiUpgradeCost(level: number, count: number): number {
  let sum = 0;
  for (let i = 0; i < count; i++) {
    const lv = level + i;
    if (lv >= MAX_HERO_LEVEL) break;
    sum += getLevelUpgradeCost(lv);
  }
  return sum;
}

export function computeHeroStats(
  hero: HeroDefinition,
  level: number,
  ultiLevel = 1,
  equippedItems: readonly OwnedEquipment[] = [],
  rarity: HeroRarity = HERO_BASE_RARITY[hero.id],
  awakening = 0,
  specId: HeroSpecId | null = null,
  skinAtkBonusPct = 0,
): ComputedHeroStats {
  const lv = Math.max(1, Math.floor(level));
  const uLv = clampUltiLevel(ultiLevel);
  const rarMeta = HERO_RARITY_META[rarity];
  const awk = clampAwakeningForRarity(awakening, rarity);
  const awkInfo = describeAwakening(awk);
  const spec = lv >= SPEC_UNLOCK_LEVEL ? findSpecById(specId) : null;

  const combinedMult = rarMeta.statMult * awkInfo.statMult;
  // Permanent hero passives: Kael Visée du Zénith (+12% ATK / +8% CRIT), Solenne Halo d’Éclipse (+14% PV / +10% DÉF)
  const passiveHpMult = hero.id === 'solenne' ? 1.14 : 1;
  const passiveAtkMult = hero.id === 'kael' ? 1.12 : 1;
  const passiveDefMult = hero.id === 'solenne' ? 1.1 : 1;
  const passiveCritPct = hero.id === 'kael' ? 8 : 0;
  const specHpMult = 1 + (spec?.hpPct ?? 0) / 100;
  const specAtkMult = 1 + ((spec?.atkPct ?? 0) + skinAtkBonusPct) / 100;
  const specDefMult = 1 + (spec?.defPct ?? 0) / 100;

  const scaleHp = 1 + (lv - 1) * 0.22;
  const scaleAtk = 1 + (lv - 1) * 0.24;
  const scaleDef = 1 + (lv - 1) * 0.2;

  const baseHp = Math.round(hero.baseHp * scaleHp * combinedMult * specHpMult * passiveHpMult);
  const baseAtk = Math.round(hero.baseAtk * scaleAtk * combinedMult * specAtkMult * passiveAtkMult);
  const baseDef = Math.round(hero.baseDef * scaleDef * combinedMult * specDefMult * passiveDefMult);
  const baseCritPct = Math.round(
    (hero.critChance + Math.min(0.2, (lv - 1) * 0.008)) * 100 +
      awkInfo.critPctBonus +
      (spec?.critPct ?? 0) +
      passiveCritPct,
  );
  const baseSpeedRating = Math.round(
    (100 / hero.atkInterval) *
      (1 + (spec?.speedPct ?? 0) / 100 + (spec?.id === 'kael_sentinel' ? 0.1 : 0)),
  );

  let rawGearHp = 0;
  let rawGearAtk = 0;
  let rawGearDef = 0;
  let rawGearCritPct = 0;
  let rawGearSpeed = 0;
  let gearRareRankSum = 0;

  for (const item of equippedItems) {
    const gs = computeGearStats(item, hero.realm);
    rawGearHp += gs.hp;
    rawGearAtk += gs.atk;
    rawGearDef += gs.def;
    rawGearCritPct += gs.critPct;
    rawGearSpeed += gs.speed;
    const defItem = EQUIPMENT_MAP[item.defId];
    if (defItem) {
      gearRareRankSum += RARITY_META[defItem.rarity].rank + Math.floor(item.level / 4);
    }
  }

  const sets = computeActiveSetBonuses(equippedItems, {
    hp: baseHp + rawGearHp,
    atk: baseAtk + rawGearAtk,
    def: baseDef + rawGearDef,
  });

  const gearHp = rawGearHp + sets.bonusHp;
  const gearAtk = rawGearAtk + sets.bonusAtk;
  const gearDef = rawGearDef + sets.bonusDef;
  const gearCritPct = rawGearCritPct + sets.bonusCritPct;
  const gearSpeed = rawGearSpeed + sets.bonusSpeed;

  const hp = baseHp + gearHp;
  const atk = baseAtk + gearAtk;
  const def = baseDef + gearDef;
  const critPct = Math.min(98, baseCritPct + gearCritPct);
  const speedRating = baseSpeedRating + gearSpeed;
  const atkInterval = Math.max(0.46, 100 / Math.max(30, speedRating));

  // #098 Advanced hero stats
  const baseAdv = HERO_BASE_ADVANCED_STATS[hero.id];
  const activeSetCount = sets.activeSets.reduce(
    (acc, s) => acc + (s.bonus2Active ? 1 : 0) + (s.bonus4Active ? 2 : 0),
    0,
  );
  const critDmgPct =
    baseAdv.critDmgPct +
    rarMeta.advBonus.critDmgPct +
    awkInfo.critDmgBonus +
    (spec?.critDmgPct ?? 0) +
    gearRareRankSum * 2;
  const lifestealPct = Math.min(
    45,
    baseAdv.lifestealPct +
      awkInfo.lifestealBonus +
      (spec?.lifestealPct ?? 0) +
      Math.floor(gearRareRankSum / 4),
  );
  const tenacityPct = Math.min(
    75,
    baseAdv.tenacityPct +
      rarMeta.advBonus.tenacityPct +
      awkInfo.tenacityBonus +
      (spec?.tenacityPct ?? 0) +
      activeSetCount * 3,
  );
  const energyGainPct =
    baseAdv.energyGainPct +
    rarMeta.advBonus.energyGainPct +
    awkInfo.energyGainBonus +
    (spec?.energyGainPct ?? 0) +
    activeSetCount * 3;
  const armorPenPct = Math.min(
    65,
    baseAdv.armorPenPct +
      rarMeta.advBonus.armorPenPct +
      awkInfo.armorPenBonus +
      (spec?.armorPenPct ?? 0) +
      Math.floor(gearRareRankSum / 2),
  );

  const nextHp = Math.round(hero.baseHp * (1 + lv * 0.22) * combinedMult * specHpMult);
  const nextAtk = Math.round(hero.baseAtk * (1 + lv * 0.24) * combinedMult * specAtkMult);
  const nextDef = Math.round(hero.baseDef * (1 + lv * 0.2) * combinedMult * specDefMult);

  const ulti = computeUltiMetrics(hero.id, uLv);
  const power = Math.round(
    hp * 0.35 +
      atk * 4.2 +
      def * 3.1 +
      critPct * 4 +
      gearSpeed * 5 +
      ulti.powerBonus +
      awk * 48 +
      (critDmgPct - 150) * 1.4 +
      lifestealPct * 8 +
      armorPenPct * 6,
  );
  const upgradeCost = getLevelUpgradeCost(lv);
  const upgrade5Cost = getMultiUpgradeCost(lv, 5);

  return {
    level: lv,
    ultiLevel: uLv,
    rarity,
    awakening: awk,
    maxAwakening: rarMeta.maxAwakening,
    specId: spec ? spec.id : null,
    hp,
    atk,
    def,
    critPct,
    speedRating,
    atkInterval,
    critDmgPct,
    lifestealPct,
    tenacityPct,
    energyGainPct,
    armorPenPct,
    baseHp,
    baseAtk,
    baseDef,
    baseCritPct,
    baseSpeedRating,
    gearHp,
    gearAtk,
    gearDef,
    gearCritPct,
    gearSpeed,
    activeSets: sets.activeSets,
    power,
    upgradeCost,
    upgrade5Cost,
    nextHpDelta: nextHp - baseHp,
    nextAtkDelta: nextAtk - baseAtk,
    nextDefDelta: nextDef - baseDef,
  };
}

export interface LootedGearEntry {
  uid: string;
  def: EquipmentDefinition;
  isFirstClear: boolean;
}

export interface StageVictoryReward {
  totalGold: number;
  totalShards: number;
  wasFirstClear: boolean;
  starsEarned: 1 | 2 | 3;
  bestStars: 1 | 2 | 3;
  bonusBlitzKey: boolean;
  lootedGear: EquipmentDefinition | null;
  lootedUid: string | null;
  gearDrops: LootedGearEntry[];
  unlockedChapter: ChapterDefinition | null;
}

export interface BlitzStageReward {
  ok: boolean;
  runs: number;
  totalGold: number;
  totalShards: number;
  drops: LootedGearEntry[];
}

class PlayerStore {
  private data: PlayerSave;
  private listeners = new Set<SaveListener>();

  constructor() {
    this.data = this.load();
  }

  public get snapshot(): PlayerSave {
    return this.data;
  }

  public subscribe(listener: SaveListener): () => void {
    this.listeners.add(listener);
    listener(this.data);
    return () => this.listeners.delete(listener);
  }

  public getHeroLevel(id: HeroId): number {
    return this.data.heroLevels[id] ?? 1;
  }

  public getHeroUltiLevel(id: HeroId): number {
    return clampUltiLevel(this.data.heroUltiLevels[id] ?? 1);
  }

  public getUltiMetrics(id: HeroId): UltiMetrics {
    return computeUltiMetrics(id, this.getHeroUltiLevel(id));
  }

  public getItemByUid(uid: string | null | undefined): OwnedEquipment | null {
    if (!uid) return null;
    return this.data.inventory.find((it) => it.uid === uid) ?? null;
  }

  public getEquippedItem(heroId: HeroId, slot: EquipmentSlot): OwnedEquipment | null {
    return this.getItemByUid(this.data.equipped[heroId]?.[slot]);
  }

  public getHeroEquippedList(heroId: HeroId): OwnedEquipment[] {
    const out: OwnedEquipment[] = [];
    for (const slot of SLOTS) {
      const it = this.getEquippedItem(heroId, slot);
      if (it) out.push(it);
    }
    return out;
  }

  public findItemOwner(uid: string): HeroId | null {
    for (const h of HERO_IDS) {
      for (const s of SLOTS) {
        if (this.data.equipped[h]?.[s] === uid) return h;
      }
    }
    return null;
  }

  public getInventoryForSlot(
    slot: EquipmentSlot,
    heroId?: HeroId,
    rarityFilter: EquipmentRarity | 'all' = 'all',
  ): OwnedEquipment[] {
    const realm = heroId ? HERO_MAP[heroId].realm : undefined;
    return this.data.inventory
      .filter((it) => {
        const def = EQUIPMENT_MAP[it.defId];
        if (!def || def.slot !== slot) return false;
        if (rarityFilter !== 'all' && def.rarity !== rarityFilter) return false;
        return true;
      })
      .slice()
      .sort((a, b) => {
        const ra = RARITY_META[EQUIPMENT_MAP[a.defId].rarity].rank;
        const rb = RARITY_META[EQUIPMENT_MAP[b.defId].rarity].rank;
        if (rb !== ra) return rb - ra;
        return computeGearStats(b, realm).score - computeGearStats(a, realm).score;
      });
  }

  /** True if an unequipped item in the bag strictly beats what `heroId` currently wears in `slot`. */
  public hasBetterUnwornGear(heroId: HeroId, slot: EquipmentSlot): boolean {
    const realm = HERO_MAP[heroId].realm;
    const cur = this.getEquippedItem(heroId, slot);
    const curScore = cur ? computeGearStats(cur, realm).score : 0;
    return this.data.inventory.some((it) => {
      const def = EQUIPMENT_MAP[it.defId];
      if (!def || def.slot !== slot) return false;
      if (this.findItemOwner(it.uid) !== null) return false;
      return computeGearStats(it, realm).score > curScore;
    });
  }

  public heroHasAnyBetterGear(heroId: HeroId): boolean {
    return SLOTS.some((s) => this.hasBetterUnwornGear(heroId, s));
  }

  public canUpgradeHeroUlti(id: HeroId): boolean {
    const lv = this.getHeroUltiLevel(id);
    if (lv >= MAX_ULTI_LEVEL) return false;
    return this.data.astralShards >= getUltiUpgradeCost(lv);
  }

  public getHeroRarity(id: HeroId): HeroRarity {
    return this.data.heroRarities[id] ?? HERO_BASE_RARITY[id];
  }

  public getHeroMaxAwakening(id: HeroId): number {
    return HERO_RARITY_META[this.getHeroRarity(id)].maxAwakening;
  }

  public getHeroAwakening(id: HeroId): number {
    return clampAwakeningForRarity(this.data.heroAwakenings[id] ?? 0, this.getHeroRarity(id));
  }

  public canAwakenHero(id: HeroId): boolean {
    const awk = this.getHeroAwakening(id);
    const max = this.getHeroMaxAwakening(id);
    if (awk >= max) return false;
    const cost = getAwakeningUpgradeCost(awk);
    return this.data.gold >= cost.gold && this.data.astralShards >= cost.shards;
  }

  /** #090 Ascends hero awakening by `count` steps, strictly enforcing rarity cap (SR hard-capped at 8 = 3★ Red!). */
  public awakenHero(id: HeroId, count = 1): { ok: boolean; steps: number; newRank: number } {
    const cur = this.getHeroAwakening(id);
    const max = this.getHeroMaxAwakening(id);
    if (cur >= max) return { ok: false, steps: 0, newRank: cur };
    const multi = getMultiAwakeningCost(cur, count, max);
    if (multi.steps <= 0) return { ok: false, steps: 0, newRank: cur };
    if (this.data.gold < multi.gold || this.data.astralShards < multi.shards) {
      return { ok: false, steps: 0, newRank: cur };
    }
    const nextRank = cur + multi.steps;
    this.data = {
      ...this.data,
      gold: this.data.gold - multi.gold,
      astralShards: this.data.astralShards - multi.shards,
      heroAwakenings: {
        ...this.data.heroAwakenings,
        [id]: nextRank,
      },
    };
    this.persist();
    this.emit();
    return { ok: true, steps: multi.steps, newRank: nextRank };
  }

  /** #094 Promotes a starter hero rarity SR → SSR → MYTHIQUE (breaks the 3★ Red SR cap!). */
  public promoteHeroRarity(id: HeroId): { ok: boolean; newRarity: HeroRarity } {
    const cur = this.getHeroRarity(id);
    const rule = getNextPromotion(id, cur);
    if (!rule) return { ok: false, newRarity: cur };
    if (this.getHeroAwakening(id) < rule.reqAwakening) return { ok: false, newRarity: cur };
    if (this.data.gold < rule.goldCost || this.data.astralShards < rule.shardCost) {
      return { ok: false, newRarity: cur };
    }
    this.data = {
      ...this.data,
      gold: this.data.gold - rule.goldCost,
      astralShards: this.data.astralShards - rule.shardCost,
      heroRarities: {
        ...this.data.heroRarities,
        [id]: rule.to,
      },
    };
    this.persist();
    this.emit();
    return { ok: true, newRarity: rule.to };
  }

  public canPromoteHeroRarity(id: HeroId): boolean {
    const cur = this.getHeroRarity(id);
    const rule = getNextPromotion(id, cur);
    if (!rule) return false;
    return (
      this.getHeroAwakening(id) >= rule.reqAwakening &&
      this.data.gold >= rule.goldCost &&
      this.data.astralShards >= rule.shardCost
    );
  }

  /** #095 Specialization tree (2 branches unlocked at LV. 30). */
  public getHeroSpec(id: HeroId): HeroSpecId | null {
    if (this.getHeroLevel(id) < SPEC_UNLOCK_LEVEL) return null;
    return this.data.heroSpecs[id] ?? null;
  }

  public setHeroSpec(id: HeroId, specId: HeroSpecId): boolean {
    if (this.getHeroLevel(id) < SPEC_UNLOCK_LEVEL) return false;
    const valid = HERO_SPECS[id].some((s) => s.id === specId);
    if (!valid) return false;
    this.data = {
      ...this.data,
      heroSpecs: { ...this.data.heroSpecs, [id]: specId },
    };
    this.persist();
    this.emit();
    return true;
  }

  /** #093 Alternate pixel-art Skins. */
  public getHeroSkin(id: HeroId): ActiveSkinId {
    return this.data.heroSkins[id] ?? 'default';
  }

  public isSkinUnlocked(heroId: HeroId, skinId: ActiveSkinId): boolean {
    if (skinId === 'default') return true;
    if (this.data.unlockedSkins.includes(skinId)) return true;
    const def = HERO_SKINS[heroId].find((s) => s.id === skinId);
    if (def?.unlockStageId && this.isStageCleared(def.unlockStageId)) return true;
    return false;
  }

  public getHeroSkinAtkBonusPct(heroId: HeroId): number {
    return HERO_SKINS[heroId].reduce(
      (sum, sk) => sum + (this.isSkinUnlocked(heroId, sk.id) ? sk.atkBonusPct : 0),
      0,
    );
  }

  public getHeroDisplayImage(heroId: HeroId): string {
    if (!FEATURE_FLAGS.skins) return HERO_MAP[heroId].image;
    const sk = getHeroSkinDef(heroId, this.getHeroSkin(heroId));
    return sk.image ?? HERO_MAP[heroId].image;
  }

  public getHeroDisplayFilter(heroId: HeroId): string {
    if (!FEATURE_FLAGS.skins) return '';
    const sk = getHeroSkinDef(heroId, this.getHeroSkin(heroId));
    return sk.cssFilter ?? '';
  }

  public unlockSkinWithGold(heroId: HeroId, skinId: ActiveSkinId): boolean {
    if (this.isSkinUnlocked(heroId, skinId)) return true;
    const def = HERO_SKINS[heroId].find((s) => s.id === skinId);
    if (!def || def.goldCost <= 0 || this.data.gold < def.goldCost) return false;
    this.data = {
      ...this.data,
      gold: this.data.gold - def.goldCost,
      unlockedSkins: [...new Set([...this.data.unlockedSkins, skinId])],
    };
    this.persist();
    this.emit();
    return true;
  }

  public equipSkin(heroId: HeroId, skinId: ActiveSkinId): boolean {
    if (!this.isSkinUnlocked(heroId, skinId)) return false;
    this.data = {
      ...this.data,
      heroSkins: { ...this.data.heroSkins, [heroId]: skinId },
    };
    this.persist();
    this.emit();
    return true;
  }

  /** Active squad composition (1..5 deployed heroes). New heroes must be summoned first. */
  public getActiveSquad(): HeroId[] {
    const unlocked = new Set(this.getUnlockedHeroes());
    const list = this.data.activeSquad.filter(
      (id): id is HeroId => HERO_IDS.includes(id) && unlocked.has(id),
    );
    return list.length > 0 ? [...list] : ['sera', 'velian', 'elya'];
  }

  public getUnlockedHeroes(): HeroId[] {
    const raw = Array.isArray(this.data.unlockedHeroes) ? this.data.unlockedHeroes : [];
    const set = new Set<HeroId>(['sera', 'velian', 'elya']);
    for (const id of raw) {
      if (HERO_IDS.includes(id)) set.add(id);
    }
    return HERO_IDS.filter((id) => set.has(id));
  }

  public isHeroUnlocked(id: HeroId): boolean {
    return this.getUnlockedHeroes().includes(id);
  }

  public getLockedHeroes(): HeroId[] {
    const unlocked = new Set(this.getUnlockedHeroes());
    return HERO_IDS.filter((id) => !unlocked.has(id));
  }

  public toggleHeroInSquad(id: HeroId): boolean {
    if (!this.isHeroUnlocked(id)) return false;
    const cur = this.getActiveSquad();
    if (cur.includes(id)) {
      if (cur.length <= 1) return false; // Must keep at least 1 hero active
      this.data = { ...this.data, activeSquad: cur.filter((h) => h !== id) };
    } else {
      if (cur.length >= MAX_SQUAD_SIZE) return false;
      const nextSquad = [...cur, id];
      const nextOrder = completeFormation(this.data.squadOrder, cur);
      if (!nextOrder.includes(id)) {
        // Replace a benched hero's formation slot with the newly deployed hero.
        const replaceIdx = nextOrder.findIndex((hid) => !nextSquad.includes(hid));
        if (replaceIdx >= 0) nextOrder[replaceIdx] = id;
        else nextOrder[0] = id;
      }
      this.data = { ...this.data, activeSquad: nextSquad, squadOrder: nextOrder };
    }
    this.persist();
    this.emit();
    return true;
  }

  /** #099 Squad Familiars / Spirits. */
  public getActiveFamiliar(): FamiliarId | null {
    return this.data.activeFamiliar;
  }

  public isFamiliarUnlocked(famId: FamiliarId): boolean {
    if (famId === 'astrolabe') return true;
    if (this.data.unlockedFamiliars.includes(famId)) return true;
    const def = FAMILIARS.find((f) => f.id === famId);
    if (def?.unlockStageId && this.isStageCleared(def.unlockStageId)) return true;
    return false;
  }

  public unlockFamiliarWithGold(famId: FamiliarId): boolean {
    if (this.isFamiliarUnlocked(famId)) return true;
    const def = FAMILIARS.find((f) => f.id === famId);
    if (!def || def.goldCost <= 0 || this.data.gold < def.goldCost) return false;
    this.data = {
      ...this.data,
      gold: this.data.gold - def.goldCost,
      unlockedFamiliars: [...new Set([...this.data.unlockedFamiliars, famId])],
    };
    this.persist();
    this.emit();
    return true;
  }

  public equipFamiliar(famId: FamiliarId | null): boolean {
    if (famId !== null && !this.isFamiliarUnlocked(famId)) return false;
    this.data = { ...this.data, activeFamiliar: famId };
    this.persist();
    this.emit();
    return true;
  }

  /** #097 Exact 100% Gold & Astral Shards refund calculation for "RÉINITIALISER HÉROS". */
  public getHeroResetRefund(id: HeroId): {
    fromLevel: number;
    fromUlti: number;
    fromAwakening: number;
    levelGold: number;
    ultiShards: number;
    awkGold: number;
    awkShards: number;
    promoGold: number;
    promoShards: number;
    totalGold: number;
    totalShards: number;
    hasAnything: boolean;
  } {
    const fromLevel = this.getHeroLevel(id);
    const fromUlti = this.getHeroUltiLevel(id);
    const fromAwakening = FEATURE_FLAGS.awakening ? this.getHeroAwakening(id) : 0;
    const curRarity = this.getHeroRarity(id);
    const baseRarity = HERO_BASE_RARITY[id];

    let levelGold = 0;
    for (let lv = 1; lv < fromLevel; lv++) levelGold += getLevelUpgradeCost(lv);

    let ultiShards = 0;
    for (let u = 1; u < fromUlti; u++) ultiShards += getUltiUpgradeCost(u);

    const awkSpent = FEATURE_FLAGS.awakening
      ? getTotalAwakeningSpent(fromAwakening)
      : { gold: 0, shards: 0 };
    const promoSpent = FEATURE_FLAGS.awakening
      ? getTotalPromotionSpent(baseRarity, curRarity)
      : { gold: 0, shards: 0 };

    const totalGold = levelGold + awkSpent.gold + promoSpent.gold;
    const totalShards = ultiShards + awkSpent.shards + promoSpent.shards;
    const hasAnything =
      fromLevel > 1 ||
      fromUlti > 1 ||
      (FEATURE_FLAGS.awakening && fromAwakening > 0) ||
      (FEATURE_FLAGS.awakening && curRarity !== baseRarity) ||
      this.data.heroSpecs[id] !== null;

    return {
      fromLevel,
      fromUlti,
      fromAwakening,
      levelGold,
      ultiShards,
      awkGold: awkSpent.gold,
      awkShards: awkSpent.shards,
      promoGold: promoSpent.gold,
      promoShards: promoSpent.shards,
      totalGold,
      totalShards,
      hasAnything,
    };
  }

  /** #097 Resets a hero to LV.1, Ulti R.1, Awakening 0 & base rarity, refunding 100% Gold & Éclats. */
  public resetHero(id: HeroId): { ok: boolean; gold: number; shards: number } {
    const refund = this.getHeroResetRefund(id);
    if (!refund.hasAnything) return { ok: false, gold: 0, shards: 0 };
    this.data = {
      ...this.data,
      gold: this.data.gold + refund.totalGold,
      astralShards: this.data.astralShards + refund.totalShards,
      heroLevels: { ...this.data.heroLevels, [id]: 1 },
      heroUltiLevels: { ...this.data.heroUltiLevels, [id]: 1 },
      heroAwakenings: { ...this.data.heroAwakenings, [id]: 0 },
      heroRarities: { ...this.data.heroRarities, [id]: HERO_BASE_RARITY[id] },
      heroSpecs: { ...this.data.heroSpecs, [id]: null },
    };
    this.persist();
    this.emit();
    return { ok: true, gold: refund.totalGold, shards: refund.totalShards };
  }

  public getHeroStats(id: HeroId): ComputedHeroStats {
    return computeHeroStats(
      HERO_MAP[id],
      this.getHeroLevel(id),
      this.getHeroUltiLevel(id),
      FEATURE_FLAGS.equipment ? this.getHeroEquippedList(id) : [],
      this.getHeroRarity(id),
      FEATURE_FLAGS.awakening ? this.getHeroAwakening(id) : 0,
      FEATURE_FLAGS.specializations ? (this.data.heroSpecs[id] ?? null) : null,
      FEATURE_FLAGS.skins ? this.getHeroSkinAtkBonusPct(id) : 0,
    );
  }

  public getSquadPower(): number {
    const active = this.getActiveSquad();
    return HEROES.filter((h) => active.includes(h.id)).reduce(
      (total, h) => total + this.getHeroStats(h.id).power,
      0,
    );
  }

  public isStageCleared(stageId: string): boolean {
    return this.data.clearedStages.includes(stageId);
  }

  public getStageStars(stageId: string): 0 | 1 | 2 | 3 {
    const s = this.data.stageStars[stageId];
    if (s === 1 || s === 2 || s === 3) return s;
    return this.isStageCleared(stageId) ? 1 : 0;
  }

  public canBlitzStage(stageId: string): boolean {
    return this.getStageStars(stageId) >= 3;
  }

  public getSquadOrder(): FormationOrder {
    return completeFormation(this.data.squadOrder, this.getActiveSquad());
  }

  /** Swaps two positions (0 = back, 1 = mid, 2 = front) in the active squad formation (#016). */
  public swapFormation(idxA: number, idxB: number): boolean {
    if (
      idxA === idxB ||
      idxA < 0 ||
      idxA >= MAX_SQUAD_SIZE ||
      idxB < 0 ||
      idxB >= MAX_SQUAD_SIZE
    ) return false;
    const next: FormationOrder = this.getSquadOrder();
    const tmp = next[idxA];
    next[idxA] = next[idxB];
    next[idxB] = tmp;
    this.data = { ...this.data, squadOrder: next };
    this.persist();
    this.emit();
    return true;
  }

  /** Regenerates Blitz keys passively (+1 every 15 min up to MAX_BLITZ_KEYS). */
  public syncBlitzKeys(emitIfChanged = false): number {
    const now = Date.now();
    if (this.data.blitzKeys >= MAX_BLITZ_KEYS) {
      if (now - this.data.lastBlitzRegenTs > BLITZ_REGEN_MS) {
        this.data = { ...this.data, lastBlitzRegenTs: now };
        this.persist();
      }
      return this.data.blitzKeys;
    }
    const elapsed = Math.max(0, now - this.data.lastBlitzRegenTs);
    const gained = Math.floor(elapsed / BLITZ_REGEN_MS);
    if (gained > 0) {
      const nextKeys = Math.min(MAX_BLITZ_KEYS, this.data.blitzKeys + gained);
      const nextTs =
        nextKeys >= MAX_BLITZ_KEYS ? now : this.data.lastBlitzRegenTs + gained * BLITZ_REGEN_MS;
      this.data = { ...this.data, blitzKeys: nextKeys, lastBlitzRegenTs: nextTs };
      this.persist();
      if (emitIfChanged) this.emit();
    }
    return this.data.blitzKeys;
  }

  public getBlitzRegenInfo(): { keys: number; max: number; nextInSec: number } {
    this.syncBlitzKeys(false);
    const keys = this.data.blitzKeys;
    if (keys >= MAX_BLITZ_KEYS) return { keys, max: MAX_BLITZ_KEYS, nextInSec: 0 };
    const elapsed = Math.max(0, Date.now() - this.data.lastBlitzRegenTs);
    const remMs = Math.max(0, BLITZ_REGEN_MS - elapsed);
    return { keys, max: MAX_BLITZ_KEYS, nextInSec: Math.ceil(remMs / 1000) };
  }

  /** Instant Blitz / Skip for a 3-star cleared stage (#025). */
  public blitzStage(
    stage: StageDefinition,
    chapterNumber: number,
    runs: 1 | 3 = 1,
  ): BlitzStageReward {
    // Les Clés Blitz ne limitent plus le jeu : le combat rapide est libre sur les niveaux 3★.
    if (!this.canBlitzStage(stage.id)) {
      return { ok: false, runs: 0, totalGold: 0, totalShards: 0, drops: [] };
    }
    const totalGold = stage.rewardGold * runs;
    const totalShards = stage.rewardShards * runs;
    const drops: LootedGearEntry[] = [];
    const added: OwnedEquipment[] = [];

    for (let i = 0; i < runs && FEATURE_FLAGS.equipment; i++) {
      const bonusDef = rollStageBonusDrop(chapterNumber, stage.isBoss, stage.isElite);
      if (bonusDef) {
        const uid = makeUid(`blitz_${stage.id}`, bonusDef.id);
        added.push({ uid, defId: bonusDef.id, level: 0 });
        drops.push({ uid, def: bonusDef, isFirstClear: false });
      }
    }

    this.data = {
      ...this.data,
      gold: this.data.gold + totalGold,
      astralShards: this.data.astralShards + totalShards,
      inventory: added.length > 0 ? [...this.data.inventory, ...added] : this.data.inventory,
      lifetimeWins: this.data.lifetimeWins + runs,
    };
    this.persist();
    this.emit();
    return { ok: true, runs, totalGold, totalShards, drops };
  }

  public isChapterUnlocked(chapterId: string): boolean {
    return checkChapterUnlocked(chapterId, this.data.clearedStages);
  }

  public isStageUnlocked(chapterId: string, stageId: string): boolean {
    return checkStageUnlocked(chapterId, stageId, this.data.clearedStages);
  }

  /** Basic hero level-up costing Gold (supports +1 or +5). */
  public upgradeHero(
    id: HeroId,
    count: 1 | 5 = 1,
  ): { ok: boolean; newLevel: number; spent: number } {
    const curLv = this.getHeroLevel(id);
    if (curLv >= MAX_HERO_LEVEL) return { ok: false, newLevel: curLv, spent: 0 };
    const cost = getMultiUpgradeCost(curLv, count);
    if (cost <= 0 || this.data.gold < cost) {
      return { ok: false, newLevel: curLv, spent: 0 };
    }
    const nextLevel = Math.min(MAX_HERO_LEVEL, curLv + count);
    this.data = {
      ...this.data,
      gold: this.data.gold - cost,
      heroLevels: {
        ...this.data.heroLevels,
        [id]: nextLevel,
      },
    };
    this.persist();
    this.emit();
    return { ok: true, newLevel: nextLevel, spent: cost };
  }

  /** Ultimate skill rank upgrade costing Éclats Astraux. */
  public upgradeHeroUlti(id: HeroId): { ok: boolean; newLevel: number; spent: number } {
    const curLv = this.getHeroUltiLevel(id);
    if (curLv >= MAX_ULTI_LEVEL) {
      return { ok: false, newLevel: curLv, spent: 0 };
    }
    const cost = getUltiUpgradeCost(curLv);
    if (this.data.astralShards < cost) {
      return { ok: false, newLevel: curLv, spent: 0 };
    }
    const nextLv = curLv + 1;
    this.data = {
      ...this.data,
      astralShards: this.data.astralShards - cost,
      heroUltiLevels: {
        ...this.data.heroUltiLevels,
        [id]: nextLv,
      },
    };
    this.persist();
    this.emit();
    return { ok: true, newLevel: nextLv, spent: cost };
  }

  /** Equips an owned item onto `heroId` (cleanly swaps if another hero wears it). */
  public equipItem(heroId: HeroId, uid: string): boolean {
    const item = this.getItemByUid(uid);
    if (!item) return false;
    const def = EQUIPMENT_MAP[item.defId];
    if (!def) return false;

    const slot = def.slot;
    const prevUid = this.data.equipped[heroId][slot];
    if (prevUid === uid) return false;

    const otherOwner = this.findItemOwner(uid);
    const nextEquipped: PlayerSave['equipped'] = {
      sera: { ...this.data.equipped.sera },
      velian: { ...this.data.equipped.velian },
      elya: { ...this.data.equipped.elya },
      kael: { ...this.data.equipped.kael },
      solenne: { ...this.data.equipped.solenne },
      nael: { ...this.data.equipped.nael },
      thera: { ...this.data.equipped.thera },
    };

    nextEquipped[heroId][slot] = uid;
    if (otherOwner && otherOwner !== heroId) {
      nextEquipped[otherOwner][slot] = prevUid;
    }

    this.data = {
      ...this.data,
      equipped: nextEquipped,
    };
    this.persist();
    this.emit();
    return true;
  }

  /** Automatically equips the strongest unequipped item for each of the 4 slots on `heroId`. */
  public autoEquipHero(heroId: HeroId): number {
    const realm = HERO_MAP[heroId].realm;
    const nextHeroSlots = { ...this.data.equipped[heroId] };
    let changes = 0;

    for (const slot of SLOTS) {
      const cur = this.getItemByUid(nextHeroSlots[slot]);
      let bestUid = cur?.uid ?? null;
      let bestScore = cur ? computeGearStats(cur, realm).score : -1;

      for (const item of this.data.inventory) {
        const def = EQUIPMENT_MAP[item.defId];
        if (!def || def.slot !== slot) continue;
        const owner = this.findItemOwner(item.uid);
        if (owner !== null && owner !== heroId) continue;
        const sc = computeGearStats(item, realm).score;
        if (sc > bestScore) {
          bestScore = sc;
          bestUid = item.uid;
        }
      }

      if (bestUid && bestUid !== nextHeroSlots[slot]) {
        nextHeroSlots[slot] = bestUid;
        changes++;
      }
    }

    if (changes === 0) return 0;
    this.data = {
      ...this.data,
      equipped: {
        ...this.data.equipped,
        [heroId]: nextHeroSlots,
      },
    };
    this.persist();
    this.emit();
    return changes;
  }

  /** Forges (+1 level) an owned equipment piece costing Gold. */
  public upgradeEquipment(uid: string): { ok: boolean; newLevel: number; spent: number } {
    const idx = this.data.inventory.findIndex((it) => it.uid === uid);
    if (idx < 0) return { ok: false, newLevel: 0, spent: 0 };
    const item = this.data.inventory[idx];
    const def = EQUIPMENT_MAP[item.defId];
    if (!def || item.level >= MAX_GEAR_LEVEL) {
      return { ok: false, newLevel: item.level, spent: 0 };
    }
    const cost = getGearUpgradeCost(def.rarity, item.level);
    if (this.data.gold < cost) {
      return { ok: false, newLevel: item.level, spent: 0 };
    }
    const nextLv = item.level + 1;
    const nextInv = this.data.inventory.slice();
    nextInv[idx] = { ...item, level: nextLv };
    this.data = {
      ...this.data,
      gold: this.data.gold - cost,
      inventory: nextInv,
      lifetimeGearUpgrades: this.data.lifetimeGearUpgrades + 1,
    };
    this.persist();
    this.emit();
    return { ok: true, newLevel: nextLv, spent: cost };
  }

  /** Opens a Gold Chest (70 OR) or Astral Chest (12 Éclats) to forge a new random item. */
  public openGearChest(
    kind: ChestKind,
  ): { ok: boolean; item: OwnedEquipment | null; def: EquipmentDefinition | null } {
    if (kind === 'gold') {
      if (this.data.gold < GOLD_CHEST_COST) return { ok: false, item: null, def: null };
    } else {
      if (this.data.astralShards < ASTRAL_CHEST_COST) return { ok: false, item: null, def: null };
    }
    const def = rollChestEquipment(kind);
    const item: OwnedEquipment = {
      uid: makeUid(`chest_${kind}`, def.id),
      defId: def.id,
      level: 0,
    };
    this.data = {
      ...this.data,
      gold: kind === 'gold' ? this.data.gold - GOLD_CHEST_COST : this.data.gold,
      astralShards:
        kind === 'astral' ? this.data.astralShards - ASTRAL_CHEST_COST : this.data.astralShards,
      inventory: [...this.data.inventory, item],
    };
    this.persist();
    this.emit();
    return { ok: true, item, def };
  }

  /** Sells an unequipped item for Gold (refunds 50% of forge gold too). */
  public sellEquipment(uid: string): { ok: boolean; goldGained: number } {
    if (this.findItemOwner(uid) !== null) return { ok: false, goldGained: 0 };
    const item = this.getItemByUid(uid);
    if (!item) return { ok: false, goldGained: 0 };
    const goldGained = getGearSellValue(item);
    this.data = {
      ...this.data,
      gold: this.data.gold + goldGained,
      inventory: this.data.inventory.filter((it) => it.uid !== uid),
    };
    this.persist();
    this.emit();
    return { ok: true, goldGained };
  }

  /** Bulk-sells all unequipped Common & Uncommon items in the bag. */
  public countUnusedLowRarity(): { count: number; totalGold: number } {
    let count = 0;
    let totalGold = 0;
    for (const item of this.data.inventory) {
      if (this.findItemOwner(item.uid) !== null) continue;
      const def = EQUIPMENT_MAP[item.defId];
      if (!def) continue;
      if (def.rarity === 'common' || def.rarity === 'uncommon') {
        count++;
        totalGold += getGearSellValue(item);
      }
    }
    return { count, totalGold };
  }

  public sellUnusedLowRarity(): { count: number; goldGained: number } {
    let count = 0;
    let goldGained = 0;
    const kept: OwnedEquipment[] = [];
    for (const item of this.data.inventory) {
      const def = EQUIPMENT_MAP[item.defId];
      const isLow = def && (def.rarity === 'common' || def.rarity === 'uncommon');
      if (isLow && this.findItemOwner(item.uid) === null) {
        count++;
        goldGained += getGearSellValue(item);
      } else {
        kept.push(item);
      }
    }
    if (count === 0) return { count: 0, goldGained: 0 };
    this.data = {
      ...this.data,
      gold: this.data.gold + goldGained,
      inventory: kept,
    };
    this.persist();
    this.emit();
    return { count, goldGained };
  }

  public recordStageVictory(
    stage: StageDefinition,
    chapterNumber = 1,
    starsEarned: 1 | 2 | 3 = 3,
    preRolledBonusDrop?: EquipmentDefinition | null,
  ): StageVictoryReward {
    this.syncBlitzKeys(false);
    const wasFirstClear = !this.data.clearedStages.includes(stage.id);
    const totalGold = stage.rewardGold + (wasFirstClear ? stage.firstClearBonus : 0);
    const totalShards = stage.rewardShards + (wasFirstClear ? stage.firstClearShards : 0);
    const bonusBlitzKey = false; // Plus de ressource d’énergie à offrir : le Blitz est illimité.
    const prevStars = this.getStageStars(stage.id);
    const bestStars = Math.max(prevStars, starsEarned) as 1 | 2 | 3;

    const gearDrops: LootedGearEntry[] = [];
    const added: OwnedEquipment[] = [];

    // Combat equipment is always rolled randomly — no guaranteed first-clear item.
    const bonusDef = !FEATURE_FLAGS.equipment
      ? null
      : preRolledBonusDrop !== undefined
        ? preRolledBonusDrop
        : rollStageBonusDrop(chapterNumber, stage.isBoss, stage.isElite);
    if (bonusDef) {
      const uid = makeUid(`drop_${stage.id}`, bonusDef.id);
      added.push({ uid, defId: bonusDef.id, level: 0 });
      gearDrops.push({ uid, def: bonusDef, isFirstClear: false });
    }

    const nextInventory = added.length > 0 ? [...this.data.inventory, ...added] : this.data.inventory;
    const unlockedChapter = wasFirstClear ? findChapterUnlockedByStage(stage.id) : null;
    if (wasFirstClear) {
      this.lastUnlockedStageId = stage.id; // marks edge starting at this cleared stage for #071 progressive glow
    }
    const primary = gearDrops[0] ?? null;

    const nextCleared = wasFirstClear
      ? [...this.data.clearedStages, stage.id]
      : this.data.clearedStages;

    // Auto-unlock challenge/boss reward skins (#093) & familiars (#099)
    const nextSkins = new Set<ActiveSkinId>(this.data.unlockedSkins);
    for (const list of Object.values(HERO_SKINS)) {
      for (const sk of list) {
        if (sk.unlockStageId && nextCleared.includes(sk.unlockStageId)) nextSkins.add(sk.id);
      }
    }
    const nextFams = new Set<FamiliarId>(this.data.unlockedFamiliars);
    for (const fam of FAMILIARS) {
      if (fam.unlockStageId && nextCleared.includes(fam.unlockStageId)) nextFams.add(fam.id);
    }

    this.data = {
      ...this.data,
      gold: this.data.gold + totalGold,
      astralShards: this.data.astralShards + totalShards,
      inventory: nextInventory,
      clearedStages: nextCleared,
      unlockedSkins: Array.from(nextSkins),
      unlockedFamiliars: Array.from(nextFams),
      stageStars: {
        ...this.data.stageStars,
        [stage.id]: bestStars,
      },
      lifetimeWins: this.data.lifetimeWins + 1,
    };
    this.persist();
    this.emit();
    return {
      totalGold,
      totalShards,
      wasFirstClear,
      starsEarned,
      bestStars,
      bonusBlitzKey,
      lootedGear: primary?.def ?? null,
      lootedUid: primary?.uid ?? null,
      gearDrops,
      unlockedChapter,
    };
  }

  public addGold(amount: number): void {
    if (amount <= 0) return;
    this.data = { ...this.data, gold: this.data.gold + Math.floor(amount) };
    this.persist();
    this.emit();
  }

  public toggleBattleSpeed(): BattleSpeed {
    const next: BattleSpeed =
      this.data.battleSpeed === 1 ? 2 : this.data.battleSpeed === 2 ? 3 : 1;
    this.data = { ...this.data, battleSpeed: next };
    this.persist();
    this.emit();
    return next;
  }

  public toggleAutoUlti(): boolean {
    const next = !this.data.autoUlti;
    this.data = { ...this.data, autoUlti: next };
    this.persist();
    this.emit();
    return next;
  }

  public toggleMuted(): boolean {
    const next = !this.data.muted;
    this.data = { ...this.data, muted: next };
    this.persist();
    this.emit();
    return next;
  }

  public setMusicVolume(value: number): number {
    const next = sanitizeVolume(value, 0.7);
    this.data = { ...this.data, musicVolume: next };
    this.persist();
    this.emit();
    return next;
  }

  public setSfxVolume(value: number): number {
    const next = sanitizeVolume(value, 0.8);
    this.data = { ...this.data, sfxVolume: next };
    this.persist();
    this.emit();
    return next;
  }

  /** Cycles graphics quality preset: low -> high -> ultra -> low (#044). */
  public cycleGraphicsQuality(): GraphicsQuality {
    const cur = this.data.graphicsQuality;
    const next: GraphicsQuality = cur === 'low' ? 'high' : cur === 'high' ? 'ultra' : 'low';
    this.data = { ...this.data, graphicsQuality: next };
    this.persist();
    this.emit();
    return next;
  }

  /** Toggles crisp nearest-neighbor vs smooth high-quality pixel rendering (#045). */
  public togglePixelCrisp(): boolean {
    const next = !this.data.pixelCrisp;
    this.data = { ...this.data, pixelCrisp: next };
    this.persist();
    this.emit();
    return next;
  }

  /** Toggles optional subtle real-time day/night tint on the Hub (#058). */
  public toggleHubRealTimeTint(): boolean {
    const next = !this.data.hubRealTimeTint;
    this.data = { ...this.data, hubRealTimeTint: next };
    this.persist();
    this.emit();
    return next;
  }

  private lastUnlockedStageId: string | null = null;

  /** Returns the stageId just unlocked on the player's latest first clear for #071 animated link reveal. */
  public getNewlyUnlockedStageId(): string | null {
    return this.lastUnlockedStageId;
  }

  public clearNewlyUnlockedStageId(): void {
    this.lastUnlockedStageId = null;
  }

  /** Returns the rarity of the hero's currently equipped weapon for battle weapon halos (#034). */
  public getHeroWeaponRarity(heroId: HeroId): EquipmentRarity {
    const uid = this.data.equipped[heroId]?.weapon;
    const item = this.getItemByUid(uid);
    if (!item) return 'common';
    return EQUIPMENT_MAP[item.defId]?.rarity ?? 'common';
  }

  private load(): PlayerSave {
    const fallback = createDefaultSave();
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw) as Partial<PlayerSave>;

      const validInv: OwnedEquipment[] = Array.isArray(parsed.inventory)
        ? parsed.inventory
            .filter(
              (it): it is OwnedEquipment =>
                Boolean(it) &&
                typeof it.uid === 'string' &&
                typeof it.defId === 'string' &&
                Boolean(EQUIPMENT_MAP[it.defId]),
            )
            .map((it) => ({
              uid: it.uid,
              defId: it.defId,
              level: clampGearLevel(it.level),
            }))
        : [];

      const hasGear = validInv.length > 0 && Boolean(parsed.equipped);
      const starter = buildStarterInventory();
      const inventory = hasGear ? validInv : starter.inventory;
      const uidSet = new Set(inventory.map((i) => i.uid));

      const equipped: PlayerSave['equipped'] = hasGear
        ? {
            sera: sanitizeHeroSlots(parsed.equipped?.sera, uidSet),
            velian: sanitizeHeroSlots(parsed.equipped?.velian, uidSet),
            elya: sanitizeHeroSlots(parsed.equipped?.elya, uidSet),
            kael: sanitizeHeroSlots(parsed.equipped?.kael, uidSet),
            solenne: sanitizeHeroSlots(parsed.equipped?.solenne, uidSet),
            nael: sanitizeHeroSlots(parsed.equipped?.nael, uidSet),
            thera: sanitizeHeroSlots(parsed.equipped?.thera, uidSet),
          }
        : starter.equipped;

      for (const h of HERO_IDS) {
        for (const s of SLOTS) {
          if (!equipped[h][s]) {
            const initItem = starter.inventory.find((x) => x.uid === `init_${h}_${s}`);
            if (initItem && !uidSet.has(initItem.uid)) {
              inventory.push(initItem);
              uidSet.add(initItem.uid);
              equipped[h][s] = initItem.uid;
            }
          }
        }
      }

      // Grant one-time 4 multi-rarity discovery items for saves created before the 6-rarity expansion
      let starterBonusV2 = Boolean(parsed.starterBonusV2);
      if (!starterBonusV2) {
        for (const defId of STARTER_BONUS_IDS) {
          const uid = `bonus_v2_${defId}`;
          if (!uidSet.has(uid) && EQUIPMENT_MAP[defId]) {
            inventory.push({ uid, defId, level: 0 });
            uidSet.add(uid);
          }
        }
        starterBonusV2 = true;
      }

      const clearedStages = Array.isArray(parsed.clearedStages)
        ? parsed.clearedStages.filter((s): s is string => typeof s === 'string')
        : [];

      const stageStars: Record<string, 1 | 2 | 3> = {};
      if (parsed.stageStars && typeof parsed.stageStars === 'object') {
        for (const [k, v] of Object.entries(parsed.stageStars)) {
          if (v === 1 || v === 2 || v === 3) stageStars[k] = v;
        }
      }
      for (const sid of clearedStages) {
        if (!stageStars[sid]) stageStars[sid] = 1;
      }

      const now = Date.now();
      let blitzKeys =
        typeof parsed.blitzKeys === 'number' && Number.isFinite(parsed.blitzKeys)
          ? Math.max(0, Math.min(MAX_BLITZ_KEYS + 10, Math.floor(parsed.blitzKeys)))
          : fallback.blitzKeys;
      let lastBlitzRegenTs =
        typeof parsed.lastBlitzRegenTs === 'number' && Number.isFinite(parsed.lastBlitzRegenTs)
          ? Math.min(now, parsed.lastBlitzRegenTs)
          : now;
      if (blitzKeys < MAX_BLITZ_KEYS) {
        const gained = Math.floor(Math.max(0, now - lastBlitzRegenTs) / BLITZ_REGEN_MS);
        if (gained > 0) {
          blitzKeys = Math.min(MAX_BLITZ_KEYS, blitzKeys + gained);
          lastBlitzRegenTs =
            blitzKeys >= MAX_BLITZ_KEYS ? now : lastBlitzRegenTs + gained * BLITZ_REGEN_MS;
        }
      }

      const rawSpeed = parsed.battleSpeed;
      const battleSpeed: BattleSpeed = rawSpeed === 3 ? 3 : rawSpeed === 2 ? 2 : 1;
      const rawGfx = parsed.graphicsQuality;
      const graphicsQuality: GraphicsQuality =
        rawGfx === 'low' || rawGfx === 'ultra' ? rawGfx : 'high';

      const sanitizeRarity = (raw: unknown, def: HeroRarity): HeroRarity =>
        raw === 'r' || raw === 'sr' || raw === 'ssr' || raw === 'ur' || raw === 'mythic' ? raw : def;

      const heroRarities: Record<HeroId, HeroRarity> = {
        sera: sanitizeRarity(parsed.heroRarities?.sera, HERO_BASE_RARITY.sera),
        velian: sanitizeRarity(parsed.heroRarities?.velian, HERO_BASE_RARITY.velian),
        elya: sanitizeRarity(parsed.heroRarities?.elya, HERO_BASE_RARITY.elya),
        kael: sanitizeRarity(parsed.heroRarities?.kael, HERO_BASE_RARITY.kael),
        solenne: sanitizeRarity(parsed.heroRarities?.solenne, HERO_BASE_RARITY.solenne),
        nael: sanitizeRarity(parsed.heroRarities?.nael, HERO_BASE_RARITY.nael),
        thera: sanitizeRarity(parsed.heroRarities?.thera, HERO_BASE_RARITY.thera),
      };

      const heroAwakenings: Record<HeroId, number> = {
        sera: clampAwakeningForRarity(parsed.heroAwakenings?.sera ?? 0, heroRarities.sera),
        velian: clampAwakeningForRarity(parsed.heroAwakenings?.velian ?? 0, heroRarities.velian),
        elya: clampAwakeningForRarity(parsed.heroAwakenings?.elya ?? 0, heroRarities.elya),
        kael: clampAwakeningForRarity(parsed.heroAwakenings?.kael ?? 0, heroRarities.kael),
        solenne: clampAwakeningForRarity(parsed.heroAwakenings?.solenne ?? 0, heroRarities.solenne),
        nael: clampAwakeningForRarity(parsed.heroAwakenings?.nael ?? 0, heroRarities.nael),
        thera: clampAwakeningForRarity(parsed.heroAwakenings?.thera ?? 0, heroRarities.thera),
      };

      const sanitizeSpec = (hid: HeroId, raw: unknown): HeroSpecId | null => {
        if (typeof raw !== 'string') return null;
        return HERO_SPECS[hid].some((s) => s.id === raw) ? (raw as HeroSpecId) : null;
      };

      const unlockedSkinsSet = new Set<ActiveSkinId>(['default']);
      if (Array.isArray(parsed.unlockedSkins)) {
        for (const s of parsed.unlockedSkins) {
          if (typeof s === 'string') unlockedSkinsSet.add(s as ActiveSkinId);
        }
      }
      for (const list of Object.values(HERO_SKINS)) {
        for (const sk of list) {
          if (sk.unlockStageId && clearedStages.includes(sk.unlockStageId)) {
            unlockedSkinsSet.add(sk.id);
          }
        }
      }

      const sanitizeSkin = (hid: HeroId, raw: unknown): ActiveSkinId => {
        if (typeof raw === 'string' && unlockedSkinsSet.has(raw as ActiveSkinId)) {
          if (HERO_SKINS[hid].some((s) => s.id === raw)) return raw as ActiveSkinId;
        }
        return 'default';
      };

      const unlockedFamsSet = new Set<FamiliarId>(['astrolabe']);
      if (Array.isArray(parsed.unlockedFamiliars)) {
        for (const f of parsed.unlockedFamiliars) {
          if (f === 'astrolabe' || f === 'phoenix' || f === 'raven') unlockedFamsSet.add(f);
        }
      }
      for (const fam of FAMILIARS) {
        if (fam.unlockStageId && clearedStages.includes(fam.unlockStageId)) {
          unlockedFamsSet.add(fam.id);
        }
      }

      const rawFam = parsed.activeFamiliar;
      const activeFamiliar: FamiliarId | null =
        rawFam === null
          ? null
          : rawFam === 'phoenix' || rawFam === 'raven' || rawFam === 'astrolabe'
            ? unlockedFamsSet.has(rawFam)
              ? rawFam
              : 'astrolabe'
            : 'astrolabe';

      const legacySummonGift = typeof parsed.totalSummons !== 'number' ? 25 : 0;
      const unlockedHeroesSet = new Set<HeroId>(['sera', 'velian', 'elya']);
      if (Array.isArray(parsed.unlockedHeroes)) {
        for (const id of parsed.unlockedHeroes) {
          if (typeof id === 'string' && HERO_IDS.includes(id as HeroId)) {
            unlockedHeroesSet.add(id as HeroId);
          }
        }
      }
      const unlockedHeroes = HERO_IDS.filter((id) => unlockedHeroesSet.has(id));

      const rawActiveSquad = Array.isArray(parsed.activeSquad)
        ? Array.from(
            new Set(
              parsed.activeSquad.filter(
                (id): id is HeroId =>
                  typeof id === 'string' &&
                  HERO_IDS.includes(id as HeroId) &&
                  unlockedHeroesSet.has(id as HeroId),
              ),
            ),
          )
        : [];
      const activeSquad: HeroId[] =
        rawActiveSquad.length > 0 ? rawActiveSquad.slice(0, MAX_SQUAD_SIZE) : ['sera', 'velian', 'elya'];

      return {
        gold:
          typeof parsed.gold === 'number' && Number.isFinite(parsed.gold)
            ? Math.max(0, Math.floor(parsed.gold))
            : fallback.gold,
        astralShards:
          (typeof parsed.astralShards === 'number' && Number.isFinite(parsed.astralShards)
            ? Math.max(0, Math.floor(parsed.astralShards))
            : fallback.astralShards + clearedStages.length * 4) + legacySummonGift,
        blitzKeys,
        lastBlitzRegenTs,
        heroLevels: {
          sera: clampLevel(parsed.heroLevels?.sera),
          velian: clampLevel(parsed.heroLevels?.velian),
          elya: clampLevel(parsed.heroLevels?.elya),
          kael: clampLevel(parsed.heroLevels?.kael),
          solenne: clampLevel(parsed.heroLevels?.solenne),
          nael: clampLevel(parsed.heroLevels?.nael),
          thera: clampLevel(parsed.heroLevels?.thera),
        },
        heroUltiLevels: {
          sera: clampUltiLevel(parsed.heroUltiLevels?.sera ?? 1),
          velian: clampUltiLevel(parsed.heroUltiLevels?.velian ?? 1),
          elya: clampUltiLevel(parsed.heroUltiLevels?.elya ?? 1),
          kael: clampUltiLevel(parsed.heroUltiLevels?.kael ?? 1),
          solenne: clampUltiLevel(parsed.heroUltiLevels?.solenne ?? 1),
          nael: clampUltiLevel(parsed.heroUltiLevels?.nael ?? 1),
          thera: clampUltiLevel(parsed.heroUltiLevels?.thera ?? 1),
        },
        heroRarities,
        heroAwakenings,
        heroSpecs: {
          sera: sanitizeSpec('sera', parsed.heroSpecs?.sera),
          velian: sanitizeSpec('velian', parsed.heroSpecs?.velian),
          elya: sanitizeSpec('elya', parsed.heroSpecs?.elya),
          kael: sanitizeSpec('kael', parsed.heroSpecs?.kael),
          solenne: sanitizeSpec('solenne', parsed.heroSpecs?.solenne),
          nael: sanitizeSpec('nael', parsed.heroSpecs?.nael),
          thera: sanitizeSpec('thera', parsed.heroSpecs?.thera),
        },
        heroSkins: {
          sera: sanitizeSkin('sera', parsed.heroSkins?.sera),
          velian: sanitizeSkin('velian', parsed.heroSkins?.velian),
          elya: sanitizeSkin('elya', parsed.heroSkins?.elya),
          kael: sanitizeSkin('kael', parsed.heroSkins?.kael),
          solenne: sanitizeSkin('solenne', parsed.heroSkins?.solenne),
          nael: sanitizeSkin('nael', parsed.heroSkins?.nael),
          thera: sanitizeSkin('thera', parsed.heroSkins?.thera),
        },
        unlockedSkins: Array.from(unlockedSkinsSet),
        activeSquad,
        activeFamiliar,
        unlockedFamiliars: Array.from(unlockedFamsSet),
        squadOrder: sanitizeFormation(parsed.squadOrder),
        inventory,
        equipped,
        clearedStages,
        stageStars,
        starterBonusV2,
        battleSpeed,
        autoUlti: Boolean(parsed.autoUlti),
        muted: Boolean(parsed.muted),
        musicVolume: sanitizeVolume(parsed.musicVolume, fallback.musicVolume),
        sfxVolume: sanitizeVolume(parsed.sfxVolume, fallback.sfxVolume),
        graphicsQuality,
        pixelCrisp: Boolean(parsed.pixelCrisp),
        hubRealTimeTint:
          typeof parsed.hubRealTimeTint === 'boolean' ? parsed.hubRealTimeTint : true,
        lastAfkClaimTs:
          typeof parsed.lastAfkClaimTs === 'number' && Number.isFinite(parsed.lastAfkClaimTs)
            ? Math.min(Date.now(), Math.max(0, parsed.lastAfkClaimTs))
            : Date.now() - 12 * 60 * 1000,
        lastFastAfkDay: typeof parsed.lastFastAfkDay === 'string' ? parsed.lastFastAfkDay : '',
        claimedStarChests: Array.isArray(parsed.claimedStarChests)
          ? parsed.claimedStarChests.filter(
              (id): id is string => typeof id === 'string' && Boolean(CHAPTER_STAR_CHEST_MAP[id]),
            )
          : [],
        claimedQuests: Array.isArray(parsed.claimedQuests)
          ? parsed.claimedQuests.filter(
              (id): id is string => typeof id === 'string' && Boolean(QUEST_MAP[id]),
            )
          : [],
        lifetimeWins:
          typeof parsed.lifetimeWins === 'number' && Number.isFinite(parsed.lifetimeWins)
            ? Math.max(clearedStages.length, Math.floor(parsed.lifetimeWins))
            : clearedStages.length,
        lifetimeResonances:
          typeof parsed.lifetimeResonances === 'number' && Number.isFinite(parsed.lifetimeResonances)
            ? Math.max(0, Math.floor(parsed.lifetimeResonances))
            : 0,
        lifetimeGearUpgrades:
          typeof parsed.lifetimeGearUpgrades === 'number' &&
          Number.isFinite(parsed.lifetimeGearUpgrades)
            ? Math.max(0, Math.floor(parsed.lifetimeGearUpgrades))
            : 0,
        lifetimeAfkClaims:
          typeof parsed.lifetimeAfkClaims === 'number' && Number.isFinite(parsed.lifetimeAfkClaims)
            ? Math.max(0, Math.floor(parsed.lifetimeAfkClaims))
            : 0,
        unlockedHeroes,
        summonPity:
          typeof parsed.summonPity === 'number' && Number.isFinite(parsed.summonPity)
            ? Math.max(0, Math.min(SUMMON_PITY_SSR, Math.floor(parsed.summonPity)))
            : 0,
        summonPityUr:
          typeof parsed.summonPityUr === 'number' && Number.isFinite(parsed.summonPityUr)
            ? Math.max(0, Math.min(SUMMON_PITY_UR, Math.floor(parsed.summonPityUr)))
            : 0,
        totalSummons:
          typeof parsed.totalSummons === 'number' && Number.isFinite(parsed.totalSummons)
            ? Math.max(0, Math.floor(parsed.totalSummons))
            : 0,
        lifetimeSummons:
          typeof parsed.lifetimeSummons === 'number' && Number.isFinite(parsed.lifetimeSummons)
            ? Math.max(0, Math.floor(parsed.lifetimeSummons))
            : 0,
      };
    } catch {
      return fallback;
    }
  }

  /** Optimizes equipment for all unlocked heroes in 1 click (returns total swaps & power delta). */
  public autoEquipSquad(): { changed: number; powerBefore: number; powerAfter: number } {
    const powerBefore = this.getSquadPower();
    let changed = 0;
    for (const id of this.getUnlockedHeroes()) {
      changed += this.autoEquipHero(id);
    }
    const powerAfter = this.getSquadPower();
    return { changed, powerBefore, powerAfter };
  }

  /** True when a hero has any actionable upgrade (level, ulti, awakening, promotion, or better gear). */
  public heroHasAnyActionReady(id: HeroId): boolean {
    if (!this.isHeroUnlocked(id)) return false;
    const st = this.getHeroStats(id);
    if (this.data.gold >= st.upgradeCost) return true;
    if (this.canUpgradeHeroUlti(id)) return true;
    if (FEATURE_FLAGS.awakening && this.canAwakenHero(id)) return true;
    if (FEATURE_FLAGS.awakening && this.canPromoteHeroRarity(id)) return true;
    if (FEATURE_FLAGS.equipment && this.heroHasAnyBetterGear(id)) return true;
    return false;
  }

  /** Public world leaderboard standing computed from live squad power against 5000 deterministic bots. */
  public getWorldStanding(): WorldStanding {
    return computeWorldStanding(this.getSquadPower());
  }

  public getPlayerName(): string {
    try {
      const raw = localStorage.getItem('cite_soleil_fendu_player_name_v1');
      if (raw && raw.trim().length > 0) return raw.trim().slice(0, 18);
    } catch {
      // ignore storage failures
    }
    return 'Toi, Éveilleur';
  }

  public setPlayerName(name: string): string {
    const clean = name.trim().replace(/\s+/g, ' ').slice(0, 18) || 'Toi, Éveilleur';
    try {
      localStorage.setItem('cite_soleil_fendu_player_name_v1', clean);
    } catch {
      // ignore
    }
    return clean;
  }

  /** Summons 1 or 10 heroes. UR guarantee on first ever 10-pull; SSR pity 30, UR pity 50. */
  public summonHeroes(count: 1 | 10):
    | { ok: false; reason: 'shards' }
    | { ok: true; result: SummonMultiResult; shardCost: number } {
    const shardCost = count === 10 ? SUMMON_COST_SHARDS_TEN : SUMMON_COST_SHARDS_SINGLE;
    if (this.data.astralShards < shardCost) return { ok: false, reason: 'shards' };

    const rarityRank = (r: HeroRarity): number =>
      r === 'r' ? 1 : r === 'sr' ? 2 : r === 'ssr' ? 3 : r === 'ur' ? 4 : 5;
    const unlockedSet = new Set(this.getUnlockedHeroes());
    const heroRarities = { ...this.data.heroRarities };
    let pity = this.data.summonPity;
    let pityUr = this.data.summonPityUr;
    let totalShardsGained = 0;
    let totalGoldGained = 0;
    const pulls: SummonPullResult[] = [];
    const newHeroes: HeroId[] = [];
    const isFirstTen = count === 10 && this.data.totalSummons === 0;
    let gotSsrOrBetter = false;
    let gotUr = false;

    for (let i = 0; i < count; i++) {
      const pityBefore = pity;
      const pityUrBefore = pityUr;
      const roll = Math.random();
      let rarity = rollSummonRarity(roll, pity, pityUr);
      const isLast = i === count - 1;

      if (count === 10 && isLast) {
        if (isFirstTen && !gotUr) rarity = 'ur';
        else if (!gotSsrOrBetter && (rarity === 'r' || rarity === 'sr')) rarity = 'ssr';
      }
      if (rarity === 'ur') gotUr = true;
      if (rarity === 'ssr' || rarity === 'ur') gotSsrOrBetter = true;

      const forceBannerUr =
        isFirstTen &&
        rarity === 'ur' &&
        !pulls.some((p) => p.heroId === 'thera' && p.rarity === 'ur');
      const heroId = forceBannerUr ? 'thera' : pickSummonHero(rarity, Math.random());
      const isNew = !unlockedSet.has(heroId);
      const meta = summonRarityMeta(rarity);
      let dupShards = 0;
      let dupGold = 0;
      if (isNew) {
        unlockedSet.add(heroId);
        newHeroes.push(heroId);
        heroRarities[heroId] = rarity;
      } else {
        // Duplicate: if a higher rarity is pulled, transcend the hero for free (awakening re-clamped).
        if (rarityRank(rarity) > rarityRank(heroRarities[heroId])) {
          heroRarities[heroId] = rarity;
        }
        dupShards = meta.duplicateShards;
        dupGold = meta.duplicateGold;
        totalShardsGained += dupShards;
        totalGoldGained += dupGold;
      }

      pulls.push({
        heroId,
        rarity,
        isNew,
        duplicateShards: dupShards,
        duplicateGold: dupGold,
        awakeningApplied: false,
        pityBefore,
        pityUrBefore,
      });

      if (rarity === 'ur') {
        pity = 0;
        pityUr = 0;
      } else if (rarity === 'ssr') {
        pity = 0;
        pityUr += 1;
      } else {
        pity += 1;
        pityUr += 1;
      }
    }

    const heroAwakenings = { ...this.data.heroAwakenings };
    for (const id of HERO_IDS) {
      heroAwakenings[id] = clampAwakeningForRarity(heroAwakenings[id] ?? 0, heroRarities[id]);
    }

    // Les nouveaux héros remplissent automatiquement les places libres (5 max).
    const nextActiveSquad = this.getActiveSquad();
    for (const id of newHeroes) {
      if (nextActiveSquad.length >= MAX_SQUAD_SIZE) break;
      if (!nextActiveSquad.includes(id)) nextActiveSquad.push(id);
    }
    const nextSquadOrder = completeFormation(this.data.squadOrder, nextActiveSquad);

    this.data = {
      ...this.data,
      astralShards: this.data.astralShards - shardCost + totalShardsGained,
      gold: this.data.gold + totalGoldGained,
      heroRarities,
      heroAwakenings,
      unlockedHeroes: HERO_IDS.filter((id) => unlockedSet.has(id)),
      activeSquad: nextActiveSquad,
      squadOrder: nextSquadOrder,
      summonPity: Math.min(SUMMON_PITY_SSR, pity),
      summonPityUr: Math.min(SUMMON_PITY_UR, pityUr),
      totalSummons: this.data.totalSummons + count,
      lifetimeSummons: this.data.lifetimeSummons + count,
    };
    this.persist();
    this.emit();
    return {
      ok: true,
      result: { pulls, totalShardsGained, totalGoldGained, newHeroes },
      shardCost,
    };
  }

  /** Computes current live AFK idle chest snapshot (up to 12 hours). */
  public getAfkSnapshot(now = Date.now()): AfkSnapshot {
    return computeAfkSnapshot(this.data, now);
  }

  /** Claims pending AFK Gold, Astral Shards & bonus equipment pieces. */
  public claimAfkRewards(now = Date.now()): {
    ok: boolean;
    gold: number;
    shards: number;
    gearDrops: EquipmentDefinition[];
  } {
    const snap = computeAfkSnapshot(this.data, now);
    if (!snap.canClaim) {
      return { ok: false, gold: 0, shards: 0, gearDrops: [] };
    }
    const chapterNum = Math.min(3, 1 + Math.floor(this.data.clearedStages.length / 10));
    const added: OwnedEquipment[] = [];
    const gearDrops: EquipmentDefinition[] = [];
    for (let i = 0; FEATURE_FLAGS.equipment && i < snap.bonusGearCount; i++) {
      const def = rollChestEquipment(chapterNum >= 2 && i === 0 ? 'astral' : 'gold');
      added.push({ uid: makeUid('afk', def.id), defId: def.id, level: 0 });
      gearDrops.push(def);
    }

    this.data = {
      ...this.data,
      gold: this.data.gold + snap.pendingGold,
      astralShards: this.data.astralShards + snap.pendingShards,
      lastAfkClaimTs: now,
      inventory: added.length > 0 ? [...this.data.inventory, ...added] : this.data.inventory,
      lifetimeAfkClaims: this.data.lifetimeAfkClaims + 1,
    };
    this.persist();
    this.emit();
    return { ok: true, gold: snap.pendingGold, shards: snap.pendingShards, gearDrops };
  }

  /** Instant +2h AFK harvest (1 free per day, then costs AFK_FAST_GOLD_COST Gold). */
  public triggerFastAfk(now = Date.now()): {
    ok: boolean;
    wasFree: boolean;
    goldSpent: number;
    goldGained: number;
    shardsGained: number;
    gearDrop: EquipmentDefinition | null;
  } {
    const snap = computeAfkSnapshot(this.data, now);
    const wasFree = snap.freeFastAvailable;
    const cost = wasFree ? 0 : AFK_FAST_GOLD_COST;
    if (!wasFree && this.data.gold < cost) {
      return { ok: false, wasFree: false, goldSpent: 0, goldGained: 0, shardsGained: 0, gearDrop: null };
    }
    const gearDrop = FEATURE_FLAGS.equipment
      ? rollChestEquipment(this.data.clearedStages.length >= 10 ? 'astral' : 'gold')
      : null;
    const newItem: OwnedEquipment | null = gearDrop
      ? { uid: makeUid('fastafk', gearDrop.id), defId: gearDrop.id, level: 0 }
      : null;

    this.data = {
      ...this.data,
      gold: this.data.gold - cost + snap.fastGoldReward,
      astralShards: this.data.astralShards + snap.fastShardsReward,
      lastFastAfkDay: wasFree ? getTodayDayKey(now) : this.data.lastFastAfkDay,
      inventory: newItem ? [...this.data.inventory, newItem] : this.data.inventory,
      lifetimeAfkClaims: this.data.lifetimeAfkClaims + 1,
    };
    this.persist();
    this.emit();
    return {
      ok: true,
      wasFree,
      goldSpent: cost,
      goldGained: snap.fastGoldReward,
      shardsGained: snap.fastShardsReward,
      gearDrop,
    };
  }

  /** Total earned stars in a given chapter (0..30). */
  public getChapterStars(chapterId: string): number {
    const ch = CHAPTERS.find((c) => c.id === chapterId);
    if (!ch) return 0;
    return ch.stages.reduce((sum, st) => sum + this.getStageStars(st.id), 0);
  }

  public isStarChestClaimed(chestId: string): boolean {
    return this.data.claimedStarChests.includes(chestId);
  }

  public getClaimableStarChestCount(chapterId?: string): number {
    return CHAPTER_STAR_CHESTS.filter((c) => {
      if (chapterId && c.chapterId !== chapterId) return false;
      if (this.data.claimedStarChests.includes(c.id)) return false;
      return this.getChapterStars(c.chapterId) >= c.starsRequired;
    }).length;
  }

  public claimStarChest(chestId: string): {
    ok: boolean;
    gold: number;
    shards: number;
    blitzKeys: number;
    gear: EquipmentDefinition | null;
  } {
    const chest = CHAPTER_STAR_CHEST_MAP[chestId];
    if (!chest || this.data.claimedStarChests.includes(chestId)) {
      return { ok: false, gold: 0, shards: 0, blitzKeys: 0, gear: null };
    }
    if (this.getChapterStars(chest.chapterId) < chest.starsRequired) {
      return { ok: false, gold: 0, shards: 0, blitzKeys: 0, gear: null };
    }
    const gearDef = FEATURE_FLAGS.equipment && chest.gearId ? (EQUIPMENT_MAP[chest.gearId] ?? null) : null;
    const nextInv = gearDef
      ? [...this.data.inventory, { uid: makeUid(`star_${chestId}`, gearDef.id), defId: gearDef.id, level: 0 }]
      : this.data.inventory;

    this.data = {
      ...this.data,
      gold: this.data.gold + chest.gold,
      astralShards: this.data.astralShards + chest.shards,
      blitzKeys: Math.min(MAX_BLITZ_KEYS + 10, this.data.blitzKeys + chest.blitzKeys),
      inventory: nextInv,
      claimedStarChests: [...this.data.claimedStarChests, chestId],
    };
    this.persist();
    this.emit();
    return {
      ok: true,
      gold: chest.gold,
      shards: chest.shards,
      blitzKeys: chest.blitzKeys,
      gear: gearDef,
    };
  }

  /** Progression quests & achievements */
  public getQuestProgressList(): QuestProgressItem[] {
    return getActiveProgressionQuests().map((def) => {
      const raw = Math.max(0, def.getCurrent(this.data));
      const current = Math.min(def.target, raw);
      const completed = raw >= def.target;
      const claimed = this.data.claimedQuests.includes(def.id);
      return {
        def,
        current,
        target: def.target,
        pct: Math.min(100, Math.round((current / Math.max(1, def.target)) * 100)),
        completed,
        claimed,
        claimable: completed && !claimed,
      };
    }).sort((a, b) => {
      if (a.claimable !== b.claimable) return a.claimable ? -1 : 1;
      if (a.claimed !== b.claimed) return a.claimed ? 1 : -1;
      return b.pct - a.pct;
    });
  }

  public getClaimableQuestCount(): number {
    return getActiveProgressionQuests().filter(
      (q) => !this.data.claimedQuests.includes(q.id) && q.getCurrent(this.data) >= q.target,
    ).length;
  }

  public claimQuest(questId: string): {
    ok: boolean;
    gold: number;
    shards: number;
    blitzKeys: number;
    gear: EquipmentDefinition | null;
  } {
    const q = QUEST_MAP[questId];
    if (!q || this.data.claimedQuests.includes(questId) || q.getCurrent(this.data) < q.target) {
      return { ok: false, gold: 0, shards: 0, blitzKeys: 0, gear: null };
    }
    const gearDef = FEATURE_FLAGS.equipment && q.rewardGearId ? (EQUIPMENT_MAP[q.rewardGearId] ?? null) : null;
    const blitz = q.rewardBlitzKeys ?? 0;
    const nextInv = gearDef
      ? [...this.data.inventory, { uid: makeUid(`quest_${q.id}`, gearDef.id), defId: gearDef.id, level: 0 }]
      : this.data.inventory;

    this.data = {
      ...this.data,
      gold: this.data.gold + q.rewardGold,
      astralShards: this.data.astralShards + q.rewardShards,
      blitzKeys: blitz > 0 ? Math.min(MAX_BLITZ_KEYS + 10, this.data.blitzKeys + blitz) : this.data.blitzKeys,
      inventory: nextInv,
      claimedQuests: [...this.data.claimedQuests, q.id],
    };
    this.persist();
    this.emit();
    return { ok: true, gold: q.rewardGold, shards: q.rewardShards, blitzKeys: blitz, gear: gearDef };
  }

  public claimAllQuests(): {
    count: number;
    gold: number;
    shards: number;
    blitzKeys: number;
    gears: EquipmentDefinition[];
  } {
    const ready = getActiveProgressionQuests().filter(
      (q) => !this.data.claimedQuests.includes(q.id) && q.getCurrent(this.data) >= q.target,
    );
    if (ready.length === 0) return { count: 0, gold: 0, shards: 0, blitzKeys: 0, gears: [] };

    let gold = 0;
    let shards = 0;
    let blitzKeys = 0;
    const gears: EquipmentDefinition[] = [];
    const added: OwnedEquipment[] = [];
    const newlyClaimed: string[] = [];

    for (const q of ready) {
      gold += q.rewardGold;
      shards += q.rewardShards;
      blitzKeys += q.rewardBlitzKeys ?? 0;
      newlyClaimed.push(q.id);
      if (FEATURE_FLAGS.equipment && q.rewardGearId && EQUIPMENT_MAP[q.rewardGearId]) {
        const g = EQUIPMENT_MAP[q.rewardGearId];
        gears.push(g);
        added.push({ uid: makeUid(`quest_${q.id}`, g.id), defId: g.id, level: 0 });
      }
    }

    this.data = {
      ...this.data,
      gold: this.data.gold + gold,
      astralShards: this.data.astralShards + shards,
      blitzKeys:
        blitzKeys > 0
          ? Math.min(MAX_BLITZ_KEYS + 10, this.data.blitzKeys + blitzKeys)
          : this.data.blitzKeys,
      inventory: added.length > 0 ? [...this.data.inventory, ...added] : this.data.inventory,
      claimedQuests: [...this.data.claimedQuests, ...newlyClaimed],
    };
    this.persist();
    this.emit();
    return { count: ready.length, gold, shards, blitzKeys, gears };
  }

  public recordResonanceTriggered(): void {
    this.data = {
      ...this.data,
      lifetimeResonances: this.data.lifetimeResonances + 1,
    };
    this.persist();
    this.emit();
  }

  // ── Panneau ADMIN de test ────────────────────────────────────────────────
  public adminGrantResources(gold: number, shards: number): void {
    this.data = {
      ...this.data,
      gold: Math.max(0, this.data.gold + Math.floor(gold)),
      astralShards: Math.max(0, this.data.astralShards + Math.floor(shards)),
    };
    this.persist();
    this.emit();
  }

  public adminUnlockAllHeroes(): void {
    const activeSquad: HeroId[] = ['sera', 'velian', 'elya', 'kael', 'solenne'];
    this.data = {
      ...this.data,
      unlockedHeroes: [...HERO_IDS],
      activeSquad,
      squadOrder: [...DEFAULT_SQUAD_ORDER],
    };
    this.persist();
    this.emit();
  }

  public adminSetAllHeroLevels(level: number): void {
    const lv = Math.max(1, Math.min(MAX_HERO_LEVEL, Math.floor(level)));
    const heroLevels = { ...this.data.heroLevels };
    for (const id of HERO_IDS) heroLevels[id] = lv;
    this.data = { ...this.data, heroLevels };
    this.persist();
    this.emit();
  }

  public adminMaxUltimates(): void {
    const heroUltiLevels = { ...this.data.heroUltiLevels };
    for (const id of HERO_IDS) heroUltiLevels[id] = MAX_ULTI_LEVEL;
    this.data = { ...this.data, heroUltiLevels };
    this.persist();
    this.emit();
  }

  public adminUnlockCampaign(): void {
    const clearedStages = new Set(this.data.clearedStages);
    const stageStars = { ...this.data.stageStars };
    for (const chapter of CHAPTERS) {
      for (const stage of chapter.stages) {
        clearedStages.add(stage.id);
        stageStars[stage.id] = 3;
      }
    }
    this.data = {
      ...this.data,
      clearedStages: Array.from(clearedStages),
      stageStars,
      unlockedHeroes: [...HERO_IDS],
      activeSquad: ['sera', 'velian', 'elya', 'kael', 'solenne'],
      squadOrder: [...DEFAULT_SQUAD_ORDER],
    };
    this.persist();
    this.emit();
  }

  public adminUnlockEverything(level = 60): void {
    this.adminUnlockCampaign();
    this.adminSetAllHeroLevels(level);
    this.adminMaxUltimates();
    this.adminGrantResources(100_000, 5_000);
  }

  public adminResetSave(): void {
    this.data = createDefaultSave();
    this.persist();
    this.emit();
  }

  private persist(): void {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore private browsing quota errors
    }
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener(this.data);
    }
  }
}

/** Quests tied to a paused system stay saved but leave the visible rotation. */
function getActiveProgressionQuests() {
  return PROGRESSION_QUESTS.filter(
    (q) =>
      (FEATURE_FLAGS.equipment || q.id !== 'q_forge_1') &&
      (FEATURE_FLAGS.awakening || q.id !== 'q_awk_3'),
  );
}

function sanitizeFormation(raw: unknown): FormationOrder {
  return completeFormation(raw, []);
}

/** Builds a five-slot formation while keeping every active hero on the board. */
function completeFormation(raw: unknown, active: readonly HeroId[]): FormationOrder {
  const source = Array.isArray(raw)
    ? raw.filter(
        (id): id is HeroId =>
          id === 'sera' ||
          id === 'velian' ||
          id === 'elya' ||
          id === 'kael' ||
          id === 'solenne' ||
          id === 'nael' ||
          id === 'thera',
      )
    : [];
  const uniqueSource = [...new Set(source)];
  const activeSet = new Set(active);
  const activeMissing = active.some((id) => !uniqueSource.includes(id));
  const seed = activeMissing ? [...active, ...uniqueSource] : uniqueSource;
  const out: HeroId[] = [];
  const add = (id: HeroId) => {
    if (out.length >= MAX_SQUAD_SIZE || out.includes(id)) return;
    out.push(id);
  };
  for (const id of seed) add(id);
  for (const id of activeSet) add(id);
  for (const id of DEFAULT_SQUAD_ORDER) add(id);
  for (const id of HERO_IDS) add(id);
  return [out[0], out[1], out[2], out[3], out[4]];
}

function sanitizeHeroSlots(
  raw: Partial<Record<EquipmentSlot, string | null>> | undefined,
  uidSet: Set<string>,
): Record<EquipmentSlot, string | null> {
  return {
    weapon: raw?.weapon && uidSet.has(raw.weapon) ? raw.weapon : null,
    helm: raw?.helm && uidSet.has(raw.helm) ? raw.helm : null,
    armor: raw?.armor && uidSet.has(raw.armor) ? raw.armor : null,
    relic: raw?.relic && uidSet.has(raw.relic) ? raw.relic : null,
  };
}

function sanitizeVolume(v: unknown, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(0, Math.min(1, v));
}

function clampLevel(v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 1;
  return Math.max(1, Math.min(MAX_HERO_LEVEL, Math.floor(v)));
}

export const playerStore = new PlayerStore();
