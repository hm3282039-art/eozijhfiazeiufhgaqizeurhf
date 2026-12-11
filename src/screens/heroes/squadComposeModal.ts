import type { HeroId } from '../../core/types';
import { HEROES, HERO_MAP } from '../../data/heroesData';
import {
  FAMILIARS,
  FOURTH_SLOT_UNLOCK_CHAPTER,
  HERO_PASSIVES,
  HERO_RARITY_META,
  renderAwakeningStarsHtml,
} from '../../data/heroProgressionData';
import { playerStore } from '../../core/store';
import { FEATURE_FLAGS, MAX_SQUAD_SIZE } from '../../core/featureFlags';
import { FORMATION_SLOTS } from '../battle/battleStatuses';

export interface SquadComposeOptions {
  pickedSlotIdx: number | null;
  launchLabel?: string; // e.g. "⚔ LANCER 1-3" when opened from Campaign before battle
  stageSubtitle?: string;
}

/**
 * Renders the Squad Composition modal (#091):
 * - Choose 1..5 active heroes deployed in battle & swap five tactical positions
 * - Displays each hero's unique passive (#089) and rarity badge (#094)
 * - Dormant familiar and Éveil UI stay disabled behind FEATURE_FLAGS
 */
export function renderSquadComposeModalHtml(opts: SquadComposeOptions): string {
  const save = playerStore.snapshot;
  const order = playerStore.getSquadOrder();
  const activeSet = new Set(playerStore.getActiveSquad());
  const activePower = playerStore.getSquadPower();
  const activeFam = FEATURE_FLAGS.familiars ? playerStore.getActiveFamiliar() : null;

  // Five active formation slots.
  const slotCardsHtml = order
    .map((hid, idx) => {
      const hero = HERO_MAP[hid];
      const deployed = activeSet.has(hid);
      const stats = playerStore.getHeroStats(hid);
      const lane = FORMATION_SLOTS[idx];
      const rar = HERO_RARITY_META[stats.rarity];
      const skinImg = playerStore.getHeroDisplayImage(hid);
      const skinFilter = playerStore.getHeroDisplayFilter(hid);
      const picked = opts.pickedSlotIdx === idx;

      return `
        <div class="sqc-slot${deployed ? ' is-deployed' : ' is-benched'}${picked ? ' is-picked' : ''}" style="--h-accent:${hero.accent}">
          <div class="sqc-slot-top">
            <span class="sqc-lane${lane.code === 'AVT' ? ' is-front' : ''}">${lane.code} · ${lane.label}</span>
            <span class="hero-rarity-badge is-${stats.rarity} is-xs">${rar.short}</span>
          </div>
          <button type="button" class="sqc-slot-body" data-sqc-swap="${idx}" title="Cliquer pour échanger la position">
            <img src="${skinImg}" alt="${hero.name}" style="${skinFilter ? `filter:${skinFilter}` : ''}" draggable="false" />
            ${deployed ? '' : '<span class="sqc-bench-veil">AU REPOS</span>'}
          </button>
          <div class="sqc-slot-name">${hero.name} <small>NV.${stats.level}</small></div>
          ${FEATURE_FLAGS.awakening ? `<div class="sqc-slot-stars">${renderAwakeningStarsHtml(stats.awakening, true)}</div>` : ''}
          <div class="sqc-slot-pwr">⚡ ${stats.power.toLocaleString('fr-FR')}</div>
          <button
            type="button"
            class="sqc-toggle-btn${deployed ? ' is-on' : ''}"
            data-sqc-toggle="${hid}"
            ${deployed && activeSet.size <= 1 ? 'disabled title="Au moins 1 héros requis"' : ''}
          >
            ${deployed ? (activeSet.size <= 1 ? 'OBLIGATOIRE' : '✓ ACTIF · RETIRER') : '+ DÉPLOYER'}
          </button>
        </div>
      `;
    })
    .join('');

  const unlockedPoolHtml = playerStore
    .getUnlockedHeroes()
    .map((hid) => {
      const hero = HERO_MAP[hid];
      const st = playerStore.getHeroStats(hid);
      const rar = HERO_RARITY_META[st.rarity];
      const deployed = activeSet.has(hid);
      const inFormation = order.includes(hid);
      return `
        <div class="sqc-pool-card${deployed ? ' is-deployed' : ''}" style="--h-accent:${hero.accent}">
          <div class="sqc-pool-img">
            <img src="${playerStore.getHeroDisplayImage(hid)}" alt="${hero.name}" style="${playerStore.getHeroDisplayFilter(hid) ? `filter:${playerStore.getHeroDisplayFilter(hid)}` : ''}" draggable="false" />
            <span class="hero-rarity-badge is-${st.rarity} is-xxs">${rar.short}</span>
          </div>
          <div class="sqc-pool-meta">
            <strong>${hero.name}</strong>
            <small>NV.${st.level} · ⚡ ${st.power.toLocaleString('fr-FR')} · ${inFormation ? `SLOT ${order.indexOf(hid) + 1}` : 'HORS FORMATION'}</small>
          </div>
          <button type="button" class="sqc-toggle-btn${deployed ? ' is-on' : ''}" data-sqc-toggle="${hid}" ${deployed && activeSet.size <= 1 ? 'disabled' : ''}>
            ${deployed ? (activeSet.size <= 1 ? 'OBLIGATOIRE' : '✓ ACTIF · RETIRER') : '+ DÉPLOYER'}
          </button>
        </div>
      `;
    })
    .join('');

  const fourthSlotHtml = FEATURE_FLAGS.equipment
    ? `<div class="sqc-slot is-fourth-locked" title="Le 4ᵉ emplacement d’escouade se débloque au Chapitre ${FOURTH_SLOT_UNLOCK_CHAPTER} !">
        <div class="sqc-slot-top">
          <span class="sqc-lane">SLOT 4</span>
          <span class="sqc-lock-chip">🔒</span>
        </div>
        <div class="sqc-fourth-core">
          <span class="sqc-fourth-icon">✦</span>
          <strong>4ᵉ HÉROS</strong>
          <span>Débloqué au<br/><b>CHAPITRE ${FOURTH_SLOT_UNLOCK_CHAPTER}</b></span>
        </div>
      </div>`
    : '';

  // Active Passives summary (#089)
  const activePassivesHtml = HEROES.filter((h) => activeSet.has(h.id))
    .map((h) => {
      const p = HERO_PASSIVES[h.id];
      return `
        <div class="sqc-passive-pill" style="--p-col:${p.accent}">
          <span>${p.icon}</span>
          <div>
            <strong>${h.name} · ${p.name}</strong>
            <small>${p.shortDesc}</small>
          </div>
        </div>
      `;
    })
    .join('');

  // Familiars selector (#099) — dormant while FEATURE_FLAGS.familiars is false.
  const familiarsHtml = FEATURE_FLAGS.familiars ? FAMILIARS.map((fam) => {
    const owned = playerStore.isFamiliarUnlocked(fam.id);
    const equipped = activeFam === fam.id;
    const canBuy = !owned && fam.goldCost > 0 && save.gold >= fam.goldCost;
    return `
      <div class="fam-card${equipped ? ' is-equipped' : ''}${owned ? ' is-owned' : ' is-locked'}" style="--f-col:${fam.accent};--f-glow:${fam.glow}">
        <div class="fam-art">
          <img src="${fam.image}" alt="${fam.name}" draggable="false" />
          <span class="fam-cd">${fam.cooldownSec}s</span>
        </div>
        <div class="fam-body">
          <div class="fam-head">
            <strong>${fam.name}</strong>
            <span>${fam.species}</span>
          </div>
          <div class="fam-skill">✦ ${fam.skillName}</div>
          <p class="fam-desc">${fam.skillDesc}</p>
          <div class="fam-foot">
            ${
              equipped
                ? `<button type="button" class="fam-btn is-active" data-fam-equip="none">✓ ACTIF</button>`
                : owned
                  ? `<button type="button" class="fam-btn is-equip" data-fam-equip="${fam.id}">ÉQUIPER</button>`
                  : `<span class="fam-hint">${fam.unlockHint}</span>
                     <button type="button" class="fam-btn${canBuy ? ' is-buy' : ''}" data-fam-buy="${fam.id}" ${canBuy ? '' : 'disabled'}>${fam.goldCost} OR</button>`
            }
          </div>
        </div>
      </div>
    `;
  }).join('') : '';

  return `
    <div class="sqc-modal rpg-panel" role="dialog" aria-label="Composition d’escouade">
      <div class="sqc-head">
        <div>
          <span class="sqc-kicker">⚔ COMPOSITION D’ESCOUADE · ${activeSet.size}/${MAX_SQUAD_SIZE} ACTIFS</span>
          <h2 class="sqc-title">
            ${opts.stageSubtitle ? `${opts.stageSubtitle} · ` : ''}PUISSANCE ACTIVE : ${activePower.toLocaleString('fr-FR')}
          </h2>
        </div>
        <button type="button" class="sc-close-btn" data-sqc-close aria-label="Fermer">✕</button>
      </div>

      <p class="sqc-tip">Clique sur deux héros pour échanger leur ligne (<b>ARR / MIL / AVT</b>), ou déploie/retire un combattant.</p>

      <div class="sqc-slots-grid">
        ${slotCardsHtml}
        ${fourthSlotHtml}
      </div>

      <div class="sqc-roster-section">
        <div class="sqc-fam-title">🦸 HÉROS DÉBLOQUÉS <span>(1 à ${MAX_SQUAD_SIZE} actifs · clique pour déployer / retirer)</span></div>
        <div class="sqc-pool-grid">${unlockedPoolHtml}</div>
      </div>

      <div class="sqc-passives-row">${activePassivesHtml}</div>

      ${
        FEATURE_FLAGS.familiars
          ? `<div class="sqc-fam-section">
              <div class="sqc-fam-title">🐾 FAMILIER / ESPRIT D’ESCOUADE <span>(flotte en combat · sort auto toutes les 15 s)</span></div>
              <div class="fam-grid">${familiarsHtml}</div>
            </div>`
          : ''
      }

      <div class="sqc-footer">
        <button type="button" class="rpg-ghost-btn" data-sqc-close>FERMER</button>
        ${
          opts.launchLabel
            ? `<button type="button" class="rpg-cta-btn is-affordable sqc-launch-btn" data-sqc-launch>
                <span class="rpg-cta-main">${opts.launchLabel}</span>
              </button>`
            : ''
        }
      </div>
    </div>
  `;
}

