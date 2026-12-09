import type {
  EquipmentRarity,
  EquipmentSlot,
  HeroId,
  ScreenController,
  ScreenRoute,
} from '../../core/types';
import { HEROES, HERO_MAP } from '../../data/heroesData';
import { type ChestKind } from '../../data/equipmentData';
import { MAX_ULTI_LEVEL, computeUltiMetrics, formatUltiStatLines } from '../../data/ultiScaling';
import { playerStore } from '../../core/store';
import { GRAPHICS_PROFILES } from '../../core/graphicsPrefs';
import { sfx } from '../../core/sfx';
import { AmbientParticleLayer } from '../../core/ambientCanvas';
import { buildDarkOrbitSvg, buildLightOrbitSvg } from '../../hub/components/buttonOrnaments';
import {
  renderGearInspectorHtml,
  renderStageGearSlots,
  type ChestRevealState,
} from './heroGearPanel';
import { buildHeroPedestalSvg } from './heroPedestalSvg';
import { renderSquadCompareModalHtml } from './squadCompareModal';
import { renderHeroAwakeningPaneHtml } from './heroAwakeningPanel';
import {
  attachSquadComposeHandlers,
  renderSquadComposeModalHtml,
} from './squadComposeModal';
import { renderHeroResetModalHtml } from './heroResetModal';
import {
  FAMILIAR_MAP,
  HERO_PASSIVES,
  HERO_RARITY_META,
  describeAwakening,
  findSpecById,
  renderAwakeningStarsHtml,
} from '../../data/heroProgressionData';
import { computeRealTimeHubTint } from '../../hub/effects/hubAmbientDetails';
import {
  buildRankingView,
  renderCodexModalHtml,
  renderSummonModalHtml,
  renderSummonResultsHtml,
  renderWorldRankingModalHtml,
} from './summonAndRankingModals';
import type { SummonMultiResult } from '../../data/summonData';

type InspectorTab = 'hero' | 'ulti' | 'awaken' | 'gear';
type HeroesScreenMode = 'heroes' | 'summon';

/**
 * Hero Sanctuary screen ("HÉROS") — stands each HD pixel-art hero over the
 * mirrored dais of the Split-Sun Observatory, flanked by 4 interactive equipment slots,
 * with dedicated tabs for Basic Level Upgrade (OR), Ultimate Rank Upgrade (Éclats Astraux),
 * and Equipment Forge / Inventory.
 */
export class HeroesScreen implements ScreenController {
  private readonly navigate: (next: ScreenRoute) => void;
  private selectedId: HeroId;
  private activeTab: InspectorTab;
  private activeMode: HeroesScreenMode = 'heroes';
  private activeSlot: EquipmentSlot;
  private rarityFilter: EquipmentRarity | 'all' = 'all';
  private lastChest: ChestRevealState | null = null;
  private cutinTimer: number | null = null; // #074 live ulti test cut-in timer

  private rootEl: HTMLElement | null = null;
  private ambient: AmbientParticleLayer | null = null;
  private unsubStore: (() => void) | null = null;
  private flashTimer = 0;
  private previewTimer = 0;
  private previewing = false;

  private readonly onKeyDownBound: (ev: KeyboardEvent) => void;

