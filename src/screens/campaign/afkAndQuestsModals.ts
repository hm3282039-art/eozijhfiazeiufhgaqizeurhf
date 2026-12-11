import type { EquipmentDefinition } from '../../core/types';
import { playerStore } from '../../core/store';
import { FEATURE_FLAGS } from '../../core/featureFlags';
import { EQUIPMENT_MAP, RARITY_META } from '../../data/equipmentData';
import { renderEquipmentIcon } from '../../data/equipmentIcons';
import {
  AFK_FAST_GOLD_COST,
  CHAPTER_STAR_CHESTS,
  formatDurationCompact,
} from '../../data/questsAndRewardsData';

export interface RewardToastBanner {
  title: string;
  gold: number;
  shards: number;
  blitzKeys?: number;
  gears: EquipmentDefinition[];
}

export function renderChapterStarChestsHtml(chapterId: string): string {
  const chests = CHAPTER_STAR_CHESTS.filter((c) => c.chapterId === chapterId);
  if (chests.length === 0) return '';
  const stars = playerStore.getChapterStars(chapterId);

  const items = chests
    .map((c) => {
      const claimed = playerStore.isStarChestClaimed(c.id);
      const ready = !claimed && stars >= c.starsRequired;
      const gDef = FEATURE_FLAGS.equipment && c.gearId ? EQUIPMENT_MAP[c.gearId] : null;
      const tip = `${c.label} (${c.starsRequired}★) : +${c.gold} OR, +${c.shards} ✦, +${c.blitzKeys} ⚡${
        gDef ? `, ${gDef.name}` : ''
      }`;
      return `
        <button
          type="button"
          class="star-chest-pill${claimed ? ' is-claimed' : ready ? ' is-ready' : ' is-locked'}"
          data-star-chest="${c.id}"
          title="${tip}"
          ${!ready ? 'aria-disabled="true"' : ''}
        >
          <span class="scp-icon" aria-hidden="true">${claimed ? '✓' : ready ? '✦' : '❖'}</span>
          <span class="scp-stars">${c.starsRequired}★</span>
          ${ready ? '<span class="scp-pulse" aria-hidden="true"></span>' : ''}
        </button>
      `;
    })
    .join('');

  return `
    <div class="star-chests-strip" aria-label="Coffres d’étoiles du chapitre">
      <span class="scs-total">${stars}/30 ★</span>
      <div class="scs-row">${items}</div>
    </div>
  `;
}

function renderLootSummaryStrip(banner: RewardToastBanner | null): string {
  if (!banner) return '';
  const gearChips = (FEATURE_FLAGS.equipment ? banner.gears : [])
    .map((g) => {
      const rar = RARITY_META[g.rarity];
      return `
        <span class="reward-mini-gear" style="--g-color:${rar.color};--g-bg:${rar.bg}">
          <span class="rmg-ico">${renderEquipmentIcon(g.icon)}</span>
          <span>${g.name}</span>
        </span>
      `;
    })
    .join('');
  return `
    <div class="modal-loot-toast">
      <div class="mlt-title">✦ ${banner.title}</div>
      <div class="mlt-chips">
        ${banner.gold > 0 ? `<span class="mlt-chip is-gold">+${banner.gold.toLocaleString('fr-FR')} OR</span>` : ''}
        ${banner.shards > 0 ? `<span class="mlt-chip is-shard">+${banner.shards} ✦</span>` : ''}
        ${banner.blitzKeys ? `<span class="mlt-chip is-blitz">+${banner.blitzKeys} ⚡</span>` : ''}
        ${gearChips}
      </div>
    </div>
  `;
}

