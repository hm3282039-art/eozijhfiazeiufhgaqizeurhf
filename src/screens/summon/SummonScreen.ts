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

/** Portail unique — fin des 5 bannières confuses */
const LEFT_BANNERS = [
  { id: 'solaire', label: 'Portail Solaire', sub: 'Invocation principale · Tous les héros · Pity SSR 30 / UR 50' },
] as const;

function fmt(value: number): string {
  return Math.round(value).toLocaleString('fr-FR');
}

function rarityLabel(rarity: HeroRarity): string {
  return summonRarityMeta(rarity).short;
}

export class SummonScreen implements ScreenController {
  private readonly navigate: (next: ScreenRoute) => void;
  private rootEl: HTMLElement | null = null;
  private ambient: AmbientParticleLayer | null = null;
  private toastTimer = 0;
  private poolOpen = false;
  private selectedBanner: string = 'premium';
  private lastResult: SummonMultiResult | null = null;

  private readonly onKeyDownBound: (ev: KeyboardEvent) => void;

  constructor(navigate: (next: ScreenRoute) => void) {
    this.navigate = navigate;
    this.onKeyDownBound = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape') return;
      sfx.playBack();
      if (this.lastResult) { this.lastResult = null; this.render(); return; }
      if (this.poolOpen) { this.poolOpen = false; this.render(); return; }
      this.navigate({ name: 'hub' });
    };
  }

  public mount(container: HTMLElement): void {
    const el = document.createElement('div');
    el.className = 'screen-shell summon-screen is-ref';
    el.innerHTML = `
      <div class="summon-bg" aria-hidden="true"></div>
      <div class="summon-bg-veil" aria-hidden="true"></div>
      <canvas class="screen-ambient-canvas" data-role="ambient" aria-hidden="true"></canvas>

      <header class="rpg-topbar summon-topbar">
        <button type="button" class="rpg-back-btn" data-role="back"><span class="rpg-back-arrow">‹</span><span>CITÉ</span></button>
        <div class="rpg-topbar-title"><span class="rpg-title-rule"></span><h1>INVOCATION</h1><span class="rpg-title-rule"></span></div>
        <div class="rpg-topbar-right">
          <div class="rpg-shard-pill"><span class="rpg-shard-gem"></span><span class="rpg-pill-val" data-role="shards">0</span></div>
        </div>
      </header>

      <main class="summon-ref-layout">
        <aside class="summon-left" data-role="left"></aside>
        <section class="summon-center" data-role="center"></section>
        <aside class="summon-right" data-role="right"></aside>
      </main>

      <div class="summon-results-overlay is-hidden" data-role="results"></div>
      <div class="summon-pool-overlay is-hidden" data-role="pool"></div>
      <div class="prep-toast is-hidden" data-role="toast" role="status"></div>
    `;
    container.replaceChildren(el);
    this.rootEl = el;
    const canvas = el.querySelector<HTMLCanvasElement>('[data-role="ambient"]');
    if (canvas) { this.ambient = new AmbientParticleLayer(canvas, 'sanctuary', 'dark'); this.ambient.start(); }
    el.querySelector('[data-role="back"]')?.addEventListener('click', () => { sfx.playBack(); this.navigate({ name: 'hub' }); });
    el.addEventListener('click', (ev) => this.handleClick(ev));
    window.addEventListener('keydown', this.onKeyDownBound);
    this.render();
  }

  private handleClick(ev: Event): void {
    const target = ev.target as HTMLElement | null;
    const banner = target?.closest<HTMLButtonElement>('[data-banner]');
    if (banner) {
      this.selectedBanner = banner.dataset.banner ?? 'premium';
      sfx.playClick();
      this.render();
      return;
    }
    const summon = target?.closest<HTMLButtonElement>('[data-summon]');
    if (summon && !summon.disabled) { this.performSummon(summon.dataset.summon === '10' ? 10 : 1); return; }
    if (target?.closest('[data-pool-open]')) { sfx.playClick(); this.poolOpen = true; this.render(); return; }
    if (target?.closest('[data-pool-close]')) { sfx.playBack(); this.poolOpen = false; this.render(); return; }
    if (target?.closest('[data-results-close]')) { sfx.playClick(); this.lastResult = null; this.render(); }
    if (target?.closest('[data-wishlist]')) { sfx.playClick(); this.poolOpen = true; this.render(); }
  }

  private render(): void {
    const el = this.rootEl;
    if (!el) return;
    const save = playerStore.snapshot;
    const unlocked = playerStore.getUnlockedHeroes();
    const shardEl = el.querySelector('[data-role="shards"]');
    if (shardEl) shardEl.textContent = fmt(save.astralShards);

    const left = el.querySelector<HTMLElement>('[data-role="left"]');
    if (left) left.innerHTML = this.renderLeft();
    const center = el.querySelector<HTMLElement>('[data-role="center"]');
    if (center) center.innerHTML = this.renderCenter(save.astralShards);
    const right = el.querySelector<HTMLElement>('[data-role="right"]');
    if (right) right.innerHTML = this.renderRight();

    const results = el.querySelector<HTMLElement>('[data-role="results"]');
    if (results) { results.classList.toggle('is-hidden', !this.lastResult); results.innerHTML = this.lastResult ? this.renderResults(this.lastResult) : ''; }
    const pool = el.querySelector<HTMLElement>('[data-role="pool"]');
    if (pool) { pool.classList.toggle('is-hidden', !this.poolOpen); pool.innerHTML = this.poolOpen ? this.renderPool(unlocked) : ''; }
  }

  private renderLeft(): string {
    // Rate-up visuels premium
    const rates = SUMMON_RARITY_RATES.map(r => `<span class="sb-rate" style="--rar:${r.color}">${r.short} ${r.rate}%</span>`).join('');
    const featuredIds: HeroId[] = ['thera','kaizer','nael'];
    const thumbs = featuredIds.map(id => {
      const h = HERO_MAP[id]; return `<span class="sb-thumb" style="--acc:${h.accent}"><img src="${h.image}" alt="${h.name}" /><em>${h.name}</em></span>`;
    }).join('');
    return `
      <div class="summon-banner is-selected is-single is-premium" data-banner="solaire">
        <span class="sb-portal-icon" aria-hidden="true">☀</span>
        <span class="sb-copy"><strong>Portail Solaire</strong><small>Unique bannière · Tous les héros</small></span>
        <span class="sb-pity-mini">Pity SSR ${SUMMON_PITY_SSR} · UR ${SUMMON_PITY_UR}</span>
      </div>
      <div class="summon-rates-row">${rates}</div>
      <div class="summon-featured-row">${thumbs}</div>
      <button type="button" class="summon-details is-premium" data-pool-open>✧ Taux détaillés & liste des héros</button>
    `;
  }

  private renderCenter(shards: number): string {
    const save = playerStore.snapshot;
    const pitySSR = save.summonPity;
    const pityUR = (save as any).summonPityUr ?? 0;
    const featuredLeft = HERO_MAP['thera'];
    const featuredRight = HERO_MAP['kaizer'];
    return `
      <div class="summon-cristal-stage is-cathedral is-premium">
        <div class="summon-portal-backdrop" aria-hidden="true"></div>
        <div class="summon-arch" aria-hidden="true"></div>
        <div class="summon-beam" aria-hidden="true"></div>
        <div class="summon-hero-left" aria-hidden="true"><img src="${featuredLeft.image}" alt="" /><span>${featuredLeft.name}</span></div>
        <div class="summon-hero-right" aria-hidden="true"><img src="${featuredRight.image}" alt="" /><span>${featuredRight.name}</span></div>
        <div class="summon-crystal-wrap" aria-hidden="true">
          <div class="summon-crystal-glow is-big"></div>
          <div class="summon-crystal is-premium" aria-hidden="true"><span class="crystal-rune">✦</span></div>
          <div class="summon-light-rays is-strong" aria-hidden="true"></div>
          <div class="summon-pedestal is-marble">
            <span class="ped-step"></span><span class="ped-step is-mid"></span><span class="ped-step is-top"></span>
          </div>
        </div>
        <div class="summon-pity-bar is-premium" title="Garantie : SSR sous ${SUMMON_PITY_SSR}, UR sous ${SUMMON_PITY_UR}">
          <span class="pity-segment is-ssr" style="--p:${Math.min(100, (pitySSR/SUMMON_PITY_SSR)*100)}%"><small>SSR ${pitySSR}/${SUMMON_PITY_SSR}</small><i></i></span>
          <span class="pity-segment is-ur" style="--p:${Math.min(100, (pityUR/SUMMON_PITY_UR)*100)}%"><small>UR ${pityUR}/${SUMMON_PITY_UR}</small><i></i></span>
        </div>
      </div>
      <div class="summon-pull-row is-premium">
        <button type="button" class="summon-pull is-single is-premium" data-summon="1" ${shards < SUMMON_COST_SHARDS_SINGLE ? 'disabled' : ''}>
          <span class="sp-cost"><i>✦</i> 3 Éclats</span><span>Invocation ×1</span><small>Essai</small>
        </button>
        <button type="button" class="summon-pull is-ten is-premium is-featured" data-summon="10" ${shards < SUMMON_COST_SHARDS_TEN ? 'disabled' : ''}>
          <span class="sp-cost"><i>✦</i> 25 Éclats</span><span>Invocation ×10</span><small>−16% · Recommandé</small>
        </button>
      </div>
      <div class="summon-pity-line is-gold">✦ Garantie SSR sous ${SUMMON_PITY_SSR} · UR sous ${SUMMON_PITY_UR} · Taux UP Théra / Kaizer</div>
    `;
  }

  private renderRight(): string {
    const shards = playerStore.snapshot.astralShards;
    const pity = playerStore.snapshot.summonPity;
    const pityUr = (playerStore.snapshot as any).summonPityUr ?? 0;
    return `
      <div class="summon-guide-card is-premium">
        <div class="sgc-head"><span class="sgc-kicker">Taux augmentés</span><strong>Théra · Kaizer</strong></div>
        <div class="sgc-heroes"><span class="sgc-h" style="--acc:${HERO_MAP['thera'].accent}"><img src="${HERO_MAP['thera'].image}" alt="" /><b>Théra UR</b></span><span class="sgc-h" style="--acc:${HERO_MAP['kaizer'].accent}"><img src="${HERO_MAP['kaizer'].image}" alt="" /><b>Kaizer UR</b></span></div>
        <div class="summon-guide-bubble is-dark">Le Portail Solaire brûle au-dessus de l’autel. SSR garanti avant ${SUMMON_PITY_SSR} tirages.</div>
        <div class="sgc-pity"><span>SSR ${pity}/${SUMMON_PITY_SSR}</span><span>UR ${pityUr}/${SUMMON_PITY_UR}</span><span>Éclats ${shards}</span></div>
      </div>
      <button type="button" class="summon-wishlist is-premium" data-wishlist>✧ Voir les 9 héros du portail</button>
    `;
  }

  private rarityRank(r: HeroRarity): number { return r === 'r' ? 0 : r === 'sr' ? 1 : r === 'ssr' ? 2 : 3; }
  private bestRarity(result: SummonMultiResult): HeroRarity {
    let best: HeroRarity = 'r';
    for (const p of result.pulls) if (this.rarityRank(p.rarity) > this.rarityRank(best)) best = p.rarity;
    return best;
  }
  private renderResults(result: SummonMultiResult): string {
    const best = this.bestRarity(result);
    const tierLabel = best === 'ur' ? 'ÉVEIL CÉLESTE · UR' : best === 'ssr' ? 'ÉCLAT MYTHIQUE · SSR' : best === 'sr' ? 'VAillance · SR' : 'Écho · R';
    const cards = result.pulls.map((pull, i) => {
      const hero = HERO_MAP[pull.heroId];
      const rarity = summonRarityMeta(pull.rarity);
      return `<article class="summon-result-card is-${pull.rarity}" style="--rar-color:${rarity.color};--h-accent:${hero.accent};animation-delay:${(i * 70) + (best==='ur'?320:best==='ssr'?220:90)}ms"><span class="summon-result-rarity">${rarity.short}</span><img src="${hero.image}" alt="${hero.name}" draggable="false" /><strong>${hero.name}</strong>${pull.isNew ? '<em>Nouveau</em>' : `<small>+${pull.duplicateShards} Eclats</small>`}</article>`;
    }).join('');
    const newCount = result.newHeroes.length;
    return `<section class="summon-results-panel is-tier-${best}"><div class="summon-reveal is-${best}" aria-hidden="true"><span class="reveal-flash"></span><span class="reveal-ring"></span><span class="reveal-ring is-2"></span><span class="reveal-orb"></span><span class="reveal-rays"></span><span class="reveal-label">${tierLabel}</span></div><header><span class="summon-kicker">Portail solaire · ${tierLabel}</span><h2>${newCount > 0 ? `${newCount} nouveau${newCount > 1 ? 'x' : ''} héros` : 'Invocation terminée'}</h2></header><div class="summon-results-grid count-${result.pulls.length}">${cards}</div><button type="button" class="rpg-cta-btn is-affordable summon-results-close" data-results-close><span class="rpg-cta-main">Continuer</span></button></section>`;
  }

  private renderPool(unlocked: readonly HeroId[]): string {
    const groups = SUMMON_RARITY_RATES.map((rarity) => {
      const ids = [...new Set(SUMMON_POOL.filter((entry) => entry.rarity === rarity.id).map((entry) => entry.heroId))];
      const cards = ids.map((id) => {
        const hero = HERO_MAP[id];
        const entry = SUMMON_POOL.find((c) => c.rarity === rarity.id && c.heroId === id);
        const owned = unlocked.includes(id);
        return `<article class="summon-pool-card${owned ? ' is-owned' : ''}" style="--h-accent:${hero.accent}"><img src="${hero.image}" alt="${hero.name}" draggable="false" /><strong>${hero.name}</strong>${entry?.rateUp ? '<em>Taux augmenté</em>' : owned ? '<span>Obtenu</span>' : ''}</article>`;
      }).join('');
      return `<section class="summon-pool-group"><header style="--rar-color:${rarity.color}"><strong>${rarity.short}</strong><span>${rarity.rate}%</span></header><div class="summon-pool-list">${cards}</div></section>`;
    }).join('');
    const save = playerStore.snapshot;
    return `<section class="summon-pool-panel"><header><div><span class="summon-kicker">Portail solaire</span><h2>Taux et héros</h2></div><button type="button" class="rpg-back-btn" data-pool-close>Fermer</button></header><div class="summon-pool-grid">${groups}</div><p class="summon-pool-note">Pity : SSR ${save.summonPity}/${SUMMON_PITY_SSR} · UR ${save.summonPityUr}/${SUMMON_PITY_UR}.</p></section>`;
  }

  private performSummon(count: 1 | 10): void {
    const res = playerStore.summonHeroes(count);
    if (!res.ok) { sfx.playBack(); this.showToast('Pas assez d’Eclats — gagne-en en Campagne.'); return; }
    sfx.playChestClaim();
    this.lastResult = res.result;
    this.render();
    if (res.result.newHeroes.length > 0) {
      const names = res.result.newHeroes.map((id) => HERO_MAP[id].name);
      this.showToast(`Nouveau heros : ${names.join(' et ')} !`);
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