  constructor(
    navigate: (next: ScreenRoute) => void,
    initialHeroId?: HeroId,
    initialTab?: InspectorTab,
    initialSlot?: EquipmentSlot,
  ) {
    this.navigate = navigate;
    this.selectedId = initialHeroId ?? 'sera';
    this.activeTab = initialTab ?? 'hero';
    this.activeSlot = initialSlot ?? 'weapon';

    this.onKeyDownBound = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        const cutin = this.rootEl?.querySelector<HTMLElement>('[data-role="ulti-cutin-overlay"]');
        if (cutin && !cutin.classList.contains('is-hidden')) {
          if (this.cutinTimer !== null) {
            window.clearTimeout(this.cutinTimer);
            this.cutinTimer = null;
          }
          cutin.classList.remove('is-live');
          cutin.classList.add('is-hidden');
          cutin.innerHTML = '';
          return;
        }
        const cmp = this.rootEl?.querySelector<HTMLElement>('[data-role="compare-overlay"]');
        if (cmp && !cmp.classList.contains('is-hidden')) {
          cmp.classList.add('is-hidden');
          cmp.innerHTML = '';
          sfx.playBack();
          return;
        }
        const sqc = this.rootEl?.querySelector<HTMLElement>('[data-role="squad-overlay"]');
        if (sqc && !sqc.classList.contains('is-hidden')) {
          sqc.classList.add('is-hidden');
          sqc.innerHTML = '';
          sfx.playBack();
          return;
        }
        const rst = this.rootEl?.querySelector<HTMLElement>('[data-role="reset-overlay"]');
        if (rst && !rst.classList.contains('is-hidden')) {
          rst.classList.add('is-hidden');
          rst.innerHTML = '';
          sfx.playBack();
          return;
        }
        for (const role of ['ranking-overlay', 'codex-overlay']) {
          const ov = this.rootEl?.querySelector<HTMLElement>(`[data-role="${role}"]`);
          if (ov && !ov.classList.contains('is-hidden')) {
            ov.classList.add('is-hidden');
            ov.innerHTML = '';
            sfx.playBack();
            return;
          }
        }
        if (this.activeMode === 'summon') {
          sfx.playBack();
          this.setScreenMode('heroes');
          return;
        }
        sfx.playBack();
        this.navigate({ name: 'hub' });
      } else if (
        this.activeMode === 'heroes' &&
        (ev.key === 'ArrowUp' || ev.key === 'ArrowLeft')
      ) {
        this.cycleHero(-1);
      } else if (
        this.activeMode === 'heroes' &&
        (ev.key === 'ArrowDown' || ev.key === 'ArrowRight')
      ) {
        this.cycleHero(1);
      }
    };
  }

  public mount(container: HTMLElement): void {
    const el = document.createElement('div');
    el.className = 'screen-shell heroes-screen';
    el.innerHTML = `
      <div class="heroes-sanctuary-bg" style="background-image:url('./assets/arenas/sanctuary-bg.png?v=px3')" aria-hidden="true"></div>
      <div class="heroes-aura-wash" aria-hidden="true"></div>
      <canvas class="screen-ambient-canvas" data-role="ambient" aria-hidden="true"></canvas>

      <header class="rpg-topbar">
        <button type="button" class="rpg-back-btn" data-role="back">
          <span class="rpg-back-arrow" aria-hidden="true">‹</span>
          <span>CITÉ</span>
        </button>

        <div class="rpg-topbar-title">
          <span class="rpg-title-rule"></span>
          <h1>HÉROS</h1>
          <span class="rpg-title-rule"></span>
        </div>

        <div class="rpg-topbar-right">
          <button type="button" class="rpg-pref-btn is-reward-btn" data-role="auto-equip-squad" title="Équiper automatiquement les meilleures pièces sur les 3 héros">⚡ OPTI ×3</button>
          <button type="button" class="rpg-pref-btn is-reward-btn" data-role="open-summon" title="Invoquer R / SR / SSR / UR · Pity 30 / 50">🌟 INVOCATION</button>
          <button type="button" class="rpg-pref-btn" data-role="open-ranking" title="Classement mondial de puissance · 5000 bots">🏆 MONDE</button>
          <button type="button" class="rpg-pref-btn" data-role="open-codex" title="Fiche complète de tout le jeu">📖 CODEX</button>
          <button type="button" class="rpg-pref-btn" data-role="open-squad" title="Composer l’escouade (1–3 héros + Familier)">⚔ ESCOUADE</button>
          <button type="button" class="rpg-pref-btn" data-role="compare-squad" title="Comparer les 3 héros côte à côte (puissance, Ultime, sets)">⚖ COMPARER</button>
          <button type="button" class="rpg-pref-btn" data-role="hub-cycle" title="Teinte Jour/Nuit réelle sur l’écran d’accueil">☀ AUTO</button>
          <button type="button" class="rpg-pref-btn" data-role="gfx" title="Qualité graphique (BAS / ÉLEVÉ / ULTRA)">ÉLEVÉ</button>
          <button type="button" class="rpg-pref-btn" data-role="crisp" title="Mode Pixel Crisp (NET / DOUX)">DOUX</button>
          <button type="button" class="rpg-pref-btn" data-role="mute" title="Activer / Couper le son">♪</button>
          <div class="rpg-power-pill" title="Puissance totale de l’équipe">
            <span class="rpg-pill-label">ÉQUIPE</span>
            <span class="rpg-pill-val" data-role="squad-power">0</span>
          </div>
          <div class="rpg-shard-pill" title="Éclats Astraux — améliorent les Ultimes">
            <span class="rpg-shard-gem" aria-hidden="true"></span>
            <span class="rpg-pill-val" data-role="shards">0</span>
          </div>
          <div class="rpg-gold-pill" title="Or disponible — niveaux & forge d’équipement">
            <span class="rpg-gold-gem" aria-hidden="true"></span>
            <span class="rpg-pill-val" data-role="gold">0</span>
          </div>
        </div>
      </header>

      <nav class="heroes-mode-tabs" role="tablist" aria-label="Sections Héros">
        <button type="button" class="heroes-mode-tab is-active" role="tab" aria-selected="true" data-mode-tab="heroes">
          🦸 HÉROS
        </button>
        <button type="button" class="heroes-mode-tab" role="tab" aria-selected="false" data-mode-tab="summon">
          🌟 INVOCATION
        </button>
      </nav>

      <main class="heroes-layout" data-role="heroes-main">
        <!-- Left Roster Rail -->
        <aside class="heroes-roster" aria-label="Escouade">
          <div class="heroes-roster-head">ESCOUADE ACTIVE · 3/3</div>
          <div class="heroes-roster-list" data-role="roster"></div>
        </aside>

        <!-- Center Artwork Showcase with 4 live Equipment Slots -->
        <section class="heroes-showcase" aria-live="polite">
          <div class="heroes-orbit-wrap" data-role="orbit"></div>

          <div class="stage-gear-col is-left" data-role="gear-col-left" aria-label="Équipements gauche"></div>

          <div class="heroes-portrait-stage" data-role="stage">
            <button type="button" class="hero-stage-familiar is-hidden" data-role="stage-familiar" title="Familier d’escouade actif — cliquer pour changer"></button>
            <div class="heroes-portrait-frame" data-role="portrait-btn" title="Cliquer pour animer l’attaque">
              <div class="hero-runic-pedestal" data-role="pedestal" aria-hidden="true"></div>
              <img class="hero-main-sprite" data-role="hero-img" alt="" draggable="false" />
              <img class="hero-mirror-sprite" data-role="hero-refl" alt="" aria-hidden="true" draggable="false" />
              <div class="heroes-lvlup-flash" data-role="flash" aria-hidden="true"></div>
            </div>
            <div class="heroes-nameplate">
              <div class="heroes-tag-row">
                <span class="hero-rarity-badge is-sr" data-role="hero-rarity-badge">SR</span>
                <span class="heroes-realm-tag" data-role="realm-tag"></span>
                <span class="hero-spec-badge is-hidden" data-role="hero-spec-badge"></span>
              </div>
              <h2 class="heroes-name" data-role="hero-name"></h2>
              <div class="heroes-awk-row" data-role="hero-awk-stars"></div>
              <p class="heroes-subtitle" data-role="hero-sub"></p>
              <div class="hero-lock-banner is-hidden" data-role="hero-lock-banner">🔒 HÉROS VERROUILLÉ — INVOQUE-LE DANS 🌟 INVOCATION</div>
              <div class="hero-preview-row">
                <button type="button" class="hero-preview-btn" data-role="preview-atk">▶ ATTAQUE</button>
                <button type="button" class="hero-preview-btn is-ulti" data-role="preview-ulti">✦ ULTIME</button>
                <button type="button" class="hero-preview-btn is-victory" data-role="preview-victory">★ VICTOIRE</button>
              </div>
            </div>
          </div>

          <div class="stage-gear-col is-right" data-role="gear-col-right" aria-label="Équipements droite"></div>
        </section>

        <!-- Right Sculpted Inspector Panel with 3 Tabs -->
        <section class="heroes-inspector rpg-panel">
          <div class="inspector-head">
            <div>
              <div class="inspector-lv-row">
                <span class="inspector-lv" data-role="hero-lv">NV. 1</span>
                <span class="inspector-hotkey" data-role="hero-slot">ULTI [1]</span>
                <span class="inspector-ulti-chip" data-role="hero-ulti-rank">R.1</span>
              </div>
              <div class="inspector-role" data-role="hero-role"></div>
            </div>
            <div class="inspector-power">
              <span class="inspector-power-lbl">PUISSANCE</span>
              <span class="inspector-power-num" data-role="hero-power">0</span>
            </div>
          </div>

          <nav class="inspector-tabs" role="tablist" aria-label="Améliorations">
            <button type="button" class="insp-tab" role="tab" data-tab="hero">
              <span>NIVEAU</span>
              <span class="insp-tab-dot is-gold is-hidden" data-role="dot-hero" title="Montée de niveau disponible"></span>
            </button>
            <button type="button" class="insp-tab" role="tab" data-tab="ulti">
              <span>ULTIME</span>
              <span class="insp-tab-dot is-shard is-hidden" data-role="dot-ulti" title="Amélioration disponible"></span>
            </button>
            <button type="button" class="insp-tab" role="tab" data-tab="awaken">
              <span>ÉVEIL</span>
              <span class="insp-tab-dot is-awk is-hidden" data-role="dot-awaken" title="Éveil ou transcendance disponible"></span>
            </button>
            <button type="button" class="insp-tab" role="tab" data-tab="gear">
              <span>ÉQUIP.</span>
              <span class="insp-tab-dot is-gear is-hidden" data-role="dot-gear" title="Meilleur équipement disponible"></span>
            </button>
          </nav>

          <!-- TAB 1: Basic Hero Level Upgrade + Passive (#089) + Advanced Stats (#098) + Reset (#097) -->
          <div class="insp-pane" data-pane="hero">
            <div class="inspector-stats" data-role="stats"></div>

            <div class="hero-adv-stats" data-role="adv-stats"></div>

            <div class="hero-passive-card" data-role="passive-card"></div>

            <div class="inspector-divider"></div>

            <div class="hero-gear-summary" data-role="gear-summary"></div>

            <p class="inspector-lore" data-role="hero-lore"></p>

            <div class="inspector-actions">
              <button type="button" class="rpg-cta-btn" data-role="upgrade-btn">
                <span class="rpg-cta-main" data-role="upgrade-label">PASSER NV. 2</span>
                <span class="rpg-cta-cost" data-role="upgrade-cost">40 OR</span>
              </button>
              <button type="button" class="rpg-multi-btn" data-role="upgrade5-btn" title="Monter de 5 niveaux d’un coup">
                <span class="rmb-top">+5 NV</span>
                <span class="rmb-cost" data-role="upgrade5-cost">0</span>
              </button>
            </div>
            <div class="insp-hero-foot-row">
              <button type="button" class="rpg-ghost-btn insp-reset-btn" data-role="reset-hero-btn" title="Récupère 100 % de l’Or et des Éclats investis sur ce héros">
                ↺ RÉINITIALISER
              </button>
              <button type="button" class="rpg-ghost-btn insp-campaign-btn" data-role="goto-campaign">
                CAMPAGNE ›
              </button>
            </div>
          </div>

          <!-- TAB 2: Ultimate Upgrade (Éclats Astraux) -->
          <div class="insp-pane is-hidden" data-pane="ulti">
            <div class="inspector-ulti">
              <div class="ulti-cutin-strip" data-role="ulti-preview-strip" title="Cliquer pour animer l’Ultime">
                <img data-role="ulti-cutin-img" alt="" draggable="false" />
                <div class="ulti-cutin-strip-veil"></div>
                <div class="ulti-head">
                  <span class="ulti-kicker" data-role="ulti-rank-kicker">✦ ULTIME · RANG 1/10</span>
                  <span class="ulti-tag" data-role="ulti-tag"></span>
                </div>
                <h3 class="ulti-name" data-role="ulti-name"></h3>
              </div>
              <p class="ulti-desc" data-role="ulti-desc"></p>
            </div>

            <div class="ulti-pips-row" data-role="ulti-pips" aria-label="Progression du rang d’Ultime"></div>

            <div class="ulti-scaling-box" data-role="ulti-scaling"></div>

            <div class="ulti-currency-note">
              <span class="rpg-shard-gem"></span>
              <span>Les <strong>Éclats Astraux</strong> s’obtiennent à chaque combat de Campagne (gros bonus sur les Élites & Boss).</span>
            </div>

            <button type="button" class="rpg-ghost-btn ulti-test-btn" data-role="test-ulti-btn">
              ▶ TESTER L’ULTIME (CUT-IN + VFX)
            </button>

            <button type="button" class="rpg-cta-btn is-shard-cta" data-role="upgrade-ulti-btn">
              <span class="rpg-cta-main" data-role="upgrade-ulti-label">ÉVEILLER RANG 2</span>
              <span class="rpg-cta-cost" data-role="upgrade-ulti-cost">10 ✦</span>
            </button>
          </div>

          <!-- TAB 3: Awakening 1..100 (#090), Rarity (#094), Spec LV.30 (#095), Skins (#093) -->
          <div class="insp-pane is-hidden" data-pane="awaken" data-role="awaken-pane"></div>

          <!-- TAB 4: 4 Equipment Slots + Forge + Inventory -->
          <div class="insp-pane is-hidden" data-pane="gear" data-role="gear-pane"></div>
        </section>
      </main>

      <!-- Dedicated Invocation tab (full page, not a modal) -->
      <section class="heroes-summon-tab is-hidden" data-role="summon-tab" aria-label="Invocation"></section>

      <!-- #091 + #099 Squad Composition & Familiar Modal -->
      <div class="sc-overlay is-hidden" data-role="squad-overlay"></div>

      <!-- #097 Hero 100% Refund Reset Modal -->
      <div class="sc-overlay is-hidden" data-role="reset-overlay"></div>

      <!-- #075 Squad Comparator Modal -->
      <div class="sc-overlay is-hidden" data-role="compare-overlay"></div>

      <!-- World Ranking & full Codex -->
      <div class="sc-overlay is-hidden" data-role="ranking-overlay"></div>
      <div class="sc-overlay is-hidden" data-role="codex-overlay"></div>

      <!-- #074 Live Ultimate Test Cut-In Overlay -->
      <div class="hero-ulti-cutin-overlay is-hidden" data-role="ulti-cutin-overlay" aria-live="assertive"></div>
    `;

    container.replaceChildren(el);
    this.rootEl = el;

    const ambCanvas = el.querySelector<HTMLCanvasElement>('[data-role="ambient"]');
    if (ambCanvas) {
      this.ambient = new AmbientParticleLayer(ambCanvas, 'sanctuary', HERO_MAP[this.selectedId].realm);
      this.ambient.start();
    }

    el.querySelector('[data-role="back"]')?.addEventListener('click', () => {
      sfx.playBack();
      this.navigate({ name: 'hub' });
    });

    el.querySelector('[data-role="goto-campaign"]')?.addEventListener('click', () => {
      sfx.playClick();
      this.navigate({ name: 'campaign' });
    });

    el.querySelector('[data-role="upgrade-btn"]')?.addEventListener('click', () => {
      this.handleUpgradeHero(1);
    });
    el.querySelector('[data-role="upgrade5-btn"]')?.addEventListener('click', () => {
      this.handleUpgradeHero(5);
    });
    el.querySelector('[data-role="upgrade-ulti-btn"]')?.addEventListener('click', () => {
      this.handleUpgradeUlti();
    });
    el.querySelector('[data-role="test-ulti-btn"]')?.addEventListener('click', () => {
      this.launchLiveUltiTest();
    });
    el.querySelector('[data-role="auto-equip-squad"]')?.addEventListener('click', () => {
      const res = playerStore.autoEquipSquad();
      const delta = res.powerAfter - res.powerBefore;
      if (res.changed > 0) {
        sfx.playChestClaim();
        this.triggerFlash();
        this.showHeroToast(
          delta > 0
            ? `⚡ ${res.changed} pièce${res.changed > 1 ? 's' : ''} équipée${res.changed > 1 ? 's' : ''} · +${delta.toLocaleString('fr-FR')} PUISS.`
            : `⚡ Escouade optimisée (${res.changed} échange${res.changed > 1 ? 's' : ''})`,
        );
      } else {
        sfx.playClick();
        this.showHeroToast('✓ Tous les héros portent déjà leur meilleur équipement');
      }
    });
    el.querySelector('[data-role="mute"]')?.addEventListener('click', () => {
      playerStore.toggleMuted();
      sfx.syncAmbienceMute();
      sfx.playClick();
    });
    el.querySelector('[data-role="open-squad"]')?.addEventListener('click', () => {
      this.openSquadComposeModal();
    });
    el.querySelector('[data-role="stage-familiar"]')?.addEventListener('click', () => {
      this.openSquadComposeModal();
    });
    el.querySelector('[data-role="reset-hero-btn"]')?.addEventListener('click', () => {
      this.openHeroResetModal();
    });
    el.querySelector('[data-role="compare-squad"]')?.addEventListener('click', () => {
      this.openSquadCompareModal();
    });
    el.querySelectorAll<HTMLButtonElement>('[data-mode-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.modeTab === 'summon' ? 'summon' : 'heroes';
        if (mode === this.activeMode) return;
        sfx.playClick();
        this.setScreenMode(mode);
      });
    });
    el.querySelector('[data-role="open-summon"]')?.addEventListener('click', () => {
      if (this.activeMode !== 'summon') sfx.playClick();
      this.setScreenMode('summon');
    });
    el.querySelector('[data-role="open-ranking"]')?.addEventListener('click', () => {
      this.openRankingModal();
    });
    el.querySelector('[data-role="open-codex"]')?.addEventListener('click', () => {
      this.openCodexModal();
    });
    el.querySelector('[data-role="hub-cycle"]')?.addEventListener('click', () => {
      playerStore.toggleHubRealTimeTint();
      sfx.playClick();
    });

    el.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.tab as InspectorTab;
        if (next === this.activeTab) return;
        this.activeTab = next;
        sfx.playClick();
        this.syncView();
      });
    });

    // Delegated click handler for stage gear slots & inspector gear actions
    el.addEventListener('click', (ev) => {
      const target = ev.target as HTMLElement | null;
      if (!target) return;

      // Locked heroes are inspectable but cannot be upgraded or equipped.
      if (
        !playerStore.isHeroUnlocked(this.selectedId) &&
        target.closest(
          '[data-awaken-step], [data-promote-rarity], [data-pick-spec], [data-equip-skin], [data-equip-uid], [data-forge-uid], [data-sell-uid], [data-sell-low], [data-auto-equip]',
        )
      ) {
        this.showHeroToast('🔒 Héros verrouillé — invoque-le dans 🌟 INVOCATION !');
        return;
      }

      const slotBtn = target.closest<HTMLElement>('[data-gear-slot]');
      if (slotBtn) {
        const slot = slotBtn.dataset.gearSlot as EquipmentSlot;
        this.activeSlot = slot;
        this.activeTab = 'gear';
        sfx.playClick();
        this.syncView();
        return;
      }

      // #090 Massive 100-rank Awakening (+1 / +5)
      const awkBtn = target.closest<HTMLButtonElement>('[data-awaken-step]');
      if (awkBtn && !awkBtn.disabled) {
        const steps = Math.max(1, Number(awkBtn.dataset.awakenStep) || 1);
        const res = playerStore.awakenHero(this.selectedId, steps);
        if (res.ok) {
          sfx.playLevelUp(HERO_MAP[this.selectedId].realm);
          this.triggerFlash();
        } else {
          sfx.playLocked();
        }
        return;
      }

      // #094 Starter rarity promotion (SR → SSR → MYTHIQUE)
      const promoBtn = target.closest<HTMLButtonElement>('[data-promote-rarity]');
      if (promoBtn && !promoBtn.disabled) {
        const res = playerStore.promoteHeroRarity(this.selectedId);
        if (res.ok) {
          sfx.playOverchargeEx();
          this.triggerFlash();
        } else {
          sfx.playLocked();
        }
        return;
      }

      // #095 Specialization branch choice (LV. 30)
      const specBtn = target.closest<HTMLButtonElement>('[data-pick-spec]');
      if (specBtn && !specBtn.disabled) {
        const specId = specBtn.dataset.pickSpec as import('../../core/types').HeroSpecId;
        if (playerStore.setHeroSpec(this.selectedId, specId)) {
          sfx.playEquip();
          this.triggerFlash();
        }
        return;
      }

      // #093 Alternate pixel-art Skins (equip / buy)
      const eqSkin = target.closest<HTMLButtonElement>('[data-equip-skin]');
      if (eqSkin) {
        const skId = eqSkin.dataset.equipSkin as import('../../core/types').ActiveSkinId;
        if (playerStore.equipSkin(this.selectedId, skId)) {
          sfx.playEquip();
          this.triggerFlash();
        }
        return;
      }
      const buySkin = target.closest<HTMLButtonElement>('[data-buy-skin]');
      if (buySkin && !buySkin.disabled) {
        const skId = buySkin.dataset.buySkin as import('../../core/types').ActiveSkinId;
        if (playerStore.unlockSkinWithGold(this.selectedId, skId)) {
          playerStore.equipSkin(this.selectedId, skId);
          sfx.playLevelUp(HERO_MAP[this.selectedId].realm);
          this.triggerFlash();
        }
        return;
      }

      const forgeBtn = target.closest<HTMLButtonElement>('[data-forge-uid]');
      if (forgeBtn && !forgeBtn.disabled) {
        const uid = forgeBtn.dataset.forgeUid;
        if (uid) {
          const res = playerStore.upgradeEquipment(uid);
          if (res.ok) {
            sfx.playForge();
            this.triggerFlash();
          }
        }
        return;
      }

      const equipBtn = target.closest<HTMLButtonElement>('[data-equip-uid]');
      if (equipBtn) {
        const uid = equipBtn.dataset.equipUid;
        const jumpSlot = equipBtn.dataset.jumpSlot as EquipmentSlot | undefined;
        if (jumpSlot) this.activeSlot = jumpSlot;
        if (uid && playerStore.equipItem(this.selectedId, uid)) {
          sfx.playEquip();
          this.triggerFlash();
        }
        return;
      }

      const autoBtn = target.closest<HTMLButtonElement>('[data-auto-equip]');
      if (autoBtn && !autoBtn.disabled) {
        if (playerStore.autoEquipHero(this.selectedId) > 0) {
          sfx.playEquip();
          this.triggerFlash();
        }
        return;
      }

      const chestBtn = target.closest<HTMLButtonElement>('[data-open-chest]');
      if (chestBtn && !chestBtn.disabled) {
        const kind = chestBtn.dataset.openChest as ChestKind;
        const res = playerStore.openGearChest(kind);
        if (res.ok && res.item && res.def) {
          this.lastChest = { uid: res.item.uid, def: res.def };
          this.activeSlot = res.def.slot;
          this.rarityFilter = 'all';
          if (res.def.rarity === 'mythic' || res.def.rarity === 'legendary') {
            sfx.playUltiUpgrade();
          } else {
            sfx.playForge();
          }
          this.triggerFlash();
          this.syncView();
        }
        return;
      }

      const filterBtn = target.closest<HTMLButtonElement>('[data-rar-filter]');
      if (filterBtn) {
        this.rarityFilter = (filterBtn.dataset.rarFilter as EquipmentRarity | 'all') ?? 'all';
        sfx.playClick();
        this.syncView();
        return;
      }

      const sellBtn = target.closest<HTMLButtonElement>('[data-sell-uid]');
      if (sellBtn) {
        const uid = sellBtn.dataset.sellUid;
        if (uid) {
          if (this.lastChest?.uid === uid) this.lastChest = null;
          const res = playerStore.sellEquipment(uid);
          if (res.ok) sfx.playClick();
        }
        return;
      }

      const sellLowBtn = target.closest<HTMLButtonElement>('[data-sell-low]');
      if (sellLowBtn) {
        const res = playerStore.sellUnusedLowRarity();
        if (res.count > 0) {
          if (this.lastChest && !playerStore.getItemByUid(this.lastChest.uid)) {
            this.lastChest = null;
          }
          sfx.playClick();
        }
      }
    });

    el.querySelector('[data-role="gfx"]')?.addEventListener('click', () => {
      playerStore.cycleGraphicsQuality();
      sfx.playClick();
    });
    el.querySelector('[data-role="crisp"]')?.addEventListener('click', () => {
      playerStore.togglePixelCrisp();
      sfx.playClick();
    });
    el.querySelector('[data-role="preview-atk"]')?.addEventListener('click', () => {
      this.playPosePreview('attack');
    });
    el.querySelector('[data-role="preview-ulti"]')?.addEventListener('click', () => {
      this.playPosePreview('ulti');
    });
    el.querySelector('[data-role="preview-victory"]')?.addEventListener('click', () => {
      this.playPosePreview('victory');
    });
    el.querySelector('[data-role="ulti-preview-strip"]')?.addEventListener('click', () => {
      this.playPosePreview('ulti');
    });
    el.querySelector('[data-role="portrait-btn"]')?.addEventListener('click', () => {
      this.playPosePreview('attack');
    });

    // Preload attack, ulti, victory, ko & cut-in pixel-art sprites for instant crisp swaps
    for (const h of HEROES) {
      new Image().src = h.attackImage;
      new Image().src = h.cutInImage;
      if (h.victoryImage) new Image().src = h.victoryImage;
      if (h.koImage) new Image().src = h.koImage;
      if (h.ultiImage) new Image().src = h.ultiImage;
    }

    this.buildRoster(el);
    this.unsubStore = playerStore.subscribe(() => this.syncView());
    window.addEventListener('keydown', this.onKeyDownBound);
  }

  public destroy(): void {
    window.clearTimeout(this.flashTimer);
    window.clearTimeout(this.previewTimer);
    if (this.cutinTimer !== null) {
      window.clearTimeout(this.cutinTimer);
      this.cutinTimer = null;
    }
    this.ambient?.destroy();
    this.unsubStore?.();
    window.removeEventListener('keydown', this.onKeyDownBound);
  }

  /** #074 Launches a live Ultimate cut-in banner + Ulti sprite/VFX preview from HÉROS → ULTIME. */
  private launchLiveUltiTest(): void {
    const el = this.rootEl;
    if (!el) return;
    const overlay = el.querySelector<HTMLElement>('[data-role="ulti-cutin-overlay"]');
    if (!overlay) return;

    const hero = HERO_MAP[this.selectedId];
    const ultiRank = playerStore.getHeroUltiLevel(hero.id);

    sfx.playOverchargeEx();
    this.triggerFlash();
    this.playPosePreview('ulti');

    overlay.innerHTML = `
      <div class="huc-flash" aria-hidden="true"></div>
      <div class="huc-band realm-${hero.realm}" style="--h-accent:${hero.accent}">
        <img class="huc-art" src="${hero.cutInImage}" alt="${hero.name}" draggable="false" />
        <div class="huc-speedlines" aria-hidden="true"></div>
        <div class="huc-text">
          <span class="huc-kicker">✦ APERÇU ULTIME · RANG ${ultiRank}</span>
          <h2 class="huc-name">${hero.ultiName}</h2>
          <p class="huc-sub">${hero.name} — ${hero.title}</p>
        </div>
        <div class="huc-sprite-stage" aria-hidden="true">
          <img class="huc-sprite" src="${hero.ultiImage ?? hero.attackImage}" alt="" draggable="false" />
        </div>
        <button type="button" class="huc-skip" data-huc-close>FERMER ✕</button>
      </div>
    `;
    overlay.classList.remove('is-hidden', 'is-exiting');
    void overlay.offsetWidth;
    overlay.classList.add('is-live');

    const close = () => {
      if (this.cutinTimer !== null) {
        window.clearTimeout(this.cutinTimer);
        this.cutinTimer = null;
      }
      overlay.classList.remove('is-live');
      overlay.classList.add('is-hidden');
      overlay.innerHTML = '';
    };

    overlay.onclick = (ev) => {
      const t = ev.target as HTMLElement | null;
      if (t?.closest('[data-huc-close]') || t === overlay) close();
    };

    if (this.cutinTimer !== null) window.clearTimeout(this.cutinTimer);
    this.cutinTimer = window.setTimeout(close, 1650);
  }

  /** #075 Opens the side-by-side 3-hero Squad Comparison modal. */
  private openSquadCompareModal(): void {
    const el = this.rootEl;
    if (!el) return;
    const overlay = el.querySelector<HTMLElement>('[data-role="compare-overlay"]');
    if (!overlay) return;

    sfx.playClick();
    overlay.innerHTML = renderSquadCompareModalHtml(this.selectedId);
    overlay.classList.remove('is-hidden');

    const close = () => {
      overlay.classList.add('is-hidden');
      overlay.innerHTML = '';
    };

    overlay.onclick = (ev) => {
      const t = ev.target as HTMLElement | null;
      if (!t) return;
      if (t === overlay || t.closest('[data-sc-close]')) {
        sfx.playBack();
        close();
        return;
      }
      const pick = t.closest<HTMLButtonElement>('[data-sc-select]');
      if (pick) {
        const hid = pick.dataset.scSelect as HeroId;
        close();
        this.selectHero(hid);
      }
    };
  }

  /** Switches between the hero sanctuary and the dedicated Invocation tab. */
  private setScreenMode(mode: HeroesScreenMode, result?: SummonMultiResult): void {
    const el = this.rootEl;
    if (!el) return;
    this.activeMode = mode;

    const main = el.querySelector<HTMLElement>('[data-role="heroes-main"]');
    const summonTab = el.querySelector<HTMLElement>('[data-role="summon-tab"]');
    main?.classList.toggle('is-hidden', mode === 'summon');
    summonTab?.classList.toggle('is-hidden', mode !== 'summon');

    el.querySelectorAll<HTMLButtonElement>('[data-mode-tab]').forEach((btn) => {
      const active = btn.dataset.modeTab === mode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    const title = el.querySelector<HTMLElement>('.rpg-topbar-title h1');
    if (title) title.textContent = mode === 'summon' ? 'INVOCATION' : 'HÉROS';

    if (mode === 'summon') this.renderSummonTab(result);
  }

  /** Dedicated Invocation tab: rates, pity, wallet, summon buttons and inline results. */
  private renderSummonTab(result?: SummonMultiResult): void {
    const el = this.rootEl;
    if (!el) return;
    const host = el.querySelector<HTMLElement>('[data-role="summon-tab"]');
    if (!host) return;
    const save = playerStore.snapshot;
    host.innerHTML = renderSummonModalHtml(
      {
        shards: save.astralShards,
        pity: save.summonPity,
        pityUr: save.summonPityUr,
        totalSummons: save.totalSummons,
        unlockedHeroes: playerStore.getUnlockedHeroes(),
      },
      true,
    );
    if (result) {
      const resultEl = host.querySelector<HTMLElement>('[data-sum-result]');
      if (resultEl) resultEl.innerHTML = renderSummonResultsHtml(result);
    }

    host.onclick = (ev) => {
      const t = ev.target as HTMLElement | null;
      if (!t) return;
      const btn = t.closest<HTMLButtonElement>('[data-summon]');
      if (!btn || btn.disabled) return;
      this.performSummon(btn.dataset.summon === '10' ? 10 : 1);
    };
  }

  private performSummon(count: 1 | 10): void {
    const res = playerStore.summonHeroes(count);
    if (!res.ok) {
      this.showHeroToast('✦ Pas assez d’Éclats Astraux — gagne-en en Campagne !');
      sfx.playBack();
      return;
    }
    sfx.playChestClaim();
    this.syncView();
    this.renderSummonTab(res.result);
    if (res.result.newHeroes.length > 0) {
      const names = res.result.newHeroes.map((id) => HERO_MAP[id].name).join(' & ');
      this.showHeroToast(`🌟 NOUVEAU HÉROS : ${names} ! Ouvre 🦸 HÉROS puis ⚔ ESCOUADE pour le déployer.`);
    }
  }

  /** World power leaderboard against 5000 deterministic bots. */
  private openRankingModal(): void {
    const el = this.rootEl;
    if (!el) return;
    const overlay = el.querySelector<HTMLElement>('[data-role="ranking-overlay"]');
    if (!overlay) return;
    sfx.playClick();
    const render = () => {
      const name = playerStore.getPlayerName();
      const view = buildRankingView(name, playerStore.getSquadPower());
      overlay.innerHTML = renderWorldRankingModalHtml(view);
      overlay.classList.remove('is-hidden');
    };
    render();
    overlay.onclick = (ev) => {
      const t = ev.target as HTMLElement | null;
      if (!t) return;
      if (t === overlay || t.closest('[data-wr-close]')) {
        sfx.playBack();
        overlay.classList.add('is-hidden');
        overlay.innerHTML = '';
        return;
      }
      if (t.closest('[data-wr-rename]')) {
        const current = playerStore.getPlayerName();
        const next = window.prompt('Ton nom de Commandant :', current);
        if (next !== null) {
          playerStore.setPlayerName(next);
          render();
        }
      }
    };
  }

  /** Full in-game codex / fiche of every hero, gear, chapter and system. */
  private openCodexModal(): void {
    const el = this.rootEl;
    if (!el) return;
    const overlay = el.querySelector<HTMLElement>('[data-role="codex-overlay"]');
    if (!overlay) return;
    sfx.playClick();
    overlay.innerHTML = renderCodexModalHtml();
    overlay.classList.remove('is-hidden');
    overlay.onclick = (ev) => {
      const t = ev.target as HTMLElement | null;
      if (!t) return;
      if (t === overlay || t.closest('[data-cx-close]')) {
        sfx.playBack();
        overlay.classList.add('is-hidden');
        overlay.innerHTML = '';
        return;
      }
      const anchor = t.closest<HTMLAnchorElement>('a[href^="#cx-"]');
      if (anchor) {
        ev.preventDefault();
        const id = anchor.getAttribute('href')?.slice(1);
        const target = id ? overlay.querySelector(`#${id}`) : null;
        target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };
  }

  /** #091 + #099 Opens Squad Composition & Familiar selection modal. */
  private openSquadComposeModal(): void {
    const overlay = this.rootEl?.querySelector<HTMLElement>('[data-role="squad-overlay"]');
    if (!overlay) return;
    sfx.playClick();
    const state = { pickedSlotIdx: null as number | null };
    const close = () => {
      overlay.classList.add('is-hidden');
      overlay.innerHTML = '';
    };
    const render = () => {
      overlay.innerHTML = renderSquadComposeModalHtml({
        pickedSlotIdx: state.pickedSlotIdx,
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
    );
  }

  /** #097 Opens 100% Gold & Astral Shards refund confirmation modal for "RÉINITIALISER HÉROS". */
  private openHeroResetModal(): void {
    const overlay = this.rootEl?.querySelector<HTMLElement>('[data-role="reset-overlay"]');
    if (!overlay) return;
    const heroId = this.selectedId;
    sfx.playClick();
    overlay.innerHTML = renderHeroResetModalHtml(heroId);
    overlay.classList.remove('is-hidden');

    const close = () => {
      overlay.classList.add('is-hidden');
      overlay.innerHTML = '';
    };

    overlay.onclick = (ev) => {
      const t = ev.target as HTMLElement | null;
      if (!t) return;
      if (t === overlay || t.closest('[data-hr-cancel]')) {
        sfx.playBack();
        close();
        return;
      }
      const confirm = t.closest<HTMLButtonElement>('[data-hr-confirm]');
      if (confirm && !confirm.disabled) {
        const res = playerStore.resetHero(heroId);
        if (res.ok) {
          sfx.playLevelUp(HERO_MAP[heroId].realm);
          this.triggerFlash();
        }
        close();
      }
    };
  }

  private showHeroToast(msg: string): void {
    const root = this.rootEl;
    if (!root) return;
    let toast = root.querySelector<HTMLElement>('[data-role="hero-toast"]');
    if (!toast) {
      toast = document.createElement('div');
      toast.className = 'camp-toast';
      toast.dataset.role = 'hero-toast';
      toast.setAttribute('role', 'status');
      root.appendChild(toast);
    }
    toast.textContent = msg;
    toast.classList.remove('is-hidden');
    window.clearTimeout((toast as unknown as { _tid?: number })._tid);
    (toast as unknown as { _tid?: number })._tid = window.setTimeout(() => {
      toast?.classList.add('is-hidden');
    }, 2800);
  }

  private triggerFlash(): void {
    const flash = this.rootEl?.querySelector<HTMLElement>('[data-role="flash"]');
    if (!flash) return;
    flash.classList.remove('is-burst');
    void flash.offsetWidth;
    flash.classList.add('is-burst');
    window.clearTimeout(this.flashTimer);
    this.flashTimer = window.setTimeout(() => flash.classList.remove('is-burst'), 700);
  }

  private playPosePreview(mode: 'attack' | 'ulti' | 'victory'): void {
    if (this.previewing || !this.rootEl) return;
    const hero = HERO_MAP[this.selectedId];
    const img = this.rootEl.querySelector<HTMLImageElement>('[data-role="hero-img"]');
    const refl = this.rootEl.querySelector<HTMLImageElement>('[data-role="hero-refl"]');
    if (!img) return;
    this.previewing = true;

    const targetSrc =
      mode === 'ulti' && hero.ultiImage
        ? hero.ultiImage
        : mode === 'victory' && hero.victoryImage
          ? hero.victoryImage
          : hero.attackImage;
    const cls = mode === 'ulti' || mode === 'victory' ? 'is-ulting' : 'is-attacking';
    img.src = targetSrc;
    if (refl) refl.src = targetSrc;
    img.classList.remove('is-attacking', 'is-ulting');
    void img.offsetWidth;
    img.classList.add(cls);

    if (mode === 'victory') {
      this.triggerFlash();
      sfx.playVictory();
    } else if (mode === 'ulti') {
      this.triggerFlash();
      if (hero.id === 'sera') sfx.playUltiShield();
      else if (hero.id === 'velian') sfx.playUltiRiftSlash(0);
      else sfx.playUltiHeal();
    } else if (hero.isMelee) {
      sfx.playSlash();
    } else {
      sfx.playMagic();
    }

    window.clearTimeout(this.previewTimer);
    this.previewTimer = window.setTimeout(() => {
      this.previewing = false;
      if (!this.rootEl) return;
      const cur = HERO_MAP[this.selectedId];
      const curSrc = playerStore.getHeroDisplayImage(cur.id);
      const curFilter = playerStore.getHeroDisplayFilter(cur.id);
      const curImg = this.rootEl.querySelector<HTMLImageElement>('[data-role="hero-img"]');
      const curRefl = this.rootEl.querySelector<HTMLImageElement>('[data-role="hero-refl"]');
      if (curImg) {
        curImg.classList.remove('is-attacking', 'is-ulting');
        curImg.src = curSrc;
        curImg.style.filter = curFilter;
      }
      if (curRefl) {
        curRefl.src = curSrc;
        curRefl.style.filter = curFilter;
      }
    }, mode === 'ulti' ? 920 : 540);
  }

  private cycleHero(dir: -1 | 1): void {
    const idx = HEROES.findIndex((h) => h.id === this.selectedId);
    const nextIdx = (idx + dir + HEROES.length) % HEROES.length;
    this.selectHero(HEROES[nextIdx].id);
  }

  private selectHero(id: HeroId): void {
    if (this.selectedId === id) return;
    window.clearTimeout(this.previewTimer);
    this.previewing = false;
    this.selectedId = id;
    sfx.playHover(HERO_MAP[id].realm);
    this.syncView(true);
  }

  private handleUpgradeHero(count: 1 | 5): void {
    if (!playerStore.isHeroUnlocked(this.selectedId)) {
      this.showHeroToast('🔒 Héros verrouillé — invoque-le d’abord !');
      return;
    }
    const hero = HERO_MAP[this.selectedId];
    const res = playerStore.upgradeHero(this.selectedId, count);
    if (!res.ok) return;
    sfx.playLevelUp(hero.realm);
    this.triggerFlash();
  }

  private handleUpgradeUlti(): void {
    if (!playerStore.isHeroUnlocked(this.selectedId)) {
      this.showHeroToast('🔒 Héros verrouillé — invoque-le d’abord !');
      return;
    }
    const res = playerStore.upgradeHeroUlti(this.selectedId);
    if (!res.ok) return;
    sfx.playUltiUpgrade();
    this.playPosePreview('ulti');
  }

  private buildRoster(el: HTMLElement): void {
    const list = el.querySelector<HTMLElement>('[data-role="roster"]');
    if (!list) return;
    list.innerHTML = '';

    for (const hero of HEROES) {
      const locked = !playerStore.isHeroUnlocked(hero.id);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `roster-card realm-${hero.realm}${locked ? ' is-locked' : ''}`;
      card.dataset.heroId = hero.id;
      card.style.setProperty('--h-accent', hero.accent);
      card.innerHTML = `
        <div class="roster-thumb" data-rthumb="${hero.id}">
          <img src="${hero.image}" alt="${hero.name}" data-rimg="${hero.id}" style="object-position:${hero.objectPosition}" draggable="false" />
          <span class="roster-key">${hero.hotkey}</span>
          <span class="hero-rarity-badge is-xxs" data-rrar="${hero.id}">SR</span>
          <span class="roster-notif is-hidden" data-notif="${hero.id}"></span>
          <span class="roster-lock${locked ? '' : ' is-hidden'}" data-rlock="${hero.id}">🔒</span>
        </div>
        <div class="roster-meta">
          <div class="roster-name-row">
            <span class="roster-name">${hero.name}</span>
            <span class="roster-bench-tag is-hidden" data-rbench="${hero.id}">REPOS</span>
          </div>
          <div class="roster-awk" data-rawk="${hero.id}"></div>
          <div class="roster-lv" data-lv="${hero.id}">${locked ? '🔒 À INVOQUER' : 'NV. 1 · U.1'}</div>
        </div>
      `;
      card.addEventListener('click', () => {
        this.selectHero(hero.id);
        if (!playerStore.isHeroUnlocked(hero.id)) {
          this.showHeroToast(`🔒 ${hero.name} est verrouillé — invoque-le dans 🌟 INVOCATION !`);
        }
      });
      list.appendChild(card);
    }
  }

  private syncView(animatePortrait = false): void {
    const el = this.rootEl;
    if (!el) return;

    const save = playerStore.snapshot;
    const hero = HERO_MAP[this.selectedId];
    const stats = playerStore.getHeroStats(this.selectedId);
    const ulti = computeUltiMetrics(hero.id, stats.ultiLevel);

    this.ambient?.setRealm(hero.realm);

    el.dataset.realm = hero.realm;
    el.style.setProperty('--screen-accent', hero.accent);
    el.style.setProperty('--screen-accent-soft', hero.accentSoft);

    setText(el, 'gold', save.gold.toLocaleString('fr-FR'));
    setText(el, 'shards', save.astralShards.toLocaleString('fr-FR'));
    setText(el, 'squad-power', playerStore.getSquadPower().toLocaleString('fr-FR'));

    const selectedLocked = !playerStore.isHeroUnlocked(this.selectedId);
    el.classList.toggle('is-hero-locked', selectedLocked);
    const lockBanner = el.querySelector<HTMLElement>('[data-role="hero-lock-banner"]');
    if (lockBanner) lockBanner.classList.toggle('is-hidden', !selectedLocked);
    el.querySelectorAll<HTMLButtonElement>(
      '[data-role="upgrade-btn"], [data-role="upgrade5-btn"], [data-role="upgrade-ulti-btn"], [data-role="test-ulti-btn"], [data-role="reset-hero-btn"]',
    ).forEach((btn) => {
      btn.disabled = selectedLocked;
    });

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
    const anyBetterGearSquad =
      playerStore.heroHasAnyBetterGear('sera') ||
      playerStore.heroHasAnyBetterGear('velian') ||
      playerStore.heroHasAnyBetterGear('elya');
    el.querySelector('[data-role="auto-equip-squad"]')?.classList.toggle(
      'is-pulse',
      anyBetterGearSquad,
    );
    const curStatsForDot = playerStore.getHeroStats(this.selectedId);
    el.querySelector('[data-role="dot-hero"]')?.classList.toggle(
      'is-hidden',
      save.gold < curStatsForDot.upgradeCost,
    );

    const activeSquadSet = new Set(playerStore.getActiveSquad());
    const rosterHead = el.querySelector('.heroes-roster-head');
    if (rosterHead) rosterHead.textContent = `ESCOUADE ACTIVE · ${activeSquadSet.size}/3`;

    // Roster cards (#090 awakening border/stars, #093 skin thumb, #094 rarity badge, #091 active/bench)
    el.querySelectorAll<HTMLButtonElement>('.roster-card').forEach((card) => {
      const id = card.dataset.heroId as HeroId;
      const rRarity = playerStore.getHeroRarity(id);
      const rAwk = playerStore.getHeroAwakening(id);
      const rAwkInfo = describeAwakening(rAwk);
      const deployed = activeSquadSet.has(id);
      const locked = !playerStore.isHeroUnlocked(id);

      card.classList.toggle('is-active', id === this.selectedId);
      card.classList.toggle('is-benched', !deployed);
      card.classList.toggle('is-locked', locked);
      const rLock = card.querySelector<HTMLElement>(`[data-rlock="${id}"]`);
      if (rLock) rLock.classList.toggle('is-hidden', !locked);

      const thumb = card.querySelector<HTMLElement>(`[data-rthumb="${id}"]`);
      if (thumb) {
        thumb.style.setProperty('--awk-border', rAwk > 0 ? rAwkInfo.color : 'rgba(255,255,255,0.18)');
        thumb.style.setProperty('--awk-glow', rAwkInfo.glow);
        thumb.classList.toggle('has-awk-border', rAwk > 0);
        thumb.classList.toggle('is-awk-prism', rAwkInfo.prismatic);
      }

      const rImg = card.querySelector<HTMLImageElement>(`[data-rimg="${id}"]`);
      if (rImg) {
        const want = playerStore.getHeroDisplayImage(id);
        if (rImg.getAttribute('src') !== want) rImg.src = want;
        rImg.style.filter = playerStore.getHeroDisplayFilter(id);
      }

      const rRar = card.querySelector<HTMLElement>(`[data-rrar="${id}"]`);
      if (rRar) {
        rRar.className = `hero-rarity-badge is-${rRarity} is-xxs`;
        rRar.textContent = HERO_RARITY_META[rRarity].short;
      }

      const rBench = card.querySelector<HTMLElement>(`[data-rbench="${id}"]`);
      if (rBench) rBench.classList.toggle('is-hidden', deployed);

      const rAwkNode = card.querySelector<HTMLElement>(`[data-rawk="${id}"]`);
      if (rAwkNode) rAwkNode.innerHTML = renderAwakeningStarsHtml(rAwk, true);

      const lvNode = card.querySelector(`[data-lv="${id}"]`);
      if (lvNode) {
        lvNode.textContent = `NV. ${playerStore.getHeroLevel(id)} · U.${playerStore.getHeroUltiLevel(id)}`;
      }
      const notif = card.querySelector(`[data-notif="${id}"]`);
      if (notif) {
        const show =
          playerStore.heroHasAnyBetterGear(id) ||
          playerStore.canUpgradeHeroUlti(id) ||
          playerStore.canAwakenHero(id) ||
          playerStore.canPromoteHeroRarity(id);
        notif.classList.toggle('is-hidden', !show);
      }
    });

    // #099 Floating equipped Familiar spirit inside the Sanctuary showcase
    const famBtn = el.querySelector<HTMLElement>('[data-role="stage-familiar"]');
    const famId = playerStore.getActiveFamiliar();
    if (famBtn) {
      if (famId) {
        const fam = FAMILIAR_MAP[famId];
        famBtn.classList.remove('is-hidden');
        famBtn.style.setProperty('--f-col', fam.accent);
        famBtn.style.setProperty('--f-glow', fam.glow);
        if (famBtn.dataset.famId !== fam.id) {
          famBtn.dataset.famId = fam.id;
          famBtn.innerHTML = `<img src="${fam.image}" alt="${fam.name}" draggable="false" /><span>${fam.name}</span>`;
        }
      } else {
        famBtn.classList.add('is-hidden');
        famBtn.dataset.famId = '';
      }
    }

    // Orbit ring
    const orbitWrap = el.querySelector<HTMLElement>('[data-role="orbit"]');
    if (orbitWrap && orbitWrap.dataset.realm !== hero.realm) {
      orbitWrap.dataset.realm = hero.realm;
      orbitWrap.innerHTML = hero.realm === 'light' ? buildLightOrbitSvg() : buildDarkOrbitSvg();
    }

    // #073 Pixel-art runic pedestal under the hero, motif tailored to hero's realm
    const pedWrap = el.querySelector<HTMLElement>('[data-role="pedestal"]');
    if (pedWrap && pedWrap.dataset.realm !== hero.realm) {
      pedWrap.dataset.realm = hero.realm;
      pedWrap.innerHTML = buildHeroPedestalSvg(hero.realm);
    }

    // 4 flanking equipment slots on center stage
    const stageSlots = renderStageGearSlots(
      this.selectedId,
      this.activeSlot,
      this.activeTab === 'gear',
    );
    const colL = el.querySelector<HTMLElement>('[data-role="gear-col-left"]');
    const colR = el.querySelector<HTMLElement>('[data-role="gear-col-right"]');
    if (colL) colL.innerHTML = stageSlots.leftHtml;
    if (colR) colR.innerHTML = stageSlots.rightHtml;

    // Standing sprite + mirror reflection (#093 equipped alternate skin + #090 awakening halo)
    const dispSrc = playerStore.getHeroDisplayImage(hero.id);
    const dispFilter = playerStore.getHeroDisplayFilter(hero.id);
    const img = el.querySelector<HTMLImageElement>('[data-role="hero-img"]');
    const refl = el.querySelector<HTMLImageElement>('[data-role="hero-refl"]');
    if (img && !this.previewing) {
      img.classList.remove('is-attacking', 'is-ulting');
      if (img.getAttribute('src') !== dispSrc) {
        img.src = dispSrc;
        img.alt = `${hero.name} — ${hero.title}`;
      }
      img.style.filter = dispFilter;
      if (refl && refl.getAttribute('src') !== dispSrc) {
        refl.src = dispSrc;
      }
      if (refl) refl.style.filter = dispFilter;
      if (animatePortrait) {
        const stage = el.querySelector<HTMLElement>('[data-role="stage"]');
        if (stage) {
          stage.classList.remove('is-switching');
          void stage.offsetWidth;
          stage.classList.add('is-switching');
        }
      }
    }

    // #094 Rarity badge, #090 Awakening stars & #095 Spec tag on center nameplate
    const rarBadge = el.querySelector<HTMLElement>('[data-role="hero-rarity-badge"]');
    if (rarBadge) {
      rarBadge.className = `hero-rarity-badge is-${stats.rarity}`;
      rarBadge.textContent = HERO_RARITY_META[stats.rarity].short;
    }
    const specBadge = el.querySelector<HTMLElement>('[data-role="hero-spec-badge"]');
    const specDef = findSpecById(stats.specId);
    if (specBadge) {
      if (specDef) {
        specBadge.classList.remove('is-hidden');
        specBadge.textContent = `${specDef.icon} ${specDef.name.toUpperCase()}`;
        specBadge.style.setProperty('--sp-col', specDef.color);
      } else {
        specBadge.classList.add('is-hidden');
      }
    }
    const awkStarsEl = el.querySelector<HTMLElement>('[data-role="hero-awk-stars"]');
    if (awkStarsEl) {
      const aInfo = describeAwakening(stats.awakening);
      awkStarsEl.innerHTML = `${renderAwakeningStarsHtml(stats.awakening)} <span class="awk-tag-num">ÉVEIL ${stats.awakening}/${stats.maxAwakening}</span>`;
      const stageEl = el.querySelector<HTMLElement>('[data-role="stage"]');
      if (stageEl) {
        stageEl.classList.toggle('is-awk-prism', aInfo.prismatic);
        stageEl.style.setProperty('--awk-glow', aInfo.glow);
      }
    }

    setText(el, 'realm-tag', hero.realmLabel.toUpperCase());
    setText(el, 'hero-name', hero.name);
    setText(el, 'hero-sub', hero.title);
    setText(el, 'hero-lv', `NV. ${stats.level}`);
    setText(el, 'hero-slot', `[${hero.hotkey}]`);
    setText(el, 'hero-ulti-rank', `ULTI R.${stats.ultiLevel}`);
    setText(el, 'hero-role', hero.role);
    setText(el, 'hero-power', stats.power.toLocaleString('fr-FR'));

    // Inspector tabs & notification dots
    el.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((btn) => {
      const isAct = btn.dataset.tab === this.activeTab;
      btn.classList.toggle('is-active', isAct);
      btn.setAttribute('aria-selected', String(isAct));
    });
    el.querySelectorAll<HTMLElement>('[data-pane]').forEach((pane) => {
      pane.classList.toggle('is-hidden', pane.dataset.pane !== this.activeTab);
    });
    el.querySelector('[data-role="dot-ulti"]')?.classList.toggle(
      'is-hidden',
      !playerStore.canUpgradeHeroUlti(hero.id),
    );
    el.querySelector('[data-role="dot-awaken"]')?.classList.toggle(
      'is-hidden',
      !playerStore.canAwakenHero(hero.id) && !playerStore.canPromoteHeroRarity(hero.id),
    );
    el.querySelector('[data-role="dot-gear"]')?.classList.toggle(
      'is-hidden',
      !playerStore.heroHasAnyBetterGear(hero.id),
    );

    // #098 Advanced hero stats strip
    const advEl = el.querySelector<HTMLElement>('[data-role="adv-stats"]');
    if (advEl) {
      advEl.innerHTML = `
        <div class="adv-chip" title="Multiplicateur des coups critiques"><span>DÉG. CRIT</span><b>${stats.critDmgPct}%</b></div>
        <div class="adv-chip" title="% des dégâts infligés convertis en soin"><span>VOL VIE</span><b>${stats.lifestealPct}%</b></div>
        <div class="adv-chip" title="Réduction de durée & résistance aux étourdissements"><span>TÉNACITÉ</span><b>${stats.tenacityPct}%</b></div>
        <div class="adv-chip" title="Vitesse de recharge d’énergie Ultime"><span>ÉNERGIE</span><b>${stats.energyGainPct}%</b></div>
        <div class="adv-chip" title="% de défense ennemie ignorée"><span>PÉN. ARM.</span><b>${stats.armorPenPct}%</b></div>
      `;
    }

    // #089 Unique hero passive card
    const passEl = el.querySelector<HTMLElement>('[data-role="passive-card"]');
    if (passEl) {
      const p = HERO_PASSIVES[hero.id];
      passEl.style.setProperty('--p-col', p.accent);
      passEl.innerHTML = `
        <div class="hpc-head">
          <span class="hpc-icon">${p.icon}</span>
          <span class="hpc-kicker">PASSIF UNIQUE · ACTIF EN COMBAT</span>
        </div>
        <strong class="hpc-name">${p.name}</strong>
        <p class="hpc-desc">${p.desc}</p>
      `;
    }

    // #097 Reset Hero button state
    const resetBtn = el.querySelector<HTMLButtonElement>('[data-role="reset-hero-btn"]');
    if (resetBtn) {
      const ref = playerStore.getHeroResetRefund(hero.id);
      resetBtn.disabled = !ref.hasAnything;
    }

    // ---- TAB 1: BASIC HERO UPGRADE ----
    const canAfford = save.gold >= stats.upgradeCost;
    const canAfford5 = save.gold >= stats.upgrade5Cost;

    const statsEl = el.querySelector<HTMLElement>('[data-role="stats"]');
    if (statsEl) {
      const rows = [
        {
          label: 'PV',
          val: stats.hp,
          gear: stats.gearHp > 0 ? `+${stats.gearHp}` : '',
          delta: `+${stats.nextHpDelta}`,
          pct: Math.min(100, (stats.hp / 3200) * 100),
        },
        {
          label: 'ATK',
          val: stats.atk,
          gear: stats.gearAtk > 0 ? `+${stats.gearAtk}` : '',
          delta: `+${stats.nextAtkDelta}`,
          pct: Math.min(100, (stats.atk / 460) * 100),
        },
        {
          label: 'DÉF',
          val: stats.def,
          gear: stats.gearDef > 0 ? `+${stats.gearDef}` : '',
          delta: `+${stats.nextDefDelta}`,
          pct: Math.min(100, (stats.def / 220) * 100),
        },
        {
          label: 'CRIT',
          val: `${stats.critPct}%`,
          gear: stats.gearCritPct > 0 ? `+${stats.gearCritPct}%` : '',
          delta: '',
          pct: Math.min(100, stats.critPct * 1.4),
        },
        {
          label: 'VITESSE',
          val: stats.speedRating,
          gear: stats.gearSpeed > 0 ? `+${stats.gearSpeed}` : '',
          delta: '',
          pct: Math.min(100, (stats.speedRating / 145) * 100),
        },
      ];
      statsEl.innerHTML = rows
        .map(
          (r) => `
        <div class="stat-row">
          <span class="stat-label">${r.label}</span>
          <div class="stat-bar-track">
            <div class="stat-bar-fill" style="width:${r.pct.toFixed(1)}%"></div>
          </div>
          <span class="stat-val" title="${r.gear ? `Dont ${r.gear} via équipements` : ''}">
            ${r.val}${r.gear ? `<small class="stat-gear-tag">(${r.gear})</small>` : ''}
          </span>
          <span class="stat-delta ${canAfford && r.delta ? 'is-ready' : ''}">${r.delta}</span>
        </div>`,
        )
        .join('');
    }

    const gearSummary = el.querySelector<HTMLElement>('[data-role="gear-summary"]');
    if (gearSummary) {
      const bonusParts: string[] = [];
      if (stats.gearHp > 0) bonusParts.push(`PV +${stats.gearHp}`);
      if (stats.gearAtk > 0) bonusParts.push(`ATK +${stats.gearAtk}`);
      if (stats.gearDef > 0) bonusParts.push(`DÉF +${stats.gearDef}`);
      if (stats.gearCritPct > 0) bonusParts.push(`CRIT +${stats.gearCritPct}%`);
      if (stats.gearSpeed > 0) bonusParts.push(`VIT +${stats.gearSpeed}`);
      gearSummary.innerHTML = `
        <div class="hgs-head">
          <span>BONUS DES 4 ÉQUIPEMENTS</span>
          <button type="button" class="hgs-link" data-gear-slot="${this.activeSlot}">GÉRER ›</button>
        </div>
        <div class="hgs-chips">
          ${bonusParts.map((b) => `<span>${b}</span>`).join('')}
        </div>
        ${
          stats.activeSets.length > 0
            ? `<div class="hgs-sets">
                ${stats.activeSets
                  .map(
                    (s) =>
                      `<span class="hgs-set-tag" style="--s-accent:${s.accent}">◆ ${s.name} (${s.count}/4)</span>`,
                  )
                  .join('')}
              </div>`
            : ''
        }
      `;
    }

    setText(el, 'hero-lore', `« ${hero.lore} »`);

    const upgBtn = el.querySelector<HTMLButtonElement>('[data-role="upgrade-btn"]');
    if (upgBtn) {
      upgBtn.disabled = !canAfford;
      upgBtn.classList.toggle('is-affordable', canAfford);
    }
    setText(el, 'upgrade-label', canAfford ? `PASSER NV. ${stats.level + 1}` : 'OR INSUFFISANT');
    setText(el, 'upgrade-cost', `${stats.upgradeCost} OR`);

    const upg5Btn = el.querySelector<HTMLButtonElement>('[data-role="upgrade5-btn"]');
    if (upg5Btn) {
      upg5Btn.disabled = !canAfford5;
      upg5Btn.classList.toggle('is-affordable', canAfford5);
    }
    setText(el, 'upgrade5-cost', `${stats.upgrade5Cost.toLocaleString('fr-FR')} OR`);

    // ---- TAB 2: ULTIMATE UPGRADE (ÉCLATS ASTRAUX) ----
    const cutInImg = el.querySelector<HTMLImageElement>('[data-role="ulti-cutin-img"]');
    if (cutInImg && cutInImg.getAttribute('src') !== hero.cutInImage) {
      cutInImg.src = hero.cutInImage;
      cutInImg.style.objectPosition = hero.cutInPosition;
    }
    setText(el, 'ulti-rank-kicker', `✦ ULTIME · RANG ${ulti.level}/${MAX_ULTI_LEVEL}`);
    setText(el, 'ulti-tag', hero.ultiTag);
    setText(el, 'ulti-name', hero.ultiName);
    setText(el, 'ulti-desc', hero.ultiDesc);

    const pipsEl = el.querySelector<HTMLElement>('[data-role="ulti-pips"]');
    if (pipsEl) {
      pipsEl.innerHTML = Array.from({ length: MAX_ULTI_LEVEL }, (_, i) => {
        const filled = i < ulti.level;
        const isNext = i === ulti.level && !ulti.isMax;
        return `<span class="ulti-pip${filled ? ' is-filled' : ''}${isNext ? ' is-next' : ''}"></span>`;
      }).join('');
    }

    const scaleEl = el.querySelector<HTMLElement>('[data-role="ulti-scaling"]');
    if (scaleEl) {
      const lines = formatUltiStatLines(hero.id, ulti.level);
      scaleEl.innerHTML = lines
        .map(
          (l) => `
        <div class="usc-row">
          <span class="usc-lbl">${l.label}</span>
          <span class="usc-vals">
            <strong>${l.current}</strong>
            ${l.next ? `<span class="usc-arrow">→</span><em class="usc-next">${l.next}</em>` : '<em class="usc-max">MAX</em>'}
          </span>
        </div>`,
        )
        .join('');
    }

    const upgUltiBtn = el.querySelector<HTMLButtonElement>('[data-role="upgrade-ulti-btn"]');
    const canUlti = !ulti.isMax && save.astralShards >= ulti.upgradeCost;
    if (upgUltiBtn) {
      upgUltiBtn.disabled = !canUlti;
      upgUltiBtn.classList.toggle('is-affordable', canUlti);
      upgUltiBtn.classList.toggle('is-max', ulti.isMax);
    }
    setText(
      el,
      'upgrade-ulti-label',
      ulti.isMax
        ? '✦ ULTIME AU RANG MAX'
        : canUlti
          ? `ÉVEILLER RANG ${ulti.level + 1}`
          : 'ÉCLATS INSUFFISANTS',
    );
    const uCostEl = el.querySelector<HTMLElement>('[data-role="upgrade-ulti-cost"]');
    if (uCostEl) {
      uCostEl.classList.toggle('is-hidden', ulti.isMax);
      uCostEl.textContent = `${ulti.upgradeCost} ÉCLATS`;
    }

    // ---- TAB 3: AWAKENING 0..100 (#090), RARITY (#094), SPEC (#095), SKINS (#093) ----
    if (this.activeTab === 'awaken') {
      const awkPane = el.querySelector<HTMLElement>('[data-role="awaken-pane"]');
      if (awkPane) {
        awkPane.innerHTML = renderHeroAwakeningPaneHtml(this.selectedId);
      }
    }

    // ---- TAB 4: 4 EQUIPMENT SLOTS + FORGE + CHESTS + INVENTORY ----
    if (this.activeTab === 'gear') {
      const gearPane = el.querySelector<HTMLElement>('[data-role="gear-pane"]');
      if (gearPane) {
        gearPane.innerHTML = renderGearInspectorHtml(
          this.selectedId,
          this.activeSlot,
          this.rarityFilter,
          this.lastChest,
        );
      }
    }
  }
}

function setText(root: HTMLElement, role: string, value: string): void {
  const node = root.querySelector(`[data-role="${role}"]`);
  if (node) node.textContent = value;
}
