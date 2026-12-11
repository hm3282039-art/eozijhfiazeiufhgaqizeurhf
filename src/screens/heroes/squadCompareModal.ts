import type { EquipmentSlot, HeroId } from '../../core/types';
import { HEROES } from '../../data/heroesData';
import { EQUIPMENT_MAP, RARITY_META } from '../../data/equipmentData';
import { renderEquipmentIcon } from '../../data/equipmentIcons';
import {
  HERO_PASSIVES,
  HERO_RARITY_META,
  renderAwakeningStarsHtml,
} from '../../data/heroProgressionData';
import { playerStore } from '../../core/store';
import { FEATURE_FLAGS } from '../../core/featureFlags';
import { FORMATION_SLOTS } from '../battle/battleStatuses';

const SLOTS: readonly EquipmentSlot[] = ['weapon', 'helm', 'armor', 'relic'];

/**
 * Renders the side-by-side 5-slot Squad Comparison modal in HÉROS (#075):
 * power bars, MVP crown, lane badge, level, Ulti rank and stats. Éveil & gear are dormant.
 */
export function renderSquadCompareModalHtml(selectedHeroId: HeroId): string {
  const order = playerStore.getSquadOrder();
  const entries = HEROES.map((hero) => {
    const stats = playerStore.getHeroStats(hero.id);
    const laneIdx = Math.max(0, Math.min(4, order.indexOf(hero.id))) as 0 | 1 | 2 | 3 | 4;
    return { hero, stats, lane: FORMATION_SLOTS[laneIdx] };
  });

  const maxPower = Math.max(1, ...entries.map((e) => e.stats.power));
  const maxHp = Math.max(1, ...entries.map((e) => e.stats.hp));
  const maxAtk = Math.max(1, ...entries.map((e) => e.stats.atk));
  const maxDef = Math.max(1, ...entries.map((e) => e.stats.def));
  const totalPower = entries.reduce((sum, e) => sum + e.stats.power, 0);

  const colsHtml = entries
    .map(({ hero, stats, lane }) => {
      const isMvp = stats.power === maxPower;
      const isCurrent = hero.id === selectedHeroId;
      const equipped = FEATURE_FLAGS.equipment ? playerStore.snapshot.equipped[hero.id] : null;

      const gearHtml = FEATURE_FLAGS.equipment && equipped ? SLOTS.map((slot) => {
        const item = playerStore.getItemByUid(equipped[slot]);
        const def = item ? EQUIPMENT_MAP[item.defId] : null;
        if (!item || !def) {
          return `<div class="sc-gear-box is-empty" title="Vide">·</div>`;
        }
        const rar = RARITY_META[def.rarity];
        return `
          <div class="sc-gear-box rarity-${def.rarity}" style="--g-color:${rar.color};--g-bg:${rar.bg}" title="${def.name} (${rar.label}${item.level > 0 ? ` +${item.level}` : ''})">
            ${renderEquipmentIcon(def.icon)}
            ${item.level > 0 ? `<span class="sc-gear-lv">+${item.level}</span>` : ''}
          </div>
        `;
      }).join('') : '';

      const setsHtml =
        !FEATURE_FLAGS.equipment
          ? ''
          : stats.activeSets.length > 0
          ? stats.activeSets
              .map(
                (s) =>
                  `<span class="sc-set-chip" style="--set-col:${s.accent}">${s.name} <b>${s.count}/4</b></span>`,
              )
              .join('')
          : `<span class="sc-set-none">Aucun bonus de set actif</span>`;

      const rar = HERO_RARITY_META[stats.rarity];
      const passive = HERO_PASSIVES[hero.id];
      const dispImg = playerStore.getHeroDisplayImage(hero.id);
      const dispFilter = playerStore.getHeroDisplayFilter(hero.id);

      return `
        <article class="sc-col realm-${hero.realm}${isCurrent ? ' is-current' : ''}${isMvp ? ' is-mvp' : ''}" style="--h-accent:${hero.accent}">
          <div class="sc-head">
            <span class="sc-lane${lane.code === 'AVT' ? ' is-front' : ''}">${lane.code}</span>
            <span class="hero-rarity-badge is-${stats.rarity} is-xs">${rar.short}</span>
            ${isMvp ? '<span class="sc-mvp-tag">♛ LEADER</span>' : `<span class="sc-realm">${hero.realmLabel}</span>`}
          </div>

          <div class="sc-sprite-wrap">
            <img src="${dispImg}" alt="${hero.name}" style="${dispFilter ? `filter:${dispFilter}` : ''}" draggable="false" />
          </div>

          <h3 class="sc-name">${hero.name}</h3>
          ${FEATURE_FLAGS.awakening ? `<div class="sc-stars">${renderAwakeningStarsHtml(stats.awakening, true)}</div>` : ''}
          <div class="sc-role">${hero.role}</div>

          <div class="sc-badges">
            <span class="sc-pill">NV.${stats.level}</span>
            <span class="sc-pill is-ulti">ULTI R.${stats.ultiLevel}</span>
          </div>

          <div class="sc-passive-mini" title="${passive.desc}">${passive.icon} <b>${passive.name}</b> · ${passive.shortDesc}</div>

          <div class="sc-power-box">
            <div class="sc-power-row">
              <span>PUISSANCE</span>
              <strong>${stats.power.toLocaleString('fr-FR')}</strong>
            </div>
            <div class="sc-bar"><i style="width:${Math.round((stats.power / maxPower) * 100)}%"></i></div>
          </div>

          <div class="sc-stats">
            <div class="sc-stat">
              <span>PV</span>
              <b>${stats.hp.toLocaleString('fr-FR')}</b>
              <div class="sc-mini-bar"><i style="width:${Math.round((stats.hp / maxHp) * 100)}%"></i></div>
            </div>
            <div class="sc-stat">
              <span>ATK</span>
              <b>${stats.atk.toLocaleString('fr-FR')}</b>
              <div class="sc-mini-bar"><i style="width:${Math.round((stats.atk / maxAtk) * 100)}%"></i></div>
            </div>
            <div class="sc-stat">
              <span>DÉF</span>
              <b>${stats.def.toLocaleString('fr-FR')}</b>
              <div class="sc-mini-bar"><i style="width:${Math.round((stats.def / maxDef) * 100)}%"></i></div>
            </div>
            <div class="sc-stat-pair">
              <span>CRIT <b>${stats.critPct}%</b></span>
              <span>D.CRIT <b>${stats.critDmgPct}%</b></span>
              <span>VIT <b>${stats.speedRating}</b></span>
            </div>
            <div class="sc-stat-pair is-adv">
              <span>VOL <b>${stats.lifestealPct}%</b></span>
              <span>PÉN <b>${stats.armorPenPct}%</b></span>
              <span>ÉN <b>${stats.energyGainPct}%</b></span>
            </div>
          </div>

          ${
            FEATURE_FLAGS.equipment
              ? `<div class="sc-gear-row">${gearHtml}</div>
                 <div class="sc-sets">${setsHtml}</div>`
              : ''
          }

          <button type="button" class="rpg-ghost-btn sc-pick-btn" data-sc-select="${hero.id}">
            ${isCurrent ? 'SÉLECTIONNÉ' : `VOIR ${hero.name} ›`}
          </button>
        </article>
      `;
    })
    .join('');

  return `
    <div class="sc-modal rpg-panel" role="dialog" aria-label="Comparateur d'escouade">
      <div class="sc-modal-head">
        <div>
          <span class="sc-kicker">⚖ COMPARATEUR D’ESCOUADE</span>
          <h2 class="sc-title">PUISSANCE TOTALE · ${totalPower.toLocaleString('fr-FR')}</h2>
        </div>
        <button type="button" class="sc-close-btn" data-sc-close aria-label="Fermer">✕</button>
      </div>
      <div class="sc-grid">${colsHtml}</div>
    </div>
  `;
}
