export type Realm = 'light' | 'dark' | 'rift';
export type HeroId = 'sera' | 'velian' | 'elya' | 'kael' | 'solenne' | 'nael' | 'thera' | 'lyra' | 'kaizer' | 'novaria' | 'argus' | 'nolan' | 'sinbad' | 'guts';
export type HeroRarity = 'r' | 'sr' | 'ssr' | 'ur' | 'mythic'; // #094 SR capped at 3 Red Stars (Awakening 8) · R < SR < SSR < UR < MYTHIQUE
export type HeroSpecId =
  | 'sera_bastion'
  | 'sera_zenith'
  | 'velian_phantom'
  | 'velian_crimson'
  | 'elya_oracle'
  | 'elya_empress'
  | 'kael_hunter'
  | 'kael_sentinel'
  | 'solenne_eclipse'
  | 'solenne_dawn'
  | 'nael_inferno'
  | 'nael_zenith'
  | 'thera_tide'
  | 'thera_dawn'
  | 'lyra_prism'
  | 'lyra_veil'
  | 'kaizer_rose'
  | 'kaizer_magnus'
  | 'novaria_stellar'
  | 'novaria_void'
  | 'argus_fallen'
  | 'argus_eternal'
  | 'nolan_rift'
  | 'nolan_cosmic'
  | 'sinbad_djinn'
  | 'sinbad_king'
  | 'guts_berserk'
  | 'guts_dragonslayer';
export type ActiveSkinId =
  | 'default'
  | 'sera_eclipse'
  | 'sera_astral'
  | 'velian_solar'
  | 'velian_crimson'
  | 'elya_dawn'
  | 'elya_nebula'
  | 'kael_zenith'
  | 'kael_dusk'
  | 'solenne_crimson'
  | 'solenne_astral'
  | 'nael_solar'
  | 'thera_lunar'
  | 'lyra_opal'
  | 'argus_demonic'
  | 'lyra_astral'
  | 'kaizer_bastard'
  | 'kaizer_impact'
  | 'novaria_star'
  | 'nolan_cosmic'
  | 'sinbad_djinn'
  | 'guts_berserker';
export type FamiliarId = 'astrolabe' | 'phoenix' | 'raven';
export type BattleSpeed = 1 | 2 | 3;
export type GraphicsQuality = 'low' | 'high' | 'ultra';
export type StatusEffectId = 'burn' | 'frost' | 'rift' | 'bleed' | 'blind' | 'bless' | 'stun';
export type FormationOrder = [HeroId, HeroId, HeroId, HeroId, HeroId]; // 5 tactical slots: 2 back, 1 mid, 2 front — 14 heroes in roster
export type EnemyId =
  | 'sentinel'
  | 'halberdier'
  | 'boss_alabaster'
  | 'shade'
  | 'reaper'
  | 'boss_noctis';

export type EquipmentSlot = 'weapon' | 'armor' | 'helm' | 'relic';
export type EquipmentRarity =
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'epic'
  | 'legendary'
  | 'mythic';

export type EquipmentSetId =
  | 'solar_guard'
  | 'eclipse_blade'
  | 'rift_oracle'
  | 'alabaster'
  | 'noctis'
  | 'split_sun'
  | 'meridian_hunt'
  | 'eclipse_halo';

export type EquipmentIconId =
  // Weapons
  | 'sword_solar'
  | 'sword_emerald'
  | 'sword_zenith'
  | 'greatsword_mythic'
  | 'spear_sun'
  | 'axe_alabaster'
  | 'katana_eclipse'
  | 'daggers_emerald'
  | 'blade_saphir'
  | 'blade_noctis'
  | 'staff_rift'
  | 'staff_emerald'
  | 'staff_prism'
  | 'grimoire_rift'
  | 'hammer_alabaster'
  // Armors
  | 'plate_solar'
  | 'plate_emerald'
  | 'plate_saphir'
  | 'plate_alabaster'
  | 'plate_mythic'
  | 'coat_eclipse'
  | 'coat_emerald'
  | 'coat_noctis'
  | 'robe_rift'
  | 'robe_astral'
  // Helms
  | 'helm_solar'
  | 'helm_emerald'
  | 'helm_warden'
  | 'helm_alabaster'
  | 'hood_eclipse'
  | 'hood_emerald'
  | 'circlet_rift'
  | 'crown_sun'
  | 'crown_noctis'
  | 'visor_mythic'
  // Relics
  | 'ring_solar'
  | 'ring_emerald'
  | 'amulet_eclipse'
  | 'amulet_saphir'
  | 'chalice_solar'
  | 'orb_void'
  | 'astrolabe_rift'
  | 'seal_colossus'
  | 'prism_mythic';

