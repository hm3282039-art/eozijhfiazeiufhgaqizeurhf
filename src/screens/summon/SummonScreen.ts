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

/** Bannières cathédrale : vitraux avec lore, pas générique */
const LEFT_BANNERS = [
  { id: 'premium', label: 'Vœu du Soleil', icon: '☀️', stock: '∞', sub: 'Bannière principale · taux UP Lyra' },
  { id: 'miracle', label: 'Chapelle d’Opale', icon: '◆', stock: '89', sub: 'Lyra + Théra taux ↑' },
  { id: 'prophecy', label: 'Prophétie du Rift', icon: '🔮', stock: '3/3', sub: 'Garantie SSR' },
  { id: 'sacred', label: 'Serment Sacré', icon: '⚖️', stock: '150', sub: 'Points fidélité' },
  { id: 'friendship', label: 'Cœur du Soleil', icon: '💗', stock: '30', sub: 'Tirage amitié' },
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
          <div class="summon-hearts-pill"><span>❤</span><b data-role="hearts">30</b></div>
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
    const heartsEl = el.querySelector('[data-role="hearts"]');
    if (heartsEl) heartsEl.textContent = '30';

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
    return LEFT_BANNERS.map(b => `
      <button type="button" class="summon-banner ${this.selectedBanner === b.id ? 'is-selected' : ''} ${b.id === 'friendship' ? 'is-highlight' : ''}" data-banner="${b.id}">
        <span class="sb-icon">${b.icon}</span>
        <span class="sb-copy"><strong>${b.label}</strong>${b.sub ? `<small>${b.sub}</small>` : ''}</span>
        <span class="sb-stock">${b.stock}</span>
        ${b.id === 'premium' ? '<span class="sb-notif"></span>' : ''}
      </button>
    `).join('') + `<button type="button" class="summon-details" data-pool-open>Taux et infos ›</button>`;
  }

  private renderCenter(shards: number): string {
    const spot = HERO_MAP[SPOTLIGHT];
    const save = playerStore.snapshot;
    const pitySSR = save.summonPity;
    const pityUR = (save as any).summonPityUr ?? 0;
    return `
      <div class="summon-cristal-stage is-cathedral">
        <div class="summon-arch" aria-hidden="true"></div>
        <div class="summon-beam" aria-hidden="true"></div>
        <div class="summon-crystal-wrap" aria-hidden="true">
          <div class="summon-crystal-glow"></div>
          <div class="summon-crystal">✦</div>
          <div class="summon-light-rays" aria-hidden="true"></div>
          <div class="summon-pedestal">
            <span class="ped-step"></span><span class="ped-step is-mid"></span><span class="ped-step is-top"></span>
          </div>
        </div>
        <div class="summon-spotlight-mini" style="--h-accent:${spot.accent}">
          <small>TAUX ↑ CATHÉDRALE</small><strong>${spot.name} — Veilleuse d’Opale</strong>
        </div>
        <div class="summon-pity-bar" title="Garantie : SSR sous ${SUMMON_PITY_SSR}, UR sous ${SUMMON_PITY_UR}">
          <span class="pity-segment is-ssr" style="--p:${Math.min(100, (pitySSR/SUMMON_PITY_SSR)*100)}%"><small>SSR ${pitySSR}/${SUMMON_PITY_SSR}</small><i style="width:${Math.min(100, (pitySSR/SUMMON_PITY_SSR)*100)}%"></i></span>
          <span class="pity-segment is-ur" style="--p:${Math.min(100, (pityUR/SUMMON_PITY_UR)*100)}%"><small>UR ${pityUR}/${SUMMON_PITY_UR}</small><i style="width:${Math.min(100, (pityUR/SUMMON_PITY_UR)*100)}%"></i></span>
        </div>
      </div>
      <div class="summon-pull-row">
        <button type="button" class="summon-pull is-single" data-summon="1" ${shards < SUMMON_COST_SHARDS_SINGLE ? 'disabled' : ''}>
          <span class="sp-cost">✦ 10</span><span>1 Time</span>
        </button>
        <button type="button" class="summon-pull is-ten" data-summon="10" ${shards < SUMMON_COST_SHARDS_TEN ? 'disabled' : ''}>
          <span class="sp-cost">✦ 100</span><span>10 Times</span>
        </button>
      </div>
      <div class="summon-pity-line">SSR sous ${SUMMON_PITY_SSR} · UR sous ${SUMMON_PITY_UR}</div>
    `;
  }

  private renderRight(): string {
    // Guide elfe — on réutilise Elya comme placeholder
    const guide = HERO_MAP['elya'];
    return `
      <div class="summon-guide-card">
        <img src="${guide.image}" alt="" draggable="false" />
        <div class="summon-guide-bubble">Choisis ta bannière et invoque ✨</div>
      </div>
      <button type="button" class="summon-wishlist" data-wishlist>📜 Wishlist</button>
    `;
  }

  private renderResults(result: SummonMultiResult): string {
    const cards = result.pulls.map((pull, i) => {
      const hero = HERO_MAP[pull.heroId];
      const rarity = summonRarityMeta(pull.rarity);
      return `<article class="summon-result-card is-${pull.rarity}" style="--rar-color:${rarity.color};--h-accent:${hero.accent};animation-delay:${i * 45}ms"><span class="summon-result-rarity">${rarity.short}</span><img src="${hero.image}" alt="${hero.name}" draggable="false" /><strong>${hero.name}</strong>${pull.isNew ? '<em>✦ NOUVEAU</em>' : `<small>+${pull.duplicateShards} ✦</small>`}</article>`;
    }).join('');
    const newCount = result.newHeroes.length;
    return `<section class="summon-results-panel"><header><span class="summon-kicker">✦ LE PORTAIL S’OUVRE</span><h2>${newCount > 0 ? `${newCount} NOUVEAU${newCount > 1 ? 'X' : ''} HÉROS` : 'INVOCATION TERMINÉE'}</h2></header><div class="summon-results-grid count-${result.pulls.length}">${cards}</div><button type="button" class="rpg-cta-btn is-affordable summon-results-close" data-results-close><span class="rpg-cta-main">CONTINUER</span></button></section>`;
  }

  private renderPool(unlocked: readonly HeroId[]): string {
    const groups = SUMMON_RARITY_RATES.map((rarity) => {
      const ids = [...new Set(SUMMON_POOL.filter((entry) => entry.rarity === rarity.id).map((entry) => entry.heroId))];
      const cards = ids.map((id) => {
        const hero = HERO_MAP[id];
        const entry = SUMMON_POOL.find((c) => c.rarity === rarity.id && c.heroId === id);
        const owned = unlocked.includes(id);
        return `<article class="summon-pool-card${owned ? ' is-owned' : ''}" style="--h-accent:${hero.accent}"><img src="${hero.image}" alt="${hero.name}" draggable="false" /><strong>${hero.name}</strong>${entry?.rateUp ? '<em>TAUX ↑</em>' : owned ? '<span>✓</span>' : ''}</article>`;
      }).join('');
      return `<section class="summon-pool-group"><header style="--rar-color:${rarity.color}"><strong>${rarity.short}</strong><span>${rarity.rate}%</span></header><div class="summon-pool-list">${cards}</div></section>`;
    }).join('');
    const save = playerStore.snapshot;
    return `<section class="summon-pool-panel"><header><div><span class="summon-kicker">✦ PORTAIL</span><h2>TAUX & HÉROS</h2></div><button type="button" class="rpg-back-btn" data-pool-close>✕ FERMER</button></header><div class="summon-pool-grid">${groups}</div><p class="summon-pool-note">Pity : SSR ${save.summonPity}/${SUMMON_PITY_SSR} · UR ${save.summonPityUr}/${SUMMON_PITY_UR}.</p></section>`;
  }

  private performSummon(count: 1 | 10): void {
    const res = playerStore.summonHeroes(count);
    if (!res.ok) { sfx.playBack(); this.showToast('✦ Pas assez d’Éclats — gagne-en en Campagne !'); return; }
    sfx.playChestClaim();
    this.lastResult = res.result;
    this.render();
    if (res.result.newHeroes.length > 0) {
      const names = res.result.newHeroes.map((id) => HERO_MAP[id].name);
      this.showToast(`🌟 NOUVEAU : ${names.join(' & ')} !`);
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
