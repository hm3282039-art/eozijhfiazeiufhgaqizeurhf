import type { ChapterDefinition } from '../../core/types';
import { CHAPTERS, findStageById } from '../../data/campaignData';
import { playerStore } from '../../core/store';

interface IslandPos {
  x: number; // %
  y: number; // %
  emblem: string;
}

const WORLD_ISLANDS: Record<string, IslandPos> = {
  'ch1-solar': { x: 24, y: 56, emblem: '☀' },
  'ch2-eclipse': { x: 54, y: 38, emblem: '☾' },
  'ch3-rift': { x: 80, y: 60, emblem: '✦' },
};

/**
 * Renders the zoomable World Constellation Map showing the floating islands
 * linking Chapter I, II, III... before zooming into a chapter's 10 stages (#069).
 */
export function renderWorldConstellationHtml(
  selectedChapterId: string,
  zoom: number,
): string {
  const chList = CHAPTERS;
  const pts = chList.map((ch, i) => WORLD_ISLANDS[ch.id] ?? { x: 20 + i * 28, y: 50, emblem: '◆' });

  const linkPaths: string[] = [];
  for (let i = 0; i < chList.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const nextUnlocked = playerStore.isChapterUnlocked(chList[i + 1].id);
    const mx = (a.x + b.x) * 0.5;
    const my = (a.y + b.y) * 0.5 - 10;
    const d = `M ${a.x} ${a.y} Q ${mx} ${my} ${b.x} ${b.y}`;
    if (nextUnlocked) {
      linkPaths.push(`<path d="${d}" class="wm-link-glow" />`);
    }
    linkPaths.push(`<path d="${d}" class="wm-link${nextUnlocked ? ' is-open' : ' is-locked'}" />`);
  }

  const islandsHtml = chList
    .map((ch: ChapterDefinition, i: number) => {
      const pos = pts[i];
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
            <span class="wi-emblem">${pos.emblem}</span>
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

  return `
    <div class="world-map-wrap" data-role="world-map">
      <div class="world-map-toolbar">
        <span class="wm-title">✦ CARTE DU MONDE · CONSTELLATION DES ÎLES</span>
        <div class="wm-zoom-ctrls">
          <button type="button" class="wm-z-btn" data-wm-zoom="out" title="Dézoomer">−</button>
          <span class="wm-z-val">${Math.round(zoom * 100)}%</span>
          <button type="button" class="wm-z-btn" data-wm-zoom="in" title="Zoomer">+</button>
          <button type="button" class="wm-z-btn is-reset" data-wm-zoom="reset" title="Réinitialiser le zoom">100%</button>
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

      <div class="world-map-foot">Clique une île flottante pour plonger dans ses 10 étapes · Molette pour zoomer</div>
    </div>
  `;
}
