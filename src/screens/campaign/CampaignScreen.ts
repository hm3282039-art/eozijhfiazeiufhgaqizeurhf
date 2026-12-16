import type { ChapterDefinition, ScreenController, ScreenRoute, StageDefinition } from '../../core/types';
import {
  CHAPTERS,
  findStageById,
  getChapterUnlockHint,
  getStageUnlockHint,
} from '../../data/campaignData';
import { ENEMY_MAP } from '../../data/enemiesData';
import { GAME_VERSION } from '../../core/version';
import { playerStore } from '../../core/store';
import { sfx } from '../../core/sfx';
import { AmbientParticleLayer } from '../../core/ambientCanvas';
import {
  pickDefaultHeroForRealm,
  renderBlitzModalHtml,
  type BlitzSummary,
} from './blitzModal';
import { renderWorldConstellationHtml } from './worldConstellationMap';
import {
  renderAfkModalHtml,
  renderChapterStarChestsHtml,
  renderQuestsModalHtml,
  type QuestFilter,
  type RewardToastBanner,
} from './afkAndQuestsModals';
import { bindSettingsMenu, renderActionMenuHtml } from '../settingsMenu';

/**
 * Campaign World & Chapter Selection screen ("CAMPAGNE").
 * Enforces sequential chapter & stage unlock progression (must defeat Ch. I boss 1-10
 * to unlock Ch. II, and clear stage N-1 to launch stage N).
 * Displays Gold & Éclats Astraux rewards. Equipment drops are fully random.
 */
export class CampaignScreen implements ScreenController {
  private readonly navigate: (next: ScreenRoute) => void;
  private selectedChapterId: string;
  private selectedStageId: string;
  private viewMode: 'stages' | 'world' = 'stages'; // #069 Constellation world map toggle
  private newlyClearedEdgeId: string | null = null; // #071 Progressive unlock glow
  private rootEl: HTMLElement | null = null;
  private ambient: AmbientParticleLayer | null = null;
  private unsubStore: (() => void) | null = null;
  private menuCleanup: (() => void) | null = null;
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
          <div class="rpg-shard-pill" title="Éclats Astraux — améliorent les Ultimes">
            <span class="rpg-shard-gem" aria-hidden="true"></span>
            <span class="rpg-pill-val" data-role="shards">0</span>
          </div>
          <div class="rpg-gold-pill" title="Or disponible">
            <span class="rpg-gold-gem" aria-hidden="true"></span>
            <span class="rpg-pill-val" data-role="gold">0</span>
                    <span class="rpg-topbar-version" style="font-family:monospace;font-size:10px;opacity:0.7;color:#ffe28a" title="Build src/screens/campaign/CampaignScreen.ts">v${GAME_VERSION.shortCommit}</span>
        </div>
      </header>

      <nav class="campaign-breadcrumb" aria-label="Fil d'Ariane">
        <span>Monde</span><span aria-hidden="true">›</span><span data-role="bc-chapter">Chapitre I</span><span aria-hidden="true">›</span><span data-role="bc-stage" class="is-current">Stage 1-1</span>
      </nav>

      <main class="campaign-layout">
        <button type="button" class="campaign-world-portal" data-role="world-toggle" title="Choisir un chapitre — voir tout le monde">
          <span class="cwp-thumb" data-role="cwp-thumb" aria-hidden="true"></span>
          <span class="cwp-icon" aria-hidden="true">✦</span>
          <span class="cwp-copy">
            <small data-role="world-kicker">CARTE DU MONDE</small>
            <strong data-role="world-label">MONDE</strong>
            <span class="cwp-progress" data-role="cwp-progress">0/30 chapitres</span>
          </span>
          <span class="cwp-chapter" data-role="world-chapter"></span>
          <span class="cwp-arrow" aria-hidden="true">›</span>
        </button>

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
              <small class="map-progress-hint">3★ par stage = coffre chapitre</small>
            </div>
          </div>

          <div class="constellation-stage" data-role="constellation"></div>
        </section>

        <aside class="stage-dossier rpg-panel" data-role="dossier"></aside>
      </main>

