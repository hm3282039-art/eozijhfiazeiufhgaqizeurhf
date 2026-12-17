import type {
  ChapterDefinition,
  DialogueEntry,
  EquipmentDefinition,
  HeroId,
  Realm,
  StageDefinition,
} from '../../core/types';
import { HEROES } from '../../data/heroesData';
import { ENEMY_MAP } from '../../data/enemiesData';

import { computeUltiMetrics } from '../../data/ultiScaling';
import { FAMILIAR_MAP, type FamiliarDef } from '../../data/heroProgressionData';
import { GRAPHICS_PROFILES } from '../../core/graphicsPrefs';
import { playerStore } from '../../core/store';
import { getEnemyAtkBalanceMultiplier, getEnemyHpBalanceMultiplier } from '../../data/battleBalance';
import { FEATURE_FLAGS } from '../../core/featureFlags';
import { sfx } from '../../core/sfx';
import type {
  BattleEffect,
  BattleEnemy,
  BattleHero,
  BattleHudSnapshot,
  BattleParticle,
  BattleProjectile,
  BattleResult,
  FloatingPopup,
  HeroBattleStat,
  PopupKind,
  UltiCutInSnapshot,
} from './battleTypes';
import {
  FORMATION_SLOTS,
  SECONDARY_SKILLS,
  STATUS_META,
  applyOrRefreshStatus,
  computeBossSegments,
  getComboEnergyBonus,
  hasStatus,
} from './battleStatuses';
import { battleImages, renderBattleCanvas, resolveHeroPose } from './battleVfx';
import {
  getIncomingDamageMultiplier,
  getLaneTactic,
  pickTacticalTarget,
  type EnemyCombatStyle,
} from './formationTactics';
import type { GroundDecal, LootChestDrop, PixelDeathShard } from './battleVfxExtras';
import { BattleWeatherSystem } from './battleWeather';

const MAX_ENERGY = 200; // #007 overcharge ceiling (100 = normal Ulti, 200 = EX)
const COMBO_DECAY_SEC = 3.6;

interface PendingSlash {
  delay: number;
  damage: number;
  index: number;
  total: number;
  isEx: boolean;
}

interface PendingDelayedHit {
  delay: number;
  heroId: HeroId;
  targetUid: number;
  damage: number;
  isCrit: boolean;
  tint: string;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
}

