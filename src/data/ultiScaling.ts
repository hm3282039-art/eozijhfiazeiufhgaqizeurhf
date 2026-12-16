import type { HeroId } from '../core/types';

export const MAX_ULTI_LEVEL = 10;

const SHARD_COSTS: readonly number[] = [
  10, // Lv 1 → 2
  16, // Lv 2 → 3
  24, // Lv 3 → 4
  34, // Lv 4 → 5
  46, // Lv 5 → 6
  62, // Lv 6 → 7
  80, // Lv 7 → 8
  102, // Lv 8 → 9
  130, // Lv 9 → 10
];

export function clampUltiLevel(lv: number): number {
  if (!Number.isFinite(lv)) return 1;
  return Math.max(1, Math.min(MAX_ULTI_LEVEL, Math.floor(lv)));
}

/** Cost in Éclats Astraux to upgrade from `level` to `level + 1` (0 when maxed). */
export function getUltiUpgradeCost(level: number): number {
  const lv = clampUltiLevel(level);
  if (lv >= MAX_ULTI_LEVEL) return 0;
  return SHARD_COSTS[lv - 1] ?? 130;
}

export interface UltiMetrics {
  level: number;
  maxLevel: number;
  isMax: boolean;
  upgradeCost: number;
  powerBonus: number;
  // Séra — Égide du Zénith
  shieldPct: number; // 0..1 of Séra's maxHp
  solarDmgMult: number; // x ATK
  stunBoss: number; // seconds
  stunNormal: number; // seconds
  // Vélian — Faille Astrale (6 hits + 1 finisher)
  riftHitMult: number; // x ATK per hit
  riftFinisherRatio: number; // 7th slash multiplier over riftHitMult
  // Élya — Aube Fracturée
  healPct: number; // 0..1 of ally maxHp
  revivePct: number; // 0..1 of fallen ally maxHp
  atkBuffMult: number; // e.g. 1.40 = +40% ATK
  hasteMult: number; // e.g. 1.32 = +32% attack speed
  buffDuration: number; // seconds
  // Kael — Flèche du Zénith
  zenithArrowMult: number; // x ATK per arrow
  zenithBleedPct: number; // 0..1 of ATK bleed per tick
  // Solenne — Éclipse Solaire
  eclipseHealPct: number; // 0..1 of ally maxHp heal
  eclipseDmgMult: number; // x ATK spectral damage
  // Kaizer — Kaiser Impact (Blue Lock)
  kaiserImpactMult: number; // x ATK Magnus shot
  kaiserPenPct: number; // % defense ignored
  // Novaria — Astral Recall
  astralRecallMult: number; // x ATK per astral shot
  astralRevealDur: number; // seconds blind/reveal
}

export function computeUltiMetrics(heroId: HeroId, rawLevel: number): UltiMetrics {
  const lv = clampUltiLevel(rawLevel);
  const rank = lv - 1; // 0..9
  const isMax = lv >= MAX_ULTI_LEVEL;

  // Power boost rewards upgrading Ultimates right in the squad counter
  const powerBonus = rank * 115 + (heroId === 'velian' ? rank * 10 : 0);

  return {
    level: lv,
    maxLevel: MAX_ULTI_LEVEL,
    isMax,
    upgradeCost: getUltiUpgradeCost(lv),
    powerBonus,
    // Séra
    shieldPct: 0.45 + rank * 0.055, // 45% → 94.5%
    solarDmgMult: 2.5 + rank * 0.34, // 250% → 556% ATK
    // Équilibrage 5 héros : l’Égide interrompt une attaque sans verrouiller le boss.
    stunBoss: +(1.2 + rank * 0.07).toFixed(2), // 1.2s → 1.83s
    stunNormal: +(1.5 + rank * 0.1).toFixed(2), // 1.5s → 2.4s
    // Vélian
    riftHitMult: +(1.15 + rank * 0.14).toFixed(2), // 115% → 241% ATK × 6 + final
    riftFinisherRatio: +(1.75 + rank * 0.08).toFixed(2), // 1.75× → 2.47×
    // Élya
    healPct: 0.54 + rank * 0.05, // 54% → 99% PV
    revivePct: 0.55 + rank * 0.05, // 55% → 100% PV
    atkBuffMult: 1.4 + rank * 0.04, // +40% → +76% ATK
    hasteMult: 1.32 + rank * 0.03, // +32% → +59% VIT
    buffDuration: +(8.0 + rank * 0.4).toFixed(1), // 8.0s → 11.6s
    // Kael — Flèche du Zénith
    zenithArrowMult: 3.4 + rank * 0.42, // 340% → 718% ATK
    zenithBleedPct: 0.3 + rank * 0.03, // 30% → 57% ATK / tick
    // Solenne — Éclipse Solaire
    eclipseHealPct: 0.4 + rank * 0.045, // 40% → 80.5% PV
    eclipseDmgMult: 2.2 + rank * 0.3, // 220% → 490% ATK
    // Kaizer — Kaiser Impact (trou la défense)
    kaiserImpactMult: 3.8 + rank * 0.48, // 380% → 812% ATK
    kaiserPenPct: 30 + rank * 2, // 30% → 48% pen
    // Novaria — Astral Recall : sniper astral qui perce tout
    astralRecallMult: 4.2 + rank * 0.55, // 420% → 915% ATK
    astralRevealDur: 4.0 + rank * 0.25, // 4s → 6.25s
  };
}