export function renderAfkModalHtml(lastBanner: RewardToastBanner | null): string {
  const snap = playerStore.getAfkSnapshot();
  const canAffordFast = snap.freeFastAvailable || playerStore.snapshot.gold >= AFK_FAST_GOLD_COST;

  return `
    <div class="enh-modal-card rpg-panel is-afk" role="dialog" aria-label="Coffre AFK de la Cité">
      <button type="button" class="enh-modal-close" data-afk-close aria-label="Fermer">✕</button>
      <div class="enh-modal-head">
        <span class="enh-kicker">TRIBUT PASSIF · PALIER ${snap.rates.tierLevel}</span>
        <h2 class="enh-title">⏳ COFFRE DU SOLEIL FENDU</h2>
        <p class="enh-desc">La cité récolte des ressources même lorsque tu fermes le jeu (max <strong>12 h</strong>). Termine plus d’étapes pour accélérer le rendement !</p>
      </div>

      ${renderLootSummaryStrip(lastBanner)}

      <div class="afk-rates-row">
        <div class="afk-rate-box">
          <span class="arb-lbl">OR / HEURE</span>
          <strong class="arb-val is-gold">+${snap.rates.goldPerHour.toLocaleString('fr-FR')}</strong>
        </div>
        <div class="afk-rate-box">
          <span class="arb-lbl">ÉCLATS / HEURE</span>
          <strong class="arb-val is-shard">+${snap.rates.shardsPerHour} ✦</strong>
        </div>
        <div class="afk-rate-box">
          <span class="arb-lbl">ÉTAPES VALIDÉES</span>
          <strong class="arb-val">${snap.rates.stagesCleared} / 30</strong>
        </div>
      </div>

      <div class="afk-meter-card">
        <div class="afk-meter-top">
          <span class="amt-time">⏱ ${formatDurationCompact(snap.cappedSec)} / 12h 00m</span>
          <span class="amt-pct${snap.isFull ? ' is-full' : ''}">${snap.isFull ? '★ COFFRE PLEIN' : `${Math.round(snap.fillPct)}%`}</span>
        </div>
        <div class="afk-meter-track">
          <div class="afk-meter-fill${snap.isFull ? ' is-full' : ''}" style="width:${snap.fillPct.toFixed(1)}%"></div>
        </div>
        <div class="afk-pending-row${FEATURE_FLAGS.equipment ? '' : ' is-no-gear'}">
          <div class="afk-pending-pill is-gold">
            <span class="rpg-gold-gem"></span>
            <strong>+${snap.pendingGold.toLocaleString('fr-FR')}</strong>
            <span>OR</span>
          </div>
          <div class="afk-pending-pill is-shard">
            <span class="rpg-shard-gem"></span>
            <strong>+${snap.pendingShards}</strong>
            <span>ÉCLATS</span>
          </div>
          ${
            FEATURE_FLAGS.equipment
              ? `<div class="afk-pending-pill is-gear${snap.bonusGearCount > 0 ? ' is-lit' : ''}">
                  <span>❖</span>
                  <strong>${snap.bonusGearCount > 0 ? `+${snap.bonusGearCount}` : '0'}</strong>
                  <span>${snap.bonusGearCount > 0 ? 'COFFRE(S) STUFF' : 'STUFF (30m+)'}</span>
                </div>`
              : ''
          }
        </div>
      </div>

      <div class="afk-actions">
        <button type="button" class="rpg-cta-btn${snap.canClaim ? ' is-affordable' : ''}" data-afk-claim ${snap.canClaim ? '' : 'disabled'}>
          <span class="rpg-cta-main">${snap.canClaim ? '✦ RÉCOLTER LE COFFRE' : 'ACCUMULATION EN COURS…'}</span>
          <span class="rpg-cta-sub">${snap.canClaim ? `+${snap.pendingGold} OR · +${snap.pendingShards} ✦` : 'Disponible dès 30 secondes'}</span>
        </button>

        <button type="button" class="afk-fast-btn${snap.freeFastAvailable ? ' is-free' : ''}${canAffordFast ? '' : ' is-disabled'}" data-afk-fast ${canAffordFast ? '' : 'disabled'}>
          <span class="afb-top">⚡ ACCÉLÉRATION +2H</span>
          <span class="afb-mid">+${snap.fastGoldReward} OR · +${snap.fastShardsReward} ✦${FEATURE_FLAGS.equipment ? ' · +1 STUFF' : ''}</span>
          <span class="afb-cost">${snap.freeFastAvailable ? '★ GRATUIT AUJOURD’HUI' : `${AFK_FAST_GOLD_COST} OR`}</span>
        </button>
      </div>
    </div>
  `;
}

