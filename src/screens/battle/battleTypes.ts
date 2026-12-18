import type {
  BattleSpeed,
  DialogueEntry,
  EnemyDefinition,
  EquipmentDefinition,
  EquipmentRarity,
  GraphicsQuality,
  HeroDefinition,
  HeroId,
  Realm,
  StatusEffectId,
} from '../../core/types';
import type { FormationLaneIndex } from './formationTactics';
import type { ActiveStatus } from './battleStatuses';

export type HeroAnimPhase =
  | 'enter'
  | 'idle'
  | 'windup'
  | 'dash'
  | 'strike'
  | 'retreat'
  | 'ulti'
  | 'victory';

export type EnemyAnimPhase =
  | 'enter'
  | 'idle'
  | 'windup'
  | 'dash'
  | 'strike'
  | 'retreat'
  | 'charge'
  | 'boss_slam'
  | 'stun'
  | 'dead';

export type PopupKind =
  | 'normal'
  | 'crit'
  | 'heal'
  | 'shield'
  | 'break'
  | 'blocked'
  | 'status'
  | 'skill'
  | 'ex'
  | 'enemy';

export interface Afterimage {
  x: number;
  y: number;
  jumpY: number;
  image: string;
  heightScale: number;
  anchorX: number;
  alpha: number;
}

export interface BattleHero {
  def: HeroDefinition;
  laneIndex: FormationLaneIndex; // five tactical slots (#016)
  weaponRarity: EquipmentRarity; // equipped weapon rarity for sprite halo (#034)
  rarity: import('../../core/types').HeroRarity; // #094
  awakening: number; // #090 (0..100)
  specId: import('../../core/types').HeroSpecId | null; // #095
  skinImage: string; // #093 active alternate pixel-art sprite
  skinFilter: string; // #093 optional chromatic prestige filter
  level: number;
  ultiLevel: number;
  atkInterval: number; // effective attack interval with equipment speed
  // #098 Advanced hero stats
  critDmgPct: number;
  lifestealPct: number;
  tenacityPct: number;
  energyGainPct: number;
  armorPenPct: number;
  // #089 Unique hero passive live runtime state
  passiveActive: boolean; // Séra Serment du Pont (+30% DEF)
  passiveStacks: number; // Vélian Soif d'Éclipse (0..5 × +6% speed)
  passiveStackTimer: number; // Vélian 4s timer
  passivePulseTimer: number; // Élya 10s team energy pulse
  counterCd: number; // Séra Paladine du Zénith solar counter CD (#095)
  baseX: number;
  baseY: number;
  x: number;
  y: number;
  jumpY: number; // negative = up in air (normalized screen height)
  recoilX: number; // negative = pushed back when hit
  tilt: number;
  scaleX: number;
  scaleY: number;
  hp: number;
  displayHp: number; // smooth trailing white/gold ghost bar
  maxHp: number;
  atk: number;
  defStat: number;
  critChance: number;
  shield: number;
  energy: number; // 0..200 (100 = ready, 200 = EX overcharge #007)
  atkTimer: number;
  attackCounter: number; // triggers secondary auto-skill every 4 attacks (#018)
  pendingSecondary: boolean;
  atkBuffTimer: number;
  atkBuffMult: number; // scaled by Élya's Ultimate rank
  hasteBuffMult: number; // scaled by Élya's Ultimate rank
  statuses: ActiveStatus[]; // active buffs/debuffs (#009)
  hitFlash: number;
  hitJitter: number;
  healFlash: number;
  alive: boolean;
  reviveTimer: number;
  animSeed: number;
  animPhase: HeroAnimPhase;
  phaseTimer: number;
  phaseDuration: number;
  startX: number;
  startY: number;
  destX: number;
  destY: number;
  targetUid: number | null;
  strikeHitDone: boolean;
  stepAccum: number;
  afterimages: Afterimage[];
}

export interface BattleEnemy {
  uid: number;
  def: EnemyDefinition;
  targetX: number;
  targetY: number;
  x: number;
  y: number;
  jumpY: number;
  recoilX: number; // positive = knocked right when hit
  tilt: number;
  scaleX: number;
  scaleY: number;
  hp: number;
  displayHp: number; // smooth trailing ghost bar
  maxHp: number;
  hpSegments: number; // #014 segmented bar count
  lastSegmentIdx: number;
  barBreakFlash: number;
  atk: number;
  atkTimer: number;
  state: EnemyAnimPhase;
  phaseTimer: number;
  phaseDuration: number;
  startX: number;
  startY: number;
  destX: number;
  destY: number;
  targetHeroId: HeroId | null;
  strikeHitDone: boolean;
  chargeProgress: number; // 0..1
  chargeDuration: number;
  stunTimer: number;
  bossCycle: number;
  statuses: ActiveStatus[]; // active debuffs (#009)
  hitFlash: number;
  hitJitter: number;
  deathAlpha: number;
  animSeed: number;
  stepAccum: number;
  afterimages: Afterimage[];
}