export function attachSquadComposeHandlers(
  overlay: HTMLElement,
  state: { pickedSlotIdx: number | null },
  rerender: () => void,
  onClose: () => void,
  playClick: () => void,
  playBack: () => void,
  onLaunch?: () => void,
): void {
  overlay.onclick = (ev) => {
    const t = ev.target as HTMLElement | null;
    if (!t) return;
    if (t === overlay || t.closest('[data-sqc-close]')) {
      playBack();
      onClose();
      return;
    }
    if (t.closest('[data-sqc-launch]') && onLaunch) {
      playClick();
      onClose();
      onLaunch();
      return;
    }
    const swapBtn = t.closest<HTMLElement>('[data-sqc-swap]');
    if (swapBtn) {
      const idx = Number(swapBtn.dataset.sqcSwap);
      if (state.pickedSlotIdx === null) {
        state.pickedSlotIdx = idx;
      } else if (state.pickedSlotIdx === idx) {
        state.pickedSlotIdx = null;
      } else {
        playerStore.swapFormation(state.pickedSlotIdx, idx);
        state.pickedSlotIdx = null;
      }
      playClick();
      rerender();
      return;
    }
    const togBtn = t.closest<HTMLButtonElement>('[data-sqc-toggle]');
    if (togBtn && !togBtn.disabled) {
      const hid = togBtn.dataset.sqcToggle as HeroId;
      if (playerStore.toggleHeroInSquad(hid)) {
        playClick();
        rerender();
      }
      return;
    }
    const famEq = t.closest<HTMLButtonElement>('[data-fam-equip]');
    if (FEATURE_FLAGS.familiars && famEq) {
      const val = famEq.dataset.famEquip;
      playerStore.equipFamiliar(val === 'none' ? null : (val as 'astrolabe' | 'phoenix' | 'raven'));
      playClick();
      rerender();
      return;
    }
    const famBuy = t.closest<HTMLButtonElement>('[data-fam-buy]');
    if (FEATURE_FLAGS.familiars && famBuy && !famBuy.disabled) {
      const fid = famBuy.dataset.famBuy as 'astrolabe' | 'phoenix' | 'raven';
      if (playerStore.unlockFamiliarWithGold(fid)) {
        playerStore.equipFamiliar(fid);
        playClick();
        rerender();
      }
    }
  };
}
