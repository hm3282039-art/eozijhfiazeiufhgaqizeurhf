import type { HeroId, StatusEffectId } from '../../core/types';

export interface ActiveStatus {
  id: StatusEffectId;
  timer: number;
  duration: number;
  tickAccum?: number;
  power?: number; // e.g. DoT damage per tick
}

export interface StatusMeta {
  id: StatusEffectId;
  short: string;
  label: string;
  color: string;
  bg: string;
  isBuff: boolean;
}

export const STATUS_META: Record<StatusEffectId, StatusMeta> = {
  burn: {
    id: 'burn',
    short: 'BRÛ',
    label: 'Brûlure Solaire',
    color: '#ff9c3b',
    bg: '#381608',
    isBuff: false,
  },
  frost: {
    id: 'frost',
    short: 'GIV',
    label: 'Givre d’Éclipse',
    color: '#7ce4ff',
    bg: '#082436',
    isBuff: false,
  },
  rift: {
    id: 'rift',
    short: 'FAI',
    label: 'Faille (DÉF -25%)',
    color: '#d48aff',
    bg: '#260d3c',
    isBuff: false,
  },
  bleed: {
    id: 'bleed',
    short: 'SAI',
    label: 'Saignement',
    color: '#ff5272',
    bg: '#380915',
    isBuff: false,
  },
  blind: {
    id: 'blind',
    short: 'AVE',
    label: 'Aveuglement',
    color: '#d6d2e8',
    bg: '#1c1828',
    isBuff: false,
  },
  bless: {
    id: 'bless',
    short: 'ATK',
    label: 'Bénédiction',
    color: '#ffe878',
    bg: '#332507',
    isBuff: true,
  },
  stun: {
    id: 'stun',
    short: 'ÉTO',
    label: 'Étourdi',
    color: '#fff07a',
    bg: '#362705',
    isBuff: false,
  },
};

export interface SecondarySkillMeta {
  heroId: HeroId;
  name: string;
  color: string;
  everyHits: number;
  summary: string;
}

export const SECONDARY_SKILLS: Record<HeroId, SecondarySkillMeta> = {
  sera: {
    heroId: 'sera',
    name: 'FRAPPE BOUCLIER',
    color: '#ffd666',
    everyHits: 4,
    summary: '165% ATK + Bouclier + Brûlure Solaire',
  },
  velian: {
    heroId: 'velian',
    name: 'DOUBLE ENTAILLE',
    color: '#7ce4ff',
    everyHits: 4,
    summary: '2 coups rapides + Givre d’Éclipse',
  },
  elya: {
    heroId: 'elya',
    name: 'ÉTOILE DE SOIN',
    color: '#88ffd2',
    everyHits: 4,
    summary: '115% ATK + Faille + Soin ciblé 16%',
  },
  kael: {
    heroId: 'kael',
    name: 'FLÈCHE PERFORANTE',
    color: '#7df2c8',
    everyHits: 4,
    summary: '175% ATK + Saignement + Cécité',
  },
  solenne: {
    heroId: 'solenne',
    name: 'LANCE LUNAIRE',
    color: '#ff8fb0',
    everyHits: 4,
    summary: '130% ATK + Faille + Soin 12%',
  },
  nael: {
    heroId: 'nael',
    name: 'CHARGE CENDRÉE',
    color: '#ff9a52',
    everyHits: 4,
    summary: '190% ATK + Brûlure + Vol de vie',
  },
  thera: {
    heroId: 'thera',
    name: 'VAGUE D’AURORE',
    color: '#77e8ff',
    everyHits: 4,
    summary: '125% ATK + Soin + Hâte d’équipe',
  },
  lyra: {
    heroId: 'lyra',
    name: 'ÉCLAT PRISMATIQUE',
    color: '#ffb7e5',
    everyHits: 4,
    summary: '140% ATK + Purification + Bouclier',
  },
  kaizer: {
    heroId: 'kaizer',
    name: 'ROSEN IMPACT',
    color: '#3a8cff',
    everyHits: 4,
    summary: '210% ATK + Kaiser Impact + Saignement',
  },
  novaria: {
    heroId: 'novaria',
    name: 'TIR ASTRAL',
    color: '#a48fff',
    everyHits: 4,
    summary: '185% ATK + Tir perçant + Faille',
  },
  argus: {
    heroId: 'argus',
    name: 'FENDOIR MALÉFIQUE',
    color: '#c81e4a',
    everyHits: 4,
    summary: '220% ATK + Saignement + Exécution',
  },
  nolan: {
    heroId: 'nolan',
    name: 'FAILLE COSMIQUE',
    color: '#00d1ff',
    everyHits: 4,
    summary: '200% ATK + Faille + Clone 35%',
  },
  sinbad: {
    heroId: 'sinbad',
    name: 'FOUDRE BAAL',
    color: '#2aa8ff',
    everyHits: 4,
    summary: '210% ATK + Foudre + Étourdi',
  },
  guts: {
    heroId: 'guts',
    name: 'DRAGON SLAYER',
    color: '#e02020',
    everyHits: 4,
    summary: '260% ATK + Saignement + Brise-DEF',
  },
};