export type QuestFilter = 'all' | 'combat' | 'heros' | 'cite';

export function renderQuestsModalHtml(
  filter: QuestFilter,
  lastBanner: RewardToastBanner | null,
): string {
  const allItems = playerStore.getQuestProgressList();
  const claimableCount = allItems.filter((q) => q.claimable).length;
  const doneCount = allItems.filter((q) => q.claimed).length;
  const filtered = filter === 'all' ? allItems : allItems.filter((q) => q.def.category === filter);

  const rowsHtml = filtered
    .map((item) => {
      const { def, current, target, pct, claimed, claimable } = item;
      const gDef = FEATURE_FLAGS.equipment && def.rewardGearId ? EQUIPMENT_MAP[def.rewardGearId] : null;
      const gRar = gDef ? RARITY_META[gDef.rarity] : null;
      return `
        <div class="quest-row${claimable ? ' is-claimable' : claimed ? ' is-claimed' : ''}">
          <div class="qr-icon" aria-hidden="true">${def.icon}</div>
          <div class="qr-body">
            <div class="qr-top">
              <strong class="qr-title">${def.title}</strong>
              <span class="qr-count">${current} / ${target}</span>
            </div>
            <p class="qr-desc">${def.desc}</p>
            <div class="qr-bar-track">
              <div class="qr-bar-fill" style="width:${pct}%"></div>
            </div>
            <div class="qr-rewards">
              <span class="qrr is-gold">+${def.rewardGold.toLocaleString('fr-FR')} OR</span>
              <span class="qrr is-shard">+${def.rewardShards} ✦</span>
              ${def.rewardBlitzKeys ? `<span class="qrr is-blitz">+${def.rewardBlitzKeys} ⚡</span>` : ''}
              ${
                gDef && gRar
                  ? `<span class="qrr is-gear" style="border-color:${gRar.color};color:${gRar.color}">❖ ${gDef.name}</span>`
                  : ''
              }
            </div>
          </div>
          <div class="qr-cta">
            ${
              claimed
                ? '<span class="qr-done-pill">✓ REÇU</span>'
                : claimable
                  ? `<button type="button" class="qr-claim-btn" data-quest-claim="${def.id}">RÉCLAMER</button>`
                  : `<span class="qr-pct-pill">${pct}%</span>`
            }
          </div>
        </div>
      `;
    })
    .join('');

  return `
    <div class="enh-modal-card rpg-panel is-quests" role="dialog" aria-label="Quêtes et Hauts Faits">
      <button type="button" class="enh-modal-close" data-quest-close aria-label="Fermer">✕</button>
      <div class="enh-modal-head">
        <span class="enh-kicker">CHRONIQUES DE LA CITÉ · ${doneCount}/${allItems.length} VALIDÉES</span>
        <h2 class="enh-title">♛ QUÊTES & HAUTS FAITS</h2>
      </div>

      ${renderLootSummaryStrip(lastBanner)}

      <div class="quest-toolbar">
        <div class="quest-filters">
          ${(['all', 'combat', 'heros', 'cite'] as const)
            .map((f) => {
              const lbl =
                f === 'all' ? 'TOUTES' : f === 'combat' ? 'COMBAT' : f === 'heros' ? 'HÉROS' : 'CITÉ';
              return `<button type="button" class="qf-btn${filter === f ? ' is-active' : ''}" data-quest-filter="${f}">${lbl}</button>`;
            })
            .join('')}
        </div>
        ${
          claimableCount >= 2
            ? `<button type="button" class="quest-all-btn" data-quest-claim-all>✦ TOUT RÉCLAMER (${claimableCount})</button>`
            : ''
        }
      </div>

      <div class="quest-list">${rowsHtml}</div>
    </div>
  `;
}
