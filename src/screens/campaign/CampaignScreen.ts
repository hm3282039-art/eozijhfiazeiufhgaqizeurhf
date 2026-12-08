import type { ChapterDefinition, ScreenController, ScreenRoute, StageDefinition } from '../../core/types';
import {
  CHAPTERS,
  findStageById,
  getChapterUnlockHint,
  getStageUnlockHint,
} from '../../data/campaignData';
import { ENEMY_MAP } from '../../data/enemiesData';
import { EQUIPMENT_MAP, RARITY_META, getStageDropChancePct } from '../../data/equipmentData';
import { renderEquipmentIcon } from '../../data/equipmentIcons';
import { playerStore } from '../../core/store';
import { GRAPHICS_PROFILES } from '../../core/graphicsPrefs';
import { sfx } from '../../core/sfx';
import { AmbientParticleLayer } from '../../core/ambientCanvas';
import {
  pickDefaultHeroForRealm,
  renderBlitzModalHtml,
  renderFormationStrip,
  type BlitzSummary,
} from './blitzModal';
import { renderWorldConstellationHtml } from './worldConstellationMap';
import { computeRealTimeHubTint } from '../../hub/effects/hubAmbientDetails';
import {
  attachSquadComposeHandlers,
  renderSquadComposeModalHtml,
} from '../heroes/squadComposeModal';
import { FAMILIAR_MAP } from '../../data/heroProgressionData';
import {
  renderAfkModalHtml,
  renderChapterStarChestsHtml,
  renderQuestsModalHtml,
  type QuestFilter,
  type RewardToastBanner,
} from './afkAndQuestsModals';

/**
 * Campaign World & Chapter Selection screen ("CAMPAGNE").
 * Enforces sequential chapter & stage unlock progression (must defeat Ch. I boss 1-10
 * to unlock Ch. II, and clear stage N-1 to launch stage N).
 * Displays Gold, Éclats Astraux & guaranteed first-clear equipment drops.
 */
export class CampaignScreen implements ScreenController {
  private readonly navigate: (next: ScreenRoute) => void;
  private selectedChapterId: string;
  private selectedStageId: string;
  private pickedFormationIdx: number | null = null; // #016 swap state
  private viewMode: 'stages' | 'world' = 'stages'; // #069 Constellation world map toggle
  private worldZoom = 1; // #069 World map zoom (0.8..1.45)
  private newlyClearedEdgeId: string | null = null; // #071 Progressive unlock glow
  private rootEl: HTMLElement | null = null;
  private ambient: AmbientParticleLayer | null = null;
  private unsubStore: (() => void) | null = null;
  private regenIntervalId: number | null = null;
  private afkTickId: number | null = null;
  private openModal: 'afk' | 'quests' | null = null;
  private questFilter: QuestFilter = 'all';
  private modalBanner: RewardToastBanner | null = null;
  private toastTimer: number | null = null;

  private readonly onKeyDownBound: (ev: KeyboardEvent) => void;

