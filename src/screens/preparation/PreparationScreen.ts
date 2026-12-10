import type { HeroId, ScreenController, ScreenRoute } from '../../core/types';
import { CHAPTERS } from '../../data/campaignData';
import { HEROES, HERO_MAP } from '../../data/heroesData';
import {
  FAMILIARS,
  HERO_RARITY_META,
} from '../../data/heroProgressionData';
import { playerStore } from '../../core/store';
import { sfx } from '../../core/sfx';
import { AmbientParticleLayer } from '../../core/ambientCanvas';
import { FORMATION_SLOTS } from '../battle/battleStatuses';
import { LANE_TACTICS } from '../battle/formationTactics';

/**
 * Full-screen Mobile Legends: Adventure-inspired pre-combat preparation.
 * Campaign only opens this screen; the actual battle starts from the final
 * COMBAT button after choosing 1..3 heroes and their ARR / MIL / AVT lanes.
 */
export class PreparationScreen implements ScreenController {
  private readonly navigate: (next: ScreenRoute) => void;
  private readonly chapterId: string;
  private readonly stageId: string;
  private rootEl: HTMLElement | null = null;
  private ambient: AmbientParticleLayer | null = null;
  private unsubStore: (() => void) | null = null;
  private pickedLane: number | null = null;
  private toastTimer = 0;

  private readonly onKeyDownBound: (ev: KeyboardEvent) => void;

