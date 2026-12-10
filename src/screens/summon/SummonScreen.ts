import type { ScreenController, ScreenRoute } from '../../core/types';
import { playerStore } from '../../core/store';
import { sfx } from '../../core/sfx';
import { AmbientParticleLayer } from '../../core/ambientCanvas';
import {
  renderSummonModalHtml,
  renderSummonResultsHtml,
} from '../heroes/summonAndRankingModals';
import type { SummonMultiResult } from '../../data/summonData';

/** Hub-level Invocation destination — no longer embedded in the Héros screen. */
export class SummonScreen implements ScreenController {
  private readonly navigate: (next: ScreenRoute) => void;
  private rootEl: HTMLElement | null = null;
  private ambient: AmbientParticleLayer | null = null;
  private toastTimer = 0;

  private readonly onKeyDownBound: (ev: KeyboardEvent) => void;

  constructor(navigate: (next: ScreenRoute) => void) {
    this.navigate = navigate;
    this.onKeyDownBound = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape') return;
      sfx.playBack();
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

      <header class="rpg-topbar">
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
            <span class="rpg-pill-val" data-role="unlocked">0/5</span>
          </div>
          <div class="rpg-shard-pill" title="Éclats Astraux">
            <span class="rpg-shard-gem" aria-hidden="true"></span>
            <span class="rpg-pill-val" data-role="shards">0</span>
          </div>
        </div>
      </header>

      <main class="heroes-summon-tab summon-page" data-role="summon-content"></main>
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
    el.addEventListener('click', (ev) => {
      const btn = (ev.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-summon]');
      if (!btn || btn.disabled) return;
      this.performSummon(btn.dataset.summon === '10' ? 10 : 1);
    });
    window.addEventListener('keydown', this.onKeyDownBound);
    this.render();
  }

  private render(result?: SummonMultiResult): void {
    const el = this.rootEl;
    if (!el) return;
    const save = playerStore.snapshot;
    const unlocked = playerStore.getUnlockedHeroes();
    const host = el.querySelector<HTMLElement>('[data-role="summon-content"]');
    const shardEl = el.querySelector('[data-role="shards"]');
    const unlockedEl = el.querySelector('[data-role="unlocked"]');
    if (shardEl) shardEl.textContent = save.astralShards.toLocaleString('fr-FR');
    if (unlockedEl) unlockedEl.textContent = `${unlocked.length}/5`;
    if (!host) return;

    host.innerHTML = renderSummonModalHtml(
      {
        shards: save.astralShards,
        pity: save.summonPity,
        pityUr: save.summonPityUr,
        totalSummons: save.totalSummons,
        unlockedHeroes: unlocked,
      },
      true,
    ).replace('<details class="sum-pool" open>', '<details class="sum-pool">');

    if (result) {
      const resultHost = host.querySelector<HTMLElement>('[data-sum-result]');
      if (resultHost) resultHost.innerHTML = renderSummonResultsHtml(result);
    }
  }

  private performSummon(count: 1 | 10): void {
    const res = playerStore.summonHeroes(count);
    if (!res.ok) {
      sfx.playBack();
      this.showToast('✦ Pas assez d’Éclats Astraux — gagne-en en Campagne !');
      return;
    }
    sfx.playChestClaim();
    this.render(res.result);
    if (res.result.newHeroes.length > 0) {
      const names = res.result.newHeroes.map((id) => {
        const result = res.result.pulls.find((p) => p.heroId === id);
        return result ? id.toUpperCase() : id;
      });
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