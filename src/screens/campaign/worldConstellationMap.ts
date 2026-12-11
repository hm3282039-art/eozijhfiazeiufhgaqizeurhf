import { CHAPTERS } from '../../data/campaignData';
import { playerStore } from '../../core/store';

/**
 * Carte du Monde séquentielle : les 30 chapitres se parcourent verticalement à
 * la molette. Aucun zoom, pourcentage ou découpage en « Ères ».
 */
export function renderWorldConstellationHtml(selectedChapterId: string): string {
  const rows = CHAPTERS.map((chapter) => {
    const unlocked = playerStore.isChapterUnlocked(chapter.id);
    const selected = chapter.id === selectedChapterId;
    const total = chapter.stages.length;
    const cleared = chapter.stages.filter((stage) => playerStore.isStageCleared(stage.id)).length;
    const stars = chapter.stages.reduce((sum, stage) => sum + playerStore.getStageStars(stage.id), 0);
    const maxStars = total * 3;
    return `
      <button
        type="button"
        class="world-seq-row realm-${chapter.realm}${unlocked ? ' is-open' : ' is-locked'}${selected ? ' is-selected' : ''}"
        data-world-chapter="${chapter.id}"
        style="--wi-accent:${chapter.accent}"
      >
        <span class="wsr-thumb" style="background-image:url('${chapter.arenaImage}')">
          <span class="wsr-roman">${unlocked ? chapter.roman : '🔒'}</span>
        </span>
        <span class="wsr-copy">
          <small>CHAPITRE ${chapter.roman} · ${chapter.realmLabel.toUpperCase()}</small>
          <strong>${chapter.name}</strong>
          <em>${chapter.subtitle}</em>
        </span>
        <span class="wsr-progress">
          <b>${cleared}/${total}</b>
          <small>${stars}/${maxStars} ★</small>
        </span>
        <span class="wsr-arrow" aria-hidden="true">${unlocked ? '›' : '🔒'}</span>
      </button>
    `;
  }).join('');

  return `
    <div class="world-map-wrap" data-role="world-map">
      <div class="world-map-toolbar">
        <span class="wm-title">✦ CARTE DU MONDE · ${CHAPTERS.length} CHAPITRES</span>
        <span class="wm-scroll-hint">MOLETTE POUR DESCENDRE</span>
      </div>
      <div class="world-sequence" data-role="world-sequence">
        ${rows}
      </div>
      <div class="world-map-foot">Parcours séquentiel : termine chaque chapitre pour ouvrir le suivant.</div>
    </div>
  `;
}
