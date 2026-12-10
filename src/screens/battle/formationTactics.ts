import type { HeroId } from '../../core/types';

/** Tactical roles for the fixed formation slots [Arrière, Milieu, Avant]. */
export interface LaneTactic {
  laneIndex: 0 | 1 | 2;
  code: 'ARR' | 'MIL' | 'AVT';
  label: 'ARRIÈRE' | 'MILIEU' | 'AVANT';
  /** Share of ordinary melee attacks aimed at this lane when all three are alive. */
  meleeTargetPct: number;
  /** Flat energy restored when the hero in this lane is hit. */
  hitEnergy: number;
  /** Permanent attack multiplier while holding this lane. */
  atkMult: number;
  /** Damage taken multiplier from shooters and assassins. */
  shooterAssassinDamageMult: number;
  shortRule: string;
  detailRule: string;
}

export const LANE_TACTICS: readonly [LaneTactic, LaneTactic, LaneTactic] = [
  {
    laneIndex: 0,
    code: 'ARR',
    label: 'ARRIÈRE',
    meleeTargetPct: 0,
    hitEnergy: 0,
    atkMult: 1,
    shooterAssassinDamageMult: 1.2,
    shortRule: '0% mêlée · +20% tireurs/assassins',
    detailRule: 'Protégé des attaques de mêlée, mais subit +20% de dégâts des tireurs et assassins.',
  },
  {
    laneIndex: 1,
    code: 'MIL',
    label: 'MILIEU',
    meleeTargetPct: 30,
    hitEnergy: 0,
    atkMult: 1.1,
    shooterAssassinDamageMult: 1,
    shortRule: '30% mêlée · +10% ATK',
    detailRule: 'Position polyvalente : reçoit 30% des attaques de mêlée et gagne +10% d’attaque.',
  },
  {
    laneIndex: 2,
    code: 'AVT',
    label: 'AVANT',
    meleeTargetPct: 70,
    hitEnergy: 15,
    atkMult: 1,
    shooterAssassinDamageMult: 1,
    shortRule: '70% mêlée · +15 énergie si touché',
    detailRule: 'Encaisse 70% des attaques de mêlée et récupère +15% d’énergie quand il est touché.',
  },
] as const;

export type EnemyCombatStyle = 'melee' | 'shooter' | 'assassin';

export interface TacticalHero {
  heroId?: HeroId;
  laneIndex: 0 | 1 | 2;
  alive: boolean;
}

export function getLaneTactic(laneIndex: 0 | 1 | 2): LaneTactic {
  return LANE_TACTICS[laneIndex];
}

/**
 * Target weights are renormalized over living heroes, so a lone backliner can
 * still be attacked instead of making the fight impossible to finish.
 */
export function pickTacticalTarget<T extends TacticalHero>(
  heroes: readonly T[],
  style: EnemyCombatStyle,
  rng: () => number = Math.random,
): T | null {
  const alive = heroes.filter((h) => h.alive);
  if (alive.length === 0) return null;
  if (alive.length === 1) return alive[0];

  const weightFor = (laneIndex: 0 | 1 | 2): number => {
    if (style === 'melee') return LANE_TACTICS[laneIndex].meleeTargetPct;
    if (style === 'shooter') return [55, 30, 15][laneIndex];
    return [75, 25, 0][laneIndex];
  };

  let total = 0;
  for (const h of alive) total += weightFor(h.laneIndex);
  // If every living hero is in a protected lane, they remain valid last resorts.
  if (total <= 0) return alive[0];

  let roll = Math.max(0, Math.min(0.999999, rng())) * total;
  for (const h of alive) {
    roll -= weightFor(h.laneIndex);
    if (roll <= 0) return h;
  }
  return alive[alive.length - 1];
}

export function getIncomingDamageMultiplier(
  targetLane: 0 | 1 | 2,
  style: EnemyCombatStyle,
): number {
  if (style === 'melee') return 1;
  return LANE_TACTICS[targetLane].shooterAssassinDamageMult;
}