  constructor(navigate: (next: ScreenRoute) => void, chapterId: string, stageId: string) {
    this.navigate = navigate;
    this.chapterId = chapterId;
    this.stageId = stageId;
    this.onKeyDownBound = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape') return;
      sfx.playBack();
      if (this.pickedLane !== null) {
        this.pickedLane = null;
        this.render();
        return;
      }
      this.navigate({ name: 'campaign', chapterId: this.chapterId });
    };
  }

  private get chapter() {
    return CHAPTERS.find((c) => c.id === this.chapterId) ?? CHAPTERS[0];
  }

  private get stage() {
    return this.chapter.stages.find((s) => s.id === this.stageId) ?? this.chapter.stages[0];
  }

  public mount(container: HTMLElement): void {
    const ch = this.chapter;
    const st = this.stage;
    const el = document.createElement('div');
    el.className = 'screen-shell prep-screen';
    el.style.setProperty('--screen-accent', ch.accent);
    el.innerHTML = `
      <div class="prep-bg" style="background-image:url('${ch.arenaImage}')" aria-hidden="true"></div>
      <div class="prep-bg-veil" aria-hidden="true"></div>
      <canvas class="screen-ambient-canvas" data-role="ambient" aria-hidden="true"></canvas>

      <header class="rpg-topbar prep-topbar">
        <button type="button" class="rpg-back-btn" data-role="back">
          <span class="rpg-back-arrow" aria-hidden="true">‹</span>
          <span>CAMPAGNE</span>
        </button>
        <div class="rpg-topbar-title">
          <span class="rpg-title-rule"></span>
          <h1>PRÉPARATION</h1>
          <span class="rpg-title-rule"></span>
        </div>
        <div class="rpg-topbar-right">
          <span class="prep-stage-chip">${st?.code ?? ''} · ${st?.name ?? ''}</span>
          <div class="rpg-shard-pill" title="Éclats Astraux">
            <span class="rpg-shard-gem" aria-hidden="true"></span>
            <span class="rpg-pill-val" data-role="shards">0</span>
          </div>
          <div class="rpg-gold-pill" title="Or disponible">
            <span class="rpg-gold-gem" aria-hidden="true"></span>
            <span class="rpg-pill-val" data-role="gold">0</span>
          </div>
        </div>
      </header>

      <main class="prep-layout">
        <section class="prep-arena" aria-label="Placement de l’escouade">
          <div class="prep-arena-head">
            <div>
              <span class="prep-kicker">CHAPITRE ${ch.roman} · ${st?.code ?? ''}</span>
              <h2>${st?.name ?? 'Étape'}</h2>
              <p>${st?.summary ?? ''}</p>
            </div>
            <div class="prep-power-card">
              <span>PUISSANCE</span>
              <strong data-role="squad-power">0</strong>
              <small>Recommandée · ${(st?.recommendedPower ?? 0).toLocaleString('fr-FR')}</small>
            </div>
          </div>

          <div class="prep-tactic-hint">
            <span>① Choisis 1 à 3 héros</span>
            <span>② Clique deux emplacements pour échanger les positions</span>
          </div>

          <div class="prep-formation" data-role="formation"></div>
        </section>

        <aside class="prep-roster-panel">
          <div class="prep-roster-head">
            <div>
              <span class="prep-kicker">RÉSERVE DES HÉROS</span>
              <h2>COMPOSITION <span data-role="active-count">0/3</span></h2>
            </div>
          </div>
          <div class="prep-roster-grid" data-role="roster"></div>
          <div class="prep-familiar-block">
            <div class="prep-familiar-title">🐾 FAMILIER <span>Soutien automatique</span></div>
            <div class="prep-familiar-list" data-role="familiars"></div>
          </div>
        </aside>

        <footer class="prep-footer">
          <div class="prep-footer-note">
            <strong>POSITIONS TACTIQUES</strong>
            <span>Avant encaisse · Milieu +10% ATK · Arrière protégé de la mêlée</span>
          </div>
          <button type="button" class="rpg-ghost-btn prep-back-btn" data-role="back-footer">MODIFIER L’ÉTAPE</button>
          <button type="button" class="rpg-cta-btn is-affordable prep-combat-btn" data-role="start-combat">
            <span class="rpg-cta-main">COMBAT</span>
            <span class="rpg-cta-cost">${st?.name ?? ''}</span>
          </button>
        </footer>
      </main>

      <div class="prep-toast is-hidden" data-role="toast" role="status"></div>
    `;
    container.replaceChildren(el);
    this.rootEl = el;

    const canvas = el.querySelector<HTMLCanvasElement>('[data-role="ambient"]');
    if (canvas) {
      this.ambient = new AmbientParticleLayer(canvas, 'constellation', ch.realm);
      this.ambient.start();
    }

    el.querySelectorAll('[data-role="back"], [data-role="back-footer"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.playBack();
        this.navigate({ name: 'campaign', chapterId: this.chapterId });
      });
    });
    el.querySelector('[data-role="start-combat"]')?.addEventListener('click', () => {
      this.startCombat();
    });

    el.addEventListener('click', (ev) => this.handleClick(ev));
    this.unsubStore = playerStore.subscribe(() => this.render());
    window.addEventListener('keydown', this.onKeyDownBound);
    this.render();
  }

  private handleClick(ev: Event): void {
    const target = ev.target as HTMLElement | null;
    if (!target) return;

    const laneBtn = target.closest<HTMLButtonElement>('[data-lane]');
    if (laneBtn) {
      const lane = Number(laneBtn.dataset.lane);
      if (!Number.isInteger(lane) || lane < 0 || lane > 2) return;
      if (this.pickedLane === null) {
        this.pickedLane = lane;
        sfx.playClick();
      } else if (this.pickedLane === lane) {
        this.pickedLane = null;
        sfx.playBack();
      } else {
        playerStore.swapFormation(this.pickedLane, lane);
        this.pickedLane = null;
        sfx.playEquip();
      }
      this.render();
      return;
    }

    const heroBtn = target.closest<HTMLButtonElement>('[data-hero-id]');
    if (heroBtn) {
      const id = heroBtn.dataset.heroId as HeroId;
      if (!playerStore.isHeroUnlocked(id)) {
        sfx.playLocked();
        this.showToast('🔒 Héros verrouillé — invoque-le depuis le Hub.');
        return;
      }
      const active = playerStore.getActiveSquad();
      if (!active.includes(id) && active.length >= 3) {
        sfx.playLocked();
        this.showToast('Escouade complète : retire un héros avant d’en ajouter un autre.');
        return;
      }
      if (playerStore.toggleHeroInSquad(id)) {
        sfx.playEquip();
        this.pickedLane = null;
      }
      return;
    }

    const famBtn = target.closest<HTMLButtonElement>('[data-familiar]');
    if (famBtn) {
      const famId = famBtn.dataset.familiar as 'astrolabe' | 'phoenix' | 'raven';
      if (playerStore.isFamiliarUnlocked(famId)) {
        playerStore.equipFamiliar(playerStore.getActiveFamiliar() === famId ? null : famId);
        sfx.playEquip();
      } else if (playerStore.unlockFamiliarWithGold(famId)) {
        playerStore.equipFamiliar(famId);
        sfx.playChestClaim();
      } else {
        sfx.playLocked();
        this.showToast('Familier verrouillé ou pas assez d’or.');
      }
    }
  }

  private startCombat(): void {
    const st = this.stage;
    if (!st || !playerStore.isStageUnlocked(this.chapter.id, st.id)) {
      sfx.playLocked();
      this.showToast('🔒 Cette étape est encore verrouillée.');
      return;
    }
    if (playerStore.getActiveSquad().length === 0) {
      sfx.playLocked();
      this.showToast('Choisis au moins un héros dans la réserve.');
      return;
    }
    sfx.playClick();
    this.navigate({ name: 'battle', chapterId: this.chapter.id, stageId: st.id });
  }

  private render(): void {
    const el = this.rootEl;
    if (!el) return;
    const save = playerStore.snapshot;
    const order = playerStore.getSquadOrder();
    const active = playerStore.getActiveSquad();
    const activeSet = new Set(active);

    const gold = el.querySelector('[data-role="gold"]');
    const shards = el.querySelector('[data-role="shards"]');
    const power = el.querySelector('[data-role="squad-power"]');
    const count = el.querySelector('[data-role="active-count"]');
    if (gold) gold.textContent = save.gold.toLocaleString('fr-FR');
    if (shards) shards.textContent = save.astralShards.toLocaleString('fr-FR');
    if (power) power.textContent = playerStore.getSquadPower().toLocaleString('fr-FR');
    if (count) count.textContent = `${active.length}/3`;

    const formation = el.querySelector<HTMLElement>('[data-role="formation"]');
    if (formation) {
      formation.innerHTML = order
        .map((hid, idx) => {
          const lane = FORMATION_SLOTS[idx];
          const tactic = LANE_TACTICS[idx];
          const deployed = activeSet.has(hid);
          const hero = HERO_MAP[hid];
          const stats = playerStore.getHeroStats(hid);
          const picked = this.pickedLane === idx;
          return `
            <button
              type="button"
              class="prep-slot${deployed ? ' is-deployed' : ' is-empty'}${picked ? ' is-picked' : ''}${idx === 2 ? ' is-front' : ''}"
              data-lane="${idx}"
              style="--h-accent:${deployed ? hero.accent : '#8c849e'}"
              title="${lane.label} · ${tactic.detailRule}"
            >
              <span class="prep-slot-head">
                <b>${lane.code} · ${lane.label}</b>
                <small>${picked ? 'CHOISIS LA 2ᵉ PLACE' : tactic.shortRule}</small>
              </span>
              ${deployed
                ? `<span class="prep-slot-art"><img src="${playerStore.getHeroDisplayImage(hid)}" alt="${hero.name}" draggable="false" /></span>
                   <span class="prep-slot-name">${hero.name}</span>
                   <span class="prep-slot-power">NV.${stats.level} · ⚡ ${stats.power.toLocaleString('fr-FR')}</span>`
                : `<span class="prep-slot-empty"><i>+</i><strong>VIDE</strong><small>Clique un héros de la réserve</small></span>`}
            </button>
          `;
        })
        .join('');
    }

    const roster = el.querySelector<HTMLElement>('[data-role="roster"]');
    if (roster) {
      roster.innerHTML = HEROES.map((hero) => {
        const unlocked = playerStore.isHeroUnlocked(hero.id);
        const deployed = activeSet.has(hero.id);
        const stats = playerStore.getHeroStats(hero.id);
        const rarity = HERO_RARITY_META[stats.rarity];
        return `
          <button
            type="button"
            class="prep-hero-card${deployed ? ' is-deployed' : ''}${unlocked ? '' : ' is-locked'}"
            data-hero-id="${hero.id}"
            style="--h-accent:${hero.accent}"
          >
            <span class="prep-hero-art">
              <img src="${playerStore.getHeroDisplayImage(hero.id)}" alt="${hero.name}" draggable="false" />
              <span class="hero-rarity-badge is-${stats.rarity} is-xxs">${rarity.short}</span>
            </span>
            <span class="prep-hero-meta">
              <strong>${unlocked ? hero.name : '???'}</strong>
              <small>${unlocked ? `${hero.role} · NV.${stats.level}` : 'HÉROS VERROUILLÉ'}</small>
              <b>${unlocked ? (deployed ? '✓ DÉPLOYÉ · RETIRER' : '+ DÉPLOYER') : '🔒 INVOCATION'}</b>
            </span>
          </button>
        `;
      }).join('');
    }

    const famHost = el.querySelector<HTMLElement>('[data-role="familiars"]');
    if (famHost) {
      const activeFam = playerStore.getActiveFamiliar();
      famHost.innerHTML = FAMILIARS.map((fam) => {
        const owned = playerStore.isFamiliarUnlocked(fam.id);
        const equipped = activeFam === fam.id;
        return `
          <button
            type="button"
            class="prep-fam${equipped ? ' is-equipped' : ''}${owned ? '' : ' is-locked'}"
            data-familiar="${fam.id}"
            style="--f-col:${fam.accent}"
            title="${fam.name} · ${fam.skillName}"
          >
            <img src="${fam.image}" alt="" draggable="false" />
            <span><strong>${fam.name}</strong><small>${equipped ? '✓ ACTIF' : owned ? 'ÉQUIPER' : fam.goldCost > 0 ? `${fam.goldCost} OR` : 'VERROUILLÉ'}</small></span>
          </button>
        `;
      }).join('');
    }
  }

  private showToast(message: string): void {
    const toast = this.rootEl?.querySelector<HTMLElement>('[data-role="toast"]');
    if (!toast) return;
    window.clearTimeout(this.toastTimer);
    toast.textContent = message;
    toast.classList.remove('is-hidden');
    this.toastTimer = window.setTimeout(() => toast.classList.add('is-hidden'), 2400);
  }

  public destroy(): void {
    window.clearTimeout(this.toastTimer);
    window.removeEventListener('keydown', this.onKeyDownBound);
    this.unsubStore?.();
    this.unsubStore = null;
    this.ambient?.destroy();
    this.ambient = null;
    this.rootEl = null;
  }
}