/** Arena anchor slots ordered [back-left, back-right, mid, front-left, front-right] (#016). */
export const FORMATION_SLOTS: readonly [
  { x: number; y: number; code: 'ARR'; label: 'ARRIÈRE' },
  { x: number; y: number; code: 'ARR'; label: 'ARRIÈRE' },
  { x: number; y: number; code: 'MIL'; label: 'MILIEU' },
  { x: number; y: number; code: 'AVT'; label: 'AVANT' },
  { x: number; y: number; code: 'AVT'; label: 'AVANT' },
] = [
  { x: 0.065, y: 0.795, code: 'ARR', label: 'ARRIÈRE' },
  { x: 0.14, y: 0.862, code: 'ARR', label: 'ARRIÈRE' },
  { x: 0.24, y: 0.765, code: 'MIL', label: 'MILIEU' },
  { x: 0.365, y: 0.815, code: 'AVT', label: 'AVANT' },
  { x: 0.45, y: 0.875, code: 'AVT', label: 'AVANT' },
] as const;

/** Segmented Boss/Elite HP bar palettes stacked from last bar (index 0) upward (#014). */
export const BOSS_BAR_LAYERS: ReadonlyArray<{ fill: string; edge: string; glow: string }> = [
  { fill: 'linear-gradient(90deg, #9d143d 0%, #f53d64 62%, #ff9b6a 100%)', edge: '#ff4b6e', glow: 'rgba(255,75,110,0.62)' },
  { fill: 'linear-gradient(90deg, #b85310 0%, #ff8b2b 58%, #ffe178 100%)', edge: '#ff9f3b', glow: 'rgba(255,159,59,0.58)' },
  { fill: 'linear-gradient(90deg, #6828b8 0%, #b05cff 60%, #f0b8ff 100%)', edge: '#c27dff', glow: 'rgba(194,125,255,0.58)' },
  { fill: 'linear-gradient(90deg, #165ea8 0%, #3fbaff 58%, #bdf2ff 100%)', edge: '#5ecbff', glow: 'rgba(94,203,255,0.58)' },
  { fill: 'linear-gradient(90deg, #178a6a 0%, #44e6aa 60%, #c8ffea 100%)', edge: '#5ef2bc', glow: 'rgba(94,242,188,0.58)' },
];

export function computeBossSegments(chapterNumber: number, isBoss: boolean, isElite?: boolean): number {
  if (isBoss) return chapterNumber >= 2 ? 5 : 3;
  if (isElite) return 2;
  return 1;
}

export function getComboEnergyBonus(combo: number): { mult: number; tier: 0 | 1 | 2 | 3; pct: number } {
  if (combo >= 50) return { mult: 1.35, tier: 3, pct: 35 };
  if (combo >= 30) return { mult: 1.2, tier: 2, pct: 20 };
  if (combo >= 15) return { mult: 1.1, tier: 1, pct: 10 };
  return { mult: 1, tier: 0, pct: 0 };
}

export function applyOrRefreshStatus(
  list: ActiveStatus[],
  id: StatusEffectId,
  duration: number,
  power?: number,
): void {
  const existing = list.find((s) => s.id === id);
  if (existing) {
    existing.timer = Math.max(existing.timer, duration);
    existing.duration = Math.max(existing.duration, duration);
    if (power !== undefined) existing.power = Math.max(existing.power ?? 0, power);
  } else {
    list.push({ id, timer: duration, duration, tickAccum: 0, power });
  }
}

export function hasStatus(list: readonly ActiveStatus[], id: StatusEffectId): boolean {
  return list.some((s) => s.id === id && s.timer > 0);
}

/**
 * Draws crisp 9x9 pixel-art status badges centered directly above an HP bar (#009).
 */
