import type { HeroId, HeroRarity, ScreenController, ScreenRoute } from '../../core/types';
import { playerStore } from '../../core/store';
import { sfx } from '../../core/sfx';
import { AmbientParticleLayer } from '../../core/ambientCanvas';
import { HEROES, HERO_MAP } from '../../data/heroesData';
import {
  SUMMON_COST_SHARDS_SINGLE,
  SUMMON_COST_SHARDS_TEN,
  SUMMON_PITY_SSR,
  SUMMON_PITY_UR,
  SUMMON_POOL,
  SUMMON_RARITY_RATES,
  summonRarityMeta,
  type SummonMultiResult,
} from '../../data/summonData';

const FEATURED: readonly HeroId[] = ['thera', 'nael', 'solenne'];
const SPOTLIGHT: HeroId = 'thera';

function fmt(value: number): string {
  return Math.round(value).toLocaleString('fr-FR');
}

function rarityLabel(rarity: HeroRarity): string {
  return summonRarityMeta(rarity).short;
}

/** Hub-level Invocation — one banner, two actions, no nested screens. */
export class SummonScreen implements ScreenController {
  private readonly navigate: (next: ScreenRoute) => void;
  private rootEl: HTMLElement | null = null;
  private ambient: AmbientParticleLayer | null = null;
  private toastTimer = 0;
  private poolOpen = false;
  private lastResult: SummonMultiResult | null = null;

  private readonly onKeyDownBound: (ev: KeyboardEvent) => void;

