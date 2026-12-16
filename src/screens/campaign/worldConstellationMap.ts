import { CHAPTERS } from '../../data/campaignData';
import { playerStore } from '../../core/store';

/**
 * Carte du Monde — chemin sinueux vertical (winding path) pour les 30 chapitres.
 * Chaque chapitre est un nœud sur une route qui serpente, pas une liste.
 */
export function renderWorldConstellationHtml(selectedChapterId: string): string {
  const count = CHAPTERS.length;
  const stepY = 214;
  const padTop = 56;
  const height = count * stepY + padTop + 100;

  // positions serpentine — très aéré, plus de contact
  const pts = CHAPTERS.map((_, i) => {
    const t = i * 0.88;
    const xPct = 50 + Math.sin(t) * 26; // 24% à 76% — moins large = plus lisible
    const y = padTop + i * stepY + 48;
    return { xPct, y };
  });

  // SVG path lisse entre les points
  let d = `M ${pts[0].xPct}% ${pts[0].y}`;
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const cur = pts[i];
    const cY = (prev.y + cur.y) / 2;
    d += ` C ${prev.xPct}% ${cY}, ${cur.xPct}% ${cY}, ${cur.xPct}% ${cur.y}`;
  }

  // glow path
  const glowD = d;

  const nodes = CHAPTERS.map((chapter, i) => {
    const pt = pts[i];
    const unlocked = playerStore.isChapterUnlocked(chapter.id);
    const selected = chapter.id === selectedChapterId;
    const cleared = chapter.stages.filter((s) => playerStore.isStageCleared(s.id)).length;
    const total = chapter.stages.length;
    const stars = chapter.stages.reduce((s, st) => s + playerStore.getStageStars(st.id), 0);
    const reqStage = chapter.requiresStageId ? CHAPTERS.flatMap(c=>c.stages).find(s=>s.id===chapter.requiresStageId) : null;
    const reqLabel = chapter.requiresStageId && reqStage ? `Termine ${reqStage.code} →` : 'Bientôt disponible';
    const isCurrent = cleared < total && unlocked;
    return `
      <button
        type="button"
        class="world-path-node isle-node${unlocked ? ' is-open' : ' is-locked'}${selected ? ' is-selected' : ''}${isCurrent ? ' is-current' : ''}"
        data-world-chapter="${chapter.id}"
        style="--wi-accent:${chapter.accent}; left:${pt.xPct}%; top:${pt.y}px"
        title="${unlocked ? `${chapter.name} — ${cleared}/${total} étapes` : `Verrouillé : ${reqLabel}`}"
      >
        <span class="isle-halo" aria-hidden="true"></span>
        <span class="isle-disc" style="background-image:url('${chapter.arenaImage}')">
          <span class="isle-veil"></span>
          ${!unlocked ? '<span class="isle-lock">🔒</span>' : cleared === total && total>0 ? '<span class="isle-check">✓</span>' : ''}
          <span class="isle-num">${chapter.roman}</span>
        </span>
        <span class="isle-rock" aria-hidden="true"></span>
        <span class="isle-plate">
          <small>CH. ${chapter.roman} · ${chapter.realmLabel.toUpperCase()}</small>
          <strong>${chapter.name}</strong>
          <span class="isle-stars">${unlocked ? `${cleared}/${total} · ${stars}/${total*3}★` : reqLabel}</span>
        </span>
        ${selected ? '<span class="isle-pulse" aria-hidden="true"></span>' : ''}
      </button>
    `;
  }).join('');

  return `
    <div class="world-map-wrap is-path" data-role="world-map">
      <div class="world-map-toolbar">
        <span class="wm-title">✦ CARTE DU MONDE · ${count} CHAPITRES</span>
        <span class="wm-scroll-hint">CHEMIN SINUEUX — MOLETTE</span>
      </div>
      <div class="world-path-viewport" data-role="world-sequence">
        <div class="world-path-track" style="height:${height}px">
          <svg class="world-path-svg" viewBox="0 0 100 ${height}" preserveAspectRatio="none" aria-hidden="true">
            <path class="world-path-glow" d="${glowD}" />
            <path class="world-path-line" d="${d}" />
            <path class="world-path-dash" d="${d}" />
          </svg>
          ${nodes}
        </div>
      </div>
      <div class="world-map-foot">Suis le chemin — chaque chapitre débloque le suivant.</div>
    </div>
  `;
}