  constructor(navigate: (next: ScreenRoute) => void, initialChapterId?: string) {
    this.navigate = navigate;
    const requested = CHAPTERS.find(
      (c) => c.id === initialChapterId && playerStore.isChapterUnlocked(c.id),
    );
    const ch = requested ?? this.pickLatestUnlockedChapter();
    this.selectedChapterId = ch.id;
    this.selectedStageId = this.pickDefaultStage(ch);
    this.newlyClearedEdgeId = playerStore.getNewlyUnlockedStageId();
    if (this.newlyClearedEdgeId) {
      playerStore.clearNewlyUnlockedStageId();
    }

    this.onKeyDownBound = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        if (this.openModal) {
          this.openModal = null;
          sfx.playBack();
          this.renderEnhModal();
          return;
        }
        sfx.playBack();
        this.navigate({ name: 'hub' });
      } else if (ev.key === 'ArrowRight') {
        this.stepStage(1);
      } else if (ev.key === 'ArrowLeft') {
        this.stepStage(-1);
      }
    };
  }

  private pickLatestUnlockedChapter(): ChapterDefinition {
    for (let i = CHAPTERS.length - 1; i >= 0; i--) {
      if (playerStore.isChapterUnlocked(CHAPTERS[i].id)) return CHAPTERS[i];
    }
    return CHAPTERS[0];
  }

  private stepStage(delta: -1 | 1): void {
    if (!playerStore.isChapterUnlocked(this.chapter.id)) return;
    const stages = this.chapter.stages;
    if (stages.length === 0) return;
    const idx = stages.findIndex((s) => s.id === this.selectedStageId);
    const next = Math.max(0, Math.min(stages.length - 1, (idx < 0 ? 0 : idx) + delta));
    if (stages[next].id !== this.selectedStageId) {
      this.selectedStageId = stages[next].id;
      sfx.playClick();
      this.renderAll();
    }
  }

  private pickDefaultStage(ch: ChapterDefinition): string {
    if (!playerStore.isChapterUnlocked(ch.id) || ch.stages.length === 0) return '';
    const firstUncleared = ch.stages.find((s) => !playerStore.isStageCleared(s.id));
    return (firstUncleared ?? ch.stages[ch.stages.length - 1])?.id ?? '';
  }

  private get chapter(): ChapterDefinition {
    return CHAPTERS.find((c) => c.id === this.selectedChapterId) ?? CHAPTERS[0];
  }

  private get stage(): StageDefinition | null {
    return this.chapter.stages.find((s) => s.id === this.selectedStageId) ?? this.chapter.stages[0] ?? null;
  }

  public mount(container: HTMLElement): void {
    const el = document.createElement('div');
    el.className = 'screen-shell campaign-screen';
    el.innerHTML = `
      <div class="campaign-bg" data-role="bg" aria-hidden="true"></div>
      <div class="campaign-bg-veil" aria-hidden="true"></div>
      <canvas class="screen-ambient-canvas" data-role="ambient" aria-hidden="true"></canvas>

      <header class="rpg-topbar">
        <button type="button" class="rpg-back-btn" data-role="back">
          <span class="rpg-back-arrow" aria-hidden="true">‹</span>
          <span>CITÉ</span>
        </button>

        <div class="rpg-topbar-title">
          <span class="rpg-title-rule"></span>
          <h1>CAMPAGNE</h1>
          <span class="rpg-title-rule"></span>
        </div>

        <div class="rpg-topbar-right">
          <button type="button" class="rpg-pref-btn is-reward-btn" data-role="afk-btn" title="Coffre AFK — Gains passifs hors-ligne (max 12h)">
            <span>⏳ AFK</span>
            <span class="rpg-notif-dot is-hidden" data-role="afk-dot"></span>
          </button>
          <button type="button" class="rpg-pref-btn is-reward-btn" data-role="quests-btn" title="Quêtes & Hauts Faits de la Cité">
            <span>♛ QUÊTES</span>
            <span class="rpg-notif-badge is-hidden" data-role="quests-badge">0</span>
          </button>
          <button type="button" class="rpg-pref-btn" data-role="world-toggle" title="Basculer entre la Carte du Monde Constellation et les 10 étapes">✦ MONDE</button>
          <button type="button" class="rpg-pref-btn" data-role="hub-cycle" title="Teinte Jour/Nuit réelle sur l’écran d’accueil">☀ AUTO</button>
          <button type="button" class="rpg-pref-btn" data-role="gfx" title="Qualité graphique (BAS / ÉLEVÉ / ULTRA)">ÉLEVÉ</button>
          <button type="button" class="rpg-pref-btn" data-role="crisp" title="Mode Pixel Crisp (NET / DOUX)">DOUX</button>
          <button type="button" class="rpg-pref-btn" data-role="mute" title="Activer / Couper le son">♪</button>
          <button type="button" class="rpg-power-pill is-clickable" data-role="goto-heroes" title="Améliorer les héros">
            <span class="rpg-pill-label">HÉROS</span>
            <span class="rpg-pill-val" data-role="squad-power">0</span>
            <span class="rpg-notif-dot is-hidden" data-role="heroes-dot"></span>
          </button>
          <div class="rpg-blitz-pill" data-role="blitz-pill" title="Clés Blitz — Combat rapide instantané sur les niveaux 3★ (+1 / 15 min)">
            <span class="rpg-blitz-icon" aria-hidden="true">⚡</span>
            <span class="rpg-pill-val" data-role="blitz-keys">8/15</span>
          </div>
          <div class="rpg-shard-pill" title="Éclats Astraux — améliorent les Ultimes">
            <span class="rpg-shard-gem" aria-hidden="true"></span>
            <span class="rpg-pill-val" data-role="shards">0</span>
          </div>
          <div class="rpg-gold-pill" title="Or disponible">
            <span class="rpg-gold-gem" aria-hidden="true"></span>
            <span class="rpg-pill-val" data-role="gold">0</span>
          </div>
        </div>
      </header>

      <main class="campaign-layout">
        <!-- Chapter selector ribbon -->
        <nav class="chapter-rail" aria-label="Chapitres" data-role="chapter-rail"></nav>

        <!-- 10-Stage Constellation Map -->
        <section class="campaign-map-panel">
          <div class="map-chapter-top">
            <div class="map-chapter-header">
              <span class="map-realm-badge" data-role="ch-realm"></span>
              <h2 class="map-ch-title" data-role="ch-title"></h2>
              <p class="map-ch-desc" data-role="ch-desc"></p>
            </div>
            <div class="map-progress-box" data-role="ch-progress">
              <span class="map-progress-text" data-role="ch-progress-text">0 / 10 ★</span>
              <div class="map-progress-track">
                <div class="map-progress-fill" data-role="ch-progress-fill" style="width:0%"></div>
              </div>
              <div data-role="star-chests"></div>
            </div>
          </div>

          <div class="constellation-stage" data-role="constellation"></div>
        </section>

        <!-- Selected Stage Dossier -->
        <aside class="stage-dossier rpg-panel" data-role="dossier"></aside>
      </main>

      <!-- Instant Blitz Reward Modal (#025) -->
      <div class="blitz-overlay is-hidden" data-role="blitz-overlay"></div>

      <!-- Squad Composition & Familiar Modal (#091 + #099) -->
      <div class="sc-overlay is-hidden" data-role="squad-overlay"></div>

      <!-- AFK Idle Chest & Quests Modal -->
      <div class="enh-overlay is-hidden" data-role="enh-overlay"></div>

      <!-- Floating Star-Chest Reward Toast -->
      <div class="camp-toast is-hidden" data-role="camp-toast" role="status"></div>
    `;

    container.replaceChildren(el);
    this.rootEl = el;

    const ambCanvas = el.querySelector<HTMLCanvasElement>('[data-role="ambient"]');
    if (ambCanvas) {
      this.ambient = new AmbientParticleLayer(ambCanvas, 'constellation', this.chapter.realm);
      this.ambient.start();
    }

    el.querySelector('[data-role="back"]')?.addEventListener('click', () => {
      sfx.playBack();
      this.navigate({ name: 'hub' });
    });

    el.querySelector('[data-role="goto-heroes"]')?.addEventListener('click', () => {
      sfx.playClick();
      this.navigate({ name: 'heroes' });
    });

    el.querySelector('[data-role="world-toggle"]')?.addEventListener('click', () => {
      this.viewMode = this.viewMode === 'world' ? 'stages' : 'world';
      sfx.playClick();
      this.renderAll();
    });
    el.querySelector('[data-role="hub-cycle"]')?.addEventListener('click', () => {
      playerStore.toggleHubRealTimeTint();
      sfx.playClick();
    });
    el.querySelector('[data-role="gfx"]')?.addEventListener('click', () => {
      playerStore.cycleGraphicsQuality();
      sfx.playClick();
    });
    el.querySelector('[data-role="crisp"]')?.addEventListener('click', () => {
      playerStore.togglePixelCrisp();
      sfx.playClick();
    });
    el.querySelector('[data-role="mute"]')?.addEventListener('click', () => {
      playerStore.toggleMuted();
      sfx.syncAmbienceMute();
      sfx.playClick();
    });
    el.querySelector('[data-role="afk-btn"]')?.addEventListener('click', () => {
      this.openModal = 'afk';
      this.modalBanner = null;
      sfx.playClick();
      this.renderEnhModal();
    });
    el.querySelector('[data-role="quests-btn"]')?.addEventListener('click', () => {
      this.openModal = 'quests';
      this.modalBanner = null;
      sfx.playClick();
      this.renderEnhModal();
    });

    this.unsubStore = playerStore.subscribe(() => this.renderAll());
    this.regenIntervalId = window.setInterval(() => {
      playerStore.syncBlitzKeys(true);
      this.updateBlitzPill();
    }, 15_000);
    this.afkTickId = window.setInterval(() => {
      this.updateRewardIndicators();
      if (this.openModal === 'afk') this.renderEnhModal();
    }, 1000);
    window.addEventListener('keydown', this.onKeyDownBound);
  }

  public destroy(): void {
    if (this.regenIntervalId !== null) {
      window.clearInterval(this.regenIntervalId);
      this.regenIntervalId = null;
    }
    if (this.afkTickId !== null) {
      window.clearInterval(this.afkTickId);
      this.afkTickId = null;
    }
    if (this.toastTimer !== null) {
      window.clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
    this.ambient?.destroy();
    this.unsubStore?.();
    window.removeEventListener('keydown', this.onKeyDownBound);
  }

  private showCampToast(msg: string): void {
    const t = this.rootEl?.querySelector<HTMLElement>('[data-role="camp-toast"]');
    if (!t) return;
    t.textContent = msg;
    t.classList.remove('is-hidden');
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      t.classList.add('is-hidden');
    }, 3400);
  }

  private updateRewardIndicators(): void {
    const el = this.rootEl;
    if (!el) return;
    const afk = playerStore.getAfkSnapshot();
    const afkDot = el.querySelector('[data-role="afk-dot"]');
    const afkBtn = el.querySelector('[data-role="afk-btn"]');
    if (afkDot) afkDot.classList.toggle('is-hidden', !afk.canClaim && !afk.freeFastAvailable);
    if (afkBtn) {
      afkBtn.classList.toggle('is-pulse', afk.isFull || afk.pendingGold >= 25);
    }

    const qCount = playerStore.getClaimableQuestCount();
    const qBadge = el.querySelector('[data-role="quests-badge"]');
    const qBtn = el.querySelector('[data-role="quests-btn"]');
    if (qBadge) {
      qBadge.textContent = String(qCount);
      qBadge.classList.toggle('is-hidden', qCount === 0);
    }
    if (qBtn) qBtn.classList.toggle('is-pulse', qCount > 0);

    const anyHeroReady =
      playerStore.heroHasAnyActionReady('sera') ||
      playerStore.heroHasAnyActionReady('velian') ||
      playerStore.heroHasAnyActionReady('elya');
    el.querySelector('[data-role="heroes-dot"]')?.classList.toggle('is-hidden', !anyHeroReady);
  }

  private renderEnhModal(): void {
    const overlay = this.rootEl?.querySelector<HTMLElement>('[data-role="enh-overlay"]');
    if (!overlay) return;
    if (!this.openModal) {
      overlay.classList.add('is-hidden');
      overlay.innerHTML = '';
      return;
    }
    overlay.classList.remove('is-hidden');
    if (this.openModal === 'afk') {
      overlay.innerHTML = renderAfkModalHtml(this.modalBanner);
      overlay.onclick = (ev) => {
        if (ev.target === overlay) {
          this.openModal = null;
          sfx.playBack();
          this.renderEnhModal();
        }
      };
      overlay.querySelector('[data-afk-close]')?.addEventListener('click', () => {
        this.openModal = null;
        sfx.playBack();
        this.renderEnhModal();
      });
      overlay.querySelector('[data-afk-claim]')?.addEventListener('click', () => {
        const res = playerStore.claimAfkRewards();
        if (!res.ok) return;
        sfx.playChestClaim();
        this.modalBanner = {
          title: 'COFFRE AFK RÉCOLTÉ !',
          gold: res.gold,
          shards: res.shards,
          gears: res.gearDrops,
        };
        this.renderEnhModal();
      });
      overlay.querySelector('[data-afk-fast]')?.addEventListener('click', () => {
        const res = playerStore.triggerFastAfk();
        if (!res.ok) {
          sfx.playLocked();
          return;
        }
        sfx.playChestClaim();
        this.modalBanner = {
          title: res.wasFree ? 'ACCÉLÉRATION +2H GRATUITE !' : 'ACCÉLÉRATION +2H RÉCOLTÉE !',
          gold: res.goldGained,
          shards: res.shardsGained,
          gears: res.gearDrop ? [res.gearDrop] : [],
        };
        this.renderEnhModal();
      });
    } else {
      overlay.innerHTML = renderQuestsModalHtml(this.questFilter, this.modalBanner);
      overlay.onclick = (ev) => {
        if (ev.target === overlay) {
          this.openModal = null;
          sfx.playBack();
          this.renderEnhModal();
        }
      };
      overlay.querySelector('[data-quest-close]')?.addEventListener('click', () => {
        this.openModal = null;
        sfx.playBack();
        this.renderEnhModal();
      });
      overlay.querySelectorAll<HTMLButtonElement>('[data-quest-filter]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.questFilter = (btn.dataset.questFilter as QuestFilter) ?? 'all';
          sfx.playClick();
          this.renderEnhModal();
        });
      });
      overlay.querySelector('[data-quest-claim-all]')?.addEventListener('click', () => {
        const res = playerStore.claimAllQuests();
        if (res.count === 0) return;
        sfx.playChestClaim();
        this.modalBanner = {
          title: `${res.count} QUÊTES RÉCLAMÉES !`,
          gold: res.gold,
          shards: res.shards,
          blitzKeys: res.blitzKeys,
          gears: res.gears,
        };
        this.renderEnhModal();
      });
      overlay.querySelectorAll<HTMLButtonElement>('[data-quest-claim]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.questClaim;
          if (!id) return;
          const res = playerStore.claimQuest(id);
          if (!res.ok) return;
          sfx.playChestClaim();
          this.modalBanner = {
            title: 'QUÊTE VALIDÉE !',
            gold: res.gold,
            shards: res.shards,
            blitzKeys: res.blitzKeys,
            gears: res.gear ? [res.gear] : [],
          };
          this.renderEnhModal();
        });
      });
    }
  }

  private updateBlitzPill(): void {
    const el = this.rootEl;
    if (!el) return;
    const info = playerStore.getBlitzRegenInfo();
    const val = el.querySelector('[data-role="blitz-keys"]');
    if (val) val.textContent = `${info.keys}/${info.max}`;
    const pill = el.querySelector<HTMLElement>('[data-role="blitz-pill"]');
    if (pill) {
      if (info.nextInSec > 0) {
        const min = Math.floor(info.nextInSec / 60);
        const sec = info.nextInSec % 60;
        pill.title = `Clés Blitz (3★ requis) · Prochaine clé dans ${min}:${sec < 10 ? '0' : ''}${sec}`;
      } else {
        pill.title = 'Clés Blitz au maximum — utilisables sur les niveaux 3★';
      }
    }
  }

  private renderAll(): void {
    const el = this.rootEl;
    if (!el) return;
    const ch = this.chapter;
    const save = playerStore.snapshot;

    this.ambient?.setRealm(ch.realm);

    el.dataset.realm = ch.realm;
    el.style.setProperty('--screen-accent', ch.accent);

    const bg = el.querySelector<HTMLElement>('[data-role="bg"]');
    if (bg) bg.style.backgroundImage = `url('${ch.arenaImage}')`;

    const goldEl = el.querySelector('[data-role="gold"]');
    if (goldEl) goldEl.textContent = save.gold.toLocaleString('fr-FR');
    const shardEl = el.querySelector('[data-role="shards"]');
    if (shardEl) shardEl.textContent = save.astralShards.toLocaleString('fr-FR');
    const powerEl = el.querySelector('[data-role="squad-power"]');
    if (powerEl) powerEl.textContent = playerStore.getSquadPower().toLocaleString('fr-FR');
    const worldBtn = el.querySelector('[data-role="world-toggle"]');
    if (worldBtn) {
      worldBtn.textContent = this.viewMode === 'world' ? '‹ ÉTAPES' : '✦ MONDE';
      worldBtn.classList.toggle('is-active', this.viewMode === 'world');
    }
    const cycleBtn = el.querySelector('[data-role="hub-cycle"]');
    if (cycleBtn) {
      const tint = computeRealTimeHubTint();
      cycleBtn.textContent = save.hubRealTimeTint ? `☀ ${tint.label.toUpperCase()}` : '☀ FIXE';
      cycleBtn.classList.toggle('is-active', save.hubRealTimeTint);
    }
    const gfxBtn = el.querySelector('[data-role="gfx"]');
    if (gfxBtn) {
      gfxBtn.textContent = `GFX · ${GRAPHICS_PROFILES[save.graphicsQuality].shortLabel}`;
      gfxBtn.classList.toggle('is-active', save.graphicsQuality === 'ultra');
    }
    const crispBtn = el.querySelector('[data-role="crisp"]');
    if (crispBtn) {
      crispBtn.textContent = save.pixelCrisp ? 'PX · NET' : 'PX · DOUX';
      crispBtn.classList.toggle('is-active', save.pixelCrisp);
    }
    const muteBtn = el.querySelector('[data-role="mute"]');
    if (muteBtn) {
      muteBtn.textContent = save.muted ? '✕' : '♪';
      muteBtn.classList.toggle('is-active', !save.muted);
    }
    this.updateBlitzPill();
    this.updateRewardIndicators();

    this.renderChapterRail(el);
    this.renderConstellation(el, ch);
    if (this.openModal) this.renderEnhModal();
    this.renderDossier(el, ch);
  }

  private renderChapterRail(el: HTMLElement): void {
    const rail = el.querySelector<HTMLElement>('[data-role="chapter-rail"]');
    if (!rail) return;
    rail.innerHTML = '';

    for (const ch of CHAPTERS) {
      const unlocked = playerStore.isChapterUnlocked(ch.id);
      const cleared = ch.stages.filter((s) => playerStore.isStageCleared(s.id)).length;
      const total = ch.stages.length;
      const reqInfo = ch.requiresStageId ? findStageById(ch.requiresStageId) : null;

      let metaText = `${cleared}/${total} ★ · ${ch.realmLabel}`;
      if (ch.locked) {
        metaText = '🔒 À VENIR';
      } else if (!unlocked && reqInfo) {
        metaText = `🔒 FINIR ${reqInfo.stage.code}`;
      }

      const claimableChests = unlocked ? playerStore.getClaimableStarChestCount(ch.id) : 0;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `ch-pill realm-${ch.realm}${ch.id === this.selectedChapterId ? ' is-active' : ''}${!unlocked ? ' is-locked' : ''}`;
      btn.style.setProperty('--c-accent', ch.accent);
      btn.innerHTML = `
        <span class="ch-pill-roman">${unlocked ? ch.roman : '🔒'}</span>
        <span class="ch-pill-text">
          <span class="ch-pill-name">${ch.name}</span>
          <span class="ch-pill-meta">${metaText}${claimableChests > 0 ? ` · ✦ ${claimableChests} coffre` : ''}</span>
        </span>
        ${claimableChests > 0 ? '<span class="rpg-notif-dot ch-chest-dot" title="Coffre d’étoiles prêt !"></span>' : ''}
      `;
      btn.addEventListener('click', () => {
        if (this.selectedChapterId === ch.id) return;
        this.selectedChapterId = ch.id;
        this.selectedStageId = unlocked ? this.pickDefaultStage(ch) : '';
        if (unlocked) sfx.playHover(ch.realm);
        else sfx.playLocked();
        this.renderAll();
      });
      rail.appendChild(btn);
    }
  }

  private renderConstellation(el: HTMLElement, ch: ChapterDefinition): void {
    const unlocked = playerStore.isChapterUnlocked(ch.id);

    const realmNode = el.querySelector('[data-role="ch-realm"]');
    if (realmNode) {
      realmNode.textContent = `CHAPITRE ${ch.roman} · ${ch.realmLabel.toUpperCase()}${!unlocked ? ' · VERROUILLÉ' : ''}`;
    }
    const titleNode = el.querySelector('[data-role="ch-title"]');
    if (titleNode) titleNode.textContent = ch.name;
    const descNode = el.querySelector('[data-role="ch-desc"]');
    if (descNode) descNode.textContent = ch.description;

    const progBox = el.querySelector<HTMLElement>('[data-role="ch-progress"]');
    if (progBox) {
      if (!unlocked || ch.stages.length === 0) {
        progBox.classList.add('is-hidden');
      } else {
        progBox.classList.remove('is-hidden');
        const cleared = ch.stages.filter((s) => playerStore.isStageCleared(s.id)).length;
        const pct = Math.round((cleared / ch.stages.length) * 100);
        const txt = el.querySelector('[data-role="ch-progress-text"]');
        if (txt) txt.textContent = `${cleared} / ${ch.stages.length} ★`;
        const fill = el.querySelector<HTMLElement>('[data-role="ch-progress-fill"]');
        if (fill) fill.style.width = `${pct}%`;

        const starWrap = el.querySelector<HTMLElement>('[data-role="star-chests"]');
        if (starWrap) {
          starWrap.innerHTML = renderChapterStarChestsHtml(ch.id);
          starWrap.querySelectorAll<HTMLButtonElement>('[data-star-chest]').forEach((btn) => {
            btn.addEventListener('click', () => {
              const cid = btn.dataset.starChest;
              if (!cid) return;
              const res = playerStore.claimStarChest(cid);
              if (!res.ok) {
                sfx.playLocked();
                return;
              }
              sfx.playChestClaim();
              const gearTxt = res.gear ? ` · ❖ ${res.gear.name}` : '';
              this.showCampToast(
                `✦ Coffre ouvert : +${res.gold} OR · +${res.shards} ✦ · +${res.blitzKeys} ⚡${gearTxt}`,
              );
            });
          });
        }
      }
    }

    const area = el.querySelector<HTMLElement>('[data-role="constellation"]');
    if (!area) return;

    // #069 Zoomable World Constellation Map showing all floating chapter islands
    if (this.viewMode === 'world') {
      area.classList.add('is-world-mode');
      area.innerHTML = renderWorldConstellationHtml(this.selectedChapterId, this.worldZoom);

      area.querySelectorAll<HTMLButtonElement>('[data-wm-zoom]').forEach((zb) => {
        zb.addEventListener('click', () => {
          const act = zb.dataset.wmZoom;
          if (act === 'in') this.worldZoom = Math.min(1.45, +(this.worldZoom + 0.15).toFixed(2));
          else if (act === 'out') this.worldZoom = Math.max(0.75, +(this.worldZoom - 0.15).toFixed(2));
          else this.worldZoom = 1;
          sfx.playClick();
          this.renderConstellation(el, ch);
        });
      });

      const viewport = area.querySelector<HTMLElement>('[data-role="wm-viewport"]');
      viewport?.addEventListener(
        'wheel',
        (ev) => {
          ev.preventDefault();
          const delta = ev.deltaY < 0 ? 0.1 : -0.1;
          const next = Math.max(0.75, Math.min(1.45, +(this.worldZoom + delta).toFixed(2)));
          if (next !== this.worldZoom) {
            this.worldZoom = next;
            this.renderConstellation(el, ch);
          }
        },
        { passive: false },
      );

      area.querySelectorAll<HTMLButtonElement>('[data-world-chapter]').forEach((ib) => {
        ib.addEventListener('click', () => {
          const cid = ib.dataset.worldChapter;
          const targetCh = CHAPTERS.find((c) => c.id === cid);
          if (!targetCh) return;
          this.selectedChapterId = targetCh.id;
          this.selectedStageId = this.pickDefaultStage(targetCh);
          if (playerStore.isChapterUnlocked(targetCh.id)) {
            this.viewMode = 'stages';
            sfx.playClick();
          } else {
            sfx.playLocked();
          }
          this.renderAll();
        });
      });
      return;
    }

    area.classList.remove('is-world-mode');

    if (!unlocked) {
      const hint = getChapterUnlockHint(ch.id);
      const reqInfo = ch.requiresStageId ? findStageById(ch.requiresStageId) : null;
      const reqClearedCount = reqInfo
        ? reqInfo.chapter.stages.filter((s) => playerStore.isStageCleared(s.id)).length
        : 0;
      const reqTotal = reqInfo ? reqInfo.chapter.stages.length : 0;

      area.innerHTML = `
        <div class="constellation-locked">
          <div class="locked-diamond"><span class="locked-icon" aria-hidden="true">🔒</span></div>
          <div class="locked-title">${ch.locked ? 'LA BRÈCHE EST SCELLÉE' : `CHAPITRE ${ch.roman} VERROUILLÉ`}</div>
          <p class="locked-sub">${hint}</p>
          ${
            !ch.locked && reqInfo
              ? `<div class="locked-progress-pill">Progression Chapitre ${reqInfo.chapter.roman} : <strong>${reqClearedCount} / ${reqTotal} ★</strong></div>`
              : ''
          }
        </div>
      `;
      return;
    }

    // Build dual-layer glowing celestial SVG connector splines
    const pathParts: string[] = [];
    for (let i = 0; i < ch.stages.length - 1; i++) {
      const a = ch.stages[i].mapPos;
      const b = ch.stages[i + 1].mapPos;
      const lit = playerStore.isStageCleared(ch.stages[i].id);
      const nextOpen = playerStore.isStageUnlocked(ch.id, ch.stages[i + 1].id);
      const isJustUnlocked =
        lit &&
        nextOpen &&
        (ch.stages[i].id === this.newlyClearedEdgeId ||
          !playerStore.isStageCleared(ch.stages[i + 1].id));
      let d: string;
      let isBridge = false;
      if (i === 4) {
        isBridge = true;
        const midY = (a.y + b.y) / 2;
        d = `M ${a.x} ${a.y} C ${a.x} ${midY + 4}, ${b.x} ${midY - 4}, ${b.x} ${b.y}`;
      } else {
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2 + (i % 2 === 0 ? -4 : 4);
        d = `M ${a.x} ${a.y} Q ${mx} ${my} ${b.x} ${b.y}`;
      }
      if (lit) {
        pathParts.push(`<path d="${d}" class="map-link-glow" />`);
      }
      pathParts.push(
        `<path d="${d}" class="map-link${isBridge ? ' is-bridge' : ''}${lit ? ' is-cleared' : ''}${!nextOpen ? ' is-locked' : ''}${isJustUnlocked ? ' is-newly-unlocked' : ''}" pathLength="100" />`,
      );
      if (lit) {
        pathParts.push(`<path d="${d}" class="map-link-flow" />`);
      }
      if (ch.stages[i].id === this.newlyClearedEdgeId && nextOpen) {
        // #071 Bright progressive luminous reveal trace right after unlocking a new stage
        pathParts.push(`<path d="${d}" class="map-link-reveal" pathLength="100" />`);
      }
    }

    // Consume one-shot newly unlocked burst after scheduling the render so future clicks stay subtle
    if (this.newlyClearedEdgeId && ch.stages.some((s) => s.id === this.newlyClearedEdgeId)) {
      window.setTimeout(() => {
        this.newlyClearedEdgeId = null;
      }, 1500);
    }

    area.innerHTML = `
      <svg class="map-links-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        ${pathParts.join('')}
      </svg>
    `;

    // Identify the active frontier stage (first unlocked & not yet cleared)
    const frontierId = ch.stages.find(
      (s) => playerStore.isStageUnlocked(ch.id, s.id) && !playerStore.isStageCleared(s.id),
    )?.id;

    for (const st of ch.stages) {
      const cleared = playerStore.isStageCleared(st.id);
      const stars = playerStore.getStageStars(st.id);
      const stageUnlocked = playerStore.isStageUnlocked(ch.id, st.id);
      const isCurrent = st.id === frontierId;
      const selected = st.id === this.selectedStageId;
      const hasLoot = Boolean(st.firstClearGearId && !cleared);
      // #070 Floating animated mini Boss sprite hovering above node X-10
      let bossFloatHtml = '';
      if (st.isBoss) {
        const bossSpawn = st.waves.flatMap((w) => w.enemies).find((sp) => ENEMY_MAP[sp.id]?.isBoss);
        const bossDef = bossSpawn ? ENEMY_MAP[bossSpawn.id] : null;
        if (bossDef) {
          bossFloatHtml = `
            <span class="node-boss-float${!stageUnlocked ? ' is-locked' : ''}" aria-hidden="true">
              <img src="${bossDef.image}" alt="" draggable="false" />
            </span>
          `;
        }
      }

      const node = document.createElement('button');
      node.type = 'button';
      node.className = `stage-node${st.isBoss ? ' is-boss' : ''}${st.isElite ? ' is-elite' : ''}${cleared ? ' is-cleared' : ''}${stars === 3 ? ' is-three-star' : ''}${!stageUnlocked ? ' is-locked' : ''}${isCurrent ? ' is-current' : ''}${selected ? ' is-selected' : ''}`;
      node.style.left = `${st.mapPos.x}%`;
      node.style.top = `${st.mapPos.y}%`;
      node.title = stageUnlocked
        ? `${st.code} — ${st.name}${stars > 0 ? ` (${'★'.repeat(stars)}${'☆'.repeat(3 - stars)})` : ''}`
        : `${st.code} — Verrouillé (${getStageUnlockHint(ch.id, st.id)})`;
      node.innerHTML = `
        <span class="node-pulse" aria-hidden="true"></span>
        ${bossFloatHtml}
        ${st.isBoss ? '<span class="node-crown" aria-hidden="true">♛</span>' : st.isElite ? '<span class="node-elite-pip" aria-hidden="true">◆</span>' : ''}
        <span class="node-core">
          <span class="node-code">${!stageUnlocked ? '🔒' : st.isBoss ? 'BOSS' : st.number}</span>
        </span>
        ${cleared ? `<span class="node-star-pip${stars === 3 ? ' is-max' : ''}" aria-label="${stars} étoiles">${'★'.repeat(stars)}</span>` : ''}
        ${hasLoot && stageUnlocked ? '<span class="node-loot-pip" title="Équipement garanti (1ʳᵉ victoire)">✦</span>' : ''}
        <span class="node-tag">${!stageUnlocked ? `🔒 ${st.code} · ${st.name}` : st.isBoss ? `${st.code} · ${st.name}` : st.isElite ? `◆ ${st.name}` : st.name}</span>
      `;
      node.addEventListener('click', () => {
        this.selectedStageId = st.id;
        if (stageUnlocked) sfx.playClick();
        else sfx.playLocked();
        this.renderAll();
      });
      area.appendChild(node);
    }
  }

  private renderDossier(el: HTMLElement, ch: ChapterDefinition): void {
    const dossier = el.querySelector<HTMLElement>('[data-role="dossier"]');
    if (!dossier) return;

    const chUnlocked = playerStore.isChapterUnlocked(ch.id);

    if (!chUnlocked || !this.stage) {
      const reqInfo = ch.requiresStageId ? findStageById(ch.requiresStageId) : null;
      const canJumpToReq = Boolean(!ch.locked && reqInfo && playerStore.isChapterUnlocked(reqInfo.chapter.id));
      dossier.innerHTML = `
        <div class="dossier-empty">
          <div class="dossier-kicker">CHAPITRE ${ch.roman}</div>
          <h3 class="dossier-title">${ch.name}</h3>
          <p class="dossier-summary">${ch.description}</p>
          <div class="dossier-locked-tag">${ch.locked ? 'BIENTÔT DISPONIBLE' : `🔒 ${getChapterUnlockHint(ch.id).toUpperCase()}`}</div>
          ${
            canJumpToReq && reqInfo
              ? `<button type="button" class="rpg-cta-btn is-affordable dossier-jump-btn" data-role="jump-prev">
                  <span class="rpg-cta-main">RETOUR AU CHAPITRE ${reqInfo.chapter.roman} ›</span>
                </button>`
              : ''
          }
        </div>
      `;
      dossier.querySelector('[data-role="jump-prev"]')?.addEventListener('click', () => {
        if (!reqInfo) return;
        sfx.playClick();
        this.selectedChapterId = reqInfo.chapter.id;
        this.selectedStageId = this.pickDefaultStage(reqInfo.chapter);
        this.renderAll();
      });
      return;
    }

    const st = this.stage;
    const cleared = playerStore.isStageCleared(st.id);
    const stars = playerStore.getStageStars(st.id);
    const canBlitz = playerStore.canBlitzStage(st.id);
    const blitzInfo = playerStore.getBlitzRegenInfo();
    const stageUnlocked = playerStore.isStageUnlocked(ch.id, st.id);
    const squadPower = playerStore.getSquadPower();
    const powerOk = squadPower >= st.recommendedPower * 0.85;
    const squadOrder = playerStore.getSquadOrder();

    // Count enemies per type across the stage wave(s)
    const counts = new Map<string, { def: (typeof ENEMY_MAP)[keyof typeof ENEMY_MAP]; qty: number }>();
    for (const w of st.waves) {
      for (const sp of w.enemies) {
        const entry = counts.get(sp.id);
        if (entry) entry.qty++;
        else counts.set(sp.id, { def: ENEMY_MAP[sp.id], qty: 1 });
      }
    }

    const badgeSuffix = st.isBoss ? ' · BOSS' : st.isElite ? ' · ÉLITE' : '';
    const waveLabel = st.waves.length > 1 ? ` · ${st.waves.length} VAGUES` : ' · 1 VAGUE';

    const featured = Array.from(counts.values()).sort((a, b) => Number(b.def.isBoss) - Number(a.def.isBoss))[0]?.def;

    const lootDef = st.firstClearGearId ? EQUIPMENT_MAP[st.firstClearGearId] : null;
    const lootRar = lootDef ? RARITY_META[lootDef.rarity] : null;
    const chStars = ch.stages.reduce((acc, s) => acc + playerStore.getStageStars(s.id), 0);
    const chMaxStars = ch.stages.length * 3;

    dossier.innerHTML = `
      <!-- #072 Full-width Chapter Banner with mini arena preview atop the stage dossier -->
      <div class="dossier-ch-banner realm-${ch.realm}" style="--ch-accent:${ch.accent}">
        <div class="dcb-thumb" style="background-image:url('${ch.arenaImage}')" aria-hidden="true"></div>
        <div class="dcb-meta">
          <span class="dcb-kicker">CHAPITRE ${ch.roman} · ${ch.realmLabel.toUpperCase()}</span>
          <strong class="dcb-name">${ch.name}</strong>
        </div>
        <span class="dcb-stars" title="Étoiles du chapitre">${chStars}/${chMaxStars} ★</span>
      </div>

      <div class="dossier-preview${!stageUnlocked ? ' is-locked' : ''}" style="background-image:url('${ch.arenaImage}')">
        <div class="dossier-preview-overlay"></div>
        ${
          featured
            ? `<img class="dossier-preview-sprite${featured.isBoss ? ' is-boss' : ''}" src="${featured.image}" alt="" aria-hidden="true" draggable="false" />`
            : ''
        }
        <span class="dossier-code">${st.code}${badgeSuffix}</span>
        ${
          cleared
            ? `<span class="dossier-cleared-badge">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</span>`
            : !stageUnlocked
              ? '<span class="dossier-locked-badge">🔒 VERROUILLÉ</span>'
              : ''
        }
      </div>

      <div class="dossier-body">
        <h3 class="dossier-title">${st.name}</h3>
        <p class="dossier-summary">${st.summary}</p>

        <div class="dossier-section">
          <div class="dossier-kicker">ADVERSAIRES${waveLabel}</div>
          <div class="dossier-enemies">
            ${Array.from(counts.values())
              .map(
                ({ def, qty }) => `
              <div class="enemy-chip ${def.isBoss ? 'is-boss' : ''}">
                <img src="${def.image}" alt="${def.name}" style="object-position:${def.objectPosition}" draggable="false" />
                <span>${def.name}${qty > 1 ? ` <b>×${qty}</b>` : ''}</span>
              </div>`,
              )
              .join('')}
          </div>
        </div>

        ${stageUnlocked ? renderFormationStrip(squadOrder, this.pickedFormationIdx) : ''}

        <div class="dossier-meta-grid">
          <div class="dossier-meta-box">
            <span class="dossier-kicker">PUISSANCE REC.</span>
            <span class="dossier-meta-val ${powerOk ? 'is-good' : 'is-warn'}">${st.recommendedPower.toLocaleString('fr-FR')}</span>
          </div>
          <div class="dossier-meta-box">
            <span class="dossier-kicker">OR</span>
            <span class="dossier-meta-val is-gold">${st.rewardGold}${!cleared ? ` <em>+${st.firstClearBonus}</em>` : ''}</span>
          </div>
          <div class="dossier-meta-box is-shards">
            <span class="dossier-kicker">ÉCLATS ASTRAUX</span>
            <span class="dossier-meta-val is-shard">${st.rewardShards}${!cleared ? ` <em>+${st.firstClearShards}</em>` : ''} ✦</span>
          </div>
        </div>

        ${
          lootDef && lootRar
            ? `<div class="dossier-loot-card rarity-${lootDef.rarity}${cleared ? ' is-claimed' : ''}" style="--g-color:${lootRar.color};--g-bg:${lootRar.bg};--g-glow:${lootRar.glow}">
                <div class="dlc-icon">${renderEquipmentIcon(lootDef.icon)}</div>
                <div class="dlc-info">
                  <span class="dlc-kicker">${cleared ? `✓ OBTENU · ${lootRar.label}` : `1ʳᵉ VICTOIRE · ${lootRar.label}`}</span>
                  <span class="dlc-name">${lootDef.name}</span>
                  <span class="dlc-chance">+${getStageDropChancePct(st.isBoss, st.isElite)}% chance de stuff bonus à chaque victoire</span>
                </div>
              </div>`
            : ''
        }

        ${
          stageUnlocked && cleared
            ? `<div class="dossier-quick-row">
                ${
                  canBlitz
                    ? `<button type="button" class="dossier-blitz-btn${blitzInfo.keys >= 1 ? '' : ' is-disabled'}" data-blitz="1" ${blitzInfo.keys < 1 ? 'disabled' : ''} title="Combat rapide instantané (1 clé Blitz)">
                        ⚡ BLITZ ×1
                      </button>
                      <button type="button" class="dossier-blitz-btn is-multi${blitzInfo.keys >= 3 ? '' : ' is-disabled'}" data-blitz="3" ${blitzInfo.keys < 3 ? 'disabled' : ''} title="3 combats rapides instantanés (3 clés Blitz)">
                        ⚡ ×3
                      </button>`
                    : `<span class="dossier-blitz-hint">⚡ Blitz : termine en <strong>3★</strong> (0 K.O., ≤ 40s)</span>`
                }
                <button type="button" class="dossier-farm-btn" data-role="launch-farm5" title="Enchaîne 5 combats automatiques">
                  ↻ FARM ×5
                </button>
              </div>`
            : ''
        }

        <button
          type="button"
          class="rpg-ghost-btn dossier-squad-btn"
          data-role="open-squad-compose"
          title="Choisir les héros déployés, leur ordre et le Familier avant le combat (#091 / #099)"
        >
          ${(() => {
            const activeCount = playerStore.getActiveSquad().length;
            const famId = playerStore.getActiveFamiliar();
            const famLabel = famId ? ` · 🐾 ${FAMILIAR_MAP[famId].name}` : '';
            return `⚔ ESCOUADE (${activeCount}/3)${famLabel} ›`;
          })()}
        </button>

        <button
          type="button"
          class="rpg-cta-btn${stageUnlocked ? ' is-affordable' : ' is-locked-cta'} dossier-launch"
          data-role="launch"
          ${!stageUnlocked ? 'disabled' : ''}
        >
          <span class="rpg-cta-main">${stageUnlocked ? 'LANCER LE COMBAT' : `🔒 ${getStageUnlockHint(ch.id, st.id).toUpperCase()}`}</span>
        </button>
      </div>
    `;

    // #016 Swappable Back / Mid / Front formation tiles
    dossier.querySelectorAll<HTMLButtonElement>('[data-form-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.formIdx);
        if (this.pickedFormationIdx === null) {
          this.pickedFormationIdx = idx;
          sfx.playClick();
          this.renderDossier(el, ch);
        } else if (this.pickedFormationIdx === idx) {
          this.pickedFormationIdx = null;
          sfx.playClick();
          this.renderDossier(el, ch);
        } else {
          playerStore.swapFormation(this.pickedFormationIdx, idx);
          this.pickedFormationIdx = null;
          sfx.playEquip();
        }
      });
    });

    // #025 Instant Blitz buttons
    dossier.querySelectorAll<HTMLButtonElement>('[data-blitz]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const runs = Number(btn.dataset.blitz) === 3 ? 3 : 1;
        this.runBlitz(ch, st, runs);
      });
    });

    // #017 Direct Auto-Farm ×5 launch
    dossier.querySelector('[data-role="launch-farm5"]')?.addEventListener('click', () => {
      if (!playerStore.isStageUnlocked(ch.id, st.id)) return;
      sfx.playClick();
      this.navigate({ name: 'battle', chapterId: ch.id, stageId: st.id, autoFarm: true });
    });

    dossier.querySelector('[data-role="open-squad-compose"]')?.addEventListener('click', () => {
      sfx.playClick();
      this.openSquadComposeModal(ch, st, stageUnlocked);
    });

    dossier.querySelector('[data-role="launch"]')?.addEventListener('click', () => {
      if (!playerStore.isStageUnlocked(ch.id, st.id)) {
        sfx.playLocked();
        return;
      }
      sfx.playClick();
      this.navigate({ name: 'battle', chapterId: ch.id, stageId: st.id });
    });
  }

  /** #091 + #099 Opens the pre-battle Squad Composition & Familiar modal. */
  private openSquadComposeModal(
    ch: ChapterDefinition,
    st: StageDefinition,
    stageUnlocked: boolean,
  ): void {
    const overlay = this.rootEl?.querySelector<HTMLElement>('[data-role="squad-overlay"]');
    if (!overlay) return;
    const state = { pickedSlotIdx: null as number | null };
    const close = () => {
      overlay.classList.add('is-hidden');
      overlay.innerHTML = '';
    };
    const render = () => {
      overlay.innerHTML = renderSquadComposeModalHtml({
        pickedSlotIdx: state.pickedSlotIdx,
        stageSubtitle: `${st.code} · ${st.name}`,
        launchLabel: stageUnlocked ? `⚔ LANCER ${st.code}` : undefined,
      });
    };
    render();
    overlay.classList.remove('is-hidden');
    attachSquadComposeHandlers(
      overlay,
      state,
      render,
      close,
      () => sfx.playClick(),
      () => sfx.playBack(),
      stageUnlocked
        ? () => this.navigate({ name: 'battle', chapterId: ch.id, stageId: st.id })
        : undefined,
    );
  }

  private runBlitz(ch: ChapterDefinition, st: StageDefinition, runs: 1 | 3): void {
    const res = playerStore.blitzStage(st, ch.number, runs);
    if (!res.ok) {
      sfx.playLocked();
      return;
    }
    sfx.playBlitz();
    this.showBlitzOverlay(ch, {
      stage: st,
      runs: res.runs,
      totalGold: res.totalGold,
      totalShards: res.totalShards,
      drops: res.drops.map((d) => d.def),
    });
  }

  private showBlitzOverlay(ch: ChapterDefinition, summary: BlitzSummary): void {
    const overlay = this.rootEl?.querySelector<HTMLElement>('[data-role="blitz-overlay"]');
    if (!overlay) return;
    const keysLeft = playerStore.getBlitzRegenInfo().keys;
    overlay.innerHTML = renderBlitzModalHtml(summary, keysLeft);
    overlay.classList.remove('is-hidden');

    overlay.querySelector('[data-blitz-close]')?.addEventListener('click', () => {
      sfx.playClick();
      overlay.classList.add('is-hidden');
    });
    overlay.querySelectorAll<HTMLButtonElement>('[data-blitz-again]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextRuns = Number(btn.dataset.blitzAgain) === 3 ? 3 : 1;
        this.runBlitz(ch, summary.stage, nextRuns);
      });
    });
    overlay.querySelectorAll<HTMLButtonElement>('[data-blitz-equip]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const def = summary.drops[Number(btn.dataset.blitzEquip)];
        if (!def) return;
        sfx.playClick();
        overlay.classList.add('is-hidden');
        this.navigate({
          name: 'heroes',
          heroId: pickDefaultHeroForRealm(def.realm),
          tab: 'gear',
          slot: def.slot,
        });
      });
    });
  }
}