export interface BattleProjectile {
  fromHero: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetUid?: number;
  targetHeroId?: HeroId;
  damage: number;
  isCrit: boolean;
  isSecondary?: boolean;
  applyStatus?: { id: StatusEffectId; duration: number; power?: number };
  color: string;
  coreColor: string;
  life: number;
  radius: number;
  trail: Array<{ x: number; y: number }>;
  sourceCombatStyle?: import('./formationTactics').EnemyCombatStyle;
  sourceHeroId?: HeroId;
  visual?: 'kael_arrow' | 'solenne_eclipse' | 'nael_ember' | 'thera_wave';
}

export interface BattleEffect {
  kind:
    | 'slash'
    | 'rift_cut'
    | 'dome'
    | 'pillar'
    | 'ring'
    | 'ground_ring'
    | 'cracks'
    | 'astrolabe'
    | 'aurora'
    | 'heal_wave'
    | 'boss_burst'
    | 'light_arrow'
    | 'eclipse'
    // E7 cinematic signatures
    | 'nova'
    | 'vortex'
    | 'tide'
    | 'prism_beam'
    | 'thorn_rose'
    | 'lightning'
    | 'clone_slash'
    | 'berserk_swipe'
    | 'phoenix_wing';
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  angle?: number;
  radius: number;
  color: string;
  secondary: string;
  timer: number;
  duration: number;
}

export interface BattleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
  kind: 'mote' | 'spark' | 'petal' | 'shard' | 'dust' | 'feather';
}

export interface FloatingPopup {
  x: number;
  y: number;
  vx: number;
  vy: number;
  text: string;
  subLabel?: string;
  color: string;
  topColor?: string;
  bottomColor?: string;
  kind?: PopupKind; // #004 stylized type rendering
  size: number;
  life: number;
  maxLife: number;
  bold?: boolean;
  isCrit?: boolean;
}

export interface UltiCutInSnapshot {
  heroId: HeroId;
  heroName: string;
  ultiName: string;
  ultiTag: string;
  ultiLevel: number;
  isEx: boolean; // #007 overcharged 200% EX version
  realm: Realm;
  accent: string;
  image: string;
  hasFullCutIn: boolean;
  cutInPosition: string;
}

export interface HeroBattleStat {
  id: HeroId;
  name: string;
  accent: string;
  realm: Realm;
  image: string;
  skinFilter: string;
  objectPosition: string;
  damage: number;
  healing: number;
  taken: number;
  crits: number;
  ultis: number;
  isMvp: boolean;
}

export interface BattleResonanceHud {
  chainIds: HeroId[];
  timer: number;
  maxTimer: number;
  banner: {
    tier: 2 | 3;
    title: string;
    subtitle: string;
    key: number;
  } | null;
}

export interface BattleResult {
  victory: boolean;
  goldEarned: number;
  shardsEarned: number;
  wasFirstClear: boolean;
  starsEarned: 1 | 2 | 3;
  bestStars: 1 | 2 | 3;
  elapsedSec: number;
  hadKo: boolean;
  maxCombo: number;
  resonancesTriggered: number;
  mvpHeroId: HeroId | null;
  heroStats: HeroBattleStat[];
  bonusBlitzKey: boolean;
  lootedGear: EquipmentDefinition | null;
  gearDrops: Array<{ def: EquipmentDefinition; isFirstClear: boolean }>;
  unlockedChapterName: string | null;
}

export interface BattleHudSnapshot {
  waveIndex: number;
  waveTotal: number;
  paused: boolean;
  speed: BattleSpeed; // #003 1 | 2 | 3
  autoUlti: boolean;
  muted: boolean;
  graphicsQuality: GraphicsQuality; // #044
  pixelCrisp: boolean; // #045
  weatherLabel: string; // #026
  weatherIcon: string;
  bossIntro: { name: string; title: string; accent: string; realm: Realm } | null; // #039
  resonance: BattleResonanceHud;
  elapsedSec: number;
  focusedEnemyName: string | null; // #011
  combo: {
    count: number;
    pctBonus: number;
    tier: 0 | 1 | 2 | 3;
    pulse: number; // increments per hit to re-trigger bounce
  };
  boss: {
    name: string;
    title: string;
    isElite: boolean;
    hp: number;
    maxHp: number;
    segments: number; // #014 (e.g. 2, 3, 5)
    barBreakFlash: number;
    charging: boolean;
    chargeProgress: number;
    chargeSkillName: string;
    stunned: boolean;
    statuses: Array<{ id: StatusEffectId; short: string; color: string; bg: string; timer: number }>;
  } | null;
  heroes: Array<{
    id: HeroId;
    name: string;
    laneCode: 'ARR' | 'MIL' | 'AVT';
    laneIndex: FormationLaneIndex;
    hotkey: string;
    ultiName: string;
    secondaryName: string;
    secondaryCount: number; // 0..3 (#018)
    accent: string;
    realm: Realm;
    image: string;
    skinFilter: string;
    objectPosition: string;
    level: number;
    hp: number;
    maxHp: number;
    shield: number;
    energy: number; // 0..200 (#007)
    ready: boolean;
    overcharged: boolean; // >= 200 (#007)
    alive: boolean;
    reviveTimer: number;
    atkBuffed: boolean;
  }>;
  dialogue: {
    entry: DialogueEntry;
    index: number;
    total: number;
  } | null;
  cutIn: UltiCutInSnapshot | null;
  result: BattleResult | null;
}
