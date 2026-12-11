import type { HeroId } from '../../core/types';
import { HERO_MAP } from '../../data/heroesData';
import {
  AWAKENING_TIERS,
  HERO_RARITY_META,
  HERO_SKINS,
  HERO_SPECS,
  MAX_AWAKENING_SR,
  MAX_AWAKENING_TOTAL,
  SPEC_UNLOCK_LEVEL,
  describeAwakening,
  getAwakeningUpgradeCost,
  getMultiAwakeningCost,
  getNextPromotion,
  renderAwakeningStarsHtml,
} from '../../data/heroProgressionData';
import { playerStore } from '../../core/store';
import { FEATURE_FLAGS } from '../../core/featureFlags';

/**
 * Renders Tab "ÉVEIL" inside HÉROS inspector covering:
 * - #094 Hero Rarity (SR hard-capped at 3★ Red = Awakening 8, SSR → 50, MYTHIQUE → 100) + Starters promotion
 * - #090 Massive 100-rank Awakening progression (20 tiers × 5 stars) with +1 / +5 buttons
 * - #095 2-branch Specialization tree unlocked at LV. 30
 * - #093 Alternate pixel-art Skins selector & live preview
 */
export function renderHeroAwakeningPaneHtml(heroId: HeroId): string {
  const hero = HERO_MAP[heroId];
  const save = playerStore.snapshot;
  const level = playerStore.getHeroLevel(heroId);
  const rarity = playerStore.getHeroRarity(heroId);
  const rarMeta = HERO_RARITY_META[rarity];
  const awk = playerStore.getHeroAwakening(heroId);
  const maxAwk = rarMeta.maxAwakening;
  const awkInfo = describeAwakening(awk);
  const nextAwkInfo = awk < maxAwk ? describeAwakening(awk + 1) : null;
  const atRarityCap = awk >= maxAwk;
  const isSrCapped = rarity === 'sr' && awk >= MAX_AWAKENING_SR;

  const cost1 = getAwakeningUpgradeCost(awk);
  const can1 = !atRarityCap && save.gold >= cost1.gold && save.astralShards >= cost1.shards;
  const multi5 = getMultiAwakeningCost(awk, 5, maxAwk);
  const can5 = multi5.steps >= 2 && save.gold >= multi5.gold && save.astralShards >= multi5.shards;

  const promo = getNextPromotion(heroId, rarity);
  const promoToMeta = promo ? HERO_RARITY_META[promo.to] : null;
  const promoAwkOk = promo ? awk >= promo.reqAwakening : false;
  const promoCanAfford = promo
    ? promoAwkOk && save.gold >= promo.goldCost && save.astralShards >= promo.shardCost
    : false;

  // Compact 20-tier roadmap (100 total awakening ranks!)
  const tierRoadmapHtml = AWAKENING_TIERS.map((t) => {
    const done = awk >= t.maxRank;
    const active = awk >= t.minRank && awk <= t.maxRank;
    const lockedByRarity = t.minRank > maxAwk;
    const isSrWall = t.index === 1; // Rouge Pourpre — contains 3★ Red SR cap (8)
    return `
      <div
        class="awk-tier-pip${done ? ' is-done' : ''}${active ? ' is-active' : ''}${lockedByRarity ? ' is-cap-locked' : ''}${t.prismatic ? ' is-prism' : ''}"
        style="--t-col:${t.color}"
        title="${t.name} (Éveil ${t.minRank}–${t.maxRank})${isSrWall ? ' · Plafond SR = 3★ Rouge (8)' : ''}"
      >
        <span class="atp-sym">${t.symbol}</span>
        <span class="atp-rng">${t.maxRank}</span>
      </div>
    `;
  }).join('');

  // #095 Specialization 2-branch tree (LV. 30)
  const specUnlocked = level >= SPEC_UNLOCK_LEVEL;
  const currentSpec = playerStore.getHeroSpec(heroId);
  const specs = HERO_SPECS[heroId];
  const specsHtml = specs
    .map((sp) => {
      const active = currentSpec === sp.id;
      return `
        <button
          type="button"
          class="spec-card${active ? ' is-active' : ''}${!specUnlocked ? ' is-locked' : ''}"
          style="--sp-col:${sp.color}"
          data-pick-spec="${sp.id}"
          ${!specUnlocked ? 'disabled' : ''}
        >
          <div class="spec-top">
            <span class="spec-icon">${sp.icon}</span>
            <span class="spec-tag">${active ? '✓ ACTIVE' : sp.tag}</span>
          </div>
          <div class="spec-name">${sp.name}</div>
          <div class="spec-stats">${sp.summary}</div>
          <div class="spec-fx">${sp.combatEffect}</div>
        </button>
      `;
    })
    .join('');

  // #093 Alternate pixel-art skins
  const equippedSkin = playerStore.getHeroSkin(heroId);
  const skinsHtml = HERO_SKINS[heroId]
    .map((sk) => {
      const unlocked = playerStore.isSkinUnlocked(heroId, sk.id);
      const equipped = equippedSkin === sk.id;
      const canBuy = !unlocked && sk.goldCost > 0 && save.gold >= sk.goldCost;
      const thumbSrc = sk.image ?? hero.image;
      return `
        <div class="skin-card${equipped ? ' is-equipped' : ''}${unlocked ? ' is-owned' : ' is-locked'}" style="--sk-col:${sk.accent}">
          <div class="skin-thumb">
            <img src="${thumbSrc}" alt="${sk.name}" style="${sk.cssFilter ? `filter:${sk.cssFilter}` : ''}" draggable="false" />
            <span class="skin-tag">${sk.tag}</span>
          </div>
          <div class="skin-info">
            <div class="skin-name">${sk.name}</div>
            <div class="skin-bonus">${sk.atkBonusPct > 0 ? `ATK +${sk.atkBonusPct}% (Collection)` : 'Original'}</div>
            <div class="skin-hint">${unlocked ? (equipped ? 'Équipée' : 'Débloquée') : sk.unlockHint}</div>
          </div>
          <div class="skin-acts">
            ${
              equipped
                ? `<span class="skin-badge-eq">✓</span>`
                : unlocked
                  ? `<button type="button" class="skin-btn is-equip" data-equip-skin="${sk.id}">PORTER</button>`
                  : `<button type="button" class="skin-btn${canBuy ? ' is-buy' : ''}" data-buy-skin="${sk.id}" ${canBuy ? '' : 'disabled'}>${sk.goldCost} OR</button>`
            }
          </div>
        </div>
      `;
    })
    .join('');

  return `
    ${FEATURE_FLAGS.awakening ? `    <!-- #094 HERO RARITY & ASCENSION -->
    <div class="awk-rarity-box rarity-${rarity}" style="--rar-col:${rarMeta.color};--rar-glow:${rarMeta.glow}">
      <div class="arb-top">
        <span class="hero-rarity-badge is-${rarity}">${rarMeta.short}</span>
        <div class="arb-meta">
          <strong>${rarMeta.label}</strong>
          <span>Stats ×${rarMeta.statMult.toFixed(2)} · Plafond : <b>${rarMeta.maxLabel}</b></span>
        </div>
      </div>
      ${
        rarity === 'sr'
          ? `<div class="arb-sr-rule">⚠ Règle SR : les héros <b>SR</b> ne peuvent <b>jamais dépasser 3★ Rouges</b> (Éveil ${MAX_AWAKENING_SR}/${MAX_AWAKENING_TOTAL}). ${promo ? 'Transcende ce starter en SSR pour briser la limite !' : ''}</div>`
          : ''
      }
      ${
        promo && promoToMeta
          ? `
            <button
              type="button"
              class="arb-promo-btn${promoCanAfford ? ' is-ready' : ''}"
              data-promote-rarity
              ${promoCanAfford ? '' : 'disabled'}
            >
              <span>✦ TRANSCENDER EN ${promoToMeta.short} (max ${promoToMeta.maxAwakening})</span>
              <em>${promoAwkOk ? `${promo.goldCost} OR · ${promo.shardCost} ✦` : `Requiert Éveil ${promo.reqAwakening}`}</em>
            </button>
          `
          : `<div class="arb-max-note">✴ Rareté MYTHIQUE maximale atteinte — 100 paliers débloqués !</div>`
      }
    </div>

` : `    <!-- Collection rarity (Éveil system paused) -->
    <div class="awk-rarity-box rarity-${rarity}" style="--rar-col:${rarMeta.color};--rar-glow:${rarMeta.glow}">
      <div class="arb-top">
        <span class="hero-rarity-badge is-${rarity}">${rarMeta.short}</span>
        <div class="arb-meta">
          <strong>${rarMeta.label}</strong>
          <span>Rareté de collection · Stats ×${rarMeta.statMult.toFixed(2)}</span>
        </div>
      </div>
    </div>

`}

    ${FEATURE_FLAGS.awakening ? `    <!-- #090 MASSIVE 100-RANK AWAKENING -->
    <div class="awk-panel">
      <div class="awk-head">
        <div>
          <span class="awk-kicker">★ ÉVEIL CÉLESTE · 20 RANGS</span>
          <div class="awk-title">${awkInfo.fullLabel}</div>
        </div>
        <span class="awk-counter"><strong>${awk}</strong>/${maxAwk} <small>(/${MAX_AWAKENING_TOTAL})</small></span>
      </div>

      <div class="awk-stars-showcase">
        ${renderAwakeningStarsHtml(awk)}
        <span class="awk-mult-pill">
          ×${awkInfo.statMult.toFixed(2)}${nextAwkInfo ? ` → <b>×${nextAwkInfo.statMult.toFixed(2)}</b>` : ''}
        </span>
      </div>

      <div class="awk-bonus-line">
        <span>CRIT +${awkInfo.critPctBonus}%</span>
        <span>Dég.CRIT +${awkInfo.critDmgBonus}%</span>
        <span>Pén. +${awkInfo.armorPenBonus}%</span>
        <span>Tén. +${awkInfo.tenacityBonus}%</span>
        <span>Én. +${awkInfo.energyGainBonus}%</span>
        ${awkInfo.lifestealBonus > 0 ? `<span>Vol vie +${awkInfo.lifestealBonus}%</span>` : ''}
      </div>

      <div class="awk-actions">
        <button type="button" class="rpg-cta-btn awk-btn-one${can1 ? ' is-affordable' : ''}" data-awaken-step="1" ${can1 ? '' : 'disabled'}>
          <span class="rpg-cta-main">
            ${
              isSrCapped
                ? '⛔ MAX SR (3★ ROUGE)'
                : atRarityCap
                  ? awk >= MAX_AWAKENING_TOTAL
                    ? '✴ ÉVEIL ABSOLU 100/100'
                    : `⛔ PLAFOND ${rarMeta.short} (${maxAwk})`
                  : `ÉVEILLER (${awk + 1}/${maxAwk})`
            }
          </span>
          ${atRarityCap ? '' : `<span class="rpg-cta-cost">${cost1.gold.toLocaleString('fr-FR')} OR · ${cost1.shards} ✦</span>`}
        </button>
        ${
          !atRarityCap && multi5.steps >= 2
            ? `
              <button type="button" class="rpg-multi-btn awk-btn-five${can5 ? ' is-affordable' : ''}" data-awaken-step="${multi5.steps}" ${can5 ? '' : 'disabled'} title="Éveiller de +${multi5.steps} paliers d’un coup">
                <span class="rmb-top">+${multi5.steps} ★</span>
                <span class="rmb-cost">${multi5.gold.toLocaleString('fr-FR')} OR</span>
                <span class="rmb-cost is-sh">${multi5.shards} ✦</span>
              </button>
            `
            : ''
        }
      </div>

      <div class="awk-roadmap-lbl">FRISE DES 20 PALIERS (★1 → ✴100)</div>
      <div class="awk-roadmap">${tierRoadmapHtml}</div>
    </div>

` : ''}

    ${FEATURE_FLAGS.specializations ? `<!-- #095 SPECIALIZATION TREE (2 BRANCHES AT LV. 30) -->
    <div class="awk-section">
      <div class="awk-sec-head">
        <span>🌿 SPÉCIALISATION · 2 VOIES</span>
        <em class="${specUnlocked ? 'is-open' : ''}">${specUnlocked ? 'DÉBLOQUÉE (gratuit)' : `🔒 NV. ${SPEC_UNLOCK_LEVEL} (${level}/${SPEC_UNLOCK_LEVEL})`}</em>
      </div>
      <div class="spec-grid">${specsHtml}</div>
    </div>

    ` : ''}<!-- #093 ALTERNATE PIXEL-ART SKINS -->
    ${FEATURE_FLAGS.skins ? `<div class="awk-section">
      <div class="awk-sec-head">
        <span>🎭 TENUES PIXEL ART (SKINS)</span>
        <em>Bonus permanent</em>
      </div>
      <div class="skin-list">${skinsHtml}</div>
    </div>
    ` : ''}
  `;
}