function easeInOutQuad(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

export class BattleEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly chapter: ChapterDefinition;
  private readonly stage: StageDefinition;
  private readonly onHud: (snap: BattleHudSnapshot) => void;

  private rafId = 0;
  private lastTs = 0;
  private time = 0;
  private hudAccum = 0;
  private hitStopTimer = 0;
  private viewW = 1280;
  private viewH = 720;
  private dpr = 1;

  private waveIndex = 0;
  private nextUid = 1;
  private waveClearDelay = 0;
  private finished = false;
  private result: BattleResult | null = null;

  private heroes: BattleHero[] = [];
  private enemies: BattleEnemy[] = [];
  private projectiles: BattleProjectile[] = [];
  private effects: BattleEffect[] = [];
  private particles: BattleParticle[] = [];
  private popups: FloatingPopup[] = [];
  private pendingSlashes: PendingSlash[] = [];
  private pendingHits: PendingDelayedHit[] = [];

  // Visual juice & combat trackers
  private shakeTimer = 0;
  private shakeAmp = 0;
  private cameraZoom = 1;
  private skyDarken = 0;
  private screenFlash = 0;
  private screenFlashColor = '#ffffff';

  // #005 Combo counter
  private comboCount = 0;
  private comboTimer = 0;
  private comboPulse = 0;
  private maxCombo = 0;

  // #011 Tactical 1-click enemy focus target
  private focusedEnemyUid: number | null = null;

  // #012 Boss KO Slow-Mo finisher
  private impactFrameTimer = 0;
  private koSlowMoTimer = 0;
  private koSlowMoDuration = 1.15;
  private koFocusX = 0.76;
  private koFocusY = 0.62;

  // HD-2D VFX extras (#026 #027 #032 #033 #036 #039 #040 #046)
  private readonly weather: BattleWeatherSystem;
  private decals: GroundDecal[] = [];
  private pixelShards: PixelDeathShard[] = [];
  private lootDrops: LootChestDrop[] = [];
  private cameraPanX = 0;
  private targetPanX = 0;
  private chromaticTimer = 0;
  private chromaticX = 0.5;
  private chromaticY = 0.55;
  private bwImpactTimer = 0;
  private bwImpactX = 0.65;
  private bwImpactY = 0.58;
  private bossIntro: { name: string; title: string; accent: string; realm: Realm } | null = null;
  private bossIntroTimer = 0;
  private readonly preRolledBonusDrop: EquipmentDefinition | null;
  private spawnedStageChests = false;

  // #099 Floating Squad Familiar runtime (casts spell every 15s)
  private readonly familiarDef: FamiliarDef | null;
  private familiarTimer = 9.0; // Starts partially charged so player enjoys first cast quickly (~6s), then every 15s!
  private familiarCastFlash = 0;

  // Star rating trackers (#025 Blitz unlock)
  private combatElapsedSec = 0;
  private hadAnyKo = false;
  private readonly skipDialogueAuto: boolean;

  // Pause toggle (P key or topbar button)
  private paused = false;

  // Per-hero MVP combat stats tracker
  private readonly heroStatsMap: Record<
    HeroId,
    { damage: number; healing: number; taken: number; crits: number; ultis: number }
  > = {
    sera: { damage: 0, healing: 0, taken: 0, crits: 0, ultis: 0 },
    velian: { damage: 0, healing: 0, taken: 0, crits: 0, ultis: 0 },
    elya: { damage: 0, healing: 0, taken: 0, crits: 0, ultis: 0 },
    kael: { damage: 0, healing: 0, taken: 0, crits: 0, ultis: 0 },
    solenne: { damage: 0, healing: 0, taken: 0, crits: 0, ultis: 0 },
    nael: { damage: 0, healing: 0, taken: 0, crits: 0, ultis: 0 },
    thera: { damage: 0, healing: 0, taken: 0, crits: 0, ultis: 0 },
    lyra: { damage: 0, healing: 0, taken: 0, crits: 0, ultis: 0 },
    kaizer: { damage: 0, healing: 0, taken: 0, crits: 0, ultis: 0 },
    novaria: { damage: 0, healing: 0, taken: 0, crits: 0, ultis: 0 },
    nolan: { damage: 0, healing: 0, taken: 0, crits: 0, ultis: 0 },
    sinbad: { damage: 0, healing: 0, taken: 0, crits: 0, ultis: 0 },
    guts: { damage: 0, healing: 0, taken: 0, crits: 0, ultis: 0 },
  };

  // Split-Sun Team Resonance (chain 2 or 3 distinct Ultimates!)
  private resonanceChain: HeroId[] = [];
  private resonanceTimer = 0;
  private resonanceMaxTimer = 5.0;
  private resonanceBanner: { tier: 2 | 3; title: string; subtitle: string; key: number } | null =
    null;
  private resonanceBannerTimer = 0;
  private resonanceBannerSeq = 0;
  private resonancesTriggered = 0;

  // Ulti Cut-In hit-stop
  private cutIn: UltiCutInSnapshot | null = null;
  private cutInTimer = 0;
  private pendingUltiId: HeroId | null = null;
  private pendingUltiIsEx = false;

  // Optional Boss dialogue
  private dialogueQueue: DialogueEntry[] = [];
  private dialogueIdx = 0;
  private showedBossDialogue = false;

  private readonly onResizeBound: () => void;

  constructor(
    canvas: HTMLCanvasElement,
    chapter: ChapterDefinition,
    stage: StageDefinition,
    onHud: (snap: BattleHudSnapshot) => void,
    skipDialogueAuto = false,
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D context unavailable');
    this.ctx = ctx;
    this.chapter = chapter;
    this.stage = stage;
    this.onHud = onHud;
    this.skipDialogueAuto = skipDialogueAuto;
    this.onResizeBound = () => this.resize();
    this.weather = new BattleWeatherSystem(chapter.number, stage.number, chapter.realm);
    this.preRolledBonusDrop = null; // équipement désactivé
    const activeFamId = FEATURE_FLAGS.familiars ? playerStore.getActiveFamiliar() : null;
    this.familiarDef = null; // familiers désactivés

    // Preload ALL idle, attack, ulti, victory, ko, hurt, cut-in, equipped skin (#093) & familiar (#099) sprites
    const srcs: string[] = [chapter.arenaImage];
    for (const h of HEROES) {
      srcs.push(h.image, h.attackImage, h.cutInImage, playerStore.getHeroDisplayImage(h.id));
      if (h.ultiImage) srcs.push(h.ultiImage);
      if (h.victoryImage) srcs.push(h.victoryImage);
      if (h.koImage) srcs.push(h.koImage);
      if (h.hurtImage) srcs.push(h.hurtImage);
    }
    for (const w of stage.waves) {
      for (const e of w.enemies) {
        const def = ENEMY_MAP[e.id];
        srcs.push(def.image, def.attackImage);
      }
    }
    battleImages.preload(srcs);

    this.initSquad();
    this.spawnWave(0);
  }

  private get dustColor(): string {
    return this.chapter.realm === 'light' ? '#e8d8b8' : '#7b6fa8';
  }

  private initSquad(): void {
    // Apply player's swappable Back / Mid / Front formation (#016) & active deployed squad (#091)
    const order = playerStore.getSquadOrder();
    const activeSet = new Set(playerStore.getActiveSquad());
    const deployedHeroes = HEROES.filter((def) => activeSet.has(def.id));
    this.heroes = deployedHeroes.map((def, idx) => {
      const stats = playerStore.getHeroStats(def.id);
      const laneIdx = Math.max(0, Math.min(4, order.indexOf(def.id))) as 0 | 1 | 2 | 3 | 4;
      const lane = FORMATION_SLOTS[laneIdx];
      const spawnX = -0.14 - (2 - laneIdx) * 0.08;
      return {
        def,
        laneIndex: laneIdx,
        weaponRarity: playerStore.getHeroWeaponRarity(def.id), // #034
        rarity: stats.rarity, // #094
        awakening: stats.awakening, // #090
        specId: stats.specId, // #095
        skinImage: playerStore.getHeroDisplayImage(def.id), // #093
        skinFilter: playerStore.getHeroDisplayFilter(def.id), // #093
        level: stats.level,
        ultiLevel: stats.ultiLevel,
        atkInterval: stats.atkInterval,
        critDmgPct: stats.critDmgPct, // #098
        lifestealPct: stats.lifestealPct, // #098
        tenacityPct: stats.tenacityPct, // #098
        energyGainPct: stats.energyGainPct, // #098
        armorPenPct: stats.armorPenPct, // #098
        passiveActive: false, // #089 Séra
        passiveStacks: 0, // #089 Vélian
        passiveStackTimer: 0,
        passivePulseTimer: 0, // #089 Élya
        counterCd: 0, // #095 Séra Paladine du Zénith
        baseX: lane.x,
        baseY: lane.y,
        x: spawnX,
        y: lane.y,
        jumpY: 0,
        recoilX: 0,
        tilt: 0.09,
        scaleX: 1,
        scaleY: 1,
        hp: stats.hp,
        displayHp: stats.hp,
        maxHp: stats.hp,
        atk: Math.round(stats.atk * getLaneTactic(laneIdx).atkMult),
        defStat: stats.def,
        critChance: stats.critPct / 100,
        shield: 0,
        energy: idx === 1 ? 82 : idx === 0 ? 76 : 64,
        atkTimer: 0.35 + idx * 0.34,
        attackCounter: 0,
        pendingSecondary: false,
        atkBuffTimer: 0,
        atkBuffMult: 1.4,
        hasteBuffMult: 1.32,
        statuses: [],
        hitFlash: 0,
        hitJitter: 0,
        healFlash: 0,
        alive: true,
        reviveTimer: 0,
        animSeed: idx * 1.85,
        animPhase: 'enter',
        phaseTimer: 0,
        phaseDuration: 0.62 + idx * 0.09,
        startX: spawnX,
        startY: lane.y,
        destX: lane.x,
        destY: lane.y,
        targetUid: null,
        strikeHitDone: false,
        stepAccum: 0,
        afterimages: [],
      };
    });
  }

  private spawnWave(idx: number): void {
    this.waveIndex = idx;
    this.focusedEnemyUid = null;
    const wave = this.stage.waves[idx];
    // Pick the toughest unit in an Elite wave for the segmented Elite HUD bar (#014)
    let eliteLeaderIdx = -1;
    if (this.stage.isElite && !wave.isBoss) {
      let bestHp = -1;
      wave.enemies.forEach((sp, i) => {
        const score = ENEMY_MAP[sp.id].baseHp * (sp.hpMult ?? 1);
        if (score > bestHp) {
          bestHp = score;
          eliteLeaderIdx = i;
        }
      });
    }

    this.enemies = wave.enemies.map((sp, i) => {
      const def = ENEMY_MAP[sp.id];
      const hpBalance = getEnemyHpBalanceMultiplier(this.chapter.number);
      const atkBalance = getEnemyAtkBalanceMultiplier(this.chapter.number);
      const hp = Math.round(def.baseHp * (sp.hpMult ?? 1) * hpBalance);
      const atk = Math.round(def.baseAtk * (sp.atkMult ?? 1) * atkBalance);
      // #039 Bosses drop dramatically from the sky directly onto their position!
      const startX = def.isBoss ? sp.x : 1.18 + i * 0.11;
      const startJumpY = def.isBoss ? -0.92 : 0;
      const segs = computeBossSegments(this.chapter.number, def.isBoss, i === eliteLeaderIdx);
      if (def.isBoss && !this.skipDialogueAuto) {
        this.bossIntro = {
          name: def.name,
          title: def.title ?? 'Gardien de l’Arène',
          accent: def.accent,
          realm: def.realm,
        };
        this.bossIntroTimer = 2.4;
      }
      return {
        uid: this.nextUid++,
        def,
        targetX: sp.x,
        targetY: sp.y,
        x: startX,
        y: sp.y,
        jumpY: startJumpY,
        recoilX: 0,
        tilt: 0,
        scaleX: def.isBoss ? 0.92 : 1,
        scaleY: def.isBoss ? 1.12 : 1,
        hp,
        displayHp: hp,
        maxHp: hp,
        hpSegments: segs,
        lastSegmentIdx: segs - 1,
        barBreakFlash: 0,
        atk,
        atkTimer: 0.85 + i * 0.42,
        state: 'enter',
        phaseTimer: 0,
        phaseDuration: def.isBoss ? 0.86 : 0.62 + i * 0.09,
        startX,
        startY: sp.y,
        destX: sp.x,
        destY: sp.y,
        targetHeroId: null,
        strikeHitDone: false,
        chargeProgress: 0,
        chargeDuration: def.chargeDuration ?? 3.0,
        stunTimer: 0,
        bossCycle: 0,
        statuses: [],
        hitFlash: 0,
        hitJitter: 0,
        deathAlpha: 1,
        animSeed: i * 1.9 + 0.6,
        stepAccum: 0,
        afterimages: [],
      };
    });

    if (wave.isBoss) {
      sfx.playBossWarn();
      this.addShake(0.38, 9);
      if (this.stage.introDialogue && !this.showedBossDialogue && !this.skipDialogueAuto) {
        this.showedBossDialogue = true;
        this.dialogueQueue = this.stage.introDialogue;
        this.dialogueIdx = 0;
      }
    }
    this.emitHud();
  }

  public start(): void {
    this.resize();
    window.addEventListener('resize', this.onResizeBound, { passive: true });
    this.lastTs = performance.now();
    const loop = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0, (now - this.lastTs) / 1000));
      this.lastTs = now;
      this.update(rawDt);
      this.render();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
    this.emitHud();
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResizeBound);
  }

  public advanceDialogue(): void {
    if (this.dialogueQueue.length === 0) return;
    sfx.playClick();
    this.dialogueIdx++;
    if (this.dialogueIdx >= this.dialogueQueue.length) {
      this.dialogueQueue = [];
      this.dialogueIdx = 0;
    }
    this.emitHud();
  }

  public skipDialogue(): void {
    if (this.dialogueQueue.length === 0) return;
    sfx.playClick();
    this.dialogueQueue = [];
    this.dialogueIdx = 0;
    this.emitHud();
  }

  /** Hit-tests living enemies on the arena canvas for 1-click tactical focus (#011). */
  public hitTestEnemy(clientX: number, clientY: number): BattleEnemy | null {
    if (this.finished || this.dialogueQueue.length > 0) return null;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    const scale = Math.max(0.5, Math.min(1.22, Math.min(this.viewW / 1280, this.viewH / 720)));

    let picked: BattleEnemy | null = null;
    let bestDist = Infinity;
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      const drawH = e.def.spriteHeight * scale;
      const halfW = (e.def.isBoss ? 115 : 58) * scale;
      const gx = e.x * this.viewW;
      const gy = (e.y + e.jumpY) * this.viewH;
      if (mx >= gx - halfW && mx <= gx + halfW && my >= gy - drawH * 1.05 && my <= gy + 20 * scale) {
        const d = Math.hypot(mx - gx, my - (gy - drawH * 0.5));
        if (d < bestDist) {
          bestDist = d;
          picked = e;
        }
      }
    }
    return picked;
  }

  public handleCanvasClick(clientX: number, clientY: number): boolean {
    const hit = this.hitTestEnemy(clientX, clientY);
    if (!hit) return false;
    sfx.unlock();
    if (this.focusedEnemyUid === hit.uid) {
      this.focusedEnemyUid = null;
      sfx.playClick();
    } else {
      this.focusedEnemyUid = hit.uid;
      sfx.playFocus();
      this.effects.push({
        kind: 'ground_ring',
        x: hit.x,
        y: hit.y,
        radius: hit.def.isBoss ? 220 : 120,
        color: '#ffe878',
        secondary: '#ffffff',
        timer: 0,
        duration: 0.34,
      });
    }
    this.emitHud();
    return true;
  }

  private gainEnergy(h: BattleHero, baseAmount: number): void {
    if (!h.alive || baseAmount <= 0) return;
    const bonus = getComboEnergyBonus(this.comboCount).mult;
    const energyStatMult = Math.max(0.5, h.energyGainPct / 100); // #098 Gain d'énergie %
    h.energy = Math.min(MAX_ENERGY, h.energy + baseAmount * bonus * energyStatMult);
  }

  private registerComboHit(): void {
    this.comboCount += 1;
    this.comboTimer = COMBO_DECAY_SEC;
    this.comboPulse += 1;
    if (this.comboCount > this.maxCombo) this.maxCombo = this.comboCount;
  }

  public togglePause(): boolean {
    if (this.finished) return false;
    this.paused = !this.paused;
    this.emitHud();
    return this.paused;
  }

  public setPaused(next: boolean): void {
    if (this.finished || this.paused === next) return;
    this.paused = next;
    this.emitHud();
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public triggerFirstReadyUlti(): boolean {
    for (const h of this.heroes) {
      if (h.alive && h.energy >= 100) {
        if (this.triggerUlti(h.def.id)) return true;
      }
    }
    return false;
  }

  public triggerUlti(id: HeroId): boolean {
    if (this.finished || this.paused || this.cutIn || this.dialogueQueue.length > 0) return false;
    const hero = this.heroes.find((h) => h.def.id === id);
    if (!hero || !hero.alive || hero.energy < 100) return false;

    const livingEnemies = this.enemies.filter((e) => e.state !== 'dead');
    if (id === 'velian' && livingEnemies.length === 0) return false;

    const isEx = hero.energy >= MAX_ENERGY; // #007 Overcharged 200% EX Ultimate!
    sfx.unlock();
    if (isEx) sfx.playOverchargeEx();
    else sfx.playUltiCutIn(hero.def.realm);

    // Spend 200 for EX, or 100 while preserving overflow charge between 100..199!
    hero.energy = isEx ? 0 : Math.max(0, hero.energy - 100);

    this.cutIn = {
      heroId: hero.def.id,
      heroName: hero.def.name,
      ultiName: isEx ? `${hero.def.ultiName} EX` : hero.def.ultiName,
      ultiTag: isEx ? `✦ SURCHARGE 200% · +45% PUISSANCE` : hero.def.ultiTag,
      ultiLevel: hero.ultiLevel,
      isEx,
      realm: hero.def.realm,
      accent: hero.def.accent,
      image: hero.def.cutInImage,
      hasFullCutIn: hero.def.hasFullCutIn,
      cutInPosition: hero.def.cutInPosition,
    };
    // CINEMATIC Epic Seven duration 2.4s (EX 2.8s)
    this.cutInTimer = isEx ? 2.85 : 2.35;
    this.pendingUltiId = id;
    this.pendingUltiIsEx = isEx;
    this.skyDarken = isEx ? 0.96 : 0.88;
    this.cameraZoom = isEx ? 1.14 : 1.09;
    this.emitHud();
    return true;
  }

  private executeUlti(id: HeroId, isEx = false): void {
    const hero = this.heroes.find((h) => h.def.id === id);
    if (!hero) return;
    this.heroStatsMap[id].ultis += 1;
    const aliveEnemies = this.enemies.filter((e) => e.state !== 'dead');
    const atkMult = hero.atkBuffTimer > 0 ? hero.atkBuffMult : 1;
    const um = computeUltiMetrics(id, hero.ultiLevel);
    const exMult = isEx ? 1.45 : 1;

    hero.animPhase = 'ulti';
    hero.phaseTimer = 0;
    hero.startX = hero.x;
    hero.startY = hero.y;
    hero.strikeHitDone = true;

    if (isEx) {
      this.spawnPopup(
        hero.x,
        hero.y - 0.36,
        'SURCHARGE EX !',
        '#ffe88a',
        22,
        true,
        true,
        '✦ 200%',
        'ex',
      );
    }

    if (id === 'sera') {
      // ÉGIDE DU ZÉNITH — ARCHANGE : le seul dôme doré plein écran, ailes qui s'ouvrent, piliers qui percent le ciel
      hero.phaseDuration = isEx ? 2.85 : 2.35;
      hero.x = hero.baseX + 0.06;
      hero.y = hero.baseY;
      hero.jumpY = -0.06;
      this.pushHeroAfterimage(hero, 0.88);
      this.spawnDust(hero.x, hero.y, isEx ? 28 : 18);
      sfx.playUltiShield();
      if (isEx) sfx.playUltiCutIn('light');
      this.addShake(isEx ? 0.82 : 0.58, isEx ? 28 : 22);
      this.cameraZoom = isEx ? 1.28 : 1.18;
      this.targetPanX = 0.08;
      this.skyDarken = isEx ? 0.22 : 0.12;
      this.hitStopTimer = isEx ? 0.14 : 0.10;
      this.screenFlash = isEx ? 1.05 : 0.82;
      this.screenFlashColor = isEx ? '#fffbe6' : '#ffefb3';
      this.triggerChromatic(hero.x + 0.08, hero.y - 0.22, isEx ? 0.28 : 0.18);
      if (isEx) this.triggerBwImpact(hero.x + 0.10, hero.y - 0.22, 0.06);
      this.pushDecal(isEx ? 'scorch_ex' : 'holy_ring', hero.x + 0.04, hero.y, isEx ? 260 : 210, 7.2);
      this.weather.applyWindImpulse(hero.x, hero.y, 1.1, 0.55);
      // Astrolabe sacré géant sous Séra
      this.effects.push({
        kind: 'astrolabe',
        x: hero.x + 0.02,
        y: hero.y,
        radius: isEx ? 480 : 380,
        color: '#ffdf6b',
        secondary: '#fff9de',
        timer: 0,
        duration: 1.45,
      });
      // Double anneau doré qui pulse
      this.effects.push({
        kind: 'ground_ring',
        x: hero.x + 0.02,
        y: hero.y,
        radius: isEx ? 680 : 560,
        color: '#ffd86b',
        secondary: '#ffffff',
        timer: 0,
        duration: 0.85,
      });
      this.effects.push({
        kind: 'ground_ring',
        x: hero.x + 0.02,
        y: hero.y,
        radius: isEx ? 520 : 420,
        color: '#fff4b3',
        secondary: '#ffd86b',
        timer: 0.12,
        duration: 0.72,
      });
      // Fissures sacrées dorées
      this.effects.push({
        kind: 'cracks',
        x: hero.x + 0.03,
        y: hero.y,
        radius: isEx ? 260 : 200,
        color: '#ffdf78',
        secondary: '#ffffff',
        timer: 0,
        duration: 1.1,
      });
      // Aurore d'ailes d'archange derrière Séra
      this.effects.push({
        kind: 'aurora',
        x: hero.x + 0.04,
        y: hero.y - 0.18,
        radius: isEx ? 360 : 280,
        color: '#ffd86b',
        secondary: '#fffbe6',
        timer: 0,
        duration: 1.35,
      });

      const specShieldMult = hero.specId === 'sera_bastion' ? 1.35 : 1; // #095 Rempart Sacré
      const shieldAmt = Math.round(hero.maxHp * um.shieldPct * exMult * specShieldMult);
      for (const ally of this.heroes) {
        if (!ally.alive) continue;
        ally.shield = Math.min(Math.round(ally.maxHp * 1.4), ally.shield + shieldAmt);
        this.spawnPopup(
          ally.x,
          ally.y - 0.28,
          `+${shieldAmt}`,
          '#8be4ff',
          isEx ? 22 : 20,
          true,
          false,
          isEx ? 'BOUCLIER EX' : 'BOUCLIER',
          'shield',
        );
        this.effects.push({
          kind: 'pillar',
          x: ally.x,
          y: ally.y,
          radius: isEx ? 62 : 48,
          color: '#ffe68a',
          secondary: '#ffffff',
          timer: 0,
          duration: 0.68,
        });
      }

      this.effects.push({ kind: 'nova', x: 0.50, y: 0.32, radius: isEx ? 620 : 520, color: '#ffd86b', secondary: '#fffbe6', timer: 0.55, duration: 1.15 });
      this.effects.push({
        kind: 'dome',
        x: hero.x + 0.02,
        y: hero.y - 0.14,
        radius: isEx ? 720 : 620,
        color: '#ffd86b',
        secondary: isEx ? '#fffbe6' : '#ffefb3',
        timer: 0,
        duration: 1.05,
      });
      // Piliers de lumière sur chaque impact ennemi (unique Séra)
      for (const e of aliveEnemies) {
        this.effects.push({
          kind: 'pillar',
          x: e.x,
          y: e.y - 0.18,
          radius: isEx ? 48 : 36,
          color: '#ffe8a6',
          secondary: '#ffffff',
          timer: 0.22,
          duration: 0.65,
        });
      }

      const dmg = Math.round(hero.atk * atkMult * um.solarDmgMult * exMult);
      const burnTick = Math.max(12, Math.round(hero.atk * (isEx ? 0.42 : 0.28)));
      for (const e of aliveEnemies) {
        const wasCharging = e.state === 'charge';
        this.damageEnemy(e, dmg, true, isEx ? '#fff2b0' : '#ffe68a', false, isEx ? 'ex' : 'crit', true, 'sera');
        if (e.state !== 'dead') {
          e.state = 'stun';
          const stunDur = (e.def.isBoss ? um.stunBoss : um.stunNormal) + (isEx ? 0.7 : 0);
          e.stunTimer = stunDur;
          e.chargeProgress = 0;
          e.x = e.targetX;
          e.y = e.targetY;
          e.jumpY = 0;
          applyOrRefreshStatus(e.statuses, 'stun', stunDur);
          applyOrRefreshStatus(e.statuses, 'burn', isEx ? 6.5 : 4.5, burnTick);
          if (isEx) applyOrRefreshStatus(e.statuses, 'blind', 4.5);
          if (wasCharging) {
            sfx.playInterrupt();
            this.spawnPopup(
              e.x,
              e.y - 0.44,
              'RUPTURE !',
              '#df9eff',
              32,
              true,
              true,
              'INTERROMPU',
              'break',
            );
          } else {
            this.spawnPopup(
              e.x,
              e.y - (e.def.isBoss ? 0.41 : 0.28),
              'ÉTOURDI',
              '#ffe47a',
              19,
              true,
              false,
              undefined,
              'status',
            );
          }
        }
      }
      this.burstParticles(hero.x + 0.03, hero.y - 0.14, '#ffe48a', isEx ? 48 : 36, 'spark');
      this.burstParticles(hero.x + 0.01, hero.y - 0.18, isEx ? '#98f0ff' : '#ffefb8', isEx ? 26 : 18, 'feather');
    } else if (id === 'velian') {
      // FAILLE ASTRALE — LE SEUL à faire des slashs noirs dimensionnels plein écran
      const totalCuts = isEx ? 9 : 7;
      hero.phaseDuration = isEx ? 2.90 : 2.45;
      this.skyDarken = isEx ? 0.96 : 0.92;
      this.cameraZoom = isEx ? 1.42 : 1.32;
      this.targetPanX = -0.10;
      this.screenFlash = isEx ? 0.85 : 0.55;
      this.screenFlashColor = '#0a0018';
      this.addShake(isEx ? 0.95 : 0.72, isEx ? 36 : 24);
      this.hitStopTimer = isEx ? 0.12 : 0.08;
      this.triggerChromatic(hero.x, hero.y - 0.14, isEx ? 0.38 : 0.24);
      if (isEx) this.triggerBwImpact(hero.x, hero.y - 0.14, 0.08);
      hero.x = hero.baseX;
      hero.jumpY = -0.04;
      this.pushHeroAfterimage(hero, 0.92);
      this.pushHeroAfterimage(hero, 0.78);
      this.effects.push({ kind: 'berserk_swipe', x: 0.50, y: 0.50, radius: isEx ? 980 : 820, color: '#1a002a', secondary: '#7a00ff', timer: 0.18, duration: 1.05 });
      this.effects.push({ kind: 'eclipse', x: 0.68, y: 0.52, radius: isEx ? 420 : 340, color: '#1a002a', secondary: '#7a00ff', timer: 0, duration: 1.25 });
      this.effects.push({ kind: 'ground_ring', x: 0.68, y: 0.82, radius: isEx ? 620 : 500, color: '#7a00ff', secondary: '#00d1ff', timer: 0.12, duration: 0.95 });
      const perHit = Math.round(hero.atk * atkMult * um.riftHitMult * (isEx ? 1.24 : 1));
      this.pendingSlashes = Array.from({ length: totalCuts }, (_, i) => ({
        delay: i * (isEx ? 0.078 : 0.088),
        damage: i === totalCuts - 1 ? Math.round(perHit * um.riftFinisherRatio) : perHit,
        index: i,
        total: totalCuts,
        isEx,
      }));
      this.pendingSlashes.forEach((s) => sfx.playUltiRiftSlash(s.delay));
    } else if (id === 'elya') {
      // AUBE FRACTURÉE — LA SEULE aurore boréale qui descend du ciel + pétales qui soignent une par une
      hero.phaseDuration = isEx ? 2.75 : 2.25;
      hero.jumpY = -0.08;
      this.pushHeroAfterimage(hero, 0.85);
      sfx.playUltiHeal();
      sfx.playUltiCutIn('rift');
      this.cameraZoom = isEx ? 1.18 : 1.08;
      this.targetPanX = -0.04;
      this.skyDarken = isEx ? 0.18 : 0.10;
      this.screenFlash = isEx ? 0.72 : 0.48;
      this.screenFlashColor = isEx ? '#e0fff6' : '#d2fff0';
      this.addShake(isEx ? 0.28 : 0.18, isEx ? 14 : 10);

      this.effects.push({
        kind: 'astrolabe',
        x: 0.23,
        y: 0.805,
        radius: isEx ? 430 : 360,
        color: '#82f2d0',
        secondary: isEx ? '#ff9cd0' : '#c8a8ff',
        timer: 0,
        duration: 1.3,
      });
      this.effects.push({
        kind: 'aurora',
        x: 0.24,
        y: 0.82,
        radius: isEx ? 310 : 260,
        color: '#7ef5d2',
        secondary: '#c4a8ff',
        timer: 0,
        duration: 1.15,
      });
      this.effects.push({
        kind: 'heal_wave',
        x: 0.23,
        y: 0.8,
        radius: isEx ? 450 : 390,
        color: '#82f2d0',
        secondary: '#ffeaa8',
        timer: 0,
        duration: 0.96,
      });

      const buffDur = um.buffDuration + (isEx ? 3.0 : 0);
      const atkBuff = 1 + (um.atkBuffMult - 1) * (isEx ? 1.35 : 1);
      const hasteBuff = 1 + (um.hasteMult - 1) * (isEx ? 1.3 : 1);

      for (const ally of this.heroes) {
        if (!ally.alive) {
          ally.alive = true;
          ally.reviveTimer = 0;
          ally.animPhase = 'idle';
          ally.hp = Math.round(ally.maxHp * Math.min(1, um.revivePct * exMult));
          ally.displayHp = ally.hp;
          this.spawnPopup(ally.x, ally.y - 0.28, 'RÉVEIL !', '#a8ffdf', 23, true, true, 'HARMONIE', 'heal');
        } else {
          const specHealMult = hero.specId === 'elya_oracle' ? 1.35 : 1; // #095 Oracle du Zénith
          const heal = Math.round(ally.maxHp * um.healPct * exMult * specHealMult);
          const before = ally.hp;
          ally.hp = Math.min(ally.maxHp, ally.hp + heal);
          this.heroStatsMap.elya.healing += Math.max(0, ally.hp - before) || Math.round(heal * 0.35);
          ally.displayHp = Math.max(ally.displayHp, ally.hp);
          this.spawnPopup(
            ally.x,
            ally.y - 0.25,
            `+${heal}`,
            '#6effc2',
            isEx ? 24 : 22,
            true,
            false,
            isEx ? 'SOIN EX' : 'SOIN',
            'heal',
          );
        }
        if (isEx) {
          const bonusShield = Math.round(ally.maxHp * 0.18);
          ally.shield = Math.min(Math.round(ally.maxHp * 1.4), ally.shield + bonusShield);
        }
        ally.atkBuffTimer = buffDur;
        ally.atkBuffMult = atkBuff;
        ally.hasteBuffMult = hasteBuff;
        applyOrRefreshStatus(ally.statuses, 'bless', buffDur);
        ally.healFlash = 0.65;
        this.spawnPopup(
          ally.x,
          ally.y - 0.34,
          `ATK +${Math.round((atkBuff - 1) * 100)}%`,
          '#ffe88a',
          16,
          true,
          false,
          undefined,
          'status',
        );
        this.burstParticles(ally.x, ally.y - 0.1, '#98ffe0', isEx ? 22 : 16, 'petal');
        this.burstParticles(ally.x, ally.y - 0.16, '#ffe999', 10, 'petal');
        this.burstParticles(ally.x, ally.y - 0.14, isEx ? '#ff9cd0' : '#d4b8ff', isEx ? 12 : 6, 'feather');
      }

      // EX Élya also inflicts Faille (DEF -25%) on all living enemies!
      if (isEx) {
        for (const e of aliveEnemies) {
          applyOrRefreshStatus(e.statuses, 'rift', 6.0);
        }
      }
    } else if (id === 'kael') {
      // KAEL — VENT DIVIN — SIGNATURE: vortex tornade aspirante seule au jeu : LE SEUL sniper qui bondit en arrière puis flèche ouragan transperçante
      hero.phaseDuration = isEx ? 2.80 : 2.35;
      hero.x = hero.baseX - 0.10;
      hero.jumpY = -0.05;
      this.pushHeroAfterimage(hero, 0.85);
      this.cameraZoom = isEx ? 1.38 : 1.28;
      this.targetPanX = -0.12;
      this.screenFlash = isEx ? 0.65 : 0.42;
      this.screenFlashColor = '#c8ffe8';
      this.addShake(isEx ? 0.55 : 0.35, isEx ? 22 : 16);
      this.hitStopTimer = isEx ? 0.10 : 0.06;
      this.skyDarken = isEx ? 0.28 : 0.14;
      sfx.playUltiRiftSlash(0);
      sfx.playUltiRiftSlash(0.12);
      if (isEx) sfx.playUltiRiftSlash(0.26);
      this.effects.push({ kind: 'vortex', x: 0.72, y: 0.56, radius: isEx ? 520 : 420, color: '#7df2c8', secondary: '#ffffff', timer: 0.08, duration: 1.55 });
      this.effects.push({
        kind: 'ground_ring',
        x: hero.x + 0.02,
        y: hero.y,
        radius: isEx ? 420 : 320,
        color: '#7df2c8',
        secondary: '#ffffff',
        timer: 0,
        duration: 1.15,
      });
      this.effects.push({
        kind: 'cracks',
        x: hero.x + 0.02,
        y: hero.y,
        radius: isEx ? 260 : 190,
        color: '#7df2c8',
        secondary: '#fff3b0',
        timer: 0,
        duration: 1.1,
      });
      // Aurore de vent (unique Kael) qui souffle vers l'ennemi
      this.effects.push({
        kind: 'aurora',
        x: 0.55,
        y: 0.78,
        radius: isEx ? 420 : 320,
        color: '#7df2c8',
        secondary: '#e8fff0',
        timer: 0,
        duration: 1.25,
      });
      this.pushDecal('slash_void', hero.x + 0.02, hero.y, isEx ? 210 : 160, 5.5);
      // Trajectoire ouragan: flèche principale ÉNORME
      this.effects.push({
        kind: 'light_arrow',
        x: hero.x + 0.10,
        y: hero.y - 0.18,
        x2: 0.98,
        y2: 0.50,
        radius: isEx ? 240 : 180,
        color: '#7df2c8',
        secondary: '#e8fff0',
        timer: 0,
        duration: 0.72,
      });
      // Seconde flèche boomerang en EX (retour)
      if (isEx) {
        this.effects.push({
          kind: 'light_arrow',
          x: 0.96,
          y: 0.52,
          x2: hero.x + 0.06,
          y2: hero.y - 0.18,
          radius: 160,
          color: '#fff3b0',
          secondary: '#7df2c8',
          timer: 0.34,
          duration: 0.62,
        });
      }
      // Anneaux d'impact vent sur chaque ennemi
      for (let i = 0; i < aliveEnemies.length; i++) {
        const e = aliveEnemies[i];
        this.effects.push({
          kind: 'ground_ring',
          x: e.x,
          y: e.y,
          radius: isEx ? 170 : 125,
          color: '#7df2c8',
          secondary: '#ffffff',
          timer: i * 0.05,
          duration: 0.58,
        });
        this.effects.push({
          kind: 'slash',
          x: e.x,
          y: e.y - 0.14,
          angle: 0.4 + i * 0.15,
          radius: isEx ? 90 : 65,
          color: '#a8ffe0',
          secondary: '#ffffff',
          timer: i * 0.04,
          duration: 0.35,
        });
      }
      // Dégâts: perce toute la ligne, critique garanti si déjà saignant
      const baseArrow = Math.round(hero.atk * atkMult * um.zenithArrowMult * exMult * 1.28);
      const bleedTick = Math.max(18, Math.round(hero.atk * um.zenithBleedPct * (isEx ? 1.55 : 1.18)));
      for (const e of aliveEnemies) {
        const hasBleed = hasStatus(e.statuses, 'bleed');
        const dmg = hasBleed ? Math.round(baseArrow * 1.35) : baseArrow; // +35% si déjà saignant
        const willCrit = hasBleed || Math.random() < hero.critChance + 0.18;
        this.damageEnemy(e, dmg, willCrit, hasBleed ? '#ffe88a' : '#9dffda', false, isEx ? 'ex' : willCrit ? 'crit' : 'normal', true, 'kael');
        if (e.state !== 'dead') {
          applyOrRefreshStatus(e.statuses, 'bleed', isEx ? 10 : 7, bleedTick);
          applyOrRefreshStatus(e.statuses, 'frost', isEx ? 4 : 2.5); // vent glacial ralentit
          if (hasBleed) {
            this.spawnPopup(e.x, e.y - 0.38, 'VENT DIVIN !', '#7df2c8', 18, true, true, 'CRIT GARANTI', 'crit');
          }
        }
      }
      // Boomerang EX: second hit
      if (isEx) {
        for (const e of [...aliveEnemies].reverse()) {
          setTimeout(() => {}, 0); // placeholder for timing
          const retDmg = Math.round(baseArrow * 0.75);
          // On applique en différé via pendingHits pour le boomerang
          this.pendingHits.push({
            delay: 0.38 + Math.random() * 0.08,
            heroId: 'kael',
            targetUid: e.uid,
            damage: retDmg,
            isCrit: true,
            tint: '#fff3b0',
          });
        }
      }
      this.burstParticles(hero.x + 0.06, hero.y - 0.14, '#7df2c8', isEx ? 28 : 18, 'spark');
      this.burstParticles(hero.x + 0.02, hero.y - 0.06, '#fff3b0', isEx ? 18 : 10, 'feather');
      this.burstParticles(0.72, 0.52, '#a8ffe0', isEx ? 20 : 12, 'petal');
      this.weather.applyWindImpulse(hero.x, hero.y, -0.85, 0.65);
    } else if (id === 'kaizer') {
      // KAIZER — GOD'S VOLLEY — SIGNATURE: rose d'épines bleue qui explose (seul thorn_rose) : LE SEUL tir de foot qui explose en rosace d'épines
      hero.phaseDuration = isEx ? 2.90 : 2.45;
      hero.x = hero.baseX + 0.10;
      hero.jumpY = -0.07;
      this.pushHeroAfterimage(hero, 0.82);
      this.cameraZoom = isEx ? 1.35 : 1.28;
      this.targetPanX = 0.12;
      this.skyDarken = isEx ? 0.18 : 0.10;
      this.screenFlash = isEx ? 0.98 : 0.75;
      this.screenFlashColor = '#ffd6ec';
      this.addShake(isEx ? 1.15 : 0.85, isEx ? 42 : 32);
      this.hitStopTimer = isEx ? 0.24 : 0.16;
      this.triggerChromatic(hero.x + 0.12, hero.y - 0.16, isEx ? 0.42 : 0.28);
      if (isEx) this.triggerBwImpact(hero.x + 0.14, hero.y - 0.16, 0.11);
      sfx.playUltiRiftSlash(0);
      sfx.playUltiRiftSlash(0.18);
      if (isEx) sfx.playUltiRiftSlash(0.32);
      // Pétales de rose bleue (unique Kaizer)
      this.effects.push({
        kind: 'heal_wave',
        x: hero.x + 0.04,
        y: hero.y - 0.08,
        radius: isEx ? 260 : 190,
        color: '#3a8cff',
        secondary: '#ffb7e5',
        timer: 0,
        duration: 0.85,
      });
      // Pilier Magnus rosace (unique)
      this.effects.push({
        kind: 'pillar',
        x: hero.x + 0.08,
        y: hero.y - 0.10,
        radius: isEx ? 92 : 68,
        color: '#3a8cff',
        secondary: '#ffb7e5',
        timer: 0,
        duration: 0.95,
      });
      this.effects.push({ kind: 'thorn_rose', x: 0.72, y: 0.62, radius: isEx ? 520 : 420, color: '#3a8cff', secondary: '#ffb7e5', timer: 0.12, duration: 1.35 });
      // Aura rosace au sol
      this.effects.push({
        kind: 'astrolabe',
        x: 0.72,
        y: 0.82,
        radius: isEx ? 380 : 300,
        color: '#3a8cff',
        secondary: '#ffb7e5',
        timer: 0,
        duration: 1.25,
      });
      // Ballon-rose dragon d'épines — ronces tranchantes (rift_cut thorn, pas light_arrow)
      const volleyCount = isEx ? 3 : 1;
      for (let v = 0; v < volleyCount; v++) {
        this.effects.push({
          kind: 'rift_cut',
          x: hero.x + 0.08,
          y: hero.y - 0.14 - v * 0.05,
          x2: 0.78 + v * 0.07,
          y2: 0.56 + (v - 1) * 0.09,
          radius: isEx ? 22 : 18,
          color: v === 0 ? '#3a8cff' : v === 1 ? '#8b6cff' : '#ffb7e5',
          secondary: '#ffffff',
          timer: v * 0.11,
          duration: 0.72,
        });
        // Seconde épine croisée
        this.effects.push({
          kind: 'slash',
          x: 0.72 + v * 0.04,
          y: 0.64 + v * 0.06,
          angle: 0.42 - v * 0.28,
          radius: isEx ? 160 - v * 20 : 120,
          color: v === 0 ? '#3a8cff' : '#ffb7e5',
          secondary: '#ffffff',
          timer: v * 0.11 + 0.06,
          duration: 0.44,
        });
      }
      // Rosace explosive au sol (rose des vents)
      this.effects.push({
        kind: 'cracks',
        x: 0.72,
        y: 0.82,
        radius: isEx ? 380 : 260,
        color: '#3a8cff',
        secondary: '#ffb7e5',
        timer: 0,
        duration: 1.12,
      });
      this.effects.push({
        kind: 'ground_ring',
        x: 0.72,
        y: 0.81,
        radius: isEx ? 820 : 640,
        color: '#3a8cff',
        secondary: '#ffffff',
        timer: 0,
        duration: 0.88,
      });
      // Double burst rosace
      for (let b = 0; b < (isEx ? 3 : 2); b++) {
        this.effects.push({
          kind: 'boss_burst',
          x: 0.74,
          y: 0.62,
          radius: isEx ? 580 - b * 120 : 440 - b * 110,
          color: b === 0 ? '#3a8cff' : b === 1 ? '#ffb7e5' : '#ffd86b',
          secondary: '#ffffff',
          timer: b * 0.11,
          duration: 0.66,
        });
      }
      this.pushDecal('scorch_ex', 0.72, 0.81, isEx ? 240 : 180, 7.2);
      const kDmg = Math.round(hero.atk * atkMult * um.kaiserImpactMult * exMult);
      const roseTick = Math.max(20, Math.round(hero.atk * 0.48 * (isEx ? 1.45 : 1)));
      for (const e of aliveEnemies) {
        const isLow = e.hp / e.maxHp < 0.5;
        const dmg = isLow ? Math.round(kDmg * 1.22) : kDmg; // execute
        this.damageEnemy(e, dmg, true, isLow ? '#ffb7e5' : '#6ab8ff', false, isEx ? 'ex' : 'crit', true, 'kaizer');
        if (e.state !== 'dead') {
          applyOrRefreshStatus(e.statuses, 'bleed', isEx ? 10 : 7, roseTick);
          applyOrRefreshStatus(e.statuses, 'rift', isEx ? 6 : 4.5); // Épines = anti-soin + DEF down
          if (isLow) this.spawnPopup(e.x, e.y - 0.42, 'ROSA MAGNUS !', '#3a8cff', 20, true, true, 'EXÉCUTION', 'ex');
        }
      }
      this.burstParticles(hero.x + 0.08, hero.y - 0.12, '#3a8cff', isEx ? 52 : 36, 'spark');
      this.burstParticles(hero.x + 0.08, hero.y - 0.12, '#ffb7e5', isEx ? 32 : 18, 'petal');
      this.burstParticles(0.76, 0.62, '#3a8cff', isEx ? 40 : 24, 'shard');
      this.burstParticles(0.76, 0.62, '#ffd86b', isEx ? 22 : 12, 'spark');
    } else if (id === 'nael') {
      // NAEL — RÉVEIL DU PHÉNIX — SIGNATURE: ailes de phénix géantes derrière lui (seul phoenix_wing) : LE SEUL 4 ACTES CINÉMATIQUE ULTRA LONG
      hero.phaseDuration = isEx ? 3.00 : 2.60;
      hero.jumpY = -0.10;
      this.pushHeroAfterimage(hero, 0.92);
      this.pushHeroAfterimage(hero, 0.75);
      this.cameraZoom = isEx ? 1.48 : 1.38;
      this.targetPanX = 0.10;
      this.skyDarken = isEx ? 0.72 : 0.58;
      this.screenFlash = isEx ? 1.10 : 0.88;
      this.screenFlashColor = '#ff7b2e';
      this.addShake(isEx ? 1.10 : 0.85, isEx ? 42 : 32);
      this.hitStopTimer = isEx ? 0.18 : 0.13;
      this.triggerChromatic(hero.x + 0.02, hero.y - 0.18, isEx ? 0.36 : 0.26);
      if (isEx) this.triggerBwImpact(hero.x + 0.04, hero.y - 0.18, 0.13);
      sfx.playUltiRiftSlash(0);
      sfx.playUltiRiftSlash(0.16);
      sfx.playUltiRiftSlash(0.32);
      if (isEx) sfx.playUltiRiftSlash(0.48);
      // ACTE 1 — Cercle runique igné sous Naél (sol qui s'embrase, épée plantée)
      this.effects.push({
        kind: 'cracks',
        x: hero.x + 0.04,
        y: hero.y + 0.04,
        radius: isEx ? 280 : 220,
        color: '#ff3b18',
        secondary: '#ff9a52',
        timer: 0,
        duration: 1.14,
      });
      this.effects.push({
        kind: 'ground_ring',
        x: hero.x + 0.04,
        y: hero.y,
        radius: isEx ? 520 : 420,
        color: '#ff6a2e',
        secondary: '#ffe8a0',
        timer: 0,
        duration: 1.05,
      });
      this.effects.push({
        kind: 'astrolabe',
        x: hero.x + 0.04,
        y: hero.y - 0.02,
        radius: isEx ? 260 : 200,
        color: '#ff5a24',
        secondary: '#ffd86b',
        timer: 0,
        duration: 1.08,
      });
      this.pushDecal('scorch_ex', hero.x + 0.04, hero.y, isEx ? 260 : 200, 7.4);
      // ACTE 1b — Soleil de braise qui éclot au-dessus de Naél
      this.effects.push({
        kind: 'eclipse',
        x: hero.x + 0.06,
        y: hero.y - 0.22,
        radius: isEx ? 300 : 230,
        color: '#ff6a2e',
        secondary: '#ffc844',
        timer: 0.04,
        duration: 1.18,
      });
      this.effects.push({
        kind: 'pillar',
        x: hero.x + 0.06,
        y: hero.y - 0.22,
        radius: isEx ? 96 : 72,
        color: '#ff7a3c',
        secondary: '#fff4b0',
        timer: 0.06,
        duration: 0.98,
      });
      // ACTE 2 — AILES D'AURORE IGNÉE — signature exclusive Naél (vertical curtains = plumes)
      this.effects.push({
        kind: 'aurora',
        x: hero.x + 0.06,
        y: hero.y - 0.16,
        radius: isEx ? 320 : 240,
        color: '#ff5a18',
        secondary: '#ffb84d',
        timer: 0.14,
        duration: 1.22,
      });
      if (isEx) {
        this.effects.push({
          kind: 'aurora',
          x: hero.x + 0.06,
          y: hero.y - 0.16,
          radius: 280,
          color: '#ff2e1a',
          secondary: '#ff6a2e',
          timer: 0.18,
          duration: 1.18,
        });
      }
      // afterimages ailes ouvertes
      this.pushHeroAfterimage(hero, 0.92);
      this.pushHeroAfterimage(hero, 0.78);
      this.effects.push({ kind: 'phoenix_wing', x: hero.x + 0.04, y: hero.y - 0.12, radius: isEx ? 640 : 540, color: '#ff6a2e', secondary: '#ffcc44', timer: 0.14, duration: 1.45 });
      // ACTE 3 — Pluie de plumes incandescentes (rift_cut du ciel vers chaque ennemi)
      const featherCount = isEx ? 9 : 7;
      for (let f = 0; f < featherCount; f++) {
        const tx = 0.62 + Math.cos((f / featherCount) * Math.PI * 1.2 + 0.4) * 0.14 + (Math.random() - 0.5) * 0.08;
        const ty = 0.62 + Math.sin((f / featherCount) * Math.PI * 0.6) * 0.08 + (Math.random() - 0.5) * 0.06;
        const fromX = 0.38 + f * 0.022;
        const fromY = 0.22 + Math.sin(f * 1.3) * 0.04;
        const col = f % 3 === 0 ? '#ff5a18' : f % 3 === 1 ? '#ff8c2e' : '#ffe8a0';
        this.effects.push({
          kind: 'rift_cut',
          x: fromX,
          y: fromY,
          x2: tx,
          y2: ty,
          radius: isEx ? 16 : 13,
          color: col,
          secondary: '#ffffff',
          timer: 0.22 + f * 0.055,
          duration: 0.52,
        });
      }
      // ACTE 4 — X D'AILES GÉANTES (double slash croisé dévastateur)
      this.effects.push({
        kind: 'slash',
        x: 0.66,
        y: 0.58,
        angle: -0.72,
        radius: isEx ? 680 : 560,
        color: '#ff4a12',
        secondary: '#ffffff',
        timer: 0.42,
        duration: 0.58,
      });
      this.effects.push({
        kind: 'slash',
        x: 0.66,
        y: 0.58,
        angle: 0.72,
        radius: isEx ? 680 : 560,
        color: '#ffb84d',
        secondary: '#ffffff',
        timer: 0.48,
        duration: 0.58,
      });
      // Apothéose centrale
      this.effects.push({
        kind: 'boss_burst',
        x: 0.66,
        y: 0.60,
        radius: isEx ? 620 : 480,
        color: '#ff6a2e',
        secondary: '#fff4b0',
        timer: 0.52,
        duration: 0.72,
      });
      this.effects.push({
        kind: 'boss_burst',
        x: 0.66,
        y: 0.60,
        radius: isEx ? 420 : 320,
        color: '#ffb84d',
        secondary: '#ffffff',
        timer: 0.58,
        duration: 0.62,
      });
      // Dôme de cendres renaissance (ember dome)
      this.effects.push({
        kind: 'dome',
        x: hero.x + 0.06,
        y: hero.y - 0.12,
        radius: isEx ? 380 : 300,
        color: '#ff7a3c',
        secondary: '#ffd86b',
        timer: 0.62,
        duration: 0.96,
      });
      hero.x = 0.68;
      hero.y = 0.76;
      this.targetPanX = 0.042;
      const dmg = Math.round(hero.atk * atkMult * (isEx ? 3.4 : 2.85) * exMult);
      const burnTick = Math.max(16, Math.round(hero.atk * 0.42 * (isEx ? 1.5 : 1)));
      let totalDealt = 0;
      for (const e of aliveEnemies) {
        const before = e.hp;
        this.damageEnemy(e, dmg, true, '#ff7a3c', false, isEx ? 'ex' : 'crit', true, 'nael');
        const dealt = Math.max(0, before - e.hp);
        totalDealt += dealt;
        if (e.state !== 'dead') {
          applyOrRefreshStatus(e.statuses, 'burn', isEx ? 9 : 6.5, burnTick);
          if (isEx) applyOrRefreshStatus(e.statuses, 'bleed', 6, Math.round(hero.atk * 0.32));
        }
      }
      // Auto-soin phénix: 18% des dégâts infligés + bouclier cendres
      const phoenixHeal = Math.round(totalDealt * 0.18 + hero.maxHp * 0.14);
      const beforeHp = hero.hp;
      hero.hp = Math.min(hero.maxHp, hero.hp + phoenixHeal);
      const healed = hero.hp - beforeHp;
      if (healed > 0) {
        hero.displayHp = Math.max(hero.displayHp, hero.hp);
        hero.healFlash = 0.68;
        this.heroStatsMap.nael.healing += healed;
        this.spawnPopup(hero.x, hero.y - 0.32, `+${healed}`, '#ff8c42', 22, true, true, 'PHÉNIX', 'heal');
      }
      const shield = Math.round(hero.maxHp * (isEx ? 0.26 : 0.18) * exMult);
      hero.shield = Math.min(Math.round(hero.maxHp * 1.5), hero.shield + shield);
      this.spawnPopup(hero.x, hero.y - 0.24, `+${shield}`, '#ffc07a', 18, true, false, 'CENDRES', 'shield');
      // Particules: braise au corps + pluie de plumes à l'impact
      this.burstParticles(0.66, 0.60, '#ff6a2e', isEx ? 48 : 28, 'spark');
      this.burstParticles(0.66, 0.60, '#ffd86b', isEx ? 36 : 22, 'feather');
      this.burstParticles(0.66, 0.60, '#ff3b18', isEx ? 28 : 16, 'shard');
      hero.x = hero.baseX; // retour renaissance
      this.burstParticles(hero.x + 0.06, hero.y - 0.18, '#ff7a3c', isEx ? 42 : 28, 'spark');
      this.burstParticles(hero.x + 0.06, hero.y - 0.18, '#ffe8a0', isEx ? 32 : 18, 'feather');
    } else if (id === 'solenne') {
      // SOLENNE — ÉCLIPSE — SIGNATURE: éclipse totale qui éteint le ciel (seule à assombrir en noir) : LA SEULE lune noire qui obscurcit tout le ciel
      hero.phaseDuration = isEx ? 2.85 : 2.40;
      hero.jumpY = -0.07;
      sfx.playUltiHeal();
      sfx.playUltiCutIn('dark');
      this.skyDarken = isEx ? 0.88 : 0.72;
      this.cameraZoom = isEx ? 1.25 : 1.15;
      this.targetPanX = 0;
      this.screenFlash = isEx ? 0.78 : 0.55;
      this.screenFlashColor = '#ffd6e4';
      this.addShake(isEx ? 0.42 : 0.28, isEx ? 16 : 12);
      this.hitStopTimer = isEx ? 0.08 : 0.05;
      this.effects.push({
        kind: 'eclipse',
        x: 0.58,
        y: 0.30,
        radius: isEx ? 420 : 340,
        color: '#ff79b0',
        secondary: '#b99aff',
        timer: 0,
        duration: isEx ? 1.75 : 1.45,
      });
      this.effects.push({
        kind: 'dome',
        x: hero.x + 0.04,
        y: hero.y - 0.14,
        radius: isEx ? 620 : 500,
        color: '#ff8fb0',
        secondary: '#c4a8ff',
        timer: 0,
        duration: 1.05,
      });
      this.effects.push({
        kind: 'heal_wave',
        x: hero.x + 0.04,
        y: hero.y - 0.1,
        radius: isEx ? 520 : 420,
        color: '#ff9fc2',
        secondary: '#fff0f5',
        timer: 0,
        duration: 0.95,
      });
      const specHealMult = hero.specId === 'solenne_eclipse' ? 1.35 : 1;
      for (const ally of this.heroes) {
        if (!ally.alive) {
          ally.alive = true;
          ally.reviveTimer = 0;
          ally.animPhase = 'idle';
          ally.hp = Math.round(ally.maxHp * (isEx ? 0.65 : 0.45));
          ally.displayHp = ally.hp;
          this.spawnPopup(ally.x, ally.y - 0.28, 'RÉVEIL !', '#ffb3cb', 22, true, true, 'ÉCLIPSE', 'heal');
        } else {
          const heal = Math.round(ally.maxHp * um.eclipseHealPct * exMult * specHealMult);
          const before = ally.hp;
          ally.hp = Math.min(ally.maxHp, ally.hp + heal);
          this.heroStatsMap.solenne.healing += Math.max(0, ally.hp - before) || Math.round(heal * 0.35);
          ally.displayHp = Math.max(ally.displayHp, ally.hp);
          this.spawnPopup(ally.x, ally.y - 0.25, `+${heal}`, '#ff9fc2', isEx ? 24 : 21, true, false, isEx ? 'SOIN EX' : 'SOIN', 'heal');
        }
        ally.healFlash = 0.6;
        this.burstParticles(ally.x, ally.y - 0.12, '#ffb3cb', 14, 'petal');
      }
      const dmg = Math.round(hero.atk * atkMult * um.eclipseDmgMult * exMult);
      for (const e of aliveEnemies) {
        this.damageEnemy(e, dmg, true, '#ff9fc2', false, isEx ? 'ex' : 'crit', true, 'solenne');
        if (e.state !== 'dead') {
          applyOrRefreshStatus(e.statuses, 'rift', isEx ? 8 : 6);
          applyOrRefreshStatus(e.statuses, 'stun', e.def.isBoss ? (isEx ? 2.4 : 1.8) : (isEx ? 3.8 : 2.8));
        }
      }
      this.burstParticles(hero.x + 0.05, hero.y - 0.16, '#ff8fb0', isEx ? 40 : 26, 'feather');
    } else if (id === 'thera') {
      // THÉRA — RAZ-DE-MARÉE — SIGNATURE: mur d'eau horizontal balayant seul au jeu : LA SEULE vague horizontale qui BALAIE tout l'écran de gauche à droite
      hero.phaseDuration = isEx ? 2.85 : 2.40;
      this.cameraZoom = isEx ? 1.30 : 1.20;
      this.targetPanX = 0.14;
      this.skyDarken = isEx ? 0.32 : 0.22;
      this.screenFlash = isEx ? 0.58 : 0.38;
      this.hitStopTimer = isEx ? 0.08 : 0.05;
      this.addShake(isEx ? 0.52 : 0.34, isEx ? 18 : 12);
      sfx.playUltiHeal();
      sfx.playUltiRiftSlash(0.18);
      this.effects.push({ kind: 'tide', x: 0.18, y: 0.62, radius: isEx ? 980 : 820, color: '#0a6fa8', secondary: '#77e8ff', timer: 0.12, duration: 1.45 });
      // Vague déferlante: 3 couches (eau profonde + écume + reflet)
      for (let w = 0; w < 3; w++) {
        this.effects.push({
          kind: 'heal_wave',
          x: 0.22 + w * 0.14,
          y: 0.78 - w * 0.06,
          radius: isEx ? 680 - w * 90 : 560 - w * 80,
          color: w === 0 ? '#0a6fa8' : w === 1 ? '#77e8ff' : '#ffffff',
          secondary: w === 0 ? '#77e8ff' : '#d6f7ff',
          timer: w * 0.09,
          duration: 1.28,
        });
      }
      this.effects.push({
        kind: 'ground_ring',
        x: 0.55,
        y: 0.82,
        radius: isEx ? 620 : 480,
        color: '#77e8ff',
        secondary: '#ffffff',
        timer: 0.18,
        duration: 1.0,
      });
      this.pushDecal('slash_void', 0.52, 0.82, isEx ? 260 : 200, 7.5);
      this.weather.applyWindImpulse(0.45, 0.68, 0.95, 0.52);
      const buffDur = um.buffDuration + (isEx ? 3 : 0);
      for (const ally of this.heroes) {
        if (!ally.alive) {
          ally.alive = true;
          ally.reviveTimer = 0;
          ally.animPhase = 'idle';
          ally.hp = Math.round(ally.maxHp * (isEx ? 0.72 : 0.55));
          ally.displayHp = ally.hp;
          this.spawnPopup(ally.x, ally.y - 0.28, 'RÉVEIL !', '#a8f4ff', 24, true, true, 'ABYSSEAU', 'heal');
          ally.healFlash = 0.72;
          this.burstParticles(ally.x, ally.y - 0.14, '#77e8ff', 18, 'petal');
        } else {
          const heal = Math.round(ally.maxHp * um.healPct * exMult * (isEx ? 1.15 : 1));
          const before = ally.hp;
          ally.hp = Math.min(ally.maxHp, ally.hp + heal);
          this.heroStatsMap.thera.healing += Math.max(0, ally.hp - before);
          ally.displayHp = Math.max(ally.displayHp, ally.hp);
          this.spawnPopup(ally.x, ally.y - 0.26, `+${heal}`, '#8ff3ff', isEx ? 26 : 22, true, false, isEx ? 'DÉFERLANTE EX' : 'SOIN', 'heal');
          ally.healFlash = 0.65;
          this.burstParticles(ally.x, ally.y - 0.14, '#77e8ff', 16, 'petal');
          this.burstParticles(ally.x, ally.y - 0.18, '#d6f7ff', 10, 'spark');
        }
        const shield = Math.round(ally.maxHp * (isEx ? 0.26 : 0.18));
        ally.shield = Math.min(Math.round(ally.maxHp * 1.5), ally.shield + shield);
        this.spawnPopup(ally.x, ally.y - 0.32, `+${shield}`, '#b8f4ff', 16, true, false, 'MARÉE', 'shield');
        ally.atkBuffTimer = buffDur;
        ally.atkBuffMult = um.atkBuffMult;
        ally.hasteBuffMult = um.hasteMult;
        applyOrRefreshStatus(ally.statuses, 'bless', buffDur);
        // Trempé: nouveau statut visuel (on réutilise frost pour ralentissement + feu résistance)
        applyOrRefreshStatus(ally.statuses, 'frost', buffDur); // alliés: régénération future
      }
      // Dégâts aquatiques + Trempé sur ennemis
      const waveDmg = Math.round(hero.atk * atkMult * (isEx ? 2.9 : 2.3) * exMult);
      for (const e of aliveEnemies) {
        this.damageEnemy(e, waveDmg, true, '#77e8ff', false, isEx ? 'ex' : 'crit', true, 'thera');
        if (e.state !== 'dead') {
          applyOrRefreshStatus(e.statuses, 'frost', isEx ? 6.5 : 4.5); // Trempé = ralenti
          applyOrRefreshStatus(e.statuses, 'rift', isEx ? 6 : 4); // Faille aquatique
          if (isEx) applyOrRefreshStatus(e.statuses, 'blind', 4);
        }
      }
      if (isEx) {
        // Bassin de Marée: soin sur la durée (simulé par 2e heal décalé)
        for (const ally of this.heroes) {
          if (!ally.alive) continue;
          const basinHeal = Math.round(ally.maxHp * 0.12);
          this.pendingHits.push({
            delay: 2.0,
            heroId: 'thera',
            targetUid: 0,
            damage: -basinHeal, // heal via negative damage hack → on gère en update
            isCrit: false,
            tint: '#77e8ff',
          });
          this.spawnPopup(ally.x, ally.y - 0.38, 'BASSIN +12%', '#77e8ff', 14, true, false, 'MARÉE', 'heal');
        }
      }
    } else if (id === 'lyra') {
      // LYRA — PRISMATICA — SIGNATURE: prisme qui split en 7 lasers arc-en-ciel (seule prism_beam) : LA SEULE qui tire 7 arcs-en-ciel sur ses ALLIÉS + prisme géant disco
      hero.phaseDuration = isEx ? 2.80 : 2.35;
      hero.jumpY = -0.09;
      this.pushHeroAfterimage(hero, 0.85);
      this.cameraZoom = isEx ? 1.30 : 1.22;
      this.targetPanX = 0;
      this.skyDarken = isEx ? 0.22 : 0.14;
      this.screenFlash = isEx ? 0.85 : 0.62;
      this.screenFlashColor = '#fff0f8';
      this.addShake(isEx ? 0.48 : 0.32, isEx ? 18 : 12);
      this.triggerChromatic(hero.x + 0.06, hero.y - 0.16, isEx ? 0.26 : 0.16);
      sfx.playUltiHeal();
      sfx.playUltiRiftSlash(0.10);
      // Prisme disco géant (unique Lyra)
      this.effects.push({
        kind: 'eclipse',
        x: hero.x + 0.06,
        y: hero.y - 0.28,
        radius: isEx ? 360 : 280,
        color: '#ffb7e5',
        secondary: '#7ce8ff',
        timer: 0,
        duration: 1.45,
      });
      this.effects.push({
        kind: 'astrolabe',
        x: hero.x + 0.06,
        y: hero.y - 0.28,
        radius: isEx ? 420 : 340,
        color: '#ffb7e5',
        secondary: '#ffe28a',
        timer: 0,
        duration: 1.45,
      });
      // Aurore prismatique horizontale
      this.effects.push({
        kind: 'aurora',
        x: 0.48,
        y: 0.72,
        radius: isEx ? 480 : 380,
        color: '#ffb7e5',
        secondary: '#7ce8ff',
        timer: 0,
        duration: 1.35,
      });
      for (let rb=0; rb<7; rb++) { const rc = ['#ff6b9e','#ff9a52','#ffd86b','#7df2c8','#77e8ff','#a48fff','#ffb7e5'][rb%7]; this.effects.push({ kind: 'prism_beam', x: 0.24+rb*0.095, y: 0.74, x2: 0.62+Math.sin(rb)*0.06, y2: 0.42+Math.cos(rb)*0.05, radius: isEx? 28:22, color: rc, secondary: '#ffffff', timer: rb*0.07, duration: 1.05 }); }
      // 7 faisceaux arc-en-ciel réfractés (rift_cut kaléidoscope, pas light_arrow)
      const rainbow = ['#ff6b9e', '#ff9a52', '#ffd86b', '#7df2c8', '#77e8ff', '#a48fff', '#ffb7e5'];
      for (let i = 0; i < this.heroes.length; i++) {
        const ally = this.heroes[i];
        if (!ally.alive) continue;
        const col = rainbow[i % rainbow.length];
        this.effects.push({
          kind: 'rift_cut',
          x: hero.x + 0.06,
          y: hero.y - 0.22,
          x2: ally.x,
          y2: ally.y - 0.16,
          radius: isEx ? 90 : 65,
          color: col,
          secondary: '#ffffff',
          timer: i * 0.06,
          duration: 0.88,
        });
      }
      // Dôme kaléidoscope
      this.effects.push({
        kind: 'dome',
        x: 0.5,
        y: 0.58,
        radius: isEx ? 720 : 580,
        color: '#ffb7e5',
        secondary: '#7ce8ff',
        timer: 0,
        duration: 1.32,
      });
      this.pushDecal('scorch_ex', 0.52, 0.82, isEx ? 240 : 180, 6.5);
      // Purification + soin arc-en-ciel: chaque allié reçoit couleur différente
      const lyraHeal = Math.round(600 + hero.atk * 0.72 * exMult);
      const lyraShield = Math.round(hero.maxHp * (isEx ? 0.32 : 0.22));
      const blessings = ['ATK +', 'VIT +', 'BOUCLIER', 'RÉGÉN', 'CRIT +', 'TENACITÉ', 'ÉNERGIE'];
      for (let i = 0; i < this.heroes.length; i++) {
        const ally = this.heroes[i];
        if (!ally.alive) continue;
        ally.statuses.length = 0; // purification totale
        const before = ally.hp;
        ally.hp = Math.min(ally.maxHp, ally.hp + lyraHeal);
        this.heroStatsMap.lyra.healing += Math.max(0, ally.hp - before);
        ally.displayHp = Math.max(ally.displayHp, ally.hp);
        const col = rainbow[i % rainbow.length];
        this.spawnPopup(ally.x, ally.y - 0.26, `+${lyraHeal}`, col, isEx ? 24 : 21, true, false, isEx ? 'PRISME EX' : blessings[i % blessings.length], 'heal');
        ally.shield = Math.min(Math.round(ally.maxHp * 1.5), ally.shield + lyraShield);
        ally.healFlash = 0.72;
        // Bénédiction spécifique par couleur
        if (i % 3 === 0) {
          ally.atkBuffTimer = 8;
          ally.atkBuffMult = 1.32;
        } else if (i % 3 === 1) {
          ally.hasteBuffMult = 1.28;
          ally.atkBuffTimer = 8;
        }
        applyOrRefreshStatus(ally.statuses, 'bless', 8);
        this.burstParticles(ally.x, ally.y - 0.14, col, isEx ? 14 : 9, 'petal');
        this.burstParticles(ally.x, ally.y - 0.18, '#ffffff', 6, 'spark');
      }
      // Éblouissement ennemis + dégâts lumière
      const lyraDmg = Math.round(hero.atk * atkMult * (isEx ? 2.2 : 1.75) * exMult);
      for (let i = 0; i < aliveEnemies.length; i++) {
        const e = aliveEnemies[i];
        const col = rainbow[(i + 3) % rainbow.length];
        this.effects.push({
          kind: 'boss_burst',
          x: e.x,
          y: e.y - 0.14,
          radius: isEx ? 180 : 130,
          color: col,
          secondary: '#ffffff',
          timer: i * 0.05,
          duration: 0.58,
        });
        this.damageEnemy(e, lyraDmg, true, col, false, isEx ? 'ex' : 'crit', true, 'lyra');
        if (e.state !== 'dead') applyOrRefreshStatus(e.statuses, 'blind', isEx ? 6 : 3.5);
      }
      this.burstParticles(hero.x + 0.06, hero.y - 0.22, '#ffb7e5', isEx ? 44 : 28, 'spark');
      this.burstParticles(hero.x + 0.06, hero.y - 0.22, '#7ce8ff', isEx ? 22 : 14, 'petal');
    } else if (id === 'novaria') {
      // NOVARIA — TROU NOIR : LA SEULE avec 4 satellites + implosion qui aspire le ciel
      hero.phaseDuration = isEx ? 2.95 : 2.50;
      hero.jumpY = -0.05;
      this.cameraZoom = isEx ? 1.42 : 1.32;
      this.targetPanX = 0.08;
      this.skyDarken = isEx ? 0.78 : 0.62;
      this.screenFlash = isEx ? 0.88 : 0.65;
      this.screenFlashColor = '#220040';
      this.addShake(isEx ? 0.92 : 0.62, isEx ? 36 : 24);
      this.hitStopTimer = isEx ? 0.18 : 0.11;
      this.triggerChromatic(hero.x + 0.08, hero.y - 0.16, isEx ? 0.38 : 0.24);
      if (isEx) this.triggerBwImpact(hero.x + 0.10, hero.y - 0.14, 0.09);
      sfx.playUltiRiftSlash(0);
      sfx.playUltiRiftSlash(0.15);
      sfx.playUltiRiftSlash(0.30);
      if (isEx) sfx.playUltiRiftSlash(0.45);
      // 4 satellites en orbite (positions cardinales)
      const orbPos: [number, number][] = [
        [0.48, 0.22],
        [0.78, 0.28],
        [0.82, 0.58],
        [0.44, 0.62],
      ];
      for (let o = 0; o < 4; o++) {
        const [ox, oy] = orbPos[o];
        this.effects.push({
          kind: 'eclipse',
          x: ox,
          y: oy,
          radius: isEx ? 160 : 120,
          color: o % 2 === 0 ? '#a48fff' : '#7bb4ff',
          secondary: '#ffffff',
          timer: o * 0.07,
          duration: 1.32,
        });
        this.effects.push({
          kind: 'astrolabe',
          x: ox,
          y: oy,
          radius: isEx ? 140 : 100,
          color: '#a48fff',
          secondary: '#d9c6ff',
          timer: o * 0.07,
          duration: 1.18,
        });
        // Faisceau orbital descendant
        this.effects.push({
          kind: 'pillar',
          x: ox,
          y: oy,
          radius: isEx ? 18 : 12,
          color: '#a48fff',
          secondary: '#7bb4ff',
          timer: 0.08 + o * 0.07,
          duration: 0.62,
        });
      }
      // Trou noir central (implosion)
      this.effects.push({
        kind: 'eclipse',
        x: 0.68,
        y: 0.54,
        radius: isEx ? 420 : 320,
        color: '#1a0a3a',
        secondary: '#a48fff',
        timer: 0.32,
        duration: 1.2,
      });
      this.effects.push({
        kind: 'boss_burst',
        x: 0.68,
        y: 0.54,
        radius: isEx ? 620 : 480,
        color: '#a48fff',
        secondary: '#7bb4ff',
        timer: 0.36,
        duration: 0.88,
      });
      this.effects.push({
        kind: 'ground_ring',
        x: 0.68,
        y: 0.82,
        radius: isEx ? 720 : 560,
        color: '#a48fff',
        secondary: '#ffffff',
        timer: 0.38,
        duration: 0.92,
      });
      this.pushDecal('slash_void', 0.68, 0.82, isEx ? 280 : 210, 7.8);
      // Dégâts: 4 frappes orbitales aléatoires + implosion centrale perçant toute la ligne
      const satelliteDmg = Math.round(hero.atk * atkMult * 1.55 * exMult);
      for (let o = 0; o < 4; o++) {
        const target = aliveEnemies[Math.floor(Math.random() * aliveEnemies.length)] || aliveEnemies[0];
        if (!target) continue;
        this.effects.push({
          kind: 'ground_ring',
          x: target.x,
          y: target.y,
          radius: isEx ? 140 : 105,
          color: '#a48fff',
          secondary: '#fff',
          timer: 0.10 + o * 0.07,
          duration: 0.48,
        });
        this.damageEnemy(target, satelliteDmg, o === 3, '#b9a6ff', false, o === 3 ? 'crit' : 'normal', true, 'novaria');
      }
      const nDmg = Math.round(hero.atk * atkMult * um.astralRecallMult * exMult);
      const revealDur = um.astralRevealDur + (isEx ? 2.0 : 0);
      for (const e of aliveEnemies) {
        this.damageEnemy(e, nDmg, true, '#d9c6ff', false, isEx ? 'ex' : 'crit', true, 'novaria');
        if (e.state !== 'dead') {
          applyOrRefreshStatus(e.statuses, 'blind', revealDur);
          applyOrRefreshStatus(e.statuses, 'frost', isEx ? 5 : 3); // Gravité = ralenti
          applyOrRefreshStatus(e.statuses, 'rift', isEx ? 8 : 6);
          applyOrRefreshStatus(e.statuses, 'bleed', isEx ? 9 : 6, Math.round(hero.atk * 0.36));
          if (isEx) this.spawnPopup(e.x, e.y - 0.38, 'EVENT HORIZON', '#a48fff', 16, true, true, 'GRAVITÉ', 'ex');
        }
      }
      this.burstParticles(0.68, 0.54, '#a48fff', isEx ? 52 : 32, 'shard');
      this.burstParticles(0.68, 0.54, '#7bb4ff', isEx ? 36 : 20, 'spark');
      this.burstParticles(hero.x + 0.08, hero.y - 0.16, '#d9c6ff', isEx ? 28 : 16, 'petal');
    } else if (id === 'nolan') {
      // NOLAN — COSMOS : LE SEUL qui clone + fend la dimension en 5 lames qui traversent TOUT
      hero.phaseDuration = isEx ? 2.90 : 2.45;
      hero.jumpY = -0.06;
      this.cameraZoom = isEx ? 1.48 : 1.36;
      this.targetPanX = 0.14;
      this.skyDarken = isEx ? 0.72 : 0.55;
      this.screenFlash = isEx ? 0.92 : 0.68;
      this.screenFlashColor = '#001a33';
      this.addShake(isEx ? 1.05 : 0.78, isEx ? 38 : 28);
      this.hitStopTimer = isEx ? 0.16 : 0.10;
      this.triggerChromatic(hero.x + 0.06, hero.y - 0.14, isEx ? 0.38 : 0.26);
      if (isEx) this.triggerBwImpact(hero.x + 0.08, hero.y - 0.14, 0.12);
      sfx.playUltiRiftSlash(0);
      sfx.playUltiRiftSlash(0.14);
      sfx.playUltiRiftSlash(0.28);
      if (isEx) sfx.playUltiRiftSlash(0.42);
      // Aurore cosmique qui déchire le ciel
      this.effects.push({ kind: 'aurora', x: hero.x + 0.05, y: hero.y - 0.22, radius: isEx ? 420 : 320, color: '#0a0033', secondary: '#00d1ff', timer: 0, duration: 1.45 });
      this.effects.push({ kind: 'ground_ring', x: hero.x + 0.05, y: hero.y, radius: isEx ? 580 : 460, color: '#00d1ff', secondary: '#ff4ecd', timer: 0, duration: 1.15 });
      this.effects.push({ kind: 'eclipse', x: 0.68, y: 0.52, radius: isEx ? 440 : 340, color: '#0a0033', secondary: '#ff4ecd', timer: 0.18, duration: 1.25 });
      this.effects.push({ kind: 'boss_burst', x: 0.72, y: 0.58, radius: isEx ? 680 : 540, color: '#ff4ecd', secondary: '#00d1ff', timer: 0.38, duration: 0.95 });
      for (let k = 0; k < 5; k++) {
        this.effects.push({ kind: 'rift_cut', x: 0.48 + k * 0.08, y: 0.52 + Math.sin(k)*0.06, x2: 0.82 + k * 0.02, y2: 0.58 + Math.cos(k)*0.04, radius: isEx ? 24 : 18, color: k % 2 === 0 ? '#00d1ff' : '#ff4ecd', secondary: '#ffffff', timer: 0.08 + k * 0.09, duration: 0.62 });
        this.effects.push({ kind: 'clone_slash', x: 0.48 + k*0.07, y: 0.58+Math.sin(k)*0.05, angle: -0.55 + k*0.32, radius: isEx? 520:420, color: k%2===0?'#00d1ff':'#ff4ecd', secondary: '#ffffff', timer: 0.10 + k*0.09, duration: 0.62 });
        this.pushHeroAfterimage(hero, 0.90 - k * 0.08);
      }
      this.pushDecal('slash_void', 0.72, 0.82, isEx ? 260 : 200, 7.5);
      hero.x = 0.68; hero.y = 0.74;
      const nDmg = Math.round(hero.atk * atkMult * (isEx ? 3.9 : 3.15) * exMult);
      const cloneTick = Math.max(16, Math.round(hero.atk * 0.42 * (isEx ? 1.5 : 1)));
      for (const e of aliveEnemies) {
        const isLow = e.hp / e.maxHp < 0.30;
        this.damageEnemy(e, isLow ? Math.round(nDmg * 1.28) : nDmg, true, isLow ? '#ff4ecd' : '#00d1ff', false, isEx ? 'ex' : 'crit', true, 'nolan');
        if (e.state !== 'dead') {
          applyOrRefreshStatus(e.statuses, 'rift', isEx ? 7 : 5);
          applyOrRefreshStatus(e.statuses, 'bleed', isEx ? 9 : 6, cloneTick);
          if (isLow) this.spawnPopup(e.x, e.y - 0.40, 'FISSURE !', '#00d1ff', 18, true, true, 'COSMOS', 'ex');
        }
      }
      const nolanShield = Math.round(hero.maxHp * (isEx ? 0.28 : 0.18) * exMult);
      hero.shield = Math.min(Math.round(hero.maxHp * 1.5), hero.shield + nolanShield);
      hero.atkBuffTimer = Math.max(hero.atkBuffTimer, isEx ? 7 : 5);
      hero.atkBuffMult = Math.max(hero.atkBuffMult, isEx ? 1.42 : 1.28);
      this.burstParticles(hero.x + 0.06, hero.y - 0.14, '#00d1ff', isEx ? 44 : 26, 'spark');
      this.burstParticles(hero.x + 0.06, hero.y - 0.14, '#ff4ecd', isEx ? 32 : 18, 'shard');
    } else if (id === 'sinbad') {
      // SINBAD — BAAL : LE SEUL invocation DJINN + 7 éclairs qui tombent du ciel en même temps
      hero.phaseDuration = isEx ? 3.00 : 2.55;
      hero.jumpY = -0.07;
      this.pushHeroAfterimage(hero, 0.88);
      this.cameraZoom = isEx ? 1.45 : 1.32;
      this.targetPanX = 0.08;
      this.skyDarken = isEx ? 0.82 : 0.62;
      this.screenFlash = isEx ? 1.05 : 0.78;
      this.screenFlashColor = '#ffd86b';
      this.addShake(isEx ? 1.18 : 0.85, isEx ? 40 : 32);
      this.hitStopTimer = isEx ? 0.16 : 0.11;
      this.triggerChromatic(hero.x + 0.06, hero.y - 0.16, isEx ? 0.36 : 0.24);
      if (isEx) this.triggerBwImpact(hero.x + 0.08, hero.y - 0.16, 0.13);
      sfx.playUltiRiftSlash(0);
      sfx.playUltiRiftSlash(0.14);
      sfx.playUltiRiftSlash(0.28);
      if (isEx) sfx.playUltiRiftSlash(0.42);
      for (let l=0;l<7;l++) this.effects.push({ kind: 'lightning', x: 0.52+l*0.075, y: 0.18, radius: isEx? 24:18, color: l%2===0?'#ffd86b':'#ffffff', secondary: '#2aa8ff', timer: 0.08+l*0.07, duration: 0.68 });
      // Djinn aura tonnerre
      this.effects.push({ kind: 'aurora', x: hero.x + 0.04, y: hero.y - 0.24, radius: isEx ? 420 : 340, color: '#0a0a1a', secondary: '#ffd86b', timer: 0, duration: 1.45 });
      this.effects.push({ kind: 'ground_ring', x: 0.58, y: 0.82, radius: isEx ? 720 : 580, color: '#ffd86b', secondary: '#ffffff', timer: 0, duration: 1.15 });
      this.effects.push({ kind: 'pillar', x: 0.72, y: 0.18, radius: isEx ? 32 : 22, color: '#ffd86b', secondary: '#ffffff', timer: 0.06, duration: 0.78 });
      this.effects.push({ kind: 'pillar', x: 0.62, y: 0.22, radius: isEx ? 28 : 18, color: '#2aa8ff', secondary: '#ffd86b', timer: 0.12, duration: 0.72 });
      this.effects.push({ kind: 'eclipse', x: 0.68, y: 0.54, radius: isEx ? 460 : 360, color: '#0a0a1a', secondary: '#ffd86b', timer: 0.22, duration: 1.15 });
      this.effects.push({ kind: 'boss_burst', x: 0.68, y: 0.54, radius: isEx ? 680 : 540, color: '#ffd86b', secondary: '#ffffff', timer: 0.36, duration: 0.95 });
      for (let k = 0; k < 7; k++) {
        this.effects.push({ kind: 'pillar', x: 0.52 + k * 0.07, y: 0.14, radius: isEx ? 18 : 13, color: k % 2 === 0 ? '#ffd86b' : '#ffffff', secondary: '#2aa8ff', timer: 0.12 + k * 0.06, duration: 0.52 });
      }
      this.pushDecal('scorch_ex', 0.68, 0.82, isEx ? 270 : 210, 7.8);
      const sDmg = Math.round(hero.atk * atkMult * (isEx ? 3.95 : 3.20) * exMult);
      for (const e of aliveEnemies) {
        this.damageEnemy(e, sDmg, true, '#ffd86b', false, isEx ? 'ex' : 'crit', true, 'sinbad');
        if (e.state !== 'dead') {
          applyOrRefreshStatus(e.statuses, 'stun', e.def.isBoss ? (isEx ? 2.2 : 1.6) : (isEx ? 3.6 : 2.6));
          applyOrRefreshStatus(e.statuses, 'rift', isEx ? 7 : 5);
          applyOrRefreshStatus(e.statuses, 'bleed', isEx ? 8 : 5, Math.round(hero.atk * 0.34));
        }
      }
      // Buff foudre équipe
      for (const ally of this.heroes) if (ally.alive) { ally.atkBuffTimer = Math.max(ally.atkBuffTimer, isEx ? 7 : 5); ally.atkBuffMult = Math.max(ally.atkBuffMult, isEx ? 1.35 : 1.22); }
      this.burstParticles(0.68, 0.54, '#ffd86b', isEx ? 48 : 28, 'spark');
      this.burstParticles(0.68, 0.54, '#2aa8ff', isEx ? 36 : 20, 'shard');
    } else if (id === 'guts') {
      // GUTS — DRAGON SLAYER : LE SEUL qui charge puis TRANCHE l'écran en diagonale GÉANTE + sang noir
      hero.phaseDuration = isEx ? 3.20 : 2.75;
      hero.x = hero.baseX + 0.14;
      hero.jumpY = -0.04;
      this.pushHeroAfterimage(hero, 0.92);
      this.pushHeroAfterimage(hero, 0.78);
      this.effects.push({ kind: 'berserk_swipe', x: 0.50, y: 0.50, radius: isEx ? 1180 : 980, color: '#1a0000', secondary: '#ff1a1a', timer: 0.22, duration: 1.15 });
      this.cameraZoom = isEx ? 1.48 : 1.36;
      this.targetPanX = 0.16;
      this.skyDarken = isEx ? 0.78 : 0.58;
      this.screenFlash = isEx ? 1.05 : 0.82;
      this.screenFlashColor = '#1a0a0a';
      this.addShake(isEx ? 1.28 : 0.92, isEx ? 48 : 34);
      this.hitStopTimer = isEx ? 0.20 : 0.14;
      this.triggerChromatic(hero.x, hero.y - 0.14, isEx ? 0.42 : 0.30);
      if (isEx) this.triggerBwImpact(hero.x, hero.y - 0.12, 0.16);
      sfx.playUltiRiftSlash(0);
      sfx.playUltiRiftSlash(0.14);
      sfx.playUltiRiftSlash(0.28);
      if (isEx) sfx.playUltiRiftSlash(0.42);
      // Cape Berserker qui s'ouvre
      this.effects.push({ kind: 'cracks', x: hero.x + 0.04, y: hero.y + 0.02, radius: isEx ? 400 : 300, color: '#1a0a0a', secondary: '#e02020', timer: 0, duration: 1.35 });
      this.effects.push({ kind: 'ground_ring', x: hero.x + 0.04, y: hero.y, radius: isEx ? 620 : 480, color: '#e02020', secondary: '#ff6b30', timer: 0, duration: 1.15 });
      this.effects.push({ kind: 'dome', x: hero.x + 0.04, y: hero.y - 0.16, radius: isEx ? 420 : 320, color: '#1a0a0a', secondary: '#ff3a2a', timer: 0, duration: 1.35 });
      // LA tranche GÉANTE unique à Guts
      this.effects.push({ kind: 'slash', x: 0.52, y: 0.42, angle: -0.72, radius: isEx ? 720 : 580, color: '#e02020', secondary: '#ffffff', timer: 0.18, duration: 0.65 });
      for (let k = 0; k < 2; k++) {
        this.effects.push({ kind: 'slash', x: 0.58 + k * 0.08, y: 0.52 + k * 0.06, angle: -0.45 + k * 0.30, radius: isEx ? 520 - k * 30 : 420 - k * 20, color: '#ff6b30', secondary: '#ffffff', timer: 0.28 + k * 0.10, duration: 0.48 });
      }
      this.effects.push({ kind: 'boss_burst', x: 0.72, y: 0.60, radius: isEx ? 720 : 580, color: '#e02020', secondary: '#ff6b30', timer: 0.42, duration: 0.85 });
      this.pushDecal('scorch_ex', hero.x + 0.04, hero.y, isEx ? 300 : 230, 8.2);
      hero.x = 0.66; hero.y = 0.76;
      const gDmg = Math.round(hero.atk * atkMult * (isEx ? 4.20 : 3.40) * exMult);
      const bleedG = Math.max(20, Math.round(hero.atk * 0.52 * (isEx ? 1.6 : 1)));
      for (const e of aliveEnemies) {
        const low = e.hp / e.maxHp < 0.25;
        this.damageEnemy(e, low ? Math.round(gDmg * 1.42) : gDmg, true, low ? '#ff3a2a' : '#e02020', false, isEx ? 'ex' : 'crit', true, 'guts');
        if (e.state !== 'dead') {
          applyOrRefreshStatus(e.statuses, 'bleed', isEx ? 11 : 8, bleedG);
          applyOrRefreshStatus(e.statuses, 'rift', isEx ? 7 : 5);
          if (low) this.spawnPopup(e.x, e.y - 0.42, 'BRAND !', '#e02020', 20, true, true, 'ÉXÉCUTION', 'ex');
        }
      }
      const gutsShield = Math.round(hero.maxHp * (isEx ? 0.36 : 0.25) * exMult);
      hero.shield = Math.min(Math.round(hero.maxHp * 1.5), hero.shield + gutsShield);
      hero.atkBuffTimer = Math.max(hero.atkBuffTimer, isEx ? 8 : 6);
      hero.atkBuffMult = Math.max(hero.atkBuffMult, isEx ? 1.48 : 1.35);
      this.spawnPopup(hero.x, hero.y - 0.26, `+${gutsShield}`, '#e02020', 18, true, false, 'BERSERK 6s', 'shield');
      this.burstParticles(hero.x + 0.06, hero.y - 0.14, '#e02020', isEx ? 52 : 32, 'spark');
      this.burstParticles(hero.x + 0.06, hero.y - 0.14, '#ff6b30', isEx ? 36 : 20, 'feather');
      this.burstParticles(0.72, 0.60, '#1a0a0a', isEx ? 30 : 18, 'shard');
    }

    // Trigger Split-Sun Team Resonance chain window (2 = Duo, 3 = Cataclysm!)
    this.registerUltiResonance(id);
  }

  private getHeroAccent(id: HeroId): string {
    return this.heroes.find((h) => h.def.id === id)?.def.accent ?? '#ffd86b';
  }

  private registerUltiResonance(heroId: HeroId): void {
    if (this.resonanceTimer <= 0) {
      this.resonanceChain = [heroId];
      this.resonanceMaxTimer = 5.0;
      this.resonanceTimer = 5.0;
      return;
    }

    if (!this.resonanceChain.includes(heroId)) {
      this.resonanceChain.push(heroId);
    }

    const targets = this.enemies.filter((e) => e.state !== 'dead');
    const avgAtk =
      this.heroes.reduce((sum, h) => sum + h.atk, 0) / Math.max(1, this.heroes.length);

    if (this.resonanceChain.length === 2) {
      this.resonanceMaxTimer = 6.5;
      this.resonanceTimer = 6.5;
      this.resonancesTriggered += 1;
      playerStore.recordResonanceTriggered();
      sfx.playResonance(2);
      this.resonanceBannerSeq += 1;
      this.resonanceBanner = {
        tier: 2,
        title: 'RÉSONANCE DUO !',
        subtitle: 'Onde Soli-Astrale · 160% ATK × tous · +10% Énergie',
        key: this.resonanceBannerSeq,
      };
      this.resonanceBannerTimer = 2.1;
      this.screenFlash = Math.max(this.screenFlash, 0.55);
      this.screenFlashColor = '#ffe9a8';
      this.addShake(0.38, 14);
      this.triggerChromatic(0.62, 0.56, 0.14);

      // Duo color blends from the two chaining heroes to avoid "même ulti" feel
      const duoA = this.getHeroAccent(this.resonanceChain[0]);
      const duoB = this.getHeroAccent(this.resonanceChain[1]);
      this.effects.push({
        kind: 'dome',
        x: 0.56,
        y: 0.72,
        radius: 560,
        color: duoA,
        secondary: duoB,
        timer: 0,
        duration: 0.78,
      });
      this.effects.push({
        kind: 'ground_ring',
        x: 0.56,
        y: 0.72,
        radius: 420,
        color: duoB,
        secondary: '#ffffff',
        timer: 0,
        duration: 0.62,
      });
      const duoDmg = Math.round(avgAtk * 1.6);
      for (const e of targets) {
        this.damageEnemy(e, duoDmg, true, duoA, false, 'skill', true, heroId);
        this.burstParticles(e.x, e.y - 0.18, duoB, 10, 'spark');
      }
      for (const h of this.heroes) {
        if (h.alive) this.gainEnergy(h, 10);
      }
      this.emitHud();
    } else if (this.resonanceChain.length >= 3) {
      // FULL 3-HERO CATACLYSM DU SOLEIL FENDU!
      this.resonanceChain = [];
      this.resonanceTimer = 0;
      this.resonancesTriggered += 1;
      playerStore.recordResonanceTriggered();
      sfx.playResonance(3);
      this.resonanceBannerSeq += 1;
      this.resonanceBanner = {
        tier: 3,
        title: '✦ CATACLYSME DU SOLEIL FENDU ✦',
        subtitle: '360% ATK · Soin d’équipe +18% PV · +15% Énergie',
        key: this.resonanceBannerSeq,
      };
      this.resonanceBannerTimer = 2.8;
      this.screenFlash = 0.92;
      this.screenFlashColor = '#fff6dc';
      this.hitStopTimer = 0.11;
      this.cameraZoom = 1.11;
      this.addShake(0.78, 22);
      this.triggerChromatic(0.68, 0.54, 0.22);
      this.triggerBwImpact(0.68, 0.56, 0.065);
      this.pushDecal('scorch_ex', 0.72, 0.8, 280, 7.5);

      // Cataclysm prismatic — blends all 3 chaining heroes colors
      const c1 = this.getHeroAccent(this.resonanceChain[0] ?? heroId);
      const c2 = this.getHeroAccent(this.resonanceChain[1] ?? heroId);
      const c3 = this.getHeroAccent(this.resonanceChain[2] ?? heroId);
      this.effects.push({
        kind: 'astrolabe',
        x: 0.68,
        y: 0.8,
        radius: 520,
        color: c1,
        secondary: c2,
        timer: 0,
        duration: 1.35,
      });
      this.effects.push({
        kind: 'ground_ring',
        x: 0.68,
        y: 0.82,
        radius: 640,
        color: c2,
        secondary: '#ffffff',
        timer: 0,
        duration: 0.92,
      });
      this.effects.push({
        kind: 'dome',
        x: 0.58,
        y: 0.66,
        radius: 780,
        color: c3,
        secondary: '#fff2b8',
        timer: 0,
        duration: 0.98,
      });

      const catDmg = Math.round(avgAtk * 3.6);
      const splitEach = Math.round(catDmg / Math.max(1, this.heroes.length));
      for (const e of targets) {
        this.damageEnemy(e, catDmg, true, '#fff2b0', false, 'ex', true);
        for (const h of this.heroes) {
          this.heroStatsMap[h.def.id].damage += splitEach;
        }
        this.burstParticles(e.x, e.y - 0.22, '#ffd86b', 16, 'spark');
        this.burstParticles(e.x, e.y - 0.16, '#b88aff', 14, 'shard');
        if (e.state !== 'dead') {
          applyOrRefreshStatus(e.statuses, 'rift', 6.5);
          applyOrRefreshStatus(e.statuses, 'burn', 5.5, Math.max(18, Math.round(avgAtk * 0.35)));
        }
      }
      for (const ally of this.heroes) {
        if (!ally.alive) continue;
        const heal = Math.round(ally.maxHp * 0.18);
        const before = ally.hp;
        ally.hp = Math.min(ally.maxHp, ally.hp + heal);
        ally.displayHp = Math.max(ally.displayHp, ally.hp);
        ally.healFlash = 0.72;
        this.heroStatsMap.elya.healing += Math.max(0, ally.hp - before) || Math.round(heal * 0.25);
        this.gainEnergy(ally, 15);
        this.spawnPopup(ally.x, ally.y - 0.3, `+${heal}`, '#7effcc', 21, true, false, 'SOLI-SOIN', 'heal');
        this.burstParticles(ally.x, ally.y - 0.14, '#ffe999', 12, 'petal');
      }
      this.emitHud();
    }
  }

  private buildHeroStatsResult(): { heroStats: HeroBattleStat[]; mvpHeroId: HeroId | null } {
    const raw = this.heroes.map((h) => {
      const m = this.heroStatsMap[h.def.id];
      const score = m.damage + m.healing * 1.15 + m.taken * 0.55 + m.ultis * 120;
      return { h, m, score };
    });
    let bestScore = -1;
    let mvpId: HeroId | null = null;
    for (const r of raw) {
      if (r.score > bestScore) {
        bestScore = r.score;
        mvpId = r.h.def.id;
      }
    }
    const heroStats: HeroBattleStat[] = raw
      .sort((a, b) => b.m.damage - a.m.damage)
      .map(({ h, m }) => ({
        id: h.def.id,
        name: h.def.name,
        accent: h.def.accent,
        realm: h.def.realm,
        image: h.skinImage || h.def.image,
        skinFilter: h.skinFilter,
        objectPosition: h.def.objectPosition,
        damage: m.damage,
        healing: m.healing,
        taken: m.taken,
        crits: m.crits,
        ultis: m.ultis,
        isMvp: h.def.id === mvpId,
      }));
    return { heroStats, mvpHeroId: mvpId };
  }

  private resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.viewW = Math.max(1, rect.width || window.innerWidth);
    this.viewH = Math.max(1, rect.height || window.innerHeight);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.viewW * this.dpr);
    this.canvas.height = Math.round(this.viewH * this.dpr);
  }

  private update(rawDt: number): void {
    if (this.paused) return;
    if (this.resonanceBannerTimer > 0) {
      this.resonanceBannerTimer = Math.max(0, this.resonanceBannerTimer - rawDt);
      if (this.resonanceBannerTimer <= 0) this.resonanceBanner = null;
    }
    if (this.resonanceTimer > 0 && !this.cutIn && this.dialogueQueue.length === 0 && !this.finished) {
      this.resonanceTimer = Math.max(0, this.resonanceTimer - rawDt);
      if (this.resonanceTimer <= 0) {
        this.resonanceChain = [];
      }
    }
    const gfxQuality = playerStore.snapshot.graphicsQuality;
    const gfx = GRAPHICS_PROFILES[gfxQuality];

    this.cameraZoom += (1 - this.cameraZoom) * Math.min(1, rawDt * 4.5);
    this.targetPanX *= Math.pow(0.06, rawDt);
    this.cameraPanX += (this.targetPanX - this.cameraPanX) * Math.min(1, rawDt * 6.5);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - rawDt);
    if (this.screenFlash > 0) this.screenFlash = Math.max(0, this.screenFlash - rawDt * 2.4);
    if (this.chromaticTimer > 0) this.chromaticTimer = Math.max(0, this.chromaticTimer - rawDt);
    if (this.bwImpactTimer > 0) this.bwImpactTimer = Math.max(0, this.bwImpactTimer - rawDt);
    if (this.bossIntroTimer > 0) {
      this.bossIntroTimer = Math.max(0, this.bossIntroTimer - rawDt);
      if (this.bossIntroTimer <= 0 && this.bossIntro) {
        this.bossIntro = null;
        this.emitHud();
      }
    }

    // Dynamic stage weather, interactive petals, butterflies/fireflies & shooting stars (#026 #037 #042 #049)
    this.weather.update(rawDt, this.time, gfxQuality);
    this.updateVfxExtras(rawDt);

    // Smooth trailing white/gold ghost damage drain on every HP bar
    const drainRate = Math.min(1, rawDt * 4.2);
    for (const h of this.heroes) {
      if (h.displayHp > h.hp) h.displayHp += (h.hp - h.displayHp) * drainRate;
      else h.displayHp = h.hp;
    }
    for (const e of this.enemies) {
      if (e.displayHp > e.hp) e.displayHp += (e.hp - e.displayHp) * drainRate;
      else e.displayHp = e.hp;
    }

    // Richer ambient realm pixel embers & sparkles (scaled by graphicsQuality #044)
    if (Math.random() < rawDt * 18 * gfx.particleMult) {
      this.particles.push({
        x: Math.random(),
        y: 0.92,
        vx: (Math.random() - 0.5) * 0.022,
        vy: -(0.026 + Math.random() * 0.048),
        size: 1.5 + Math.random() * 2.4,
        color:
          this.chapter.realm === 'light'
            ? Math.random() > 0.3
              ? '#ffe596'
              : '#fff7d6'
            : Math.random() > 0.45
              ? '#82e0ff'
              : '#c69eff',
        life: 2.9,
        maxLife: 2.9,
        gravity: 0,
        kind: Math.random() < 0.22 ? 'petal' : 'mote',
      });
    }

    if (this.impactFrameTimer > 0) {
      this.impactFrameTimer = Math.max(0, this.impactFrameTimer - rawDt);
    }
    if (this.koSlowMoTimer > 0) {
      this.koSlowMoTimer = Math.max(0, this.koSlowMoTimer - rawDt);
    }

    // Ulti cut-in dramatic freeze
    if (this.cutIn) {
      this.cutInTimer -= rawDt;
      this.time += rawDt * 0.14;
      if (this.cutInTimer <= 0) {
        const id = this.pendingUltiId;
        const isEx = this.pendingUltiIsEx;
        this.cutIn = null;
        this.pendingUltiId = null;
        this.pendingUltiIsEx = false;
        if (id) this.executeUlti(id, isEx);
        this.emitHud();
      }
      return;
    }

    // Crisp arcade hit-stop micro-freeze on heavy hits / crits / boss KO!
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - rawDt);
      return;
    }

    const inDialogue = this.dialogueQueue.length > 0;
    const speed = playerStore.snapshot.battleSpeed;
    const inSlowMo = this.koSlowMoTimer > 0;
    const dt = rawDt * (inDialogue ? 0.55 : inSlowMo ? 0.26 : this.finished ? 0.85 : speed);
    this.time += dt;

    if (!inDialogue && !this.finished && !inSlowMo) {
      this.combatElapsedSec += dt;
    }

    // Combo decay timer (#005)
    if (this.comboCount > 0 && !inDialogue && !this.finished) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.comboCount = 0;
        this.comboTimer = 0;
      }
    }

    if (this.skyDarken > 0 && this.pendingSlashes.length === 0) {
      this.skyDarken = Math.max(0, this.skyDarken - rawDt * 1.4);
    }

    this.updateEffects(dt);
    this.updateParticles(dt);
    this.updatePopups(inSlowMo ? rawDt * 0.45 : rawDt);

    if (inDialogue) {
      for (const h of this.heroes) {
        if (h.animPhase === 'enter') this.stepHeroEnter(h, rawDt);
        else this.stepHeroIdle(h);
      }
      for (const e of this.enemies) {
        if (e.state === 'enter') this.stepEnemyEnter(e, rawDt);
        else this.stepEnemyIdle(e);
      }
      return;
    }

    if (this.finished) {
      if (this.result?.victory) {
        for (const h of this.heroes) {
          if (!h.alive) continue;
          h.animPhase = 'victory';
          const hop = Math.abs(Math.sin(this.time * 4.8 + h.animSeed));
          h.jumpY = -Math.pow(hop, 1.35) * 0.042;
          h.tilt = Math.sin(this.time * 4.8 + h.animSeed) * 0.03;
          h.scaleX = hop < 0.18 ? 1.07 : 0.97;
          h.scaleY = hop < 0.18 ? 0.92 : 1.04;
          if (Math.random() < rawDt * 6) {
            this.particles.push({
              x: h.x + (Math.random() - 0.5) * 0.09,
              y: h.y - 0.12 - Math.random() * 0.16,
              vx: (Math.random() - 0.5) * 0.045,
              vy: -0.095,
              size: 1.9,
              color: h.def.accent,
              life: 0.7,
              maxLife: 0.7,
              gravity: 0,
              kind: h.def.id === 'sera' && Math.random() < 0.4 ? 'feather' : 'petal',
            });
          }
        }
      }
      return;
    }

    if (this.pendingSlashes.length > 0) {
      for (let i = this.pendingSlashes.length - 1; i >= 0; i--) {
        const ps = this.pendingSlashes[i];
        ps.delay -= dt;
        if (ps.delay <= 0) {
          this.pendingSlashes.splice(i, 1);
          this.fireRiftSlash(ps);
        }
      }
    }

    if (this.pendingHits.length > 0) {
      for (let i = this.pendingHits.length - 1; i >= 0; i--) {
        const ph = this.pendingHits[i];
        ph.delay -= dt;
        if (ph.delay <= 0) {
          this.pendingHits.splice(i, 1);
          const target =
            this.enemies.find((e) => e.uid === ph.targetUid && e.state !== 'dead') ??
            this.enemies.find((e) => e.state !== 'dead');
          if (target) {
            sfx.playSlash();
            this.effects.push({
              kind: 'slash',
              x: target.x - (target.def.isBoss ? 0.04 : 0.02),
              y: target.y - (target.def.isBoss ? 0.19 : 0.12),
              angle: 0.72,
              radius: ph.isCrit ? 82 : 62,
              color: ph.tint,
              secondary: '#ffffff',
              timer: 0,
              duration: 0.28,
            });
            this.damageEnemy(
              target,
              ph.damage,
              ph.isCrit,
              ph.tint,
              ph.isCrit,
              ph.isCrit ? 'crit' : 'skill',
              true,
              ph.heroId,
            );
            if (target.state !== 'dead') {
              applyOrRefreshStatus(target.statuses, 'frost', 4.5);
              if (ph.isCrit) {
                applyOrRefreshStatus(
                  target.statuses,
                  'bleed',
                  4.5,
                  Math.max(10, Math.round(ph.damage * 0.2)),
                );
              }
            }
          }
        }
      }
    }

    this.updateStatuses(dt);
    this.updateHeroes(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.checkBattleProgress(dt);

    this.hudAccum += rawDt;
    if (this.hudAccum >= 0.06) {
      this.hudAccum = 0;
      this.emitHud();
    }
  }

  private updateStatuses(dt: number): void {
    for (const h of this.heroes) {
      for (let i = h.statuses.length - 1; i >= 0; i--) {
        const st = h.statuses[i];
        st.timer -= dt;
        if (st.timer <= 0 || !h.alive) h.statuses.splice(i, 1);
      }
    }
    for (const e of this.enemies) {
      if (e.barBreakFlash > 0) e.barBreakFlash = Math.max(0, e.barBreakFlash - dt);
      if (e.state === 'dead') {
        e.statuses.length = 0;
        continue;
      }
      for (let i = e.statuses.length - 1; i >= 0; i--) {
        const st = e.statuses[i];
        st.timer -= dt;
        if ((st.id === 'burn' || st.id === 'bleed') && (st.power ?? 0) > 0) {
          st.tickAccum = (st.tickAccum ?? 0) + dt;
          const period = st.id === 'burn' ? 1.0 : 1.1;
          if (st.tickAccum >= period) {
            st.tickAccum -= period;
            const meta = STATUS_META[st.id];
            this.damageEnemy(
              e,
              Math.max(6, Math.round(st.power ?? 10)),
              false,
              meta.color,
              false,
              'status',
              false,
            );
            if ((e.state as string) === 'dead') break;
          }
        }
        if (st.timer <= 0) e.statuses.splice(i, 1);
      }
    }
  }

  private fireRiftSlash(ps: PendingSlash): void {
    const isFinale = ps.index === ps.total - 1;
    const angles = [
      [0.48, 0.85, 0.94, 0.36],
      [0.95, 0.78, 0.5, 0.34],
      [0.52, 0.46, 0.96, 0.76],
      [0.88, 0.3, 0.54, 0.86],
      [0.46, 0.66, 0.98, 0.58],
      [0.64, 0.88, 0.86, 0.3],
      [0.42, 0.84, 0.99, 0.28],
    ];
    const [x1, y1, x2, y2] = angles[ps.index % angles.length];

    const velian = this.heroes.find((h) => h.def.id === 'velian');
    if (velian && velian.alive) {
      this.pushHeroAfterimage(velian, 0.95);
      const warpSpots = [
        [0.56, 0.78, -0.04],
        [0.82, 0.73, -0.09],
        [0.6, 0.82, -0.02],
        [0.74, 0.75, -0.11],
        [0.54, 0.76, -0.05],
        [0.84, 0.81, -0.04],
        [0.64, 0.8, -0.08],
      ];
      const [wx, wy, wj] = warpSpots[ps.index % warpSpots.length];
      velian.x = wx;
      velian.y = wy;
      velian.jumpY = wj;
      velian.tilt = ps.index % 2 === 0 ? 0.14 : -0.08;
      this.pushHeroAfterimage(velian, 0.78);
      if (isFinale) {
        velian.animPhase = 'retreat';
        velian.phaseTimer = 0;
        velian.phaseDuration = 0.28;
        velian.startX = velian.x;
        velian.startY = velian.y;
        velian.destX = velian.baseX;
        velian.destY = velian.baseY;
      }
    }

    this.effects.push({
      kind: 'rift_cut',
      x: x1,
      y: y1,
      x2,
      y2,
      radius: isFinale ? (ps.isEx ? 38 : 32) : 20,
      color: ps.isEx && ps.index % 3 === 0 ? '#ff8cc2' : ps.index % 2 === 0 ? '#78e0ff' : '#c08cff',
      secondary: isFinale ? '#ffffff' : '#6c42d9',
      timer: 0,
      duration: isFinale ? 0.62 : 0.38,
    });
    this.addShake(isFinale ? 0.42 : 0.14, isFinale ? (ps.isEx ? 16 : 13) : 5.5);
    if (isFinale) {
      this.hitStopTimer = ps.isEx ? 0.085 : 0.065;
      this.cameraZoom = ps.isEx ? 1.07 : 1.045;
      this.screenFlash = ps.isEx ? 0.7 : 0.54;
      this.screenFlashColor = ps.isEx ? '#ffd8f0' : '#c2f0ff';
      this.effects.push({
        kind: 'ground_ring',
        x: 0.74,
        y: 0.81,
        radius: ps.isEx ? 430 : 360,
        color: '#82e0ff',
        secondary: '#c496ff',
        timer: 0,
        duration: 0.58,
      });
      this.effects.push({
        kind: 'cracks',
        x: 0.74,
        y: 0.81,
        radius: ps.isEx ? 250 : 210,
        color: '#86d8ff',
        secondary: '#ffffff',
        timer: 0,
        duration: 0.9,
      });
      // #033 #036 #040 Void floor slashes, RGB chromatic shockwave & 45ms B/W impact frame on final slash!
      this.pushDecal(ps.isEx ? 'scorch_ex' : 'slash_void', 0.72, 0.81, ps.isEx ? 195 : 155, 6.0);
      this.triggerChromatic(0.72, 0.62, ps.isEx ? 0.16 : 0.13);
      this.triggerBwImpact(0.72, 0.6, 0.048);
      this.targetPanX = 0.026;
      this.weather.applyWindImpulse(0.68, 0.76, 1.0, 0.45);
    }

    for (const e of this.enemies) {
      if (e.state !== 'dead') {
        const crit = isFinale || ps.index % 2 === 0;
        this.damageEnemy(
          e,
          ps.damage,
          crit,
          ps.isEx && isFinale ? '#ffe8a8' : '#9ae6ff',
          false,
          ps.isEx && isFinale ? 'ex' : crit ? 'crit' : 'normal',
          true,
          'velian',
        );
        if (isFinale && e.hp > 0) {
          applyOrRefreshStatus(e.statuses, 'rift', ps.isEx ? 6.5 : 4.5);
          if (ps.isEx) applyOrRefreshStatus(e.statuses, 'frost', 5.0);
        }
        this.burstParticles(
          e.x,
          e.y - (e.def.isBoss ? 0.2 : 0.14),
          ps.index % 2 === 0 ? '#82e0ff' : '#c898ff',
          isFinale ? 18 : 7,
          'shard',
        );
      }
    }
  }

  private stepHeroEnter(h: BattleHero, dt: number): void {
    h.phaseTimer += dt;
    const p = Math.min(1, h.phaseTimer / h.phaseDuration);
    const e = easeOutCubic(p);
    h.x = h.startX + (h.destX - h.startX) * e;
    h.y = h.baseY;
    const stride = Math.abs(Math.sin(p * Math.PI * 3.5));
    h.jumpY = -stride * 0.032 * (1 - p * 0.4);
    h.tilt = 0.1 * (1 - p * 0.65);
    h.scaleX = 1.04 - stride * 0.05;
    h.scaleY = 0.96 + stride * 0.06;

    h.stepAccum += dt;
    if (h.stepAccum >= 0.14) {
      h.stepAccum = 0;
      this.spawnDust(h.x - 0.02, h.y, 3);
    }

    if (p >= 1) {
      h.x = h.baseX;
      h.jumpY = 0;
      h.tilt = 0;
      h.animPhase = 'idle';
      this.spawnDust(h.x, h.y, 5);
    }
  }

  private stepHeroIdle(h: BattleHero): void {
    const breath = Math.sin(this.time * 4.2 + h.animSeed);
    h.x += (h.baseX - h.x) * 0.18;
    h.y += (h.baseY - h.y) * 0.18;
    h.jumpY = h.def.id === 'elya' ? -Math.abs(Math.sin(this.time * 2.5)) * 0.008 : 0;
    h.scaleX = 1 - breath * 0.02;
    h.scaleY = 1 + breath * 0.03;
    h.tilt = Math.sin(this.time * 2.1 + h.animSeed) * 0.014;
  }

  private pushHeroAfterimage(h: BattleHero, alpha = 0.85): void {
    const pose = resolveHeroPose(h);
    h.afterimages.push({
      x: h.x + h.recoilX,
      y: h.y,
      jumpY: h.jumpY,
      image: pose.src,
      heightScale: pose.hScale,
      anchorX: pose.anchorX,
      alpha,
    });
  }

  private updateHeroes(dt: number): void {
    const readyEnemies = this.enemies.filter((e) => e.state !== 'dead' && e.state !== 'enter');
    // Respect player's 1-click tactical focus reticle first (#011)
    const focusedTarget =
      this.focusedEnemyUid !== null
        ? readyEnemies.find((e) => e.uid === this.focusedEnemyUid) ?? null
        : null;
    const frontEnemy =
      focusedTarget ?? readyEnemies.slice().sort((a, b) => a.x - b.x)[0] ?? null;

    // #099 Floating Squad Familiar spell cast every 15 seconds
    this.familiarCastFlash = Math.max(0, this.familiarCastFlash - dt * 1.9);
    if (this.familiarDef && frontEnemy && !this.finished) {
      this.familiarTimer += dt;
      if (this.familiarTimer >= this.familiarDef.cooldownSec) {
        this.familiarTimer -= this.familiarDef.cooldownSec;
        this.castFamiliarSkill(this.familiarDef, readyEnemies, frontEnemy);
      }
    }

    for (const h of this.heroes) {
      h.hitFlash = Math.max(0, h.hitFlash - dt);
      h.hitJitter = Math.max(0, h.hitJitter - dt);
      h.healFlash = Math.max(0, h.healFlash - dt);
      h.atkBuffTimer = Math.max(0, h.atkBuffTimer - dt);
      h.counterCd = Math.max(0, h.counterCd - dt);
      h.recoilX *= Math.pow(0.0008, dt);

      // #089 Vélian passive decay: Soif d'Éclipse (4s stack timer)
      if (h.passiveStackTimer > 0) {
        h.passiveStackTimer = Math.max(0, h.passiveStackTimer - dt);
        if (h.passiveStackTimer <= 0) h.passiveStacks = 0;
      }

      // #089 Séra passive: Serment du Pont (+30% DEF if any living ally < 50% HP, or < 60% with Rempart Sacré)
      if (h.def.id === 'sera' && h.alive) {
        const thresh = h.specId === 'sera_bastion' ? 0.6 : 0.5;
        h.passiveActive = this.heroes.some((a) => a.alive && a.hp / a.maxHp < thresh);
      } else {
        h.passiveActive = false;
      }

      // #089 Élya passive: Battement Astral (+12% bonus energy to whole team every 10s!)
      if (h.def.id === 'elya' && h.alive && frontEnemy && h.animPhase !== 'enter') {
        h.passivePulseTimer += dt;
        if (h.passivePulseTimer >= 10) {
          h.passivePulseTimer -= 10;
          for (const ally of this.heroes) {
            if (!ally.alive) continue;
            this.gainEnergy(ally, 12);
          }
          this.burstParticles(h.x, h.y - 0.2, '#d89eff', 12, 'spark');
          this.spawnPopup(
            h.x,
            h.y - 0.34,
            '+12% ÉN.',
            '#e0b0ff',
            15,
            true,
            false,
            '✦ BATTEMENT ASTRAL',
            'skill',
          );
          // #095 Spec B (Impératrice de la Brèche): also blasts all enemies for 85% ATK!
          if (h.specId === 'elya_empress') {
            for (const e of readyEnemies) {
              const sd = Math.round(h.atk * 0.85 * (1 + h.armorPenPct * 0.0045));
              this.damageEnemy(e, sd, false, '#e09eff', false, 'skill', true, 'elya');
            }
          }
        }
      }

      // Solenne passive: Halo d’Éclipse — regen 3% max HP every 6s (5% with Aube Cramoisie)
      if (h.def.id === 'solenne' && h.alive && frontEnemy && h.animPhase !== 'enter') {
        h.passivePulseTimer += dt;
        if (h.passivePulseTimer >= 6) {
          h.passivePulseTimer -= 6;
          const pct = h.specId === 'solenne_dawn' ? 0.05 : 0.03;
          const heal = Math.round(h.maxHp * pct);
          const before = h.hp;
          h.hp = Math.min(h.maxHp, h.hp + heal);
          const actual = Math.max(0, h.hp - before);
          this.heroStatsMap.solenne.healing += actual;
          h.displayHp = Math.max(h.displayHp, h.hp);
          h.healFlash = 0.42;
          if (actual > 0) {
            this.spawnPopup(h.x, h.y - 0.3, `+${actual}`, '#ff9fc2', 16, true, false, 'HALO', 'heal');
          }
          this.burstParticles(h.x, h.y - 0.14, '#ff8fb0', 10, 'petal');
        }
      }

      // Théra passive: Hymne des Marées — régénération d’équipe toutes les 8 s.
      if (h.def.id === 'thera' && h.alive && frontEnemy && h.animPhase !== 'enter') {
        h.passivePulseTimer += dt;
        if (h.passivePulseTimer >= 8) {
          h.passivePulseTimer -= 8;
          const pct = h.specId === 'thera_tide' ? 0.03 : 0.02;
          for (const ally of this.heroes) {
            if (!ally.alive) continue;
            const heal = Math.round(ally.maxHp * pct);
            const before = ally.hp;
            ally.hp = Math.min(ally.maxHp, ally.hp + heal);
            this.heroStatsMap.thera.healing += Math.max(0, ally.hp - before);
            ally.displayHp = Math.max(ally.displayHp, ally.hp);
            ally.healFlash = 0.35;
            if (heal > 0) {
              this.spawnPopup(ally.x, ally.y - 0.24, `+${heal}`, '#8ff3ff', 14, false, false, 'MARÉE', 'heal');
            }
          }
        }
      }

      for (let i = h.afterimages.length - 1; i >= 0; i--) {
        h.afterimages[i].alpha -= dt * 4.6;
        if (h.afterimages[i].alpha <= 0) h.afterimages.splice(i, 1);
      }

      if (!h.alive) {
        h.jumpY = 0;
        h.tilt = -0.14;
        h.scaleX = 1.03;
        h.scaleY = 0.94;
        h.reviveTimer -= dt;
        if (h.reviveTimer <= 0) {
          h.alive = true;
          h.x = h.baseX;
          h.y = h.baseY;
          h.tilt = 0;
          h.animPhase = 'idle';
          h.hp = Math.round(h.maxHp * 0.42);
          h.displayHp = h.hp;
          this.spawnPopup(h.x, h.y - 0.25, 'RETOUR', '#a8ffe0', 18, true, false, undefined, 'heal');
          this.spawnDust(h.x, h.y, 6);
        }
        continue;
      }

      if (frontEnemy && h.animPhase !== 'enter') {
        this.gainEnergy(h, 6.8 * dt);
      }

      if (
        playerStore.snapshot.autoUlti &&
        h.energy >= 100 &&
        frontEnemy &&
        h.animPhase === 'idle' &&
        !this.cutIn
      ) {
        const shouldUse =
          h.def.id === 'elya'
            ? this.heroes.some((a) => !a.alive || a.hp < a.maxHp * 0.82 || a.atkBuffTimer <= 0)
            : true;
        if (shouldUse && this.triggerUlti(h.def.id)) return;
      }

      if (h.animPhase === 'enter') {
        this.stepHeroEnter(h, dt);
        continue;
      }

      if (h.animPhase === 'windup') {
        h.phaseTimer += dt;
        const p = Math.min(1, h.phaseTimer / h.phaseDuration);
        if (h.def.isMelee) {
          h.x = h.baseX - Math.sin(p * Math.PI * 0.65) * 0.025;
          h.scaleX = 1 + p * 0.11;
          h.scaleY = 1 - p * 0.13;
          h.tilt = -0.09 * p;
          h.jumpY = 0;
        } else {
          h.jumpY = -p * 0.032;
          h.scaleX = 1 - p * 0.04;
          h.scaleY = 1 + p * 0.05;
          h.tilt = -0.04 * p;
        }
        if (p >= 1) {
          const target =
            this.enemies.find((e) => e.uid === h.targetUid && e.state !== 'dead') ?? frontEnemy;
          if (!target) {
            h.animPhase = 'idle';
            continue;
          }
          h.targetUid = target.uid;
          h.strikeHitDone = false;
          if (h.def.isMelee) {
            h.animPhase = 'dash';
            h.phaseTimer = 0;
            h.phaseDuration = 0.15;
            h.startX = h.x;
            h.startY = h.y;
            const standOff = target.def.isBoss ? 0.19 : 0.125;
            h.destX = Math.max(h.baseX + 0.08, target.targetX - standOff);
            h.destY = target.targetY;
            h.stepAccum = 0;
            this.spawnDust(h.x, h.y, 6);
          } else {
            h.animPhase = 'strike';
            h.phaseTimer = 0;
            h.phaseDuration = 0.34;
          }
        }
        continue;
      }

      if (h.animPhase === 'dash') {
        h.phaseTimer += dt;
        const p = Math.min(1, h.phaseTimer / h.phaseDuration);
        const e = easeInOutQuad(p);
        h.x = h.startX + (h.destX - h.startX) * e;
        h.y = h.startY + (h.destY - h.startY) * e;
        h.jumpY = -Math.sin(p * Math.PI) * 0.035;
        h.tilt = 0.16;
        h.scaleX = 1.1;
        h.scaleY = 0.92;

        h.stepAccum += dt;
        if (h.stepAccum >= 0.04) {
          h.stepAccum = 0;
          this.pushHeroAfterimage(h, 0.82);
          this.spawnDust(h.x - 0.02, h.y, 2);
          // #042 Dash wind blows nearby petals & feathers on the arena floor + #027 parallax pull
          this.weather.applyWindImpulse(h.x, h.y, 0.65, 0.16);
          this.targetPanX = Math.max(this.targetPanX, 0.018);
        }

        if (p >= 1) {
          h.x = h.destX;
          h.y = h.destY;
          h.jumpY = 0;
          h.animPhase = 'strike';
          h.phaseTimer = 0;
          h.phaseDuration = 0.31;
          this.spawnDust(h.x, h.y, 5);
        }
        continue;
      }

      if (h.animPhase === 'strike') {
        h.phaseTimer += dt;
        const p = Math.min(1, h.phaseTimer / h.phaseDuration);
        if (h.def.isMelee) {
          const snapPunch = p < 0.22 ? 1 + (1 - p / 0.22) * 0.09 : 1;
          h.scaleX = snapPunch;
          h.scaleY = 1 / snapPunch;
          h.tilt = 0.06 * (1 - p);
          h.jumpY = -Math.sin(Math.min(1, p * 2) * Math.PI) * 0.012;
        } else {
          h.jumpY = -0.036 * (1 - p * 0.6);
          h.x = h.baseX + Math.sin(p * Math.PI) * 0.024;
          h.tilt = 0.05 * Math.sin(p * Math.PI);
          h.scaleX = 1 + Math.sin(p * Math.PI) * 0.04;
          h.scaleY = 1.03;
        }

        if (!h.strikeHitDone && p >= 0.14) {
          h.strikeHitDone = true;
          const target =
            this.enemies.find((e) => e.uid === h.targetUid && e.state !== 'dead') ?? frontEnemy;
          if (target) this.deliverHeroHit(h, target);
        }

        if (p >= 1) {
          if (h.def.isMelee) {
            h.animPhase = 'retreat';
            h.phaseTimer = 0;
            h.phaseDuration = 0.26;
            h.startX = h.x;
            h.startY = h.y;
            h.destX = h.baseX;
            h.destY = h.baseY;
            h.stepAccum = 0;
            this.spawnDust(h.x, h.y, 4);
          } else {
            h.x = h.baseX;
            h.y = h.baseY;
            h.jumpY = 0;
            h.tilt = 0;
            h.animPhase = 'idle';
          }
        }
        continue;
      }

      if (h.animPhase === 'retreat') {
        h.phaseTimer += dt;
        const p = Math.min(1, h.phaseTimer / h.phaseDuration);
        const e = easeOutCubic(p);
        h.x = h.startX + (h.destX - h.startX) * e;
        h.y = h.startY + (h.destY - h.startY) * e;
        h.jumpY = -Math.sin(p * Math.PI) * 0.082;
        h.tilt = -0.1 * Math.sin(p * Math.PI);
        h.scaleX = 0.96;
        h.scaleY = 1.05;

        h.stepAccum += dt;
        if (h.stepAccum >= 0.07) {
          h.stepAccum = 0;
          this.pushHeroAfterimage(h, 0.42);
        }

        if (p >= 1) {
          h.x = h.baseX;
          h.y = h.baseY;
          h.jumpY = 0;
          h.tilt = 0;
          h.scaleX = 1.08;
          h.scaleY = 0.92;
          h.animPhase = 'idle';
          this.spawnDust(h.x, h.y, 5);
        }
        continue;
      }

      if (h.animPhase === 'ulti') {
        h.phaseTimer += dt;
        const p = Math.min(1, h.phaseTimer / h.phaseDuration);
        if (h.def.id === 'sera') {
          h.jumpY = p < 0.25 ? -Math.sin((p / 0.25) * Math.PI) * 0.045 : 0;
          h.scaleX = 1.04;
          h.scaleY = 1.04;
          h.tilt = 0;
        } else if (h.def.id === 'elya') {
          h.jumpY = -Math.sin(p * Math.PI) * 0.095;
          h.scaleX = 1.02;
          h.scaleY = 1.05;
          h.tilt = Math.sin(p * Math.PI * 2) * 0.03;
        }
        if (p >= 1) {
          if (Math.hypot(h.x - h.baseX, h.y - h.baseY) > 0.02) {
            h.animPhase = 'retreat';
            h.phaseTimer = 0;
            h.phaseDuration = 0.24;
            h.startX = h.x;
            h.startY = h.y;
            h.destX = h.baseX;
            h.destY = h.baseY;
          } else {
            h.x = h.baseX;
            h.y = h.baseY;
            h.jumpY = 0;
            h.tilt = 0;
            h.animPhase = 'idle';
          }
        }
        continue;
      }

      // IDLE
      this.stepHeroIdle(h);
      if (!frontEnemy) continue;

      const haste =
        (h.atkBuffTimer > 0 ? h.hasteBuffMult : 1) *
        (1 + (h.def.id === 'velian' ? h.passiveStacks * 0.06 : 0)); // #089 Vélian Soif d'Éclipse (+6% × 5)
      h.atkTimer -= dt * haste;
      if (h.atkTimer <= 0) {
        h.atkTimer = h.atkInterval * (0.92 + Math.random() * 0.16);
        h.targetUid = frontEnemy.uid;
        // Every 4th basic attack triggers the hero's signature secondary auto-skill (#018)
        h.attackCounter += 1;
        const skillMeta = SECONDARY_SKILLS[h.def.id];
        if (h.attackCounter >= skillMeta.everyHits) {
          h.attackCounter = 0;
          h.pendingSecondary = true;
        } else {
          h.pendingSecondary = false;
        }
        h.animPhase = 'windup';
        h.phaseTimer = 0;
        h.phaseDuration = h.def.isMelee ? 0.13 : 0.15;
        this.spawnDust(h.x, h.y, h.pendingSecondary ? 6 : 3);
      }
    }
  }

  private deliverHeroHit(h: BattleHero, target: BattleEnemy): void {
    const buff = h.atkBuffTimer > 0 ? h.atkBuffMult : 1;
    const isSecondary = h.pendingSecondary;
    h.pendingSecondary = false;
    const isCrit = Math.random() < h.critChance + (isSecondary ? 0.1 : 0);
    const variance = 0.92 + Math.random() * 0.16;

    if (isSecondary) {
      const sk = SECONDARY_SKILLS[h.def.id];
      sfx.playSecondarySkill(h.def.realm);
      this.gainEnergy(h, 24);
      this.spawnPopup(
        h.x,
        h.y - 0.31,
        sk.name,
        sk.color,
        14,
        true,
        false,
        '✦ COMP.',
        'skill',
      );

      if (h.def.id === 'sera') {
        // FRAPPE BOUCLIER: 165% ATK + self shield + Brûlure Solaire + Blind
        const dmg = Math.round(h.atk * buff * variance * 1.65 * (isCrit ? 1.75 : 1));
        const selfShield = Math.round(h.maxHp * 0.14);
        h.shield = Math.min(Math.round(h.maxHp * 1.4), h.shield + selfShield);
        this.spawnPopup(h.x, h.y - 0.24, `+${selfShield}`, '#8be4ff', 17, true, false, 'BOUCLIER', 'shield');
        this.effects.push({
          kind: 'slash',
          x: target.x - (target.def.isBoss ? 0.05 : 0.025),
          y: target.y - (target.def.isBoss ? 0.21 : 0.14),
          angle: 0.12,
          radius: 90,
          color: '#ffd966',
          secondary: '#ffffff',
          timer: 0,
          duration: 0.34,
        });
        this.effects.push({
          kind: 'ground_ring',
          x: target.x,
          y: target.y,
          radius: 175,
          color: '#ffae42',
          secondary: '#fff4c2',
          timer: 0,
          duration: 0.4,
        });
        this.addShake(0.20, 8);
        this.damageEnemy(target, dmg, isCrit, '#ffd966', isCrit, isCrit ? 'crit' : 'skill', true, 'sera');
        if (target.state !== 'dead') {
          applyOrRefreshStatus(
            target.statuses,
            'burn',
            4.5,
            Math.max(10, Math.round(h.atk * 0.28)),
          );
          if (!target.def.isBoss || Math.random() < 0.4) {
            applyOrRefreshStatus(target.statuses, 'blind', 3.5);
          }
        }
        return;
      }

      if (h.def.id === 'velian') {
        // DOUBLE ENTAILLE: 2 rapid cuts (95% + 110% ATK) + Givre d'Éclipse + Saignement on crit
        const dmg1 = Math.round(h.atk * buff * variance * 0.95 * (isCrit ? 1.75 : 1));
        const isCrit2 = Math.random() < h.critChance + 0.15;
        const dmg2 = Math.round(h.atk * buff * (0.94 + Math.random() * 0.12) * 1.1 * (isCrit2 ? 1.75 : 1));
        sfx.playSlash();
        this.effects.push({
          kind: 'slash',
          x: target.x - (target.def.isBoss ? 0.05 : 0.025),
          y: target.y - (target.def.isBoss ? 0.22 : 0.15),
          angle: -0.68,
          radius: 78,
          color: '#7ce4ff',
          secondary: '#ffffff',
          timer: 0,
          duration: 0.28,
        });
        this.damageEnemy(target, dmg1, isCrit, '#8ce8ff', false, isCrit ? 'crit' : 'skill', true, 'velian');
        if (target.state !== 'dead') {
          applyOrRefreshStatus(target.statuses, 'frost', 4.5);
          if (isCrit) {
            applyOrRefreshStatus(target.statuses, 'bleed', 4.5, Math.max(10, Math.round(h.atk * 0.24)));
          }
        }
        this.pendingHits.push({
          delay: 0.11,
          heroId: 'velian',
          targetUid: target.uid,
          damage: dmg2,
          isCrit: isCrit2,
          tint: '#c898ff',
        });
        return;
      }

      if (h.def.id === 'kael') {
        // FLÈCHE PERFORANTE: 175% ATK + Saignement, +15% crit chance on the shot
        const shotCrit = isCrit || Math.random() < 0.15;
        const dmg = Math.round(h.atk * buff * variance * 1.75 * (shotCrit ? 1.75 : 1));
        sfx.playSlash();
        this.effects.push({
          kind: 'light_arrow',
          x: h.x + 0.055,
          y: h.y - 0.19,
          x2: Math.min(1.08, target.x + (target.def.isBoss ? 0.22 : 0.16)),
          y2: target.y - (target.def.isBoss ? 0.21 : 0.15),
          radius: target.def.isBoss ? 160 : 115,
          color: '#8affdf',
          secondary: '#fff5bd',
          timer: 0,
          duration: 0.42,
        });
        this.effects.push({
          kind: 'astrolabe',
          x: h.x + 0.035,
          y: h.y - 0.06,
          radius: 92,
          color: '#7df2c8',
          secondary: '#fff3b0',
          timer: 0,
          duration: 0.34,
        });
        this.damageEnemy(target, dmg, shotCrit, '#9dffda', shotCrit, shotCrit ? 'crit' : 'skill', true, 'kael');
        if (target.state !== 'dead') {
          applyOrRefreshStatus(target.statuses, 'bleed', 4.5, Math.max(12, Math.round(h.atk * 0.3)));
          applyOrRefreshStatus(target.statuses, 'blind', 2.4);
        }
        this.burstParticles(target.x, target.y - 0.12, '#7df2c8', 10, 'spark');
        return;
      }

      if (h.def.id === 'nael') {
        // CHARGE CENDRÉE: 190% ATK + Brûlure + soin de braise sur Naél.
        const rageThreshold = h.specId === 'nael_inferno' ? 0.7 : 0.6;
        const rage = h.hp / h.maxHp < rageThreshold ? 1.18 : 1;
        const dmg = Math.round(h.atk * buff * variance * 1.9 * rage * (isCrit ? 1.75 : 1));
        this.effects.push({
          kind: 'slash',
          x: target.x - 0.03,
          y: target.y - 0.16,
          angle: -0.35,
          radius: 118,
          color: '#ff9a52',
          secondary: '#fff0c2',
          timer: 0,
          duration: 0.38,
        });
        this.damageEnemy(target, dmg, isCrit, '#ffad66', isCrit, isCrit ? 'crit' : 'skill', true, 'nael');
        if (target.state !== 'dead') {
          applyOrRefreshStatus(target.statuses, 'burn', 5.5, Math.max(12, Math.round(h.atk * 0.34)));
        }
        const heal = Math.round(h.maxHp * 0.12);
        const before = h.hp;
        h.hp = Math.min(h.maxHp, h.hp + heal);
        this.heroStatsMap.nael.healing += Math.max(0, h.hp - before);
        h.displayHp = Math.max(h.displayHp, h.hp);
        h.healFlash = 0.42;
        this.spawnPopup(h.x, h.y - 0.25, `+${heal}`, '#ffbd7d', 17, true, false, 'BRAISE', 'heal');
        return;
      }

      if (h.def.id === 'thera') {
        // VAGUE D’AURORE: 125% ATK + soin ciblé + hâte brève pour l’équipe.
        const dmg = Math.round(h.atk * buff * variance * 1.25 * (isCrit ? 1.75 : 1));
        this.effects.push({
          kind: 'heal_wave',
          x: target.x,
          y: target.y - 0.14,
          radius: 150,
          color: '#77e8ff',
          secondary: '#fff2b8',
          timer: 0,
          duration: 0.52,
        });
        this.damageEnemy(target, dmg, isCrit, '#a8f4ff', isCrit, isCrit ? 'crit' : 'skill', true, 'thera');
        const wounded = this.heroes
          .filter((a) => a.alive)
          .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
        if (wounded) {
          const heal = Math.round(wounded.maxHp * 0.12);
          const before = wounded.hp;
          wounded.hp = Math.min(wounded.maxHp, wounded.hp + heal);
          this.heroStatsMap.thera.healing += Math.max(0, wounded.hp - before);
          wounded.displayHp = Math.max(wounded.displayHp, wounded.hp);
          wounded.healFlash = 0.42;
          this.spawnPopup(wounded.x, wounded.y - 0.25, `+${heal}`, '#8ff3ff', 17, true, false, 'SOIN', 'heal');
        }
        for (const ally of this.heroes) {
          if (!ally.alive) continue;
          const hadAtkBuff = ally.atkBuffTimer > 0;
          if (!hadAtkBuff) ally.atkBuffMult = 1;
          ally.hasteBuffMult = hadAtkBuff ? Math.max(ally.hasteBuffMult, 1.18) : 1.18;
          ally.atkBuffTimer = Math.max(ally.atkBuffTimer, 3);
        }
        return;
      }

      if (h.def.id === 'solenne') {
        // LANCE LUNAIRE: 130% ATK + Faille + soigne l’allié le plus blessé 12% PV
        const dmg = Math.round(h.atk * buff * variance * 1.3 * (isCrit ? 1.75 : 1));
        this.effects.push({
          kind: 'eclipse',
          x: target.x,
          y: target.y - (target.def.isBoss ? 0.22 : 0.17),
          radius: target.def.isBoss ? 220 : 155,
          color: '#f075ad',
          secondary: '#bda2ff',
          timer: 0,
          duration: 0.72,
        });
        this.effects.push({
          kind: 'ground_ring',
          x: target.x,
          y: target.y,
          radius: 150,
          color: '#ff8fb0',
          secondary: '#fff0f5',
          timer: 0,
          duration: 0.38,
        });
        this.damageEnemy(target, dmg, isCrit, '#ff9fc2', isCrit, isCrit ? 'crit' : 'skill', true, 'solenne');
        if (target.state !== 'dead') {
          applyOrRefreshStatus(target.statuses, 'rift', 4.5);
        }
        const wounded = this.heroes
          .filter((a) => a.alive)
          .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
        if (wounded) {
          const heal = Math.round(wounded.maxHp * 0.12);
          const before = wounded.hp;
          wounded.hp = Math.min(wounded.maxHp, wounded.hp + heal);
          this.heroStatsMap.solenne.healing += Math.max(0, wounded.hp - before);
          wounded.displayHp = Math.max(wounded.displayHp, wounded.hp);
          wounded.healFlash = 0.4;
          this.spawnPopup(wounded.x, wounded.y - 0.25, `+${heal}`, '#ff9fc2', 17, true, false, 'SOIN', 'heal');
        }
        return;
      }

      if (h.def.id === 'novaria') {
        // TIR ASTRAL: 185% ATK sniper perçant en ligne droite + Faille
        const dmg2 = Math.round(h.atk * buff * variance * 1.85 * (isCrit ? 1.75 : 1));
        sfx.playSlash();
        this.effects.push({
          kind: 'light_arrow',
          x: h.x + 0.08,
          y: h.y - 0.18,
          x2: Math.min(1.08, target.x + (target.def.isBoss ? 0.22 : 0.16)),
          y2: target.y - (target.def.isBoss ? 0.21 : 0.15),
          radius: target.def.isBoss ? 150 : 110,
          color: '#a48fff',
          secondary: '#d9c6ff',
          timer: 0,
          duration: 0.42,
        });
        this.effects.push({
          kind: 'astrolabe',
          x: h.x + 0.03,
          y: h.y - 0.08,
          radius: 88,
          color: '#a48fff',
          secondary: '#7bb4ff',
          timer: 0,
          duration: 0.32,
        });
        this.damageEnemy(target, dmg2, isCrit, '#b9a6ff', isCrit, isCrit ? 'crit' : 'skill', true, 'novaria');
        if (target.state !== 'dead') {
          applyOrRefreshStatus(target.statuses, 'rift', 5);
          applyOrRefreshStatus(target.statuses, 'blind', 3.5);
        }
        this.burstParticles(target.x, target.y - 0.14, '#a48fff', 10, 'spark');
        return;
      }

      if (h.def.id === 'lyra') {
        const dmg = Math.round(h.atk * buff * variance * 1.4 * (isCrit ? 1.75 : 1));
        this.effects.push({ kind: 'slash', x: target.x - 0.02, y: target.y - 0.14, angle: 0.32, radius: 85, color: '#ffb7e5', secondary: '#ffffff', timer: 0, duration: 0.32 });
        this.effects.push({ kind: 'ground_ring', x: target.x, y: target.y, radius: 140, color: '#ffb7e5', secondary: '#7ce8ff', timer: 0, duration: 0.36 });
        this.damageEnemy(target, dmg, isCrit, '#ffc9f0', isCrit, isCrit ? 'crit' : 'skill', true, 'lyra');
        if (h.statuses.length > 0) h.statuses.shift();
        const sh = Math.round(h.maxHp * 0.12);
        h.shield = Math.min(Math.round(h.maxHp * 1.4), h.shield + sh);
        this.spawnPopup(h.x, h.y - 0.24, `+${sh}`, '#ffb7e5', 15, true, false, 'PRISME', 'shield');
        return;
      }

      if (h.def.id === 'kaizer') {
        const dmg = Math.round(h.atk * buff * variance * 2.1 * (isCrit ? 1.75 : 1));
        this.effects.push({ kind: 'slash', x: target.x - 0.03, y: target.y - 0.16, angle: -0.38, radius: 110, color: '#3a8cff', secondary: '#ffb7e5', timer: 0, duration: 0.38 });
        this.effects.push({ kind: 'ground_ring', x: target.x, y: target.y, radius: 155, color: '#3a8cff', secondary: '#ffffff', timer: 0, duration: 0.38 });
        this.damageEnemy(target, dmg, isCrit, '#77b8ff', isCrit, isCrit ? 'crit' : 'skill', true, 'kaizer');
        if (target.state !== 'dead') applyOrRefreshStatus(target.statuses, 'bleed', 5, Math.max(12, Math.round(h.atk * 0.30)));
        return;
      }

      if (h.def.id === 'nolan') {
        const dmg = Math.round(h.atk * buff * variance * 2.0 * (isCrit ? 1.75 : 1));
        this.effects.push({ kind: 'rift_cut', x: h.x + 0.06, y: h.y - 0.14, x2: target.x, y2: target.y - 0.14, radius: 16, color: '#00d1ff', secondary: '#ff4ecd', timer: 0, duration: 0.36 });
        this.effects.push({ kind: 'ground_ring', x: target.x, y: target.y, radius: 145, color: '#00d1ff', secondary: '#ffffff', timer: 0, duration: 0.34 });
        this.damageEnemy(target, dmg, isCrit, '#7ce8ff', isCrit, isCrit ? 'crit' : 'skill', true, 'nolan');
        if (target.state !== 'dead') applyOrRefreshStatus(target.statuses, 'rift', 5);
        this.pushHeroAfterimage(h, 0.72);
        return;
      }

      if (h.def.id === 'sinbad') {
        const dmg = Math.round(h.atk * buff * variance * 2.1 * (isCrit ? 1.75 : 1));
        this.effects.push({ kind: 'light_arrow', x: h.x + 0.06, y: h.y - 0.18, x2: target.x, y2: target.y - 0.14, radius: 14, color: '#ffd86b', secondary: '#2aa8ff', timer: 0, duration: 0.36 });
        this.effects.push({ kind: 'boss_burst', x: target.x, y: target.y - 0.12, radius: 140, color: '#2aa8ff', secondary: '#ffd86b', timer: 0, duration: 0.32 });
        this.damageEnemy(target, dmg, isCrit, '#ffe9a8', isCrit, isCrit ? 'crit' : 'skill', true, 'sinbad');
        if (target.state !== 'dead') applyOrRefreshStatus(target.statuses, 'stun', target.def.isBoss ? 1.6 : 2.6);
        return;
      }

      if (h.def.id === 'guts') {
        const dmg = Math.round(h.atk * buff * variance * 2.6 * (isCrit ? 1.75 : 1));
        this.effects.push({ kind: 'slash', x: target.x - 0.04, y: target.y - 0.15, angle: -0.32, radius: 118, color: '#e02020', secondary: '#ff6b30', timer: 0, duration: 0.36 });
        this.effects.push({ kind: 'ground_ring', x: target.x, y: target.y, radius: 150, color: '#e02020', secondary: '#ffffff', timer: 0, duration: 0.34 });
        this.addShake(0.18, 8);
        this.damageEnemy(target, dmg, isCrit, '#ff3a2a', isCrit, isCrit ? 'crit' : 'skill', true, 'guts');
        if (target.state !== 'dead') {
          applyOrRefreshStatus(target.statuses, 'bleed', 5.5, Math.max(16, Math.round(h.atk * 0.42)));
          applyOrRefreshStatus(target.statuses, 'rift', 4);
        }
        return;
      }

      // ÉLYA — ÉTOILE DE SOIN: 115% ATK orb applying Faille (-25% DEF) + heals lowest ally 16% max HP!
      const dmg = Math.round(h.atk * buff * variance * 1.15 * (isCrit ? 1.75 : 1));
      const sx = h.x + 0.075;
      const sy = h.y - 0.19;
      const tx = target.x;
      const ty = target.y - (target.def.isBoss ? 0.21 : 0.15);
      const dist = Math.hypot(tx - sx, ty - sy);
      const spd = 1.08;
      this.burstParticles(sx, sy, '#c89eff', 12, 'petal');
      this.projectiles.push({
        fromHero: true,
        x: sx,
        y: sy,
        vx: ((tx - sx) / dist) * spd,
        vy: ((ty - sy) / dist) * spd,
        targetUid: target.uid,
        damage: dmg,
        isCrit,
        isSecondary: true,
        applyStatus: { id: 'rift', duration: 4.5 },
        color: '#d498ff',
        coreColor: '#ffffff',
        life: dist / spd,
        radius: 11,
        trail: [],
        sourceHeroId: 'elya',
      });
      const wounded = this.heroes
        .filter((a) => a.alive)
        .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      if (wounded) {
        const heal = Math.round(wounded.maxHp * 0.16);
        const before = wounded.hp;
        wounded.hp = Math.min(wounded.maxHp, wounded.hp + heal);
        this.heroStatsMap.elya.healing += Math.max(0, wounded.hp - before) || Math.round(heal * 0.25);
        wounded.displayHp = Math.max(wounded.displayHp, wounded.hp);
        wounded.healFlash = 0.42;
        this.spawnPopup(wounded.x, wounded.y - 0.25, `+${heal}`, '#6effc2', 19, true, false, 'SOIN', 'heal');
        this.burstParticles(wounded.x, wounded.y - 0.14, '#88ffda', 12, 'petal');
      }
      return;
    }

    // Standard basic attack (#098 Crit Dmg %, Armor Pen %, Lifesteal % + #089 Vélian passive + #095 specs)
    const critMult = isCrit ? Math.max(1.25, h.critDmgPct / 100) : 1;
    const penBonus =
      1 + h.armorPenPct * 0.0045 + (isCrit && h.specId === 'velian_phantom' ? 0.14 : 0);
    const rageMult =
      h.def.id === 'nael' && h.hp / h.maxHp < (h.specId === 'nael_inferno' ? 0.7 : 0.6)
        ? 1.18
        : 1;
    const dmg = Math.round(h.atk * buff * variance * critMult * penBonus * rageMult);
    this.gainEnergy(h, 18);

    // #089 Vélian passive: Soif d'Éclipse (CRIT → +6% speed for 4s, up to ×5)
    if (isCrit && h.def.id === 'velian') {
      h.passiveStacks = Math.min(5, h.passiveStacks + 1);
      h.passiveStackTimer = 4.0;
    }

    // #098 Lifesteal % on melee hits
    const applyLifesteal = (dealt: number) => {
      if (h.lifestealPct <= 0 || !h.alive || h.hp >= h.maxHp) return;
      const heal = Math.max(1, Math.round((dealt * h.lifestealPct) / 100));
      h.hp = Math.min(h.maxHp, h.hp + heal);
      h.displayHp = Math.max(h.displayHp, h.hp);
      if (heal >= 8) {
        this.spawnPopup(h.x, h.y - 0.21, `+${heal}`, '#74ffbc', 12, false, false, undefined, 'heal');
      }
    };

    if (h.def.isMelee) {
      sfx.playSlash();
      this.effects.push({
        kind: 'slash',
        x: target.x - (target.def.isBoss ? 0.05 : 0.025),
        y: target.y - (target.def.isBoss ? 0.21 : 0.14),
        angle: (Math.random() - 0.5) * 0.45,
        radius: isCrit ? 76 : 54,
        color: h.def.accent,
        secondary: '#ffffff',
        timer: 0,
        duration: 0.26,
      });
      if (isCrit) {
        this.effects.push({
          kind: 'ground_ring',
          x: target.x,
          y: target.y,
          radius: 135,
          color: h.def.accent,
          secondary: '#ffffff',
          timer: 0,
          duration: 0.34,
        });
        this.cameraZoom = Math.max(this.cameraZoom, 1.022);
      }
      const wasAlive = target.hp > 0;
      this.damageEnemy(target, dmg, isCrit, undefined, isCrit, undefined, true, h.def.id);
      applyLifesteal(dmg);
      // #095 Vélian Lame Sanguine: +12% energy on kill
      if (wasAlive && target.hp <= 0 && h.specId === 'velian_crimson') {
        this.gainEnergy(h, 12);
        this.spawnPopup(h.x, h.y - 0.28, '+12% ÉN.', '#ff7da0', 13, true, false, 'SANGUINE', 'skill');
      }
      if (isCrit && h.def.id === 'velian' && target.hp > 0 && Math.random() < 0.45) {
        applyOrRefreshStatus(target.statuses, 'bleed', 4.0, Math.max(8, Math.round(h.atk * 0.2)));
      }
    } else {
      sfx.playMagic();
      const sx = h.x + 0.075;
      const sy = h.y - 0.19;
      const tx = target.x;
      const ty = target.y - (target.def.isBoss ? 0.21 : 0.15);
      const dist = Math.hypot(tx - sx, ty - sy);
      const spd = h.def.id === 'kael' ? 1.42 : h.def.id === 'solenne' ? 0.72 : 1.02;
      const visual =
        h.def.id === 'kael' ? 'kael_arrow' : h.def.id === 'solenne' ? 'solenne_eclipse' : undefined;
      const shotColor = h.def.id === 'kael' ? '#8affdf' : h.def.id === 'solenne' ? '#f075ad' : '#a8e4ff';
      this.burstParticles(
        sx,
        sy,
        h.def.id === 'solenne' ? '#d9a6ff' : h.def.id === 'kael' ? '#fff0a6' : '#9eeeff',
        h.def.id === 'kael' || h.def.id === 'solenne' ? 12 : 8,
        h.def.id === 'solenne' ? 'shard' : 'petal',
      );
      if (h.def.id === 'solenne') {
        this.effects.push({
          kind: 'eclipse',
          x: sx,
          y: sy,
          radius: 62,
          color: '#ff79b0',
          secondary: '#bda2ff',
          timer: 0,
          duration: 0.34,
        });
      }
      this.projectiles.push({
        fromHero: true,
        x: sx,
        y: sy,
        vx: ((tx - sx) / dist) * spd,
        vy: ((ty - sy) / dist) * spd,
        targetUid: target.uid,
        damage: dmg,
        isCrit,
        color: shotColor,
        coreColor: h.def.id === 'solenne' ? '#241432' : '#fff9de',
        life: dist / spd,
        radius: h.def.id === 'kael' ? (isCrit ? 10 : 8) : h.def.id === 'solenne' ? 12 : isCrit ? 9.5 : 7,
        trail: [],
        sourceHeroId: h.def.id,
        visual,
      });

      const wounded = this.heroes
        .filter((a) => a.alive && a.hp < a.maxHp)
        .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      if (wounded) {
        const heal = Math.round(h.atk * 0.5);
        const before = wounded.hp;
        wounded.hp = Math.min(wounded.maxHp, wounded.hp + heal);
        this.heroStatsMap[h.def.id].healing += Math.max(0, wounded.hp - before);
        wounded.healFlash = 0.24;
        this.spawnPopup(wounded.x, wounded.y - 0.22, `+${heal}`, '#6effc2', 14, false, false, undefined, 'heal');
        this.burstParticles(wounded.x, wounded.y - 0.14, '#92ffda', 6, 'petal');
      }
    }
  }

  private damageEnemy(
    e: BattleEnemy,
    rawDmg: number,
    isCrit: boolean,
    tint?: string,
    doHitStop = false,
    popupKind?: PopupKind,
    countCombo = true,
    sourceHeroId?: HeroId,
  ): void {
    if (e.state === 'dead') return;
    // Faille status reduces enemy defense → +25% damage taken (#009)
    const riftBonus = hasStatus(e.statuses, 'rift') ? 1.25 : 1;
    const dmg = Math.max(1, Math.round(rawDmg * riftBonus));

    if (sourceHeroId) {
      this.heroStatsMap[sourceHeroId].damage += dmg;
      if (isCrit && popupKind !== 'status') {
        this.heroStatsMap[sourceHeroId].crits += 1;
      }
    }

    if (countCombo) this.registerComboHit();

    e.hp = Math.max(0, e.hp - dmg);
    if (e.hpSegments > 1 && e.hp > 0) {
      const segSize = e.maxHp / e.hpSegments;
      const newSegIdx = Math.min(e.hpSegments - 1, Math.floor((e.hp - 0.001) / segSize));
      if (newSegIdx < e.lastSegmentIdx) {
        e.lastSegmentIdx = newSegIdx;
        e.barBreakFlash = 0.36;
        sfx.playBossBarBreak();
        this.addShake(0.22, 9);
        this.burstParticles(e.x, e.y - 0.24, '#ffe896', 14, 'spark');
      }
    }

    const isDot = popupKind === 'status';
    if (!isDot) {
      e.hitFlash = 0.14;
      e.hitJitter = 0.14;
      e.recoilX = e.def.isBoss ? 0.014 : 0.028;
      if (e.state === 'idle' || e.state === 'stun') {
        e.tilt = 0.08;
        e.scaleX = 0.93;
        e.scaleY = 1.06;
      }
      sfx.playHit(isCrit);
      if (isCrit) this.addShake(0.18, 7.5);
      if (doHitStop) this.hitStopTimer = 0.04;
    }

    const resolvedKind: PopupKind = popupKind ?? (isCrit ? 'crit' : 'normal');
    const popSize = isDot ? 14 : resolvedKind === 'ex' ? 34 : isCrit ? 30 : 19;
    const sub =
      resolvedKind === 'ex'
        ? 'EX CRIT'
        : isCrit && !isDot
          ? riftBonus > 1
            ? 'CRIT · FAILLE'
            : 'CRIT'
          : riftBonus > 1 && !isDot && resolvedKind === 'skill'
            ? 'FAILLE'
            : undefined;

    this.spawnPopup(
      e.x + (Math.random() - 0.5) * 0.05,
      e.y - (e.def.isBoss ? 0.36 : 0.24) + (isDot ? 0.04 : 0),
      isCrit && !isDot ? `${dmg}!` : `${dmg}`,
      tint ?? (isCrit ? '#ffe678' : '#f7f3ff'),
      popSize,
      isCrit || resolvedKind === 'ex',
      isCrit || resolvedKind === 'ex',
      sub,
      resolvedKind,
    );
    this.burstParticles(
      e.x,
      e.y - (e.def.isBoss ? 0.2 : 0.14),
      tint ?? (isCrit ? '#ffe678' : '#ffffff'),
      isDot ? 3 : isCrit ? 14 : 6,
      isCrit ? 'shard' : 'spark',
    );
    if (!isDot) this.spawnDust(e.x + 0.02, e.y, isCrit ? 5 : 2);

    if (e.hp <= 0) {
      e.state = 'dead';
      e.deathAlpha = 1;
      e.jumpY = 0;
      e.statuses.length = 0;
      if (this.focusedEnemyUid === e.uid) this.focusedEnemyUid = null;

      this.effects.push({
        kind: 'ground_ring',
        x: e.x,
        y: e.y,
        radius: e.def.isBoss ? 480 : 140,
        color: e.def.accent,
        secondary: '#ffffff',
        timer: 0,
        duration: e.def.isBoss ? 0.85 : 0.36,
      });
      this.burstParticles(e.x, e.y - 0.16, e.def.accent, e.def.isBoss ? 68 : 22, 'shard');
      this.spawnDust(e.x, e.y, e.def.isBoss ? 22 : 8);

      // #012 Boss KO Slow-Mo Finisher + anime B/W impact frame!
      if (e.def.isBoss) {
        this.hitStopTimer = 0.18;
        this.impactFrameTimer = 0.14;
        this.koSlowMoDuration = 1.15;
        this.koSlowMoTimer = 1.15;
        this.koFocusX = e.x;
        this.koFocusY = Math.max(0.28, e.y - 0.22);
        this.cameraZoom = 1.13;
        this.addShake(0.88, 22);
        this.screenFlash = 0.85;
        this.screenFlashColor = '#fff6d8';
        this.triggerChromatic(e.x, e.y - 0.22, 0.18);
        sfx.playBossKoSlowMo();
        this.spawnPopup(
          e.x,
          e.y - 0.38,
          'FINISHER !',
          '#ffe87a',
          34,
          true,
          true,
          '♛ BOSS VAINCU',
          'ex',
        );
      }
      // #032 Enemy death pixel-dissolve shards swept skyward!
      this.spawnPixelDeathShards(e);
      // #046 Animated bouncing loot pouches / Diablo-beam rarity chests!
      this.spawnLootDropForEnemy(e);
      for (const h of this.heroes) {
        if (h.alive) this.gainEnergy(h, e.def.isBoss ? 30 : 12);
      }
    }
  }

  private stepEnemyEnter(e: BattleEnemy, dt: number): void {
    e.phaseTimer += dt;
    const p = Math.min(1, e.phaseTimer / e.phaseDuration);

    if (e.def.isBoss) {
      // #039 Dramatic sky-drop Boss entrance with crater shockwave, ground cracks & RGB burst!
      const dropPhase = Math.min(1, p / 0.62);
      const accel = dropPhase * dropPhase * dropPhase;
      e.x = e.targetX;
      e.y = e.targetY;
      if (dropPhase < 1) {
        e.jumpY = -0.92 * (1 - accel);
        e.scaleX = 0.88 + dropPhase * 0.08;
        e.scaleY = 1.16 - dropPhase * 0.08;
        e.tilt = 0;
        if (Math.random() < dt * 28) {
          this.pushEnemyAfterimage(e, true, 0.55);
        }
      } else {
        const landP = (p - 0.62) / 0.38;
        e.jumpY = 0;
        if (!e.strikeHitDone) {
          e.strikeHitDone = true;
          this.addShake(0.54, 19);
          this.cameraZoom = 1.075;
          this.screenFlash = 0.42;
          this.screenFlashColor = e.def.accent;
          this.triggerChromatic(e.x, e.y - 0.12, 0.14);
          this.pushDecal(
            e.def.realm === 'light' ? 'crack_solar' : 'slash_void',
            e.x,
            e.y,
            210,
            6.5,
          );
          this.spawnDust(e.x, e.y, 20);
          this.weather.applyWindImpulse(e.x, e.y, -1.0, 0.52);
          sfx.playBossBarBreak();
          this.effects.push({
            kind: 'ground_ring',
            x: e.x,
            y: e.y,
            radius: 320,
            color: e.def.accent,
            secondary: '#ffffff',
            timer: 0,
            duration: 0.55,
          });
        }
        // Squash recoil bounce settling into idle
        const settle = easeOutCubic(landP);
        e.scaleX = 1.18 - settle * 0.18;
        e.scaleY = 0.84 + settle * 0.16;
      }
      if (p >= 1) {
        e.x = e.targetX;
        e.jumpY = 0;
        e.tilt = 0;
        e.scaleX = 1;
        e.scaleY = 1;
        e.strikeHitDone = false;
        e.state = 'idle';
      }
      return;
    }

    const ez = easeOutCubic(p);
    e.x = e.startX + (e.targetX - e.startX) * ez;
    e.y = e.targetY;

    const steps = 3.5;
    const stride = Math.abs(Math.sin(p * Math.PI * steps));
    e.jumpY = -stride * 0.03 * (1 - p * 0.4);
    e.tilt = -0.07 * (1 - p * 0.7);
    e.scaleX = 1.03 - stride * 0.04;
    e.scaleY = 0.97 + stride * 0.05;

    e.stepAccum += dt;
    if (e.stepAccum >= 0.15) {
      e.stepAccum = 0;
      this.spawnDust(e.x + 0.02, e.y, 3);
    }

    if (p >= 1) {
      e.x = e.targetX;
      e.jumpY = 0;
      e.tilt = 0;
      e.state = 'idle';
      this.spawnDust(e.x, e.y, 5);
    }
  }

  private stepEnemyIdle(e: BattleEnemy): void {
    const breath = Math.sin(this.time * (e.def.isBoss ? 2.7 : 3.6) + e.animSeed);
    e.x += (e.targetX - e.x) * 0.16;
    e.y += (e.targetY - e.y) * 0.16;
    e.jumpY = !e.def.isMelee ? -Math.abs(Math.sin(this.time * 2.2 + e.animSeed)) * 0.01 : 0;
    e.scaleX = 1 - breath * 0.018;
    e.scaleY = 1 + breath * 0.026;
    e.tilt *= 0.85;
  }

  private pushEnemyAfterimage(e: BattleEnemy, useAtk: boolean, alpha = 0.65): void {
    e.afterimages.push({
      x: e.x + e.recoilX,
      y: e.y,
      jumpY: e.jumpY,
      image: useAtk ? e.def.attackImage : e.def.image,
      heightScale: useAtk ? (e.def.attackHeightScale ?? 1) : 1,
      anchorX: useAtk ? (e.def.attackAnchorX ?? e.def.spriteAnchorX) : e.def.spriteAnchorX,
      alpha,
    });
  }

  private getEnemyCombatStyle(e: BattleEnemy): EnemyCombatStyle {
    return e.def.combatStyle ?? (e.def.isMelee ? 'melee' : 'shooter');
  }

  private pickEnemyTarget(e: BattleEnemy): BattleHero | null {
    const ready = this.heroes.filter((h) => h.alive && h.animPhase !== 'enter');
    return pickTacticalTarget(ready, this.getEnemyCombatStyle(e));
  }

  private updateEnemies(dt: number): void {
    const aliveHeroes = this.heroes.filter((h) => h.alive && h.animPhase !== 'enter');
    const frontHero = aliveHeroes.slice().sort((a, b) => b.baseX - a.baseX)[0] ?? null;

    for (const e of this.enemies) {
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.hitJitter = Math.max(0, e.hitJitter - dt);
      e.recoilX *= Math.pow(0.0008, dt);

      for (let i = e.afterimages.length - 1; i >= 0; i--) {
        e.afterimages[i].alpha -= dt * 4.4;
        if (e.afterimages[i].alpha <= 0) e.afterimages.splice(i, 1);
      }

      if (e.state === 'dead') {
        e.deathAlpha = Math.max(0, e.deathAlpha - dt * (e.def.isBoss ? 0.85 : 2.1));
        continue;
      }

      if (e.state === 'enter') {
        this.stepEnemyEnter(e, dt);
        continue;
      }

      if (e.state === 'stun') {
        e.stunTimer -= dt;
        e.scaleX = 1.03;
        e.scaleY = 0.96;
        e.tilt = Math.sin(this.time * 12) * 0.03;
        if (e.stunTimer <= 0) {
          e.state = 'idle';
          e.tilt = 0;
          e.atkTimer = 0.95;
        }
        continue;
      }

      if (e.state === 'charge') {
        const frostSlow = hasStatus(e.statuses, 'frost') ? 0.78 : 1;
        e.chargeProgress += (dt * frostSlow) / e.chargeDuration;
        const swell = 1 + e.chargeProgress * 0.075;
        e.scaleX = swell;
        e.scaleY = swell * (1 - Math.sin(this.time * 18) * 0.02);
        e.tilt = 0.04 * e.chargeProgress;
        if (Math.random() < dt * 34) {
          const ang = Math.random() * Math.PI * 2;
          const rad = 0.12 + Math.random() * 0.06;
          this.particles.push({
            x: e.x + Math.cos(ang) * rad,
            y: e.y - 0.2 + Math.sin(ang) * rad * 0.7,
            vx: -Math.cos(ang) * 0.28,
            vy: -Math.sin(ang) * 0.2,
            size: 2.8,
            color: e.def.realm === 'light' ? '#ffbe4a' : '#ff5c93',
            life: 0.38,
            maxLife: 0.38,
            gravity: 0,
            kind: 'shard',
          });
        }
        if (Math.random() < dt * 12) {
          this.spawnDust(e.x + (Math.random() - 0.5) * 0.13, e.y, 1);
        }
        if (e.chargeProgress >= 1) {
          e.state = 'boss_slam';
          e.phaseTimer = 0;
          e.phaseDuration = 0.58;
          e.startX = e.x;
          e.destX = e.targetX - 0.14;
          e.strikeHitDone = false;
          this.spawnDust(e.x, e.y, 10);
        }
        continue;
      }

      if (e.state === 'boss_slam') {
        e.phaseTimer += dt;
        const p = Math.min(1, e.phaseTimer / e.phaseDuration);
        if (p < 0.32) {
          const lp = p / 0.32;
          e.x = e.startX + (e.destX - e.startX) * easeOutCubic(lp);
          e.jumpY = -Math.sin(lp * Math.PI) * 0.12;
          e.tilt = -0.09 * lp;
          e.scaleX = 1.06;
          e.scaleY = 1.08;
        } else {
          e.x = e.destX;
          e.jumpY = 0;
          e.tilt = -0.1 * (1 - (p - 0.32) / 0.68);
          e.scaleX = 1.11;
          e.scaleY = 0.91;
          if (!e.strikeHitDone) {
            e.strikeHitDone = true;
            // #033 #036 #040 Boss slam leaves glowing cooling crater, RGB shockwave & 45ms B/W impact frame!
            this.pushDecal(
              e.def.realm === 'light' ? 'crack_solar' : 'slash_void',
              e.x - 0.08,
              e.y,
              215,
              6.5,
            );
            this.triggerChromatic(e.x - 0.1, e.y - 0.14, 0.14);
            this.triggerBwImpact(e.x - 0.08, e.y - 0.14, 0.045);
            this.targetPanX = -0.024;
            this.weather.applyWindImpulse(e.x, e.y, -1.0, 0.55);
            this.releaseBossSpecial(e);
          }
        }
        if (p >= 1) {
          e.state = 'retreat';
          e.phaseTimer = 0;
          e.phaseDuration = 0.34;
          e.startX = e.x;
          e.startY = e.y;
          e.destX = e.targetX;
          e.destY = e.targetY;
        }
        continue;
      }

      if (e.state === 'windup') {
        e.phaseTimer += dt;
        const p = Math.min(1, e.phaseTimer / e.phaseDuration);
        e.x = e.targetX + Math.sin(p * Math.PI * 0.65) * 0.022;
        e.scaleX = 1 + p * 0.09;
        e.scaleY = 1 - p * 0.1;
        e.tilt = 0.08 * p;
        if (p >= 1) {
          const target =
            this.heroes.find((h) => h.def.id === e.targetHeroId && h.alive) ??
            this.pickEnemyTarget(e) ??
            frontHero;
          if (!target) {
            e.state = 'idle';
            continue;
          }
          e.targetHeroId = target.def.id;
          e.strikeHitDone = false;
          if (e.def.isMelee) {
            e.state = 'dash';
            e.phaseTimer = 0;
            e.phaseDuration = e.def.isBoss ? 0.2 : 0.16;
            e.startX = e.x;
            e.startY = e.y;
            const standOff = e.def.isBoss ? 0.21 : 0.135;
            e.destX = Math.min(e.targetX - 0.06, target.baseX + standOff);
            e.destY = target.baseY;
            e.stepAccum = 0;
            this.spawnDust(e.x, e.y, e.def.isBoss ? 8 : 5);
          } else {
            e.state = 'strike';
            e.phaseTimer = 0;
            e.phaseDuration = 0.34;
          }
        }
        continue;
      }

      if (e.state === 'dash') {
        e.phaseTimer += dt;
        const p = Math.min(1, e.phaseTimer / e.phaseDuration);
        const ez = easeInOutQuad(p);
        e.x = e.startX + (e.destX - e.startX) * ez;
        e.y = e.startY + (e.destY - e.startY) * ez;
        e.jumpY = -Math.sin(p * Math.PI) * (e.def.isBoss ? 0.045 : 0.032);
        e.tilt = -0.14;
        e.scaleX = 1.08;
        e.scaleY = 0.93;

        e.stepAccum += dt;
        if (e.stepAccum >= 0.05) {
          e.stepAccum = 0;
          this.pushEnemyAfterimage(e, false, 0.55);
          this.spawnDust(e.x + 0.02, e.y, 2);
        }

        if (p >= 1) {
          e.x = e.destX;
          e.y = e.destY;
          e.jumpY = 0;
          e.state = 'strike';
          e.phaseTimer = 0;
          e.phaseDuration = 0.32;
          this.spawnDust(e.x, e.y, e.def.isBoss ? 9 : 4);
        }
        continue;
      }

      if (e.state === 'strike') {
        e.phaseTimer += dt;
        const p = Math.min(1, e.phaseTimer / e.phaseDuration);
        const punch = p < 0.25 ? 1 + (1 - p / 0.25) * 0.08 : 1;
        e.scaleX = punch;
        e.scaleY = 1 / punch;
        e.tilt = -0.09 * (1 - p);

        if (!e.strikeHitDone && p >= 0.16) {
          e.strikeHitDone = true;
          const target =
            this.heroes.find((h) => h.def.id === e.targetHeroId && h.alive) ??
            this.pickEnemyTarget(e) ??
            frontHero;
          if (target) this.deliverEnemyHit(e, target);
        }

        if (p >= 1) {
          if (e.def.isMelee) {
            e.state = 'retreat';
            e.phaseTimer = 0;
            e.phaseDuration = e.def.isBoss ? 0.32 : 0.26;
            e.startX = e.x;
            e.startY = e.y;
            e.destX = e.targetX;
            e.destY = e.targetY;
            e.stepAccum = 0;
          } else {
            e.x = e.targetX;
            e.y = e.targetY;
            e.tilt = 0;
            e.state = 'idle';
          }
        }
        continue;
      }

      if (e.state === 'retreat') {
        e.phaseTimer += dt;
        const p = Math.min(1, e.phaseTimer / e.phaseDuration);
        const ez = easeOutCubic(p);
        e.x = e.startX + (e.destX - e.startX) * ez;
        e.y = e.startY + (e.destY - e.startY) * ez;
        e.jumpY = -Math.sin(p * Math.PI) * (e.def.isBoss ? 0.055 : 0.072);
        e.tilt = 0.08 * Math.sin(p * Math.PI);
        e.scaleX = 0.97;
        e.scaleY = 1.04;

        if (p >= 1) {
          e.x = e.targetX;
          e.y = e.targetY;
          e.jumpY = 0;
          e.tilt = 0;
          e.state = 'idle';
          this.spawnDust(e.x, e.y, e.def.isBoss ? 9 : 4);
        }
        continue;
      }

      this.stepEnemyIdle(e);
      if (!frontHero) continue;

      const frostSlow = hasStatus(e.statuses, 'frost') ? 0.78 : 1;
      e.atkTimer -= dt * frostSlow;
      if (e.atkTimer <= 0) {
        if (e.def.isBoss) {
          e.bossCycle++;
          if (e.bossCycle % 2 === 0) {
            e.state = 'charge';
            e.chargeProgress = 0;
            sfx.playBossWarn();
            this.spawnPopup(e.x, e.y - 0.44, 'ALERTE !', '#ff6482', 24, true, true, undefined, 'enemy');
            continue;
          }
        }
        e.atkTimer = e.def.atkInterval * (0.9 + Math.random() * 0.2);
        e.targetHeroId = (this.pickEnemyTarget(e) ?? frontHero).def.id;
        e.state = 'windup';
        e.phaseTimer = 0;
        e.phaseDuration = e.def.isBoss ? 0.22 : 0.16;
      }
    }
  }

  private deliverEnemyHit(e: BattleEnemy, target: BattleHero): void {
    // Blind debuff gives 28% chance to miss basic attacks (#009)
    if (hasStatus(e.statuses, 'blind') && Math.random() < 0.28) {
      this.spawnPopup(target.x, target.y - 0.24, 'RATÉ', '#b8c0d4', 14, false, false, 'AVEUGLÉ', 'blocked');
      return;
    }
    const raw = e.atk * (0.9 + Math.random() * 0.2);
    if (e.def.isMelee) {
      if (e.def.isBoss) {
        this.addShake(0.26, 10);
        this.effects.push({
          kind: 'ground_ring',
          x: target.x + 0.03,
          y: target.y,
          radius: 170,
          color: e.def.accent,
          secondary: '#ffffff',
          timer: 0,
          duration: 0.36,
        });
      }
      this.effects.push({
        kind: 'slash',
        x: target.x + 0.03,
        y: target.y - 0.14,
        angle: Math.PI + (Math.random() - 0.5) * 0.4,
        radius: e.def.isBoss ? 76 : 48,
        color: e.def.accent,
        secondary: '#ffffff',
        timer: 0,
        duration: 0.25,
      });
      this.damageHero(target, raw);
    } else {
      const sx = e.x - 0.08;
      const sy = e.y - 0.16;
      const tx = target.baseX;
      const ty = target.baseY - 0.14;
      const dist = Math.hypot(tx - sx, ty - sy);
      const spd = 0.86;
      this.projectiles.push({
        fromHero: false,
        x: sx,
        y: sy,
        vx: ((tx - sx) / dist) * spd,
        vy: ((ty - sy) / dist) * spd,
        targetHeroId: target.def.id,
        damage: raw,
        isCrit: false,
        color: e.def.accent,
        coreColor: '#ffffff',
        life: dist / spd,
        radius: 8,
        trail: [],
        sourceCombatStyle: this.getEnemyCombatStyle(e),
      });
    }
  }

  private releaseBossSpecial(e: BattleEnemy): void {
    e.chargeProgress = 0;
    e.atkTimer = e.def.atkInterval * 1.15;
    sfx.playBossImpact();
    this.hitStopTimer = 0.07;
    this.cameraZoom = 1.055;
    this.addShake(0.62, 20);
    this.screenFlash = 0.54;
    this.screenFlashColor = e.def.realm === 'light' ? '#ffbc54' : '#b86cff';
    this.spawnDust(e.x - 0.08, e.y, 22);
    this.burstParticles(e.x - 0.1, e.y - 0.05, e.def.accent, 28, 'shard');

    // Molten/void radiating impact fissures + expanding perspective floor shockwave!
    this.effects.push({
      kind: 'cracks',
      x: 0.25,
      y: 0.81,
      radius: 270,
      color: e.def.accent,
      secondary: '#ff5c7c',
      timer: 0,
      duration: 1.15,
    });
    this.effects.push({
      kind: 'ground_ring',
      x: 0.25,
      y: 0.81,
      radius: 460,
      color: '#ff5c7c',
      secondary: e.def.accent,
      timer: 0,
      duration: 0.65,
    });
    this.effects.push({
      kind: 'boss_burst',
      x: 0.24,
      y: 0.74,
      radius: 370,
      color: e.def.accent,
      secondary: '#ff5c7c',
      timer: 0,
      duration: 0.6,
    });

    for (const h of this.heroes) {
      if (h.alive) this.damageHero(h, e.atk * 1.85, this.getEnemyCombatStyle(e));
    }
  }

  /** #099 Executes the floating Squad Familiar's active spell every 15 seconds. */
  private castFamiliarSkill(
    fam: FamiliarDef,
    readyEnemies: BattleEnemy[],
    frontEnemy: BattleEnemy,
  ): void {
    this.familiarCastFlash = 1.0;
    const fx = 0.22;
    const fy = 0.43;
    this.burstParticles(fx, fy, fam.accent, 16, 'spark');
    this.spawnPopup(
      fx,
      fy - 0.08,
      fam.skillName.toUpperCase(),
      fam.accent,
      15,
      true,
      false,
      `🐾 ${fam.name.toUpperCase()}`,
      'skill',
    );
    sfx.playSecondarySkill(fam.id === 'raven' ? 'dark' : 'light');

    const livingHeroes = this.heroes.filter((h) => h.alive);
    if (fam.id === 'astrolabe') {
      // Aurelion: +18% team energy + 10% maxHP astral shield
      for (const h of livingHeroes) {
        this.gainEnergy(h, 18);
        const sh = Math.round(h.maxHp * 0.1);
        h.shield = Math.min(Math.round(h.maxHp * 1.5), h.shield + sh);
        h.healFlash = 0.28;
        this.burstParticles(h.x, h.y - 0.18, '#ffe078', 8, 'spark');
      }
      this.spawnPopup(fx + 0.05, fy + 0.04, '+18% ÉN. & BOUCLIER', '#fff2b0', 13, true, false, undefined, 'shield');
    } else if (fam.id === 'phoenix') {
      // Pyra: 115% avg team ATK AoE solar damage + Burn
      const avgAtk =
        livingHeroes.length > 0
          ? livingHeroes.reduce((s, h) => s + h.atk, 0) / livingHeroes.length
          : 40;
      const dmg = Math.round(avgAtk * 1.15);
      for (const e of readyEnemies) {
        this.effects.push({
          kind: 'ground_ring',
          x: e.x,
          y: e.y,
          radius: 130,
          color: '#ff8c42',
          secondary: '#fff2a6',
          timer: 0,
          duration: 0.38,
        });
        this.damageEnemy(e, dmg, false, '#ffa654', false, 'skill', true);
        if (e.hp > 0) {
          applyOrRefreshStatus(e.statuses, 'burn', 4.5, Math.max(10, Math.round(avgAtk * 0.22)));
        }
      }
    } else {
      // Umbra: Heal lowest HP ally (16% maxHP) + apply Faille (rift) to focused/boss enemy
      const wounded = livingHeroes.slice().sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      if (wounded) {
        const heal = Math.round(wounded.maxHp * 0.16);
        wounded.hp = Math.min(wounded.maxHp, wounded.hp + heal);
        wounded.displayHp = Math.max(wounded.displayHp, wounded.hp);
        wounded.healFlash = 0.42;
        this.spawnPopup(wounded.x, wounded.y - 0.27, `+${heal}`, '#74ffbc', 18, true, false, 'UMBRA', 'heal');
        this.burstParticles(wounded.x, wounded.y - 0.16, '#82d4ff', 10, 'petal');
      }
      if (frontEnemy.hp > 0) {
        applyOrRefreshStatus(frontEnemy.statuses, 'rift', 5.5);
        this.burstParticles(frontEnemy.x, frontEnemy.y - 0.2, '#b084ff', 14, 'spark');
        this.spawnPopup(frontEnemy.x, frontEnemy.y - 0.3, 'FAILLE!', '#b894ff', 15, true, false, 'UMBRA', 'skill');
      }
    }
  }

  private damageHero(
    h: BattleHero,
    rawDmg: number,
    sourceCombatStyle: EnemyCombatStyle = 'melee',
  ): void {
    if (!h.alive) return;
    // #089 Séra passive: Serment du Pont (+30% DEF when any ally < 50% HP / < 60% Rempart Sacré)
    const effectiveDef = h.passiveActive ? h.defStat * 1.3 : h.defStat;
    // #098 Tenacity reduces burst damage lightly in addition to stun resistance
    const tenacityMit = 1 - Math.min(0.18, h.tenacityPct * 0.0022);
    const mitigation = (100 / (100 + effectiveDef * 0.9)) * tenacityMit;
    const tacticalMult = getIncomingDamageMultiplier(h.laneIndex, sourceCombatStyle);
    let dmg = Math.max(8, Math.round(rawDmg * mitigation * tacticalMult));
    this.gainEnergy(h, 12);

    // Avant: holding aggro feeds its Ultimate; Arrière: vulnerable to ranged/assassin pressure.
    const tactic = getLaneTactic(h.laneIndex);
    if (tactic.hitEnergy > 0) {
      this.gainEnergy(h, tactic.hitEnergy);
      if (h.energy < 100) {
        this.spawnPopup(
          h.x + 0.035,
          h.y - 0.3,
          `+${tactic.hitEnergy} ÉN.`,
          '#ffe88a',
          12,
          true,
          false,
          'AVANT',
          'status',
        );
      }
    }

    // #095 Séra Paladine du Zénith: solar counter-attack (45% ATK, CD 2.5s)
    if (h.def.id === 'sera' && h.specId === 'sera_zenith' && h.counterCd <= 0) {
      const target = this.enemies
        .filter((e) => e.hp > 0 && e.state !== 'enter')
        .sort((a, b) => a.x - b.x)[0];
      if (target) {
        h.counterCd = 2.5;
        const cDmg = Math.round(h.atk * 0.45 * (1 + h.armorPenPct * 0.0045));
        this.spawnPopup(h.x, h.y - 0.32, 'RIPOSTE!', '#ffb85c', 13, true, false, '☀ ZÉNITH', 'skill');
        this.burstParticles(target.x, target.y - 0.18, '#ffd466', 10, 'spark');
        this.damageEnemy(target, cDmg, false, '#ffd466', false, 'skill', true, 'sera');
      }
    }

    if (h.shield > 0) {
      const absorbed = Math.min(h.shield, dmg);
      h.shield -= absorbed;
      this.heroStatsMap[h.def.id].taken += absorbed;
      dmg -= absorbed;
      if (dmg === 0) {
        h.recoilX = -0.012;
        this.spawnPopup(
          h.x,
          h.y - 0.24,
          `(${absorbed})`,
          '#8be4ff',
          14,
          true,
          false,
          'BLOQUÉ',
          'blocked',
        );
        return;
      } else if (absorbed > 0) {
        this.spawnPopup(
          h.x - 0.025,
          h.y - 0.29,
          `-${absorbed}`,
          '#8be4ff',
          13,
          false,
          false,
          'BOUCLIER',
          'shield',
        );
      }
    }

    this.heroStatsMap[h.def.id].taken += dmg;
    h.hp = Math.max(0, h.hp - dmg);
    h.hitFlash = 0.14;
    h.hitJitter = 0.14;
    h.recoilX = -0.026;
    if (h.animPhase === 'idle') {
      h.tilt = -0.1;
      h.scaleX = 0.92;
      h.scaleY = 1.07;
    }
    this.spawnDust(h.x - 0.015, h.y, 3);
    this.spawnPopup(
      h.x,
      h.y - 0.23,
      `-${dmg}`,
      '#ff708a',
      19,
      false,
      false,
      tacticalMult > 1 ? (sourceCombatStyle === 'assassin' ? '+20% ASSASSIN' : '+20% TIR') : undefined,
      'enemy',
    );

    if (h.hp <= 0) {
      h.alive = false;
      this.hadAnyKo = true;
      h.shield = 0;
      h.statuses.length = 0;
      h.x = h.baseX;
      h.y = h.baseY;
      h.jumpY = 0;
      h.animPhase = 'idle';
      h.reviveTimer = 7.5;
      this.spawnPopup(h.x, h.y - 0.27, 'K.O.', '#ff4a6e', 24, true, true, undefined, 'enemy');
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > 9) p.trail.shift();
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;

      if (p.life <= 0) {
        this.projectiles.splice(i, 1);
        if (p.fromHero) {
          const t =
            this.enemies.find((e) => e.uid === p.targetUid && e.state !== 'dead') ??
            this.enemies.find((e) => e.state !== 'dead');
          if (t) {
            this.damageEnemy(
              t,
              p.damage,
              p.isCrit,
              p.visual === 'kael_arrow' ? '#9dffda' : p.visual === 'solenne_eclipse' ? '#ff9fc2' : p.isSecondary ? '#d8a6ff' : undefined,
              false,
              p.isCrit ? 'crit' : p.isSecondary ? 'skill' : 'normal',
              true,
              p.sourceHeroId ?? 'elya',
            );
            if (p.applyStatus && t.state !== 'dead') {
              applyOrRefreshStatus(
                t.statuses,
                p.applyStatus.id,
                p.applyStatus.duration,
                p.applyStatus.power,
              );
            }
            if (p.visual === 'kael_arrow') {
              this.effects.push({
                kind: 'light_arrow',
                x: t.x - 0.12,
                y: t.y - (t.def.isBoss ? 0.24 : 0.17),
                x2: t.x + 0.12,
                y2: t.y - (t.def.isBoss ? 0.18 : 0.12),
                radius: p.isCrit ? 115 : 82,
                color: '#8affdf',
                secondary: '#fff5bd',
                timer: 0,
                duration: 0.3,
              });
              this.burstParticles(t.x, t.y - 0.14, '#a8ffe0', p.isCrit ? 18 : 10, 'spark');
            } else if (p.visual === 'solenne_eclipse') {
              this.effects.push({
                kind: 'eclipse',
                x: t.x,
                y: t.y - (t.def.isBoss ? 0.23 : 0.17),
                radius: p.isCrit ? 145 : 105,
                color: '#ff79b0',
                secondary: '#bda2ff',
                timer: 0,
                duration: 0.58,
              });
              this.burstParticles(t.x, t.y - 0.14, '#f0a6ff', p.isCrit ? 18 : 10, 'shard');
            } else {
              this.effects.push({
                kind: 'ring',
                x: t.x,
                y: t.y - (t.def.isBoss ? 0.21 : 0.15),
                radius: p.isSecondary ? 76 : p.isCrit ? 62 : 46,
                color: p.color,
                secondary: '#ffffff',
                timer: 0,
                duration: 0.28,
              });
            }
          }
        } else {
          const h = this.heroes.find((a) => a.def.id === p.targetHeroId && a.alive);
          if (h) this.damageHero(h, p.damage, p.sourceCombatStyle ?? 'melee');
        }
      }
    }
  }

  private checkBattleProgress(dt: number): void {
    if (this.heroes.every((h) => !h.alive)) {
      this.finished = true;
      sfx.playDefeat();
      const mvp = this.buildHeroStatsResult();
      this.result = {
        victory: false,
        goldEarned: 0,
        shardsEarned: 0,
        wasFirstClear: false,
        starsEarned: 1,
        bestStars: Math.max(1, playerStore.getStageStars(this.stage.id)) as 1 | 2 | 3,
        elapsedSec: Math.max(1, Math.round(this.combatElapsedSec)),
        hadKo: true,
        maxCombo: this.maxCombo,
        resonancesTriggered: this.resonancesTriggered,
        mvpHeroId: mvp.mvpHeroId,
        heroStats: mvp.heroStats,
        bonusBlitzKey: false,
        lootedGear: null,
        gearDrops: [],
        unlockedChapterName: null,
      };
      this.emitHud();
      return;
    }

    // Let Boss KO Slow-Mo finisher finish dramatically before transitioning (#012)
    if (this.koSlowMoTimer > 0.15) return;

    const allDead =
      this.enemies.length > 0 &&
      this.enemies.every((e) => e.state === 'dead' && e.deathAlpha <= 0.05);
    if (!allDead) return;

    this.waveClearDelay += dt;
    if (this.waveClearDelay < 0.52) return;
    this.waveClearDelay = 0;

    if (this.waveIndex + 1 < this.stage.waves.length) {
      for (const h of this.heroes) {
        if (h.alive) h.hp = Math.min(h.maxHp, h.hp + Math.round(h.maxHp * 0.12));
      }
      this.spawnWave(this.waveIndex + 1);
    } else {
      this.finished = true;
      for (const h of this.heroes) {
        if (h.alive) {
          h.x = h.baseX;
          h.y = h.baseY;
          h.animPhase = 'victory';
        }
      }
      sfx.playVictory();
      const elapsedSec = Math.max(1, Math.round(this.combatElapsedSec));
      const starsEarned: 1 | 2 | 3 = !this.hadAnyKo && elapsedSec <= 40 ? 3 : !this.hadAnyKo ? 2 : 1;
      const reward = playerStore.recordStageVictory(
        this.stage,
        this.chapter.number,
        starsEarned,
        null,
      );
      // Celebratory sparkles on dedicated victory poses (#030)
      for (const h of this.heroes) {
        if (h.alive) this.burstParticles(h.x, h.y - 0.2, h.def.accent, 14, 'spark');
      }
      const mvp = this.buildHeroStatsResult();
      this.result = {
        victory: true,
        goldEarned: reward.totalGold,
        shardsEarned: reward.totalShards,
        wasFirstClear: reward.wasFirstClear,
        starsEarned: reward.starsEarned,
        bestStars: reward.bestStars,
        elapsedSec,
        hadKo: this.hadAnyKo,
        maxCombo: this.maxCombo,
        resonancesTriggered: this.resonancesTriggered,
        mvpHeroId: mvp.mvpHeroId,
        heroStats: mvp.heroStats,
        bonusBlitzKey: reward.bonusBlitzKey,
        lootedGear: reward.lootedGear,
        gearDrops: reward.gearDrops.map((d) => ({ def: d.def, isFirstClear: d.isFirstClear })),
        unlockedChapterName: reward.unlockedChapter
          ? `Chapitre ${reward.unlockedChapter.roman} · ${reward.unlockedChapter.name}`
          : null,
      };
      this.emitHud();
    }
  }

  private updateEffects(dt: number): void {
    for (let i = this.effects.length - 1; i >= 0; i--) {
      this.effects[i].timer += dt;
      if (this.effects[i].timer >= this.effects[i].duration) this.effects.splice(i, 1);
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'feather') {
        p.x += Math.sin(this.time * 6 + i) * 0.025 * dt;
      }
    }
  }

  private updatePopups(dt: number): void {
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.life -= dt;
      if (pop.life <= 0) {
        this.popups.splice(i, 1);
        continue;
      }
      pop.x += pop.vx * dt;
      pop.vx *= Math.pow(0.25, dt);
      pop.y += pop.vy * dt;
      pop.vy += (pop.isCrit ? 0.24 : 0.19) * dt;
    }
  }

  private spawnDust(x: number, y: number, count: number): void {
    const col = this.dustColor;
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 0.045,
        y: y - Math.random() * 0.012,
        vx: (Math.random() - 0.5) * 0.08,
        vy: -(0.015 + Math.random() * 0.042),
        size: 1.8 + Math.random() * 2.2,
        color: col,
        life: 0.28 + Math.random() * 0.22,
        maxLife: 0.5,
        gravity: -0.02,
        kind: 'dust',
      });
    }
  }

  private burstParticles(
    x: number,
    y: number,
    color: string,
    count: number,
    kind: BattleParticle['kind'],
  ): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = kind === 'feather' ? 0.05 + Math.random() * 0.16 : 0.06 + Math.random() * 0.24;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy:
          kind === 'feather'
            ? -(0.07 + Math.random() * 0.14)
            : Math.sin(a) * spd * 0.72 - (kind === 'petal' ? 0.08 : 0.04),
        size: 2 + Math.random() * 3.2,
        color,
        life: (kind === 'feather' ? 0.9 : 0.42) + Math.random() * 0.45,
        maxLife: kind === 'feather' ? 1.35 : 0.87,
        gravity: kind === 'petal' ? -0.02 : kind === 'feather' ? 0.08 : 0.28,
        kind,
      });
    }
  }

  private spawnPopup(
    x: number,
    y: number,
    text: string,
    color: string,
    size: number,
    bold: boolean,
    isCrit = false,
    subLabel?: string,
    kind?: PopupKind,
  ): void {
    const isFloat = kind === 'heal' || kind === 'shield' || kind === 'skill' || kind === 'status';
    this.popups.push({
      x,
      y,
      vx: isFloat ? (Math.random() - 0.5) * 0.018 : (Math.random() - 0.5) * (isCrit ? 0.065 : 0.042),
      vy: kind === 'ex' || kind === 'break' ? -0.23 : isCrit ? -0.21 : isFloat ? -0.115 : -0.155,
      text,
      subLabel,
      color,
      kind,
      size,
      life: kind === 'ex' || kind === 'break' ? 1.2 : isCrit ? 1.04 : kind === 'blocked' ? 0.72 : 0.9,
      maxLife: kind === 'ex' || kind === 'break' ? 1.2 : isCrit ? 1.04 : kind === 'blocked' ? 0.72 : 0.9,
      bold,
      isCrit,
    });
  }

  private addShake(duration: number, amp: number): void {
    this.shakeTimer = Math.max(this.shakeTimer, duration);
    this.shakeAmp = Math.max(this.shakeAmp, amp);
  }

  private pushDecal(
    kind: GroundDecal['kind'],
    x: number,
    y: number,
    radius: number,
    duration = 6.0,
  ): void {
    this.decals.push({
      kind,
      x,
      y,
      radius,
      angle: (Math.random() - 0.5) * 0.6,
      life: duration,
      maxLife: duration,
    });
    if (this.decals.length > 8) this.decals.shift();
  }

  private triggerChromatic(x: number, y: number, duration = 0.13): void {
    this.chromaticTimer = Math.max(this.chromaticTimer, duration);
    this.chromaticX = x;
    this.chromaticY = y;
  }

  private triggerBwImpact(x: number, y: number, duration = 0.045): void {
    this.bwImpactTimer = Math.max(this.bwImpactTimer, duration);
    this.bwImpactX = x;
    this.bwImpactY = y;
  }

  /** Enemy death dissolves into luminous pixel squares pulled skyward (#032). */
  private spawnPixelDeathShards(e: BattleEnemy): void {
    const gfx = GRAPHICS_PROFILES[playerStore.snapshot.graphicsQuality];
    const baseCount = e.def.isBoss ? 54 : 28;
    const count = Math.max(10, Math.round(baseCount * gfx.particleMult));
    const spreadX = e.def.isBoss ? 0.11 : 0.055;
    const spreadY = e.def.isBoss ? 0.34 : 0.2;
    const palette =
      e.def.realm === 'light'
        ? ['#fff9d6', '#ffde70', '#ffab38', e.def.accent]
        : ['#e8d4ff', '#8eeeff', '#c47eff', e.def.accent];

    for (let i = 0; i < count; i++) {
      this.pixelShards.push({
        x: e.x + (Math.random() - 0.5) * spreadX * 2,
        y: e.y - Math.random() * spreadY,
        vx: (Math.random() - 0.5) * (e.def.isBoss ? 0.16 : 0.1),
        vy: -(0.12 + Math.random() * (e.def.isBoss ? 0.28 : 0.2)),
        size: (e.def.isBoss ? 5 : 3.5) + Math.random() * 4.5,
        color: palette[i % palette.length],
        life: 0.65 + Math.random() * 0.65,
        maxLife: 1.3,
        swirl: (Math.random() - 0.5) * 6,
      });
    }
  }

  /** Spawns bouncing pixel gold pouches & Diablo-beam equipment chests (#046). */
  private spawnLootDropForEnemy(e: BattleEnemy): void {
    const remaining = this.enemies.filter((x) => x.state !== 'dead').length;
    const isFinalEnemy = remaining === 0 && this.waveIndex + 1 >= this.stage.waves.length;

    // Small gold pouch bounce on every defeated enemy
    this.lootDrops.push({
      x: e.x + (Math.random() - 0.5) * 0.03,
      y: e.y + 0.008,
      z: 0.08,
      vx: (Math.random() - 0.5) * 0.09,
      vz: 0.24 + Math.random() * 0.08,
      bounces: 0,
      rarity: 'gold',
      label: '',
      age: 0,
    });

    if (isFinalEnemy && !this.spawnedStageChests) {
      this.spawnedStageChests = true;
      const chests: EquipmentDefinition[] = [];
      // équipement désactivé

      chests.forEach((def, idx) => {
        const offset = chests.length > 1 ? (idx === 0 ? -0.045 : 0.045) : 0;
        this.lootDrops.push({
          x: Math.max(0.48, Math.min(0.88, e.x + offset)),
          y: e.y + 0.012,
          z: 0.14,
          vx: offset * 0.75 + (Math.random() - 0.5) * 0.03,
          vz: 0.34 + idx * 0.05,
          bounces: 0,
          rarity: def.rarity,
          label: def.rarity.toUpperCase(),
          age: 0,
        });
      });
    }
  }

  private updateVfxExtras(dt: number): void {
    // Cooling arena floor decals (#033)
    for (let i = this.decals.length - 1; i >= 0; i--) {
      this.decals[i].life -= dt;
      if (this.decals[i].life <= 0) this.decals.splice(i, 1);
    }
    // Skyward enemy death pixel shards (#032)
    for (let i = this.pixelShards.length - 1; i >= 0; i--) {
      const s = this.pixelShards[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.pixelShards.splice(i, 1);
        continue;
      }
      s.x += (s.vx + Math.sin(this.time * 5 + s.swirl) * 0.025) * dt;
      s.y += s.vy * dt;
      s.vy -= 0.14 * dt; // gently pulled skyward!
      s.vx *= Math.pow(0.28, dt);
    }
    // Bouncing loot pouches & chests (#046)
    for (const d of this.lootDrops) {
      d.age += dt;
      if (d.z > 0 || d.vz > 0) {
        d.x = Math.max(0.08, Math.min(0.92, d.x + d.vx * dt));
        d.z += d.vz * dt;
        d.vz -= 1.25 * dt;
        if (d.z <= 0) {
          d.z = 0;
          if (d.bounces < 2 && Math.abs(d.vz) > 0.09) {
            d.vz = Math.abs(d.vz) * 0.44;
            d.vx *= 0.45;
            d.bounces++;
          } else {
            d.vz = 0;
            d.vx = 0;
          }
        }
      }
    }
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const shakeX = this.shakeTimer > 0 ? Math.round((Math.random() - 0.5) * 2 * this.shakeAmp) : 0;
    const shakeY = this.shakeTimer > 0 ? Math.round((Math.random() - 0.5) * 2 * this.shakeAmp) : 0;
    const save = playerStore.snapshot;

    renderBattleCanvas(ctx, this.viewW, this.viewH, {
      arenaImage: this.chapter.arenaImage,
      chapterRealm: this.chapter.realm,
      time: this.time,
      shakeX,
      shakeY,
      cameraZoom: this.cameraZoom,
      cameraPanX: this.cameraPanX,
      graphicsQuality: save.graphicsQuality,
      pixelCrisp: save.pixelCrisp,
      skyDarken: this.skyDarken,
      screenFlash: this.screenFlash,
      screenFlashColor: this.screenFlashColor,
      focusedEnemyUid: this.focusedEnemyUid,
      impactFrameTimer: this.impactFrameTimer,
      koSlowMoAlpha:
        this.koSlowMoTimer > 0 ? Math.min(1, (this.koSlowMoTimer / this.koSlowMoDuration) * 1.45) : 0,
      koFocusX: this.koFocusX,
      koFocusY: this.koFocusY,
      chromaticTimer: this.chromaticTimer,
      chromaticX: this.chromaticX,
      chromaticY: this.chromaticY,
      bwImpactTimer: this.bwImpactTimer,
      bwImpactX: this.bwImpactX,
      bwImpactY: this.bwImpactY,
      weather: this.weather,
      decals: this.decals,
      pixelShards: this.pixelShards,
      lootDrops: this.lootDrops,
      familiar: this.familiarDef
        ? {
            name: this.familiarDef.name,
            image: this.familiarDef.image,
            accent: this.familiarDef.accent,
            glow: this.familiarDef.glow,
            progress: Math.min(1, this.familiarTimer / this.familiarDef.cooldownSec),
            castFlash: this.familiarCastFlash,
            x: 0.21,
            y: 0.43,
          }
        : null,
      heroes: this.heroes,
      enemies: this.enemies,
      projectiles: this.projectiles,
      effects: this.effects,
      particles: this.particles,
      popups: this.popups,
    });
  }

  public emitHud(): void {
    const boss =
      this.enemies.find((e) => (e.def.isBoss || e.hpSegments > 1) && e.state !== 'dead') ?? null;
    const focused =
      this.focusedEnemyUid !== null
        ? this.enemies.find((e) => e.uid === this.focusedEnemyUid && e.state !== 'dead') ?? null
        : null;
    const save = playerStore.snapshot;
    const dlgEntry = this.dialogueQueue[this.dialogueIdx] ?? null;
    const comboInfo = getComboEnergyBonus(this.comboCount);

    this.onHud({
      waveIndex: this.waveIndex,
      waveTotal: this.stage.waves.length,
      paused: this.paused,
      speed: save.battleSpeed,
      autoUlti: save.autoUlti,
      muted: save.muted,
      graphicsQuality: save.graphicsQuality,
      pixelCrisp: save.pixelCrisp,
      weatherLabel: this.weather.preset.label,
      weatherIcon: this.weather.preset.icon,
      bossIntro: this.bossIntro,
      resonance: {
        chainIds: [...this.resonanceChain],
        timer: this.resonanceTimer,
        maxTimer: this.resonanceMaxTimer,
        banner: this.resonanceBanner,
      },
      elapsedSec: Math.floor(this.combatElapsedSec),
      focusedEnemyName: focused ? focused.def.name : null,
      combo: {
        count: this.comboCount,
        pctBonus: comboInfo.pct,
        tier: comboInfo.tier,
        pulse: this.comboPulse,
      },
      boss: boss
        ? {
            name: boss.def.name,
            title: boss.def.title ?? '',
            isElite: !boss.def.isBoss,
            hp: boss.hp,
            maxHp: boss.maxHp,
            segments: boss.hpSegments,
            barBreakFlash: boss.barBreakFlash,
            charging: boss.state === 'charge',
            chargeProgress: boss.chargeProgress,
            chargeSkillName: boss.def.chargeSkillName ?? 'ATTAQUE LOURDE',
            stunned: boss.state === 'stun',
            statuses: boss.statuses.map((s) => ({
              id: s.id,
              short: STATUS_META[s.id].short,
              color: STATUS_META[s.id].color,
              bg: STATUS_META[s.id].bg,
              timer: Math.max(0, Math.ceil(s.timer)),
            })),
          }
        : null,
      heroes: this.heroes.map((h) => ({
        id: h.def.id,
        name: h.def.name,
        laneCode: FORMATION_SLOTS[h.laneIndex].code,
        laneIndex: h.laneIndex,
        hotkey: h.def.hotkey,
        ultiName: h.def.ultiName,
        secondaryName: SECONDARY_SKILLS[h.def.id].name,
        secondaryCount: h.attackCounter,
        accent: h.def.accent,
        realm: h.def.realm,
        image: h.skinImage || h.def.image,
        skinFilter: h.skinFilter,
        objectPosition: h.def.objectPosition,
        level: h.level,
        hp: h.hp,
        maxHp: h.maxHp,
        shield: h.shield,
        energy: Math.floor(h.energy),
        ready: h.alive && h.energy >= 100,
        overcharged: h.alive && h.energy >= MAX_ENERGY,
        alive: h.alive,
        reviveTimer: Math.ceil(h.reviveTimer),
        atkBuffed: h.atkBuffTimer > 0,
      })),
      dialogue: dlgEntry
        ? { entry: dlgEntry, index: this.dialogueIdx, total: this.dialogueQueue.length }
        : null,
      cutIn: this.cutIn,
      result: this.result,
    });
  }
}