export interface EquipmentStatBlock {
  hp?: number;
  atk?: number;
  def?: number;
  critPct?: number; // integer percentage points (e.g. 4 = +4%)
  speed?: number; // rating bonus points (e.g. 6 = faster attacks)
}

export interface EquipmentDefinition {
  id: string;
  name: string;
  slot: EquipmentSlot;
  rarity: EquipmentRarity;
  icon: EquipmentIconId;
  realm?: Realm; // +15% stats affinity when equipped on a matching hero
  setId?: EquipmentSetId; // Optional set bonus (2/4 and 4/4)
  lore: string;
  baseStats: EquipmentStatBlock;
  perLevelStats: EquipmentStatBlock;
}

export interface OwnedEquipment {
  uid: string;
  defId: string;
  level: number; // 0..10
}

export interface ActiveSetBonus {
  setId: EquipmentSetId;
  name: string;
  accent: string;
  count: number;
  bonus2Active: boolean;
  bonus4Active: boolean;
  bonus2Label: string;
  bonus4Label: string;
}

export type ScreenRoute =
  | { name: 'hub' }
  | {
      name: 'heroes';
      heroId?: HeroId;
      tab?: 'hero' | 'ulti' | 'awaken' | 'gear';
      slot?: EquipmentSlot;
    }
  | { name: 'campaign'; chapterId?: string }
  | { name: 'preparation'; chapterId: string; stageId: string }
  | { name: 'summon' }
  | { name: 'battle'; chapterId: string; stageId: string; autoFarm?: boolean };

export interface ScreenController {
  mount(container: HTMLElement): void;
  destroy(): void;
}

export interface HeroDefinition {
  id: HeroId;
  name: string;
  title: string;
  role: string;
  realm: Realm;
  realmLabel: string;
  hotkey: string;
  image: string;
  attackImage: string;
  ultiImage?: string;
  victoryImage?: string;
  koImage?: string;
  hurtImage?: string;
  cutInImage: string;
  hasFullCutIn: boolean;
  spriteHeight: number; // reference height in px at 1280x720
  spriteAnchorX: number; // 0..1 horizontal center of character feet
  attackHeightScale?: number;
  attackAnchorX?: number;
  ultiHeightScale?: number;
  ultiAnchorX?: number;
  victoryHeightScale?: number;
  victoryAnchorX?: number;
  koHeightScale?: number;
  koAnchorX?: number;
  objectPosition: string;
  cutInPosition: string;
  accent: string;
  accentSoft: string;
  baseHp: number;
  baseAtk: number;
  baseDef: number;
  critChance: number; // 0..1
  atkInterval: number; // seconds
  isMelee: boolean;
  ultiName: string;
  ultiTag: string;
  ultiDesc: string;
  lore: string;
  formation: { x: number; y: number }; // normalized arena coords
}

export interface ComputedHeroStats {
  level: number;
  ultiLevel: number;
  rarity: HeroRarity; // #094
  awakening: number; // #090 (0..100, SR strictly capped at 8 = 3★ Red)
  maxAwakening: number;
  specId: HeroSpecId | null; // #095
  hp: number;
  atk: number;
  def: number;
  critPct: number;
  speedRating: number;
  atkInterval: number; // effective attack interval in seconds after gear speed
  // #098 Advanced hero stats
  critDmgPct: number;
  lifestealPct: number;
  tenacityPct: number;
  energyGainPct: number;
  armorPenPct: number;
  baseHp: number;
  baseAtk: number;
  baseDef: number;
  baseCritPct: number;
  baseSpeedRating: number;
  gearHp: number;
  gearAtk: number;
  gearDef: number;
  gearCritPct: number;
  gearSpeed: number;
  activeSets: ActiveSetBonus[];
  power: number;
  upgradeCost: number;
  upgrade5Cost: number;
  nextHpDelta: number;
  nextAtkDelta: number;
  nextDefDelta: number;
}

export interface EnemyDefinition {
  id: EnemyId;
  name: string;
  title?: string;
  realm: Realm;
  isBoss: boolean;
  image: string;
  attackImage: string;
  spriteHeight: number; // reference height in px at 1280x720
  spriteAnchorX: number; // 0..1 horizontal center of character feet
  attackHeightScale?: number;
  attackAnchorX?: number;
  hueShift?: string; // optional CSS filter tint for enemy variants
  objectPosition: string;
  accent: string;
  baseHp: number;
  baseAtk: number;
  atkInterval: number;
  isMelee: boolean;
  /** Tactical targeting/damage family. Defaults to isMelee ? melee : shooter. */
  combatStyle?: 'melee' | 'shooter' | 'assassin';
  chargeDuration?: number;
  chargeSkillName?: string;
}