export function drawStatusIconRow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  bottomY: number,
  statuses: readonly ActiveStatus[],
  px: number,
  time: number,
): void {
  if (statuses.length === 0) return;
  const shown = statuses.slice(0, 5);
  const unit = Math.max(1.4, px * 0.52);
  const box = Math.round(unit * 8);
  const gap = Math.max(3, Math.round(unit * 1.6));
  const totalW = shown.length * box + (shown.length - 1) * gap;
  let x = Math.round(cx - totalW * 0.5);
  const y = Math.round(bottomY - box);

  ctx.save();
  for (const st of shown) {
    const meta = STATUS_META[st.id];
    const ratio = Math.max(0, Math.min(1, st.timer / Math.max(0.1, st.duration)));
    const pulse = st.timer < 1.2 ? 0.55 + Math.sin(time * 18) * 0.45 : 1;

    ctx.globalAlpha = pulse;
    // Frame + background
    ctx.fillStyle = '#070410';
    ctx.fillRect(x - 1, y - 1, box + 2, box + 2);
    ctx.fillStyle = meta.bg;
    ctx.fillRect(x, y, box, box);
    ctx.strokeStyle = meta.color;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, box - 1, box - 1);

    // Draw miniature crisp pixel glyph inside the badge
    ctx.fillStyle = meta.color;
    const gx = x + Math.round(box * 0.5);
    const gy = y + Math.round(box * 0.48);
    const u = Math.max(1.5, Math.round(box / 6));

    if (st.id === 'burn') {
      // Tiny flame
      ctx.fillRect(gx - u, gy, u * 2, u * 2);
      ctx.fillRect(gx - u * 0.5, gy - u, u, u);
      ctx.fillStyle = '#fff3b0';
      ctx.fillRect(gx - u * 0.5, gy + u * 0.5, u, u);
    } else if (st.id === 'frost') {
      // Snowflake cross
      ctx.fillRect(gx - u * 1.6, gy - u * 0.4, u * 3.2, u * 0.8);
      ctx.fillRect(gx - u * 0.4, gy - u * 1.6, u * 0.8, u * 3.2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(gx - u * 0.4, gy - u * 0.4, u * 0.8, u * 0.8);
    } else if (st.id === 'rift') {
      // Diagonal cracked diamond (DEF down)
      ctx.fillRect(gx - u * 1.2, gy - u * 0.4, u * 2.4, u * 0.8);
      ctx.fillRect(gx - u * 0.4, gy - u * 1.2, u * 0.8, u * 2.4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(gx - u, gy - u, u * 0.7, u * 0.7);
      ctx.fillRect(gx + u * 0.4, gy + u * 0.4, u * 0.7, u * 0.7);
    } else if (st.id === 'bleed') {
      // Crimson droplet
      ctx.fillRect(gx - u * 0.4, gy - u * 1.3, u * 0.8, u);
      ctx.fillRect(gx - u, gy - u * 0.2, u * 2, u * 1.4);
      ctx.fillStyle = '#ffb8c8';
      ctx.fillRect(gx - u * 0.5, gy + u * 0.2, u * 0.6, u * 0.6);
    } else if (st.id === 'blind') {
      // Slashed eye
      ctx.fillRect(gx - u * 1.4, gy - u * 0.4, u * 2.8, u * 0.8);
      ctx.fillStyle = '#ff6d8d';
      ctx.fillRect(gx - u, gy - u, u * 0.7, u * 0.7);
      ctx.fillRect(gx, gy, u * 0.7, u * 0.7);
      ctx.fillRect(gx + u * 0.7, gy + u * 0.7, u * 0.6, u * 0.6);
    } else if (st.id === 'bless') {
      // Upward chevron / sword arrow
      ctx.fillRect(gx - u * 0.4, gy - u * 1.4, u * 0.8, u * 2.8);
      ctx.fillRect(gx - u * 1.2, gy - u * 0.6, u * 2.4, u * 0.7);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(gx - u * 0.4, gy - u * 1.4, u * 0.8, u * 0.7);
    } else {
      // Stun star
      ctx.fillRect(gx - u * 1.4, gy - u * 0.4, u * 2.8, u * 0.8);
      ctx.fillRect(gx - u * 0.4, gy - u * 1.4, u * 0.8, u * 2.8);
    }

    // Bottom timer micro-bar
    ctx.fillStyle = '#090612';
    ctx.fillRect(x, y + box - 2, box, 2);
    ctx.fillStyle = meta.color;
    ctx.fillRect(x, y + box - 2, Math.max(1, Math.round(box * ratio)), 2);

    x += box + gap;
  }
  ctx.restore();
}
