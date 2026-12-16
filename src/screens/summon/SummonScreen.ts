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

const FEATURED: readonly HeroId[] = ['argus', 'nolan', 'sinbad', 'guts', 'nael'];
const SPOTLIGHT: HeroId = 'argus';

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
  private selectedBanner: string = 'solaire';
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
          <div class="rpg-gold-pill"><span class="rpg-gold-gem"></span><span class="rpg-pill-val" data-role="gold">0</span></div>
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
      this.selectedBanner = banner.dataset.banner ?? 'solaire';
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
    if (target?.closest('[data-results-close]') || target?.closest('.summon-results-overlay') === target) {
      // handled
    }
  }

  private render(): void {
    const el = this.rootEl;
    if (!el) return;
    const save = playerStore.snapshot;
    const unlocked = playerStore.getUnlockedHeroes();
    const shardEl = el.querySelector('[data-role="shards"]');
    if (shardEl) shardEl.textContent = fmt(save.astralShards);
    const goldEl = el.querySelector('[data-role="gold"]');
    if (goldEl) goldEl.textContent = fmt(save.gold);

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
    const rates = SUMMON_RARITY_RATES.map(r => `<span class="sb-rate" style="--rar:${r.color}">${r.short} ${r.rate}%</span>`).join('');
    const featuredIds: HeroId[] = [...FEATURED];
    const thumbs = featuredIds.map(id => {
      const h = HERO_MAP[id]; return `<span class="sb-thumb" style="--acc:${h.accent}"><img src="${h.image}" alt="${h.name}" /><em>${h.name}</em></span>`;
    }).join('');
    const isNew = HERO_MAP['argus'];
    return `
      <button type="button" class="summon-banner is-selected is-premium" data-banner="solaire" style="--h-accent:${isNew.accent};--h-soft:${isNew.accentSoft}">
        <span class="sb-icon" style="background:radial-gradient(circle at 50% 30%, ${isNew.accent} 0%, #1a0a14 100%)">🩸</span>
        <span class="sb-copy"><strong>Portail Solaire</strong><small>Unique bannière · Tous les héros · Pity SSR 30 / UR 50</small></span>
        <span class="sb-stock">✦ ${SUMMON_PITY_SSR}/${SUMMON_PITY_UR}</span>
        <i class="sb-notif" aria-hidden="true"></i>
      </button>
      <div class="summon-rates-row" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">${rates}</div>
      <div class="summon-featured-row" style="display:flex;gap:8px;margin-top:10px">${thumbs}</div>
      <div class="summon-guarantee" style="margin-top:10px">
        <strong>🩸 NOUVEAUX — ARGUS · NOLAN · SINBAD · GUTS</strong>
        <span>Taux UP : Argus · Nolan · Sinbad · Guts · Théra · Kaizer · Novaria · Naél — UR garanti sous 50 tirages</span>
      </div>
      <button type="button" class="summon-details is-premium" data-pool-open>✧ Taux détaillés &amp; liste des 14 héros</button>
    `;
  }

  private renderCenter(shards: number): string {
    const save = playerStore.snapshot;
    const pitySSR = save.summonPity;
    const pityUR = (save as any).summonPityUr ?? 0;
    const argus = HERO_MAP['argus'];
    const featuredRight = HERO_MAP['kaizer'];
    return `
      <div class="summon-cristal-stage is-cathedral is-premium" style="--h-accent:${argus.accent};--h-soft:${argus.accentSoft}">
        <div class="summon-portal-backdrop" aria-hidden="true"></div>
        <div class="summon-beam" aria-hidden="true"></div>
        <div class="summon-crystal-wrap" aria-hidden="true" style="position:relative;z-index:2">
          <div class="summon-crystal-glow is-big" style="background:radial-gradient(circle, ${argus.accent} 0%, transparent 70%)"></div>
          <img src="${argus.image}" alt="${argus.name}" class="summon-main-hero" style="position:relative;width:min(58vh,460px);height:min(44vh,380px);object-fit:contain;filter:drop-shadow(0 18px 28px rgba(0,0,0,0.68)) drop-shadow(0 0 24px ${argus.accent});animation:summonHeroIn 500ms var(--ease-luxury) both" draggable="false" />
          <div class="summon-pedestal is-marble">
            <span class="ped-step"></span><span class="ped-step is-mid"></span><span class="ped-step is-top"></span>
          </div>
        </div>
        <div class="summon-spotlight-mini" style="border-color:${argus.accent}">
          <small>✦ NOUVEAUTÉ UR</small><strong>${argus.name} · ${argus.title}</strong>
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
      <div class="summon-pity-line is-gold">✦ Garantie SSR sous ${SUMMON_PITY_SSR} · UR sous ${SUMMON_PITY_UR} · Taux UP Argus / Théra / Kaizer</div>
    `;
  }

  private renderRight(): string {
    const shards = playerStore.snapshot.astralShards;
    const pity = playerStore.snapshot.summonPity;
    const pityUr = (playerStore.snapshot as any).summonPityUr ?? 0;
    const argus = HERO_MAP['argus'];
    return `
      <div class="summon-guide-card is-premium" style="--h-accent:${argus.accent}">
        <div class="sgc-head"><span class="sgc-kicker">Taux augmentés — UR Céleste</span><strong>Argus · Kaizer · Théra</strong></div>
        <img src="${argus.image}" alt="${argus.name}" style="width:100%;max-height:220px;object-fit:contain;filter:drop-shadow(0 10px 18px rgba(0,0,0,0.45))" draggable="false" />
        <div class="summon-guide-bubble is-dark">“Les ailes noires s’ouvrent — l’Éternel Maléfique marche. SSR garanti avant ${SUMMON_PITY_SSR} tirages.”</div>
        <div class="sgc-pity" style="display:flex;gap:8px;justify-content:space-between;width:100%;font-family:'Silkscreen',monospace;font-size:0.60rem"><span>SSR ${pity}/${SUMMON_PITY_SSR}</span><span>UR ${pityUr}/${SUMMON_PITY_UR}</span><span>✦ ${shards}</span></div>
        <div style="width:100%;padding:8px 10px;border-radius:10px;background:rgba(200,30,74,0.10);border:1px solid rgba(200,30,74,0.24);color:#ffd0d8;font-size:0.68rem;line-height:1.4">
          <strong style="color:${argus.accent}">Éternel Maléfique : Jugement</strong><br/>Immortel 5s · 6 fauchaisons démoniaques · Exécution
        </div>
      </div>
      <button type="button" class="summon-wishlist is-premium" data-wishlist>✧ Voir les 14 héros du portail</button>
      <div class="summon-hearts-pill" style="margin-top:6px">💜 Argus rejoint la cité</div>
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
    const tierLabel = best === 'ur' ? 'ÉVEIL CÉLESTE · UR' : best === 'ssr' ? 'ÉCLAT MYTHIQUE · SSR' : best === 'sr' ? 'Vaillance · SR' : 'Écho · R';
    const cards = result.pulls.map((pull, i) => {
      const hero = HERO_MAP[pull.heroId];
      const rarity = summonRarityMeta(pull.rarity);
      return `<article class="summon-result-card is-${pull.rarity}" style="--rar-color:${rarity.color};--h-accent:${hero.accent};animation-delay:${(i * 70) + (best==='ur'?320:best==='ssr'?220:90)}ms"><span class="summon-result-rarity">${rarity.short}</span><img src="${hero.image}" alt="${hero.name}" draggable="false" /><strong>${hero.name}</strong>${pull.isNew ? '<em>Nouveau</em>' : `<small>+${pull.duplicateShards} Éclats</small>`}</article>`;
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
        return `<article class="summon-pool-card${owned ? ' is-owned' : ''}" style="--h-accent:${hero.accent}"><img src="${hero.image}" alt="${hero.name}" draggable="false" /><strong>${hero.name}</strong>${entry?.rateUp ? '<em>Taux ↑</em>' : owned ? '<span>Obtenu</span>' : ''}</article>`;
      }).join('');
      return `<section class="summon-pool-group"><header style="--rar-color:${rarity.color}"><strong>${rarity.short}</strong><span>${rarity.rate}%</span></header><div class="summon-pool-list">${cards}</div></section>`;
    }).join('');
    const save = playerStore.snapshot;
    return `<section class="summon-pool-panel"><header><div><span class="summon-kicker">Portail solaire — 4 UR en vedette</span><h2>Taux et 14 héros</h2></div><button type="button" class="rpg-back-btn" data-pool-close>Fermer</button></header><div class="summon-pool-grid">${groups}</div><p class="summon-pool-note">Pity : SSR ${save.summonPity}/${SUMMON_PITY_SSR} · UR ${save.summonPityUr}/${SUMMON_PITY_UR}. Argus / Nolan / Sinbad / Guts (UR) permanents.</p></section>`;
  }

  private performSummon(count: 1 | 10): void {
    const res = playerStore.summonHeroes(count);
    if (!res.ok) { sfx.playBack(); this.showToast('Pas assez d’Éclats — gagne-en en Campagne.'); return; }
    sfx.playChestClaim();
    this.lastResult = res.result;
    this.render();
    if (res.result.newHeroes.length > 0) {
      const names = res.result.newHeroes.map((id) => HERO_MAP[id].name);
      this.showToast(`Nouveau héros : ${names.join(' et ')} !`);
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
