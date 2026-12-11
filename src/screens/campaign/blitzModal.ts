import type { EquipmentDefinition, FormationOrder, HeroId, StageDefinition } from '../../core/types';
import { HERO_MAP } from '../../data/heroesData';
import { RARITY_META } from '../../data/equipmentData';
import { renderEquipmentIcon } from '../../data/equipmentIcons';
import { FORMATION_SLOTS } from '../battle/battleStatuses';
import { LANE_TACTICS } from '../battle/formationTactics';
import { FEATURE_FLAGS } from '../../core/featureFlags';

export interface BlitzSummary {
  stage: StageDefinition;
  runs: number;
  totalGold: number;
  totalShards: number;
  drops: EquipmentDefinition[];
}

/**
 * Renders the compact interactive Back / Mid / Front formation selector (#016).
 * Clicking two hero tiles swaps their arena lanes immediately.
 */
export function renderFormationStrip(
  order: FormationOrder,
  selectedIdx: number | null,
): string {
  return `
    <div class="dossier-section dossier-formation">
      <div class="formation-head">
        <span class="dossier-kicker">FORMATION · CLIQUER POUR ÉCHANGER</span>
        <span class="formation-hint">${selectedIdx !== null ? 'CHOISIS LA 2ᵉ PLACE' : 'MÊLÉE : 0 / 30 / 70%'}</span>
      </div>
      <div class="formation-row">
        ${order
          .map((heroId, idx) => {
            const h = HERO_MAP[heroId];
            const slot = FORMATION_SLOTS[idx];
            const isFront = idx >= 3;
            const isSel = selectedIdx === idx;
            return `
              <button
                type="button"
                class="formation-slot${isFront ? ' is-front' : ''}${isSel ? ' is-picked' : ''}"
                data-form-idx="${idx}"
                style="--f-accent:${h.accent}"
                title="${h.name} — ${slot.label} : ${LANE_TACTICS[idx].detailRule}"
              >
                <span class="fslot-pos">${slot.code}${isFront ? ' 🛡' : ''}</span>
                <span class="fslot-thumb">
                  <img src="${h.image}" alt="${h.name}" style="object-position:${h.objectPosition}" draggable="false" />
                </span>
                <span class="fslot-name">${h.name}</span>
              </button>
            `;
          })
          .join('')}
      </div>
      <div class="formation-tactics" aria-label="Effets tactiques des positions">
        ${[LANE_TACTICS[0], LANE_TACTICS[2], LANE_TACTICS[3]].map(
          (t) => `
            <div class="formation-tactic is-${t.code.toLowerCase()}" title="${t.detailRule}">
              <b>${t.code}</b>
              <span>${t.shortRule}</span>
            </div>`,
        ).join('')}
      </div>
      <p class="formation-tactic-note">
        Les tireurs visent l’arrière (55%) et les assassins (75%) ; les deux avants se
        partagent 70% de la mêlée, le milieu 30%. Les pourcentages sont renormalisés selon les survivants.
      </p>
    </div>
  `;
}

/**
 * Builds the instant Combat Rapide (Blitz) reward overlay HTML (#025).
 */
export function renderBlitzModalHtml(summary: BlitzSummary, keysLeft: number): string {
  const dropsHtml =
    !FEATURE_FLAGS.equipment
      ? ''
      : summary.drops.length > 0
      ? `<div class="blitz-drops-list">
          ${summary.drops
            .map((def, i) => {
              const rar = RARITY_META[def.rarity];
              return `
                <div class="blitz-drop-row rarity-${def.rarity}" style="--g-color:${rar.color};--g-bg:${rar.bg};--g-glow:${rar.glow}">
                  <div class="rgd-icon">${renderEquipmentIcon(def.icon)}</div>
                  <div class="rgd-info">
                    <span class="rgd-kicker">✦ BUTIN · ${rar.label}</span>
                    <span class="rgd-name">${def.name}</span>
                  </div>
                  <button type="button" class="rgd-btn" data-blitz-equip="${i}">ÉQUIPER ›</button>
                </div>
              `;
            })
            .join('')}
        </div>`
      : `<div class="blitz-no-drop">Aucun équipement bonus sur ${summary.runs > 1 ? `ces ${summary.runs} raids` : 'ce raid'}.</div>`;

  return `
    <div class="blitz-card rpg-panel">
      <div class="result-kicker">⚡ COMBAT RAPIDE · ${summary.stage.code}</div>
      <h3 class="blitz-title">BLITZ ×${summary.runs} TERMINÉ</h3>
      <div class="blitz-stage-sub">${summary.stage.name}</div>

      <div class="result-rewards-row">
        <div class="result-reward">
          <span class="rpg-gold-gem"></span>
          <span>+${summary.totalGold.toLocaleString('fr-FR')} OR</span>
        </div>
        <div class="result-reward is-shards">
          <span class="rpg-shard-gem"></span>
          <span>+${summary.totalShards.toLocaleString('fr-FR')} ÉCLATS</span>
        </div>
      </div>

      ${dropsHtml}

      <div class="blitz-keys-note">⚡ Clés Blitz restantes : <strong>${keysLeft}</strong></div>

      <div class="blitz-actions">
        ${
          keysLeft >= 1
            ? `<button type="button" class="rpg-ghost-btn" data-blitz-again="1">⚡ BLITZ ×1</button>`
            : ''
        }
        ${
          keysLeft >= 3
            ? `<button type="button" class="rpg-ghost-btn" data-blitz-again="3">⚡ BLITZ ×3</button>`
            : ''
        }
        <button type="button" class="rpg-cta-btn is-affordable" data-blitz-close>
          <span class="rpg-cta-main">FERMER</span>
        </button>
      </div>
    </div>
  `;
}

export function pickDefaultHeroForRealm(realm?: string): HeroId {
  if (realm === 'dark') return 'velian';
  if (realm === 'rift') return 'elya';
  return 'sera';
}
