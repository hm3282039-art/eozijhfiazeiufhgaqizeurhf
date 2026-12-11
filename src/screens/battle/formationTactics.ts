import type { HeroId } from '../../core/types';

export type FormationLaneIndex = 0 | 1 | 2 | 3 | 4;

/** Tactical roles for the five fixed formation slots [2 Arrière, Milieu, 2 Avant]. */
export interface LaneTactic {
  laneIndex: FormationLaneIndex;
  code: 'ARR' | 'MIL' | 'AVT';
  label: 'ARRIÈRE' | 'MILIEU' | 'AVANT';
  /** Share of ordinary melee attacks assigned to this lane's role when the whole squad is alive. */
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

const BACK_TACTIC = {
  code: 'ARR',
  label: 'ARRIÈRE',
  meleeTargetPct: 0,
  hitEnergy: 0,
  atkMult: 1,
  shooterAssassinDamageMult: 1.2,
  shortRule: '0% mêlée · +20% tireurs/assassins',
  detailRule: 'Protégé des attaques de mêlée, mais subit +20% de dégâts des tireurs et assassins.',
} as const;

const FRONT_TACTIC = {
  code: 'AVT',
  label: 'AVANT',
  meleeTargetPct: 70,
  hitEnergy: 15,
  atkMult: 1,
  shooterAssassinDamageMult: 1,
  shortRule: '70% à partager · +15 énergie si touché',
  detailRule: 'Les deux avants se partagent 70% des attaques de mêlée et récupèrent +15% d’énergie quand ils sont touchés.',
} as const;

export const LANE_TACTICS: readonly [
  LaneTactic,
  LaneTactic,
  LaneTactic,
  LaneTactic,
  LaneTactic,
] = [
  { ...BACK_TACTIC, laneIndex: 0 },
  { ...BACK_TACTIC, laneIndex: 1 },
  {
    laneIndex: 2,
    code: 'MIL',
    label: 'MILIEU',
    meleeTargetPct: 30,
    hitEnergy: 0,
    atkMult: 1.1,
    shooterAssassinDamageMult: 1,
    shortRule: '30% mêlée · +10% ATK',
    detailRule: 'Position polyvalente : reçoit 30% des attaques de mêlée et gagne +10% d’attaque.',
  },
  { ...FRONT_TACTIC, laneIndex: 3 },
  { ...FRONT_TACTIC, laneIndex: 4 },
] as const;

export type EnemyCombatStyle = 'melee' | 'shooter' | 'assassin';

export interface TacticalHero {
  heroId?: HeroId;
  laneIndex: FormationLaneIndex;
  alive: boolean;
}

export function getLaneTactic(laneIndex: FormationLaneIndex): LaneTactic {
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

  const roleFor = (laneIndex: FormationLaneIndex): 'back' | 'mid' | 'front' =>
    laneIndex <= 1 ? 'back' : laneIndex === 2 ? 'mid' : 'front';
  const livingInRole = (role: 'back' | 'mid' | 'front'): number =>
    alive.reduce((count, h) => count + (roleFor(h.laneIndex) === role ? 1 : 0), 0);
  const weightFor = (laneIndex: FormationLaneIndex): number => {
    const role = roleFor(laneIndex);
    const rolePct =
      style === 'melee'
        ? role === 'front' ? 70 : role === 'mid' ? 30 : 0
        : style === 'shooter'
          ? role === 'back' ? 55 : role === 'mid' ? 30 : 15
          : role === 'back' ? 75 : role === 'mid' ? 25 : 0;
    const count = livingInRole(role);
    return count > 0 ? rolePct / count : 0;
  };

  let total = 0;
  for (const h of alive) total += weightFor(h.laneIndex);
  // If every living hero is in a protected lane, they remain valid last resorts.
  if (total <= 0) return alive[0];

  let roll = Math.max(0, Math.min(0.999999, rng())) * total;
  for (const h of alive) {
    const weight = weightFor(h.laneIndex);
    if (weight <= 0) continue;
    if (roll < weight) return h;
    roll -= weight;
  }
  return alive[alive.length - 1];
}

export function getIncomingDamageMultiplier(
  targetLane: FormationLaneIndex,
  style: EnemyCombatStyle,
): number {
  if (style === 'melee') return 1;
  return LANE_TACTICS[targetLane].shooterAssassinDamageMult;
}
