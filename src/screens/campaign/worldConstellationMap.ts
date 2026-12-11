import type { ChapterDefinition } from '../../core/types';
import { CHAPTERS, findStageById } from '../../data/campaignData';
import { playerStore } from '../../core/store';

interface IslandPos {
  x: number;
  y: number;
  emblem: string;
}

export const WORLD_PAGE_SIZE = 8;

const WORLD_ISLANDS: Record<string, IslandPos> = {
  'ch1-solar': { x: 15, y: 28, emblem: '☀' },
  'ch2-eclipse': { x: 38, y: 24, emblem: '☾' },
  'ch3-rift': { x: 62, y: 24, emblem: '✦' },
};

const PAGE_POSITIONS: ReadonlyArray<{ x: number; y: number }> = [
  { x: 15, y: 28 },
  { x: 38, y: 24 },
  { x: 62, y: 24 },
  { x: 85, y: 28 },
  { x: 15, y: 72 },
  { x: 38, y: 76 },
  { x: 62, y: 76 },
  { x: 85, y: 72 },
];

const FALLBACK_EMBLEMS = ['☀', '☾', '✦', '❋', '◇', '◈', '≈', '⬟'];

export function getWorldPageCount(): number {
  return Math.max(1, Math.ceil(CHAPTERS.length / WORLD_PAGE_SIZE));
}

export function getWorldPageForChapter(chapterId: string): number {
  const index = CHAPTERS.findIndex((chapter) => chapter.id === chapterId);
  return index < 0 ? 0 : Math.floor(index / WORLD_PAGE_SIZE);
}

/**
 * Zoomable World Constellation. Chapters are paged by celestial era so the
 * 23-chapter campaign remains readable without shrinking labels to nothing.
 */
export function renderWorldConstellationHtml(
  selectedChapterId: string,
  zoom: number,
  requestedPage = 0,
): string {
  const pageCount = getWorldPageCount();
  const page = Math.max(0, Math.min(pageCount - 1, requestedPage));
  const start = page * WORLD_PAGE_SIZE;
  const pageChapters = CHAPTERS.slice(start, start + WORLD_PAGE_SIZE);
  const pts = pageChapters.map(
    (ch, i) => WORLD_ISLANDS[ch.id] ?? PAGE_POSITIONS[i % PAGE_POSITIONS.length],
  );

  const linkPaths: string[] = [];
  for (let i = 0; i < pageChapters.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const nextUnlocked = playerStore.isChapterUnlocked(pageChapters[i + 1].id);
    const mx = (a.x + b.x) * 0.5;
    const my = (a.y + b.y) * 0.5 - 10;
    const d = `M ${a.x} ${a.y} Q ${mx} ${my} ${b.x} ${b.y}`;
    if (nextUnlocked) {
      linkPaths.push(`<path d="${d}" class="wm-link-glow" />`);
    }
    linkPaths.push(`<path d="${d}" class="wm-link${nextUnlocked ? ' is-open' : ' is-locked'}" />`);
  }

  const islandsHtml = pageChapters
    .map((ch: ChapterDefinition, i: number) => {
      const pos = pts[i];
      const emblem = WORLD_ISLANDS[ch.id]?.emblem ?? FALLBACK_EMBLEMS[i % FALLBACK_EMBLEMS.length];
      const unlocked = playerStore.isChapterUnlocked(ch.id);
      const total = ch.stages.length;
      const cleared = ch.stages.filter((s) => playerStore.isStageCleared(s.id)).length;
      const stars = ch.stages.reduce((acc, s) => acc + playerStore.getStageStars(s.id), 0);
      const maxStars = total * 3;
      const isSelected = ch.id === selectedChapterId;
      const req = ch.requiresStageId ? findStageById(ch.requiresStageId) : null;

      return `
        <button
          type="button"
          class="world-island realm-${ch.realm}${unlocked ? ' is-open' : ' is-locked'}${isSelected ? ' is-selected' : ''}"
          data-world-chapter="${ch.id}"
          style="left:${pos.x}%;top:${pos.y}%;--wi-accent:${ch.accent}"
        >
          <span class="wi-halo" aria-hidden="true"></span>
          <div class="wi-disc" style="background-image:url('${ch.arenaImage}')">
            <div class="wi-disc-veil"></div>
            <span class="wi-roman">${unlocked ? ch.roman : '🔒'}</span>
            <span class="wi-emblem">${emblem}</span>
          </div>
          <div class="wi-rock" aria-hidden="true"></div>
          <div class="wi-plate">
            <span class="wi-kicker">CHAPITRE ${ch.roman} · ${ch.realmLabel.toUpperCase()}</span>
            <span class="wi-name">${ch.name}</span>
            <span class="wi-stats">
              ${
                ch.locked
                  ? '🔒 BIENTÔT DISPONIBLE'
                  : !unlocked && req
                    ? `🔒 Finir ${req.stage.code}`
                    : `${cleared}/${total} étapes · <strong>${stars}/${maxStars} ★</strong>`
              }
            </span>
          </div>
        </button>
      `;
    })
    .join('');

  const firstChapter = pageChapters[0]?.number ?? 1;
  const lastChapter = pageChapters[pageChapters.length - 1]?.number ?? firstChapter;
  const pageControls =
    pageCount > 1
      ? `<div class="wm-page-ctrls" aria-label="Ères du monde">
          <button type="button" class="wm-z-btn" data-world-page="prev" ${page === 0 ? 'disabled' : ''} title="Ère précédente">‹</button>
          <span class="wm-z-val">ÈRE ${page + 1}/${pageCount}</span>
          <button type="button" class="wm-z-btn" data-world-page="next" ${page >= pageCount - 1 ? 'disabled' : ''} title="Ère suivante">›</button>
        </div>`
      : '';

  return `
    <div class="world-map-wrap" data-role="world-map">
      <div class="world-map-toolbar">
        <span class="wm-title">✦ CARTE DU MONDE · CHAPITRES ${firstChapter}–${lastChapter}</span>
        <div class="wm-toolbar-right">
          ${pageControls}
          <div class="wm-zoom-ctrls">
            <button type="button" class="wm-z-btn" data-wm-zoom="out" title="Dézoomer">−</button>
            <span class="wm-z-val">${Math.round(zoom * 100)}%</span>
            <button type="button" class="wm-z-btn" data-wm-zoom="in" title="Zoomer">+</button>
            <button type="button" class="wm-z-btn is-reset" data-wm-zoom="reset" title="Réinitialiser le zoom">100%</button>
          </div>
        </div>
      </div>

      <div class="world-map-viewport" data-role="wm-viewport">
        <div class="world-map-canvas" style="transform:scale(${zoom.toFixed(2)})">
          <svg class="wm-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <circle cx="50" cy="48" r="34" class="wm-orbit" />
            <circle cx="50" cy="48" r="22" class="wm-orbit is-inner" />
            ${linkPaths.join('')}
          </svg>
          ${islandsHtml}
        </div>
      </div>

      <div class="world-map-foot">Clique une île pour plonger dans ses 10 étapes · ${CHAPTERS.length} chapitres · Molette pour zoomer</div>
    </div>
  `;
}