  constructor(navigate: (next: ScreenRoute) => void) {
    this.navigate = navigate;
    this.onKeyDownBound = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape') return;
      sfx.playBack();
      if (this.lastResult) {
        this.lastResult = null;
        this.render();
        return;
      }
      if (this.poolOpen) {
        this.poolOpen = false;
        this.render();
        return;
      }
      this.navigate({ name: 'hub' });
    };
  }

  public mount(container: HTMLElement): void {
    const el = document.createElement('div');
    el.className = 'screen-shell summon-screen';
    el.innerHTML = `
      <div class="summon-bg" aria-hidden="true"></div>
      <div class="summon-bg-veil" aria-hidden="true"></div>
      <canvas class="screen-ambient-canvas" data-role="ambient" aria-hidden="true"></canvas>

      <header class="rpg-topbar summon-topbar">
        <button type="button" class="rpg-back-btn" data-role="back">
          <span class="rpg-back-arrow" aria-hidden="true">‹</span>
          <span>CITÉ</span>
        </button>
        <div class="rpg-topbar-title">
          <span class="rpg-title-rule"></span>
          <h1>INVOCATION</h1>
          <span class="rpg-title-rule"></span>
        </div>
        <div class="rpg-topbar-right">
          <div class="rpg-power-pill" title="Héros débloqués">
            <span class="rpg-pill-label">HÉROS</span>
            <span class="rpg-pill-val" data-role="unlocked">0/${HEROES.length}</span>
          </div>
          <div class="rpg-shard-pill" title="Éclats Astraux">
            <span class="rpg-shard-gem" aria-hidden="true"></span>
            <span class="rpg-pill-val" data-role="shards">0</span>
          </div>
        </div>
      </header>

      <main class="summon-simple">
        <section class="summon-card rpg-panel" aria-label="Portail des Deux Astres">
          <div class="summon-copy" data-role="copy"></div>
          <div class="summon-art" data-role="art"></div>
        </section>
      </main>

      <div class="summon-results-overlay is-hidden" data-role="results" aria-live="polite"></div>
      <div class="summon-pool-overlay is-hidden" data-role="pool" aria-live="polite"></div>
      <div class="prep-toast is-hidden" data-role="toast" role="status"></div>
    `;
    container.replaceChildren(el);
    this.rootEl = el;

    const canvas = el.querySelector<HTMLCanvasElement>('[data-role="ambient"]');
    if (canvas) {
      this.ambient = new AmbientParticleLayer(canvas, 'sanctuary', 'dark');
      this.ambient.start();
    }

    el.querySelector('[data-role="back"]')?.addEventListener('click', () => {
      sfx.playBack();
      this.navigate({ name: 'hub' });
    });
    el.addEventListener('click', (ev) => this.handleClick(ev));
    window.addEventListener('keydown', this.onKeyDownBound);
    this.render();
  }

  private handleClick(ev: Event): void {
    const target = ev.target as HTMLElement | null;
    const summon = target?.closest<HTMLButtonElement>('[data-summon]');
    if (summon && !summon.disabled) {
      this.performSummon(summon.dataset.summon === '10' ? 10 : 1);
      return;
    }
    if (target?.closest('[data-pool-open]')) {
      sfx.playClick();
      this.poolOpen = true;
      this.render();
      return;
    }
    if (target?.closest('[data-pool-close]')) {
      sfx.playBack();
      this.poolOpen = false;
      this.render();
      return;
    }
    if (target?.closest('[data-results-close]')) {
      sfx.playClick();
      this.lastResult = null;
      this.render();
    }
  }

  private render(): void {
    const el = this.rootEl;
    if (!el) return;
    const save = playerStore.snapshot;
    const unlocked = playerStore.getUnlockedHeroes();
    const firstTenAvailable = save.totalSummons === 0;

    const shardEl = el.querySelector('[data-role="shards"]');
    const unlockedEl = el.querySelector('[data-role="unlocked"]');
    if (shardEl) shardEl.textContent = fmt(save.astralShards);
    if (unlockedEl) unlockedEl.textContent = `${unlocked.length}/${HEROES.length}`;

    const copy = el.querySelector<HTMLElement>('[data-role="copy"]');
    if (copy) copy.innerHTML = this.renderCopy(save.astralShards, firstTenAvailable);
    const art = el.querySelector<HTMLElement>('[data-role="art"]');
    if (art) art.innerHTML = this.renderArt();

    const results = el.querySelector<HTMLElement>('[data-role="results"]');
    if (results) {
      results.classList.toggle('is-hidden', !this.lastResult);
      results.innerHTML = this.lastResult ? this.renderResults(this.lastResult) : '';
    }
    const pool = el.querySelector<HTMLElement>('[data-role="pool"]');
    if (pool) {
      pool.classList.toggle('is-hidden', !this.poolOpen);
      pool.innerHTML = this.poolOpen ? this.renderPool(unlocked) : '';
    }
  }

  private renderCopy(shards: number, firstTenAvailable: boolean): string {
    const featured = FEATURED.map((id, index) => {
      const hero = HERO_MAP[id];
      const rarity = playerStore.getHeroRarity(id);
      return `
        <div
          class="summon-feature"
          style="--h-accent:${hero.accent};--h-soft:${hero.accentSoft}"
          title="${hero.name} · ${rarityLabel(rarity)}"
        >
          <span class="summon-feature-thumb"><img src="${hero.image}" alt="" draggable="false" /></span>
          <span class="summon-feature-copy">
            <small>${index === 0 ? 'TAUX ↑' : rarityLabel(rarity)}</small>
            <strong>${hero.name}</strong>
          </span>
        </div>
      `;
    }).join('');

    return `
      <span class="summon-kicker">✦ PORTAIL CÉLESTE</span>
      <h2>LES DEUX ASTRES</h2>
      <p class="summon-lead">Théra et Naél en vedette. Invoque simplement, sans détour.</p>

      <div class="summon-featured" aria-label="Héros en vedette">${featured}</div>

      <div class="summon-guarantee">
        <strong>${firstTenAvailable ? '1ʳᵉ ×10 : THÉRA UR GARANTIE' : '×10 : SSR OU MIEUX GARANTI'}</strong>
        <span>SSR+ sous ${SUMMON_PITY_SSR} invocations · UR sous ${SUMMON_PITY_UR}</span>
      </div>

      <div class="summon-actions">
        <button
          type="button"
          class="summon-pull"
          data-summon="1"
          ${shards < SUMMON_COST_SHARDS_SINGLE ? 'disabled' : ''}
        >
          <span>INVOQUER ×1</span>
          <strong>✦ ${SUMMON_COST_SHARDS_SINGLE}</strong>
        </button>
        <button
          type="button"
          class="summon-pull is-ten"
          data-summon="10"
          ${shards < SUMMON_COST_SHARDS_TEN ? 'disabled' : ''}
        >
          <span>INVOQUER ×10</span>
          <strong>✦ ${SUMMON_COST_SHARDS_TEN}</strong>
        </button>
      </div>

      <button type="button" class="summon-details" data-pool-open>
        Taux et héros du portail <span aria-hidden="true">›</span>
      </button>
    `;
  }

  private renderArt(): string {
    const hero = HERO_MAP[SPOTLIGHT];
    const rarity = playerStore.getHeroRarity(SPOTLIGHT);
    return `
      <div class="summon-portal-visual" style="--h-accent:${hero.accent};--h-soft:${hero.accentSoft}">
        <div class="summon-portal-rings" aria-hidden="true"><i></i><i></i><i></i></div>
        <div class="summon-portal-glow" aria-hidden="true"></div>
        <img class="summon-main-hero" src="${hero.image}" alt="${hero.name}" draggable="false" />
        <div class="summon-main-caption">
          <span class="summon-rarity is-${rarity}">${rarityLabel(rarity)} · TAUX ↑</span>
          <h2>${hero.name}</h2>
          <p>${hero.title}</p>
        </div>
      </div>
    `;
  }

  private renderResults(result: SummonMultiResult): string {
    const cards = result.pulls
      .map((pull, index) => {
        const hero = HERO_MAP[pull.heroId];
        const rarity = summonRarityMeta(pull.rarity);
        return `
          <article
            class="summon-result-card is-${pull.rarity}"
            style="--rar-color:${rarity.color};--h-accent:${hero.accent};animation-delay:${index * 45}ms"
          >
            <span class="summon-result-rarity">${rarity.short}</span>
            <img src="${hero.image}" alt="${hero.name}" draggable="false" />
            <strong>${hero.name}</strong>
            ${pull.isNew
              ? '<em>✦ NOUVEAU</em>'
              : `<small>+${pull.duplicateShards} ✦ · +${fmt(pull.duplicateGold)} OR</small>`}
          </article>
        `;
      })
      .join('');
    const newCount = result.newHeroes.length;
    return `
      <section class="summon-results-panel">
        <header>
          <span class="summon-kicker">✦ LE PORTAIL S’OUVRE</span>
          <h2>${newCount > 0 ? `${newCount} NOUVEAU${newCount > 1 ? 'X' : ''} HÉROS` : 'INVOCATION TERMINÉE'}</h2>
          <p>${result.pulls.length} héros invoqué${result.pulls.length > 1 ? 's' : ''}</p>
        </header>
        <div class="summon-results-grid count-${result.pulls.length}">${cards}</div>
        <button type="button" class="rpg-cta-btn is-affordable summon-results-close" data-results-close>
          <span class="rpg-cta-main">CONTINUER</span>
        </button>
      </section>
    `;
  }

  private renderPool(unlocked: readonly HeroId[]): string {
    const groups = SUMMON_RARITY_RATES.map((rarity) => {
      const ids = [...new Set(SUMMON_POOL.filter((entry) => entry.rarity === rarity.id).map((entry) => entry.heroId))];
      const cards = ids
        .map((id) => {
          const hero = HERO_MAP[id];
          const entry = SUMMON_POOL.find((candidate) => candidate.rarity === rarity.id && candidate.heroId === id);
          const owned = unlocked.includes(id);
          return `
            <article class="summon-pool-card${owned ? ' is-owned' : ''}" style="--h-accent:${hero.accent}">
              <img src="${hero.image}" alt="${hero.name}" draggable="false" />
              <strong>${hero.name}</strong>
              ${entry?.rateUp ? '<em>TAUX ↑</em>' : owned ? '<span>✓</span>' : ''}
            </article>
          `;
        })
        .join('');
      return `
        <section class="summon-pool-group">
          <header style="--rar-color:${rarity.color}">
            <strong>${rarity.short}</strong>
            <span>${rarity.rate}%</span>
          </header>
          <div class="summon-pool-list">${cards}</div>
        </section>
      `;
    }).join('');

    const save = playerStore.snapshot;
    return `
      <section class="summon-pool-panel">
        <header>
          <div>
            <span class="summon-kicker">✦ TRANSPARENCE DU PORTAIL</span>
            <h2>TAUX & HÉROS</h2>
          </div>
          <button type="button" class="rpg-back-btn" data-pool-close>✕ FERMER</button>
        </header>
        <div class="summon-pool-grid">${groups}</div>
        <p class="summon-pool-note">
          Pity actuel : SSR ${save.summonPity}/${SUMMON_PITY_SSR} · UR ${save.summonPityUr}/${SUMMON_PITY_UR}.<br />
          SSR+ garanti sous ${SUMMON_PITY_SSR} invocations · UR garanti sous ${SUMMON_PITY_UR} ·
          les doublons deviennent de l’Or et des Éclats.
        </p>
      </section>
    `;
  }

  private performSummon(count: 1 | 10): void {
    const res = playerStore.summonHeroes(count);
    if (!res.ok) {
      sfx.playBack();
      this.showToast('✦ Pas assez d’Éclats Astraux — gagne-en en Campagne !');
      return;
    }
    sfx.playChestClaim();
    this.lastResult = res.result;
    this.render();
    if (res.result.newHeroes.length > 0) {
      const names = res.result.newHeroes.map((id) => HERO_MAP[id].name);
      this.showToast(`🌟 NOUVEAU HÉROS : ${names.join(' & ')} !`);
    }
  }

  private showToast(message: string): void {
    const toast = this.rootEl?.querySelector<HTMLElement>('[data-role="toast"]');
    if (!toast) return;
    window.clearTimeout(this.toastTimer);
    toast.textContent = message;
    toast.classList.remove('is-hidden');
    this.toastTimer = window.setTimeout(() => toast.classList.add('is-hidden'), 2800);
  }

  public destroy(): void {
    window.clearTimeout(this.toastTimer);
    window.removeEventListener('keydown', this.onKeyDownBound);
    this.ambient?.destroy();
    this.ambient = null;
    this.rootEl = null;
  }
}
