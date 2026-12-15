import type { HeroId } from '../core/types';

// ══════════════════════════════════════════════════════════════════════════════
// CLASSEMENT MONDIAL DE PUISSANCE — 5000 bots déterministes
// ══════════════════════════════════════════════════════════════════════════════

export const WORLD_BOT_COUNT = 5000;

export interface WorldRankEntry {
  rank: number;
  name: string;
  power: number;
  guild: string;
  title: string;
  avatarHeroId: HeroId;
  accent: string;
  isPlayer?: boolean;
}

const FIRST_SYLLABLES = ['Ael', 'Bryn', 'Cael', 'Dor', 'Ely', 'Fen', 'Gael', 'Hael', 'Ily', 'Jor', 'Kael', 'Lyr', 'Mael', 'Nym', 'Oryn', 'Pyra', 'Quel', 'Ryn', 'Syl', 'Thal', 'Ulr', 'Vel', 'Wyn', 'Xan', 'Ysol', 'Zeph'];
const SECOND_SYLLABLES = ['dor', 'wen', 'ric', 'lia', 'mund', 'thor', 'nys', 'gard', 'mira', 'voss', 'lian', 'dric', 'essa', 'roke', 'iane', 'bert', 'sara', 'gon', 'ryn', 'tiel', 'morn', 'phine'];
const GUILDS = ['Aube d’Or', 'Éclipse', 'Soleil Fendu', 'Gardiens du Parvis', 'Ordre Astral', 'Les Exilés', 'Couronne de Brume', 'Archontes', 'Lumière Éternelle', 'Ombre du Zénith', 'Pacte Lunaire', 'Fils du Méridien'];
const TITLES = ['Sentinelle', 'Lame d’Éclipse', 'Archonte', 'Gardien du Zénith', 'Oracle', 'Chasseur d’Aube', 'Prêtre Solaire', 'Briseur de Brume', 'Vétéran du Pont', 'Héritier de l’Astre'];
const AVATARS: HeroId[] = ['sera', 'velian', 'elya', 'kael', 'solenne', 'nael', 'thera', 'lyra'];
const ACCENTS = ['#f5c762', '#78d2ff', '#c4a8ff', '#7df2c8', '#ff8fb0'];

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function botPowerForRank(rank: number): number {
  const minPower = 1200;
  const maxPower = 3_200_000;
  const t = (WORLD_BOT_COUNT - rank) / (WORLD_BOT_COUNT - 1);
  const curve = Math.pow(t, 1.55);
  return Math.round(minPower + (maxPower - minPower) * curve);
}

let cachedBots: WorldRankEntry[] | null = null;

/** 5000 deterministic bots (rank 1..5000). Regenerated only once per session. */
export function getWorldBots(): readonly WorldRankEntry[] {
  if (cachedBots) return cachedBots;
  const rng = mulberry32(0x50f1e);
  const bots: WorldRankEntry[] = [];
  const usedNames = new Set<string>();
  for (let rank = 1; rank <= WORLD_BOT_COUNT; rank++) {
    let name = '';
    for (let attempt = 0; attempt < 8; attempt++) {
      const first = FIRST_SYLLABLES[Math.floor(rng() * FIRST_SYLLABLES.length)];
      const second = SECOND_SYLLABLES[Math.floor(rng() * SECOND_SYLLABLES.length)];
      name = `${first}${second}`;
      if (!usedNames.has(name)) break;
    }
    if (usedNames.has(name)) name = `${name}${Math.floor(rng() * 90 + 10)}`;
    usedNames.add(name);
    const avatarIndex = Math.floor(rng() * AVATARS.length);
    bots.push({
      rank,
      name,
      power: botPowerForRank(rank),
      guild: GUILDS[Math.floor(rng() * GUILDS.length)],
      title: TITLES[Math.floor(rng() * TITLES.length)],
      avatarHeroId: AVATARS[avatarIndex],
      accent: ACCENTS[avatarIndex],
    });
  }
  cachedBots = bots;
  return cachedBots;
}

export interface WorldStanding {
  rank: number; // 1 = strongest
  totalPlayers: number;
  power: number;
  league: string;
  leagueColor: string;
  nextRival?: WorldRankEntry;
  powerToNext: number;
  topPercent: number; // 0..100
}

export function getLeagueForRank(rank: number): { name: string; color: string } {
  if (rank <= 10) return { name: 'LÉGENDE DU SOLEIL', color: '#ff96e0' };
  if (rank <= 100) return { name: 'CHAMPION CÉLESTE', color: '#ffd66e' };
  if (rank <= 500) return { name: 'ARCHONTE', color: '#ff7b9c' };
  if (rank <= 1500) return { name: 'GARDIEN DU ZÉNITH', color: '#c4a8ff' };
  if (rank <= 3000) return { name: 'VÉTÉRAN DU PONT', color: '#78d2ff' };
  return { name: 'ÉCLAIREUR DE BRUME', color: '#8fd8a8' };
}

export function computeWorldStanding(playerPower: number): WorldStanding {
  const bots = getWorldBots();
  const power = Math.max(0, Math.round(playerPower));
  let rank = 1;
  for (const bot of bots) {
    if (bot.power > power) rank += 1;
    else break;
  }
  const league = getLeagueForRank(rank);
  const nextRival = rank > 1 ? bots[rank - 2] : undefined;
  const powerToNext = nextRival ? Math.max(0, nextRival.power - power) : 0;
  return {
    rank,
    totalPlayers: WORLD_BOT_COUNT + 1,
    power,
    league: league.name,
    leagueColor: league.color,
    nextRival,
    powerToNext,
    topPercent: Math.max(0.01, Math.min(100, (rank / (WORLD_BOT_COUNT + 1)) * 100)),
  };
}

/** Window of ranks around the player, with the player inserted at the correct position. */
export function getWorldLeaderboardWindow(
  playerPower: number,
  playerName: string,
  radius = 24,
): { entries: WorldRankEntry[]; standing: WorldStanding } {
  const bots = getWorldBots();
  const standing = computeWorldStanding(playerPower);
  const playerEntry: WorldRankEntry = {
    rank: standing.rank,
    name: playerName,
    power: Math.max(0, Math.round(playerPower)),
    guild: 'Cité du Soleil Fendu',
    title: standing.league,
    avatarHeroId: 'sera',
    accent: '#ffe9a8',
    isPlayer: true,
  };
  const start = Math.max(1, standing.rank - radius);
  const end = Math.min(WORLD_BOT_COUNT + 1, standing.rank + radius);
  const entries: WorldRankEntry[] = [];
  for (let rank = start; rank <= end; rank++) {
    if (rank === standing.rank) entries.push(playerEntry);
    if (rank <= WORLD_BOT_COUNT) {
      const bot = bots[rank - 1];
      entries.push({ ...bot, rank: rank + (rank >= standing.rank ? 1 : 0) });
    } else if (rank === WORLD_BOT_COUNT + 1 && standing.rank <= WORLD_BOT_COUNT) {
      // final bot shifted to 5001 if player ties below it
    }
  }
  return { entries, standing };
}

export function getWorldTop(count = 100): readonly WorldRankEntry[] {
  return getWorldBots().slice(0, Math.max(1, Math.min(WORLD_BOT_COUNT, count)));
}