      <!-- Instant Blitz Reward Modal (#025) -->
      <div class="blitz-overlay is-hidden" data-role="blitz-overlay"></div>

      <!-- AFK Idle Chest & Quests Modal -->
      <div class="enh-overlay is-hidden" data-role="enh-overlay"></div>

      <!-- Floating Star-Chest Reward Toast -->
      <div class="camp-toast is-hidden" data-role="camp-toast" role="status"></div>
    `;

    container.replaceChildren(el);
    this.rootEl = el;
    this.menuCleanup = bindSettingsMenu(el);

    const ambCanvas = el.querySelector<HTMLCanvasElement>('[data-role="ambient"]');
    if (ambCanvas) {
      this.ambient = new AmbientParticleLayer(ambCanvas, 'constellation', this.chapter.realm);
      this.ambient.start();
    }

    el.querySelector('[data-role="back"]')?.addEventListener('click', () => {
      sfx.playBack();
      this.navigate({ name: 'hub' });
    });

    el.querySelector('[data-role="world-toggle"]')?.addEventListener('click', () => {
      this.viewMode = this.viewMode === 'world' ? 'stages' : 'world';
      sfx.playClick();
      this.renderAll();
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
      this.updateRewardIndicators();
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
    this.menuCleanup?.();
    this.menuCleanup = null;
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

  private renderAll(): void {
    const el = this.rootEl;
    if (!el) return;
    const ch = this.chapter;
    const save = playerStore.snapshot;
    const inWorld = this.viewMode === 'world';

    this.ambient?.setRealm(ch.realm);
    el.querySelector('.campaign-layout')?.classList.toggle('is-world-view', inWorld);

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
    // Breadcrumb
    const bcCh = el.querySelector('[data-role="bc-chapter"]');
    if (bcCh) bcCh.textContent = `Chapitre ${ch.roman} · ${ch.name}`;
    const bcSt = el.querySelector('[data-role="bc-stage"]');
    if (bcSt && this.stage) bcSt.textContent = this.stage.code;
    const thumb = el.querySelector<HTMLElement>('[data-role="cwp-thumb"]');
    if (thumb) thumb.style.backgroundImage = `url('${ch.arenaImage}')`;
    const cwpProg = el.querySelector('[data-role="cwp-progress"]');
    if (cwpProg) {
      const unlockedCount = CHAPTERS.filter(c => playerStore.isChapterUnlocked(c.id)).length;
      cwpProg.textContent = `${unlockedCount}/${CHAPTERS.length} chapitres`;
    }
    const worldBtn = el.querySelector<HTMLButtonElement>('[data-role="world-toggle"]');
    if (worldBtn) {
      const kicker = worldBtn.querySelector('[data-role="world-kicker"]');
      const label = worldBtn.querySelector('[data-role="world-label"]');
      const chapter = worldBtn.querySelector('[data-role="world-chapter"]');
      if (kicker) kicker.textContent = inWorld ? 'RETOUR AUX ÉTAPES' : 'CARTE DU MONDE';
      if (label) label.textContent = inWorld ? '‹ ÉTAPES' : 'MONDE';
      if (chapter) chapter.textContent = `CHAPITRE ${ch.roman} · ${ch.name}`;
      worldBtn.classList.toggle('is-active', inWorld);
      worldBtn.title = inWorld
        ? 'Revenir à la constellation des étapes'
        : 'Ouvrir la carte du Monde et choisir un chapitre';
    }
    this.updateRewardIndicators();

    this.renderConstellation(el, ch);
    if (this.openModal) this.renderEnhModal();
    this.renderDossier(el, ch);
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
                `✦ Coffre ouvert : +${res.gold} OR · +${res.shards} ✦${gearTxt}`,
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
      area.innerHTML = renderWorldConstellationHtml(this.selectedChapterId);

      const selectedRow = area.querySelector<HTMLElement>('.world-seq-row.is-selected');
      selectedRow?.scrollIntoView({ block: 'center' });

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
            this.showCampToast(`🔒 ${getChapterUnlockHint(targetCh.id)}`);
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

    // Chemin ÎLES — lisible : 10 plateaux en ligne brisée, chaque étape = mini-arène avec boss
    const frontierId = ch.stages.find(
      (stage) => playerStore.isStageUnlocked(ch.id, stage.id) && !playerStore.isStageCleared(stage.id),
    )?.id;

    const stepY = 112;
    const padTop = 28;
    const stageHeight = ch.stages.length * stepY + padTop + 40;
    // Positions en zig-zag léger pour effet îles flottantes mais lisible
    const stagePts = ch.stages.map((_, i) => {
      const t = i * 0.95;
      const xPct = 50 + Math.sin(t) * 22; // moins d'amplitude = plus lisible
      const y = padTop + i * stepY + 30;
      return { xPct, y };
    });
    // Ligne brisée (straight segments) = plus lisible qu'une courbe douce
    let d = `M ${stagePts[0].xPct}% ${stagePts[0].y}`;
    for (let i = 1; i < stagePts.length; i++) {
      const cur = stagePts[i];
      d += ` L ${cur.xPct}% ${cur.y}`;
    }
    const stageNodes = ch.stages
      .map((st, index) => {
        const pt = stagePts[index];
        const cleared = playerStore.isStageCleared(st.id);
        const stars = playerStore.getStageStars(st.id);
        const stageUnlocked = playerStore.isStageUnlocked(ch.id, st.id);
        const selected = st.id === this.selectedStageId;
        const current = st.id === frontierId;
        // Boss / élite featured pour vignette île
        const counts = new Map<string, number>();
        for (const w of st.waves) for (const sp of w.enemies) counts.set(sp.id, (counts.get(sp.id) ?? 0) + 1);
        let featured: (typeof ENEMY_MAP)[keyof typeof ENEMY_MAP] | null = null;
        let maxQty = 0;
        for (const [id, qty] of counts) {
          const def = ENEMY_MAP[id as keyof typeof ENEMY_MAP];
          if (!def) continue;
          if (def.isBoss || qty > maxQty) { featured = def; maxQty = qty; }
        }
        const bossImg = featured && (st.isBoss || st.isElite) ? featured.image : '';
        return `
          <button
            type="button"
            class="stage-path-node isle-node${st.isBoss ? ' is-boss' : ''}${st.isElite ? ' is-elite' : ''}${cleared ? ' is-cleared' : ''}${!stageUnlocked ? ' is-locked' : ''}${current ? ' is-current' : ''}${selected ? ' is-selected' : ''}"
            data-stage-id="${st.id}"
            style="left:${pt.xPct}%; top:${pt.y}px"
            title="${stageUnlocked ? `${st.code} — ${st.name}` : getStageUnlockHint(ch.id, st.id)}"
          >
            <span class="isle-halo" aria-hidden="true"></span>
            <span class="isle-disc" style="background-image:url('${ch.arenaImage}')">
              <span class="isle-veil"></span>
              ${!stageUnlocked ? '<span class="isle-lock">🔒</span>' : cleared ? '<span class="isle-check">✓</span>' : ''}
              ${bossImg ? `<img class="isle-boss" src="${bossImg}" alt="" draggable="false" />` : ''}
              <span class="isle-num">${st.number}</span>
            </span>
            <span class="isle-rock" aria-hidden="true"></span>
            <span class="isle-plate">
              <small>${st.code}</small>
              <strong>${st.name}</strong>
              <span class="isle-stars">${cleared ? `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}` : (!stageUnlocked ? '🔒' : '☆☆☆')}</span>
            </span>
            ${selected ? '<span class="isle-pulse" aria-hidden="true"></span>' : ''}
          </button>
        `;
      })
      .join('');

    area.innerHTML = `
      <div class="stage-path-viewport" data-role="stage-sequence">
        <div class="stage-path-track" style="height:${stageHeight}px">
          <svg class="stage-path-svg" viewBox="0 0 100 ${stageHeight}" preserveAspectRatio="none" aria-hidden="true">
            <path class="stage-path-glow" d="${d}" />
            <path class="stage-path-line" d="${d}" />
            <path class="stage-path-dash" d="${d}" />
          </svg>
          ${stageNodes}
        </div>
      </div>
    `;

    const sequence = area.querySelector<HTMLElement>('[data-role="stage-sequence"]');
    const selectedRow = sequence?.querySelector<HTMLElement>('.stage-path-node.is-selected');

    area.querySelectorAll<HTMLButtonElement>('[data-stage-id]').forEach((button) => {
      button.addEventListener('click', () => {
        const stageId = button.dataset.stageId;
        if (!stageId) return;
        const stage = ch.stages.find((candidate) => candidate.id === stageId);
        if (!stage) return;
        this.selectedStageId = stageId;
        if (playerStore.isStageUnlocked(ch.id, stageId)) sfx.playClick();
        else sfx.playLocked();
        this.renderAll();
      });
    });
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
    const stageUnlocked = playerStore.isStageUnlocked(ch.id, st.id);
    const squadPower = playerStore.getSquadPower();
    const powerOk = squadPower >= st.recommendedPower * 0.85;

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

    const chStars = ch.stages.reduce((acc, s) => acc + playerStore.getStageStars(s.id), 0);
    const chMaxStars = ch.stages.length * 3;

    dossier.innerHTML = `
      <div class="dossier-scroll">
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
          <div class="dossier-kicker">👹 ADVERSAIRES${waveLabel} — ${Array.from(counts.values()).reduce((a,v)=>a+v.qty,0)} ennemis</div>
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

        <div class="dossier-meta-grid">
          <div class="dossier-meta-box ${powerOk ? 'is-ok' : 'is-warn'}">
            <span class="dossier-kicker">⚔️ PUISSANCE REC.</span>
            <span class="dossier-meta-val ${powerOk ? 'is-good' : 'is-warn'}">${st.recommendedPower.toLocaleString('fr-FR')}</span>
            <small class="dossier-meta-hint">${powerOk ? '✓ Escouade prête' : '⚠ Renforce tes héros'}</small>
          </div>
          <div class="dossier-meta-box">
            <span class="dossier-kicker">💰 OR</span>
            <span class="dossier-meta-val is-gold">${st.rewardGold}${!cleared ? ` <em>+${st.firstClearBonus}</em>` : ''}</span>
            <small class="dossier-meta-hint">${!cleared ? 'Bonus 1ʳᵉ victoire' : 'Farm'}</small>
          </div>
          <div class="dossier-meta-box is-shards">
            <span class="dossier-kicker">✦ ÉCLATS</span>
            <span class="dossier-meta-val is-shard">${st.rewardShards}${!cleared ? ` <em>+${st.firstClearShards}</em>` : ''} ✦</span>
            <small class="dossier-meta-hint">${!cleared ? 'Bonus 1ʳᵉ victoire' : 'Farm'}</small>
          </div>
        </div>

        ${
          stageUnlocked && cleared
            ? `<div class="dossier-quick-row">
                ${
                  canBlitz
                    ? `<button type="button" class="dossier-blitz-btn" data-blitz="1" title="Combat rapide instantané gratuit">
                        BLITZ ×1
                      </button>
                      <button type="button" class="dossier-blitz-btn is-multi" data-blitz="3" title="3 combats rapides instantanés gratuits">
                        ×3
                      </button>`
                    : `<span class="dossier-blitz-hint">Blitz illimité : termine en <strong>3★</strong> (0 K.O., ≤ 40s)</span>`
                }
                <button type="button" class="dossier-farm-btn" data-role="launch-farm5" title="Enchaîne 5 combats automatiques">
                  ↻ FARM ×5
                </button>
              </div>`
            : ''
        }

      </div>
      </div>

      <div class="dossier-actions">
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

    dossier.querySelector('[data-role="launch"]')?.addEventListener('click', () => {
      if (!playerStore.isStageUnlocked(ch.id, st.id)) {
        sfx.playLocked();
        return;
      }
      sfx.playClick();
      this.navigate({ name: 'preparation', chapterId: ch.id, stageId: st.id });
    });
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
    overlay.innerHTML = renderBlitzModalHtml(summary);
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