export interface DialogueEntry {
  speakerName: string;
  speakerRole?: string;
  portrait: string;
  objectPosition: string;
  accent: string;
  text: string;
}

export interface WaveDefinition {
  enemies: Array<{
    id: EnemyId;
    x: number; // normalized arena x (0.60..0.90)
    y: number; // normalized arena y (0.75..0.84)
    hpMult?: number;
    atkMult?: number;
  }>;
  isBoss?: boolean;
}

export interface StageDefinition {
  id: string;
  number: number; // 1..10
  code: string;
  name: string;
  summary: string;
  isElite?: boolean;
  isBoss: boolean;
  recommendedPower: number;
  rewardGold: number;
  firstClearBonus: number;
  rewardShards: number; // Éclats Astraux (replays)
  firstClearShards: number; // Bonus Éclats Astraux on first clear
  firstClearGearId?: string; // Legacy chapter data (drops are now fully random)
  mapPos: { x: number; y: number }; // percentage on constellation canvas
  waves: WaveDefinition[]; // 1 wave per stage for early chapters; multi-wave planned around Ch. 40+
  introDialogue?: DialogueEntry[];
}

export interface ChapterDefinition {
  id: string;
  number: number;
  roman: string;
  name: string;
  subtitle: string;
  realm: Realm;
  realmLabel: string;
  accent: string;
  arenaImage: string;
  locked?: boolean; // Under construction / future chapter
  requiresStageId?: string; // Must clear this stage to unlock this chapter
  description: string;
  stages: StageDefinition[];
}

export interface PlayerSave {
  gold: number;
  astralShards: number; // Éclats Astraux — dedicated currency for Ultimate upgrades & Astral Chests
  blitzKeys: number; // Legacy Blitz counter retained for save compatibility (no gameplay cost)
  lastBlitzRegenTs: number; // Legacy Blitz timestamp retained for save compatibility
  heroLevels: Record<HeroId, number>;
  heroUltiLevels: Record<HeroId, number>;
  heroRarities: Record<HeroId, HeroRarity>; // #094 SR / SSR / MYTHIQUE
  heroAwakenings: Record<HeroId, number>; // #090 0..100 (SR hard-capped at 8 = 3★ Red!)
  heroSpecs: Record<HeroId, HeroSpecId | null>; // #095 2-branch spec unlocked at LV. 30
  heroSkins: Record<HeroId, ActiveSkinId>; // #093 equipped pixel-art skin
  unlockedSkins: ActiveSkinId[]; // #093 owned skins
  activeSquad: HeroId[]; // selected heroes (1..5 active)
  activeFamiliar: FamiliarId | null; // #099 equipped squad familiar spirit
  unlockedFamiliars: FamiliarId[]; // #099 owned familiars
  squadOrder: FormationOrder; // [back-left, back-right, mid, front-left, front-right]
  inventory: OwnedEquipment[];
  equipped: Record<HeroId, Record<EquipmentSlot, string | null>>;
  clearedStages: string[];
  stageStars: Record<string, 1 | 2 | 3>; // Best star rating per stage
  starterBonusV2?: boolean;
  battleSpeed: BattleSpeed;
  autoUlti: boolean;
  muted: boolean;
  musicVolume: number; // 0..1 — réglage musique ambiant
  sfxVolume: number; // 0..1 — réglage effets sonores
  graphicsQuality: GraphicsQuality; // #044 BAS / ÉLEVÉ / ULTRA
  pixelCrisp: boolean; // #045 Pixel Crisp toggle
  hubRealTimeTint: boolean; // #058 subtle real-time day/night Hub tint
  // AFK idle chest, chapter star chests & progression quests
  lastAfkClaimTs: number;
  lastFastAfkDay: string;
  claimedStarChests: string[];
  claimedQuests: string[];
  lifetimeWins: number;
  lifetimeResonances: number;
  lifetimeGearUpgrades: number;
  lifetimeAfkClaims: number;
  // Summon (gacha) system — new heroes start locked until summoned!
  unlockedHeroes: HeroId[];
  summonPity: number; // pulls since last SSR+ (pity at 30)
  summonPityUr: number; // pulls since last UR (pity at 50)
  totalSummons: number;
  lifetimeSummons: number;
}