export interface UltiStatLine {
  label: string;
  current: string;
  next?: string;
}

export function formatUltiStatLines(heroId: HeroId, rawLevel: number): UltiStatLine[] {
  const cur = computeUltiMetrics(heroId, rawLevel);
  const nxt = cur.isMax ? null : computeUltiMetrics(heroId, cur.level + 1);

  if (heroId === 'sera') {
    return [
      {
        label: 'Bouclier d’équipe',
        current: `${Math.round(cur.shieldPct * 100)}% PV`,
        next: nxt ? `${Math.round(nxt.shieldPct * 100)}%` : undefined,
      },
      {
        label: 'Onde solaire (zone)',
        current: `${Math.round(cur.solarDmgMult * 100)}% ATK`,
        next: nxt ? `${Math.round(nxt.solarDmgMult * 100)}%` : undefined,
      },
      {
        label: 'Étourdissement Boss',
        current: `${cur.stunBoss.toFixed(1)} s`,
        next: nxt ? `${nxt.stunBoss.toFixed(1)} s` : undefined,
      },
    ];
  }

  if (heroId === 'velian') {
    const curTotal = Math.round(cur.riftHitMult * (6 + cur.riftFinisherRatio) * 100);
    const nxtTotal = nxt ? Math.round(nxt.riftHitMult * (6 + nxt.riftFinisherRatio) * 100) : 0;
    return [
      {
        label: 'Par entaille (×6)',
        current: `${Math.round(cur.riftHitMult * 100)}% ATK`,
        next: nxt ? `${Math.round(nxt.riftHitMult * 100)}%` : undefined,
      },
      {
        label: 'Entaille finale (7ᵉ)',
        current: `${Math.round(cur.riftHitMult * cur.riftFinisherRatio * 100)}% ATK`,
        next: nxt ? `${Math.round(nxt.riftHitMult * nxt.riftFinisherRatio * 100)}%` : undefined,
      },
      {
        label: 'Dégâts totaux',
        current: `${curTotal}% ATK`,
        next: nxt ? `${nxtTotal}%` : undefined,
      },
    ];
  }

  if (heroId === 'kael') {
    return [
      {
        label: 'Flèche du Zénith',
        current: `${Math.round(cur.zenithArrowMult * 100)}% ATK`,
        next: nxt ? `${Math.round(nxt.zenithArrowMult * 100)}%` : undefined,
      },
      {
        label: 'Saignement (par tick)',
        current: `${Math.round(cur.zenithBleedPct * 100)}% ATK`,
        next: nxt ? `${Math.round(nxt.zenithBleedPct * 100)}%` : undefined,
      },
    ];
  }

  if (heroId === 'nael') {
    return [
      {
        label: 'Impact de météore',
        current: `${Math.round(cur.solarDmgMult * 100)}% ATK`,
        next: nxt ? `${Math.round(nxt.solarDmgMult * 100)}%` : undefined,
      },
      {
        label: 'Bouclier de cendres',
        current: `${Math.round(cur.shieldPct * 100)}% PV`,
        next: nxt ? `${Math.round(nxt.shieldPct * 100)}%` : undefined,
      },
    ];
  }

  if (heroId === 'thera') {
    return [
      {
        label: 'Soin de l’aurore',
        current: `${Math.round(cur.healPct * 100)}% PV`,
        next: nxt ? `${Math.round(nxt.healPct * 100)}%` : undefined,
      },
      {
        label: 'Hâte de l’escouade',
        current: `+${Math.round((cur.hasteMult - 1) * 100)}%`,
        next: nxt ? `+${Math.round((nxt.hasteMult - 1) * 100)}%` : undefined,
      },
      {
        label: 'Durée de l’aurore',
        current: `${cur.buffDuration.toFixed(1)} s`,
        next: nxt ? `${nxt.buffDuration.toFixed(1)} s` : undefined,
      },
    ];
  }

  if (heroId === 'solenne') {
    return [
      {
        label: 'Soin lunaire global',
        current: `${Math.round(cur.eclipseHealPct * 100)}% PV`,
        next: nxt ? `${Math.round(nxt.eclipseHealPct * 100)}%` : undefined,
      },
      {
        label: 'Dégâts spectraux (zone)',
        current: `${Math.round(cur.eclipseDmgMult * 100)}% ATK`,
        next: nxt ? `${Math.round(nxt.eclipseDmgMult * 100)}%` : undefined,
      },
    ];
  }

  if (heroId === 'kaizer') {
    return [
      {
        label: 'Kaiser Impact',
        current: `${Math.round(cur.kaiserImpactMult * 100)}% ATK`,
        next: nxt ? `${Math.round(nxt.kaiserImpactMult * 100)}%` : undefined,
      },
      {
        label: 'Pénétration défense',
        current: `${cur.kaiserPenPct}%`,
        next: nxt ? `${nxt.kaiserPenPct}%` : undefined,
      },
      {
        label: 'Saignement (3 ticks)',
        current: `${Math.round(cur.zenithBleedPct * 100)}% ATK`,
        next: nxt ? `${Math.round(nxt.zenithBleedPct * 100)}%` : undefined,
      },
    ];
  }

  if (heroId === 'lyra') {
    return [
      {
        label: 'Soin prismatique',
        current: `${Math.round(cur.healPct * 100)}% PV`,
        next: nxt ? `${Math.round(nxt.healPct * 100)}%` : undefined,
      },
      {
        label: 'Bouclier d\'opale',
        current: `${Math.round(cur.shieldPct * 100)}% PV`,
        next: nxt ? `${Math.round(nxt.shieldPct * 100)}%` : undefined,
      },
      {
        label: 'Renvoi lumineux',
        current: `30% dégâts`,
        next: nxt ? `30%` : undefined,
      },
    ];
  }

  if (heroId === 'novaria') {
    return [
      {
        label: 'Astral Recall',
        current: `${Math.round(cur.astralRecallMult * 100)}% ATK`,
        next: nxt ? `${Math.round(nxt.astralRecallMult * 100)}%` : undefined,
      },
      {
        label: 'Révélation astrale',
        current: `${cur.astralRevealDur.toFixed(1)} s`,
        next: nxt ? `${nxt.astralRevealDur.toFixed(1)} s` : undefined,
      },
      {
        label: 'Pénétration',
        current: `${cur.kaiserPenPct}%`,
        next: nxt ? `${nxt.kaiserPenPct}%` : undefined,
      },
    ];
  }

  return [
    {
      label: 'Soin global',
      current: `${Math.round(cur.healPct * 100)}% PV`,
      next: nxt ? `${Math.round(nxt.healPct * 100)}%` : undefined,
    },
    {
      label: 'Bonus ATK & VIT',
      current: `+${Math.round((cur.atkBuffMult - 1) * 100)}% / +${Math.round((cur.hasteMult - 1) * 100)}%`,
      next: nxt
        ? `+${Math.round((nxt.atkBuffMult - 1) * 100)}% / +${Math.round((nxt.hasteMult - 1) * 100)}%`
        : undefined,
    },
    {
      label: 'Durée du chant',
      current: `${cur.buffDuration.toFixed(1)} s`,
      next: nxt ? `${nxt.buffDuration.toFixed(1)} s` : undefined,
    },
  ];
}
