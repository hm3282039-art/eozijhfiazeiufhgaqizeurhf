import type { HeroId } from '../../core/types';
import { HERO_MAP } from '../../data/heroesData';
import { HERO_BASE_RARITY, HERO_RARITY_META } from '../../data/heroProgressionData';
import { playerStore } from '../../core/store';
import { FEATURE_FLAGS } from '../../core/featureFlags';

/**
 * Renders the 100% Gold & Astral Shards refund confirmation modal for #097 "RÉINITIALISER HÉROS".
 */
export function renderHeroResetModalHtml(heroId: HeroId): string {
  const hero = HERO_MAP[heroId];
  const refund = playerStore.getHeroResetRefund(heroId);
  const baseRar = HERO_RARITY_META[HERO_BASE_RARITY[heroId]];

  return `
    <div class="hr-modal rpg-panel" role="dialog" aria-label="Réinitialiser ${hero.name}">
      <div class="hr-head">
        <span class="hr-kicker">↺ RÉINITIALISATION GRATUITE · 100 % REMBOURSÉ</span>
        <h3 class="hr-title">RÉINITIALISER ${hero.name} ?</h3>
      </div>

      <p class="hr-desc">
        Remet <strong>${hero.name}</strong> au <b>NV. 1</b>, <b>Ultime R.1</b>${FEATURE_FLAGS.awakening ? `, <b>Éveil 0</b> et rareté <b>${baseRar.short}</b>` : ''} (spécialisation effacée).
        Tes <strong>${FEATURE_FLAGS.equipment ? 'équipements et ' : ''}skins restent intacts</strong> !
      </p>

      <div class="hr-breakdown">
        <div class="hr-row"><span>Niveaux (${refund.fromLevel} → 1)</span><strong>+${refund.levelGold.toLocaleString('fr-FR')} OR</strong></div>
        <div class="hr-row"><span>Ultime (R.${refund.fromUlti} → R.1)</span><strong>+${refund.ultiShards.toLocaleString('fr-FR')} ✦</strong></div>
        ${
          FEATURE_FLAGS.awakening
            ? `<div class="hr-row"><span>Éveil (${refund.fromAwakening} → 0)</span><strong>+${refund.awkGold.toLocaleString('fr-FR')} OR · +${refund.awkShards.toLocaleString('fr-FR')} ✦</strong></div>
               ${
                 refund.promoGold > 0 || refund.promoShards > 0
                   ? `<div class="hr-row"><span>Transcendances rareté</span><strong>+${refund.promoGold.toLocaleString('fr-FR')} OR · +${refund.promoShards.toLocaleString('fr-FR')} ✦</strong></div>`
                   : ''
               }`
            : ''
        }
        <div class="hr-total">
          <span>TOTAL RÉCUPÉRÉ (100 %)</span>
          <div>
            <b class="is-gold">+${refund.totalGold.toLocaleString('fr-FR')} OR</b>
            <b class="is-shard">+${refund.totalShards.toLocaleString('fr-FR')} ✦</b>
          </div>
        </div>
      </div>

      <div class="hr-actions">
        <button type="button" class="rpg-ghost-btn" data-hr-cancel>ANNULER</button>
        <button type="button" class="rpg-cta-btn is-affordable hr-confirm-btn" data-hr-confirm ${refund.hasAnything ? '' : 'disabled'}>
          <span class="rpg-cta-main">↺ CONFIRMER LE REMBOURSEMENT</span>
        </button>
      </div>
    </div>
  `;
}
