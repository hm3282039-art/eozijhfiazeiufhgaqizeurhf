import type { HeroId, ScreenController, ScreenRoute } from '../../core/types';
import { findChapterAndStage, findNextStage } from '../../data/campaignData';
import { HEROES } from '../../data/heroesData';
import { RARITY_META } from '../../data/equipmentData';
import { renderEquipmentIcon } from '../../data/equipmentIcons';
import { playerStore } from '../../core/store';
import { FEATURE_FLAGS } from '../../core/featureFlags';
import { GRAPHICS_PROFILES } from '../../core/graphicsPrefs';
import { sfx } from '../../core/sfx';
import { buildDarkOrbitSvg, buildLightOrbitSvg } from '../../hub/components/buttonOrnaments';
import { autoFarmManager, type AutoFarmSession } from './battleAutoFarm';
import { BattleEngine } from './battleEngine';
import { BOSS_BAR_LAYERS, SECONDARY_SKILLS } from './battleStatuses';
import { getLaneTactic } from './formationTactics';
import {
  HERO_RARITY_META,
  describeAwakening,
  renderAwakeningStarsHtml,
} from '../../data/heroProgressionData';
import type { BattleHudSnapshot, BattleResult } from './battleTypes';

interface UltiCardDom {
  btn: HTMLButtonElement;
  laneBadge: HTMLElement;
  hpFill: HTMLElement;
  shieldFill: HTMLElement;
  enFill: HTMLElement;
  enExFill: HTMLElement;
  enText: HTMLElement;
  buffBadge: HTMLElement;
  readyBadge: HTMLElement;
  koOverlay: HTMLElement;
  secPips: HTMLElement[];
}

/**
 * Full-bleed HD Auto-Battler Arena screen with manual Ultimates ([1][2][3]),
 * 200% EX Overcharge, ×1/×2/×3 speed, floating Combo counter, 1-click Focus target,
 * Boss/Elite segmented HP bars, secondary auto-skill pips & Auto-Farm ×5.
 */
export class BattleScreen implements ScreenController {
  private readonly chapterId: string;
  private readonly stageId: string;
  private readonly navigate: (next: ScreenRoute) => void;
  private readonly isAutoFarmRoute: boolean;

  private rootEl: HTMLElement | null = null;
  private engine: BattleEngine | null = null;
  private cards = new Map<HeroId, UltiCardDom>();
  private lastCutInKey = '';
  private lastDlgKey = '';
  private lastComboPulse = 0;
  private lastBossStatusKey = '';
  private lastResonanceBannerKey = 0;
  private shownResult = false;
  private hintHidden = false;
  private farmNextTimer: number | null = null;

  private readonly onKeyDownBound: (ev: KeyboardEvent) => void;

  constructor(
    chapterId: string,
    stageId: string,
    navigate: (next: ScreenRoute) => void,
    autoFarm = false,
  ) {
    this.chapterId = chapterId;
    this.stageId = stageId;
    this.navigate = navigate;
    this.isAutoFarmRoute = autoFarm;

    this.onKeyDownBound = (ev: KeyboardEvent) => {
      const k = ev.key.toLowerCase();
      if (k === 'p') {
        if (!this.shownResult) {
          ev.preventDefault();
          sfx.playClick();
          this.engine?.togglePause();
        }
        return;
      }
      if (k === 'a' && !this.shownResult) {
        playerStore.toggleAutoUlti();
        sfx.playClick();
        this.engine?.emitHud();
        return;
      }
      if (k === 'v' && !this.shownResult) {
        playerStore.toggleBattleSpeed();
        sfx.playClick();
        this.engine?.emitHud();
        return;
      }
      if (ev.key === '1') this.tryUlti('sera');
      else if (ev.key === '2') this.tryUlti('velian');
      else if (ev.key === '3') this.tryUlti('elya');
      else if (ev.key === '4') this.tryUlti('kael');
      else if (ev.key === '5') this.tryUlti('solenne');
      else if (ev.key === '6') this.tryUlti('nael');
      else if (ev.key === '7') this.tryUlti('thera');
      else if (ev.key === ' ' || ev.key === 'Enter') {
        const dlg = this.rootEl?.querySelector('[data-role="dialogue"]');
        if (dlg && !dlg.classList.contains('is-hidden')) {
          ev.preventDefault();
          this.engine?.advanceDialogue();
        } else if (ev.key === ' ' && !this.shownResult && !this.engine?.isPaused()) {
          ev.preventDefault();
          if (this.engine?.triggerFirstReadyUlti() && !this.hintHidden) {
            this.hintHidden = true;
            this.rootEl?.querySelector('[data-role="hint"]')?.classList.add('is-hidden');
          }
        }
      } else if (ev.key === 'Escape') {
        if (this.engine?.isPaused()) {
          sfx.playClick();
          this.engine.setPaused(false);
          return;
        }
        autoFarmManager.clear();
        sfx.playBack();
        this.navigate({ name: 'campaign', chapterId: this.chapterId });
      }
    };
  }

  public mount(container: HTMLElement): void {
    const { chapter, stage } = findChapterAndStage(this.chapterId, this.stageId);
    if (!playerStore.isStageUnlocked(chapter.id, stage.id)) {
      autoFarmManager.clear();
      queueMicrotask(() => this.navigate({ name: 'campaign' }));
      return;
    }

    if (this.isAutoFarmRoute) {
      const existing = autoFarmManager.get(chapter.id, stage.id);
      if (!existing || !existing.active) {
        autoFarmManager.start(chapter.id, stage.id, stage.code, stage.name, 5);
      }
    } else {
      autoFarmManager.clear();
    }

    const activeFarm = autoFarmManager.get(chapter.id, stage.id);

    const el = document.createElement('div');
    el.className = 'screen-shell battle-screen';
    el.dataset.realm = chapter.realm;
    el.style.setProperty('--screen-accent', chapter.accent);

    el.innerHTML = `
      <canvas class="battle-canvas" data-role="canvas"></canvas>

      <!-- Top Battle Controls -->
      <header class="rpg-topbar battle-topbar">
        <button type="button" class="rpg-back-btn" data-role="retreat">
          <span class="rpg-back-arrow" aria-hidden="true">‹</span>
          <span>CAMPAGNE</span>
        </button>

        <div class="battle-stage-badge">
          <span class="battle-code">${stage.code}</span>
          <span class="battle-stage-name">${stage.name}</span>
          <span class="battle-weather-pill" data-role="weather" title="Météo dynamique du niveau"></span>
          <span class="battle-timer" data-role="timer">0:00</span>
          <span class="battle-wave${stage.waves.length === 1 && !stage.isBoss && !stage.isElite ? ' is-hidden' : ''}" data-role="wave">${
            stage.waves.length > 1
              ? `VAGUE 1/${stage.waves.length}`
              : stage.isBoss
                ? '♛ BOSS'
                : stage.isElite
                  ? '◆ ÉLITE'
                  : ''
          }</span>
        </div>

        <div class="battle-controls">
          <button type="button" class="battle-ctrl-btn is-mini" data-role="gfx" title="Qualité graphique : BAS / ÉLEVÉ / ULTRA">ÉLEVÉ</button>
          <button type="button" class="battle-ctrl-btn is-mini" data-role="crisp" title="Mode Pixel Crisp (net vs doux)">DOUX</button>
          <button type="button" class="battle-ctrl-btn" data-role="speed" title="Vitesse ×1 / ×2 / ×3 (touche V)">×1</button>
          <button type="button" class="battle-ctrl-btn" data-role="auto" title="Ultimes automatiques (touche A)">AUTO</button>
          <button type="button" class="battle-ctrl-btn is-icon" data-role="pause" title="Pause (touche P)">⏸</button>
          <button type="button" class="battle-ctrl-btn is-icon" data-role="mute" title="Son">♪</button>
        </div>
      </header>

      <!-- Dramatic Boss Sky-Drop Calligraphic Intro Banner (#039) -->
      <div class="boss-intro-banner is-hidden" data-role="boss-intro" aria-hidden="true">
        <span class="bib-rule"></span>
        <span class="bib-crown">♛ BOSS DE CHAPITRE ♛</span>
        <h2 class="bib-name" data-role="bib-name"></h2>
        <p class="bib-sub" data-role="bib-sub"></p>
        <span class="bib-rule"></span>
      </div>

      <!-- Auto-Farm ×5 Banner (#017) -->
      <div class="autofarm-banner${activeFarm?.active ? '' : ' is-hidden'}" data-role="autofarm">
        <span class="af-dot" aria-hidden="true"></span>
        <span class="af-label" data-role="af-label">${
          activeFarm
            ? `AUTO-FARM ${activeFarm.currentRun}/${activeFarm.targetRuns}`
            : ''
        }</span>
        <span class="af-loot" data-role="af-loot">${
          activeFarm && activeFarm.wins > 0
            ? `+${activeFarm.totalGold} OR · +${activeFarm.totalShards} ✦`
            : 'EN COURS…'
        }</span>
        <button type="button" class="af-stop-btn" data-role="af-stop">STOP</button>
      </div>

      <!-- Segmented Boss / Elite HP & Telegraph Bar (#014) -->
      <div class="battle-boss-hud is-hidden" data-role="boss-hud">
        <div class="boss-hud-row">
          <span class="boss-hud-tag" data-role="boss-tag">BOSS</span>
          <span class="boss-hud-name" data-role="boss-name"></span>
          <span class="boss-seg-badge is-hidden" data-role="boss-seg">×3</span>
          <span class="boss-hud-hp" data-role="boss-hp"></span>
        </div>
        <div class="boss-hud-track" data-role="boss-track">
          <div class="boss-hud-under" data-role="boss-under"></div>
          <div class="boss-hud-fill" data-role="boss-fill"></div>
          <div class="boss-hud-flash" data-role="boss-flash"></div>
        </div>
        <div class="boss-status-row is-hidden" data-role="boss-statuses"></div>
        <div class="boss-charge is-hidden" data-role="boss-charge">
          <div class="boss-charge-track">
            <div class="boss-charge-fill" data-role="boss-charge-fill"></div>
          </div>
          <span class="boss-charge-text" data-role="boss-charge-text"></span>
        </div>
        <div class="boss-stun is-hidden" data-role="boss-stun">★ ÉTOURDI — ATTAQUE INTERROMPUE</div>
      </div>

      <!-- Floating Combo Counter (#005) -->
      <div class="battle-combo is-hidden" data-role="combo" aria-live="off">
        <div class="combo-num-row">
          <span class="combo-num" data-role="combo-num">0</span>
          <span class="combo-word">HITS !</span>
        </div>
        <div class="combo-bonus is-hidden" data-role="combo-bonus">ÉNERGIE +10%</div>
      </div>

      <!-- Active Focus Target Pill (#011) -->
      <div class="battle-focus-pill is-hidden" data-role="focus-pill">
        <span class="bfp-dot">◎</span>
        <span data-role="focus-name"></span>
      </div>

      <!-- Auto-Farm between-run toast -->
      <div class="autofarm-toast is-hidden" data-role="af-toast"></div>

      <!-- Subtle Ulti / Focus shortcut hint -->
      <div class="battle-hint" data-role="hint">
        <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> Ultimes (enchaînez <strong>×2/×3 = Résonance !</strong>) · <kbd>V</kbd> Vitesse · <kbd>A</kbd> Auto · <kbd>P</kbd> Pause
      </div>

      <!-- Split-Sun Team Resonance Chain Bar (appears when an Ultimate opens a combo window) -->
      <div class="resonance-chain-bar is-hidden" data-role="res-chain">
        <div class="rcb-top">
          <span class="rcb-tag">✦ RÉSONANCE</span>
          <span class="rcb-slots" data-role="res-slots"></span>
          <span class="rcb-hint" data-role="res-hint">Enchaîne un autre Ultime !</span>
        </div>
        <div class="rcb-track"><div class="rcb-fill" data-role="res-fill" style="width:100%"></div></div>
      </div>

      <!-- Split-Sun Resonance Cinematic Trigger Banner -->
      <div class="resonance-banner is-hidden" data-role="res-banner" aria-live="polite">
        <span class="rb-kicker">SOLEIL FENDU · COMBO D’ÉQUIPE</span>
        <strong class="rb-title" data-role="rb-title">RÉSONANCE DUO !</strong>
        <span class="rb-sub" data-role="rb-sub"></span>
      </div>

      <!-- Bottom 3 Hero Ulti Cards Dock -->
      <footer class="battle-dock">
        <div class="battle-ulti-row" data-role="ulti-row"></div>
      </footer>

      <!-- Clean Tactical Pause Overlay (P key or ⏸ button) -->
      <div class="battle-pause-overlay is-hidden" data-role="pause-overlay" role="dialog" aria-label="Combat en pause">
        <div class="bpo-card rpg-panel">
          <span class="bpo-kicker">${stage.code} · ${stage.name}</span>
          <h2 class="bpo-title">PAUSE</h2>
          <p class="bpo-sub">Astuce : enchaîne <strong>2 Ultimes</strong> pour une <em>Résonance Duo</em> ou les <strong>3 Ultimes</strong> pour le <em>Cataclysme du Soleil Fendu</em> !</p>
          <div class="bpo-toggles">
            <button type="button" class="rpg-ghost-btn" data-pause-act="speed">VITESSE : ×1</button>
            <button type="button" class="rpg-ghost-btn" data-pause-act="auto">AUTO-ULTI : OFF</button>
            <button type="button" class="rpg-ghost-btn" data-pause-act="mute">SON : ON</button>
          </div>
          <div class="bpo-actions">
            <button type="button" class="rpg-cta-btn is-affordable" data-pause-act="resume">
              <span class="rpg-cta-main">▶ REPRENDRE</span>
            </button>
            <button type="button" class="rpg-ghost-btn" data-pause-act="retry">↻ RECOMMENCER</button>
            <button type="button" class="rpg-ghost-btn is-danger" data-pause-act="retreat">‹ RETRAITE</button>
          </div>
        </div>
      </div>

      <!-- Full-Width Epic Seven-style Ulti Cut-In Strip -->
      <div class="ulti-cutin is-hidden" data-role="cutin" aria-hidden="true">
        <div class="cutin-band">
          <div class="cutin-speedlines"></div>
          <div class="cutin-orbit" data-role="cutin-orbit"></div>
          <div class="cutin-portrait-wrap">
            <img data-role="cutin-img" alt="" />
          </div>
          <div class="cutin-text">
            <span class="cutin-kicker" data-role="cutin-kicker"></span>
            <span class="cutin-title" data-role="cutin-title"></span>
            <span class="cutin-tag" data-role="cutin-tag"></span>
          </div>
        </div>
      </div>

      <!-- Compact Boss Story Dialogue Overlay -->
      <div class="battle-dialogue is-hidden" data-role="dialogue" role="dialog" aria-label="Dialogue">
        <div class="bdlg-portrait">
          <img data-role="dlg-img" alt="" />
        </div>
        <div class="bdlg-body">
          <div class="bdlg-head">
            <span class="bdlg-name" data-role="dlg-name"></span>
            <span class="bdlg-role" data-role="dlg-role"></span>
            <span class="bdlg-step" data-role="dlg-step"></span>
          </div>
          <p class="bdlg-text" data-role="dlg-text"></p>
          <div class="bdlg-foot">
            <span class="bdlg-next">Cliquer ou Espace ›</span>
            <button type="button" class="bdlg-skip" data-role="dlg-skip">PASSER</button>
          </div>
        </div>
      </div>

      <!-- Victory / Defeat / Auto-Farm Summary Overlay -->
      <div class="battle-result is-hidden" data-role="result">
        <div class="result-card rpg-panel" data-role="result-card"></div>
      </div>
    `;

    container.replaceChildren(el);
    this.rootEl = el;
    this.buildUltiCards(el);

    el.querySelector('[data-role="retreat"]')?.addEventListener('click', () => {
      autoFarmManager.clear();
      sfx.playBack();
      this.navigate({ name: 'campaign', chapterId: this.chapterId });
    });

    el.querySelector('[data-role="gfx"]')?.addEventListener('click', () => {
      playerStore.cycleGraphicsQuality();
      sfx.playClick();
      this.engine?.emitHud();
    });

    el.querySelector('[data-role="crisp"]')?.addEventListener('click', () => {
      playerStore.togglePixelCrisp();
      sfx.playClick();
      this.engine?.emitHud();
    });

    el.querySelector('[data-role="speed"]')?.addEventListener('click', () => {
      playerStore.toggleBattleSpeed();
      sfx.playClick();
      this.engine?.emitHud();
    });

    el.querySelector('[data-role="auto"]')?.addEventListener('click', () => {
      playerStore.toggleAutoUlti();
      sfx.playClick();
      this.engine?.emitHud();
    });

    el.querySelector('[data-role="pause"]')?.addEventListener('click', () => {
      sfx.playClick();
      this.engine?.togglePause();
    });

    el.querySelector('[data-role="mute"]')?.addEventListener('click', () => {
      playerStore.toggleMuted();
      sfx.syncAmbienceMute();
      this.engine?.emitHud();
    });

    const pauseOverlay = el.querySelector('[data-role="pause-overlay"]');
    pauseOverlay?.addEventListener('click', (ev) => {
      if (ev.target === pauseOverlay) {
        sfx.playClick();
        this.engine?.setPaused(false);
      }
    });
    el.querySelector('[data-pause-act="resume"]')?.addEventListener('click', () => {
      sfx.playClick();
      this.engine?.setPaused(false);
    });
    el.querySelector('[data-pause-act="retry"]')?.addEventListener('click', () => {
      sfx.playClick();
      this.navigate({ name: 'battle', chapterId: this.chapterId, stageId: this.stageId });
    });
    el.querySelector('[data-pause-act="retreat"]')?.addEventListener('click', () => {
      autoFarmManager.clear();
      sfx.playBack();
      this.navigate({ name: 'campaign', chapterId: this.chapterId });
    });
    el.querySelector('[data-pause-act="speed"]')?.addEventListener('click', () => {
      playerStore.toggleBattleSpeed();
      sfx.playClick();
      this.engine?.emitHud();
    });
    el.querySelector('[data-pause-act="auto"]')?.addEventListener('click', () => {
      playerStore.toggleAutoUlti();
      sfx.playClick();
      this.engine?.emitHud();
    });
    el.querySelector('[data-pause-act="mute"]')?.addEventListener('click', () => {
      playerStore.toggleMuted();
      sfx.syncAmbienceMute();
      this.engine?.emitHud();
    });

    el.querySelector('[data-role="af-stop"]')?.addEventListener('click', () => {
      if (this.farmNextTimer !== null) {
        window.clearTimeout(this.farmNextTimer);
        this.farmNextTimer = null;
      }
      const snap = autoFarmManager.stop();
      sfx.playClick();
      el.querySelector('[data-role="autofarm"]')?.classList.add('is-hidden');
      el.querySelector('[data-role="af-toast"]')?.classList.add('is-hidden');
      if (snap && snap.wins > 0 && this.shownResult) {
        this.showAutoFarmSummary(el, snap);
      }
    });

    el.querySelector('[data-role="dialogue"]')?.addEventListener('click', () => {
      this.engine?.advanceDialogue();
    });

    el.querySelector('[data-role="dlg-skip"]')?.addEventListener('click', (ev) => {
      ev.stopPropagation();
      this.engine?.skipDialogue();
    });

    const canvas = el.querySelector<HTMLCanvasElement>('[data-role="canvas"]')!;
    // #011 1-click enemy tactical focus on the arena canvas
    canvas.addEventListener('click', (ev) => {
      this.engine?.handleCanvasClick(ev.clientX, ev.clientY);
    });
    canvas.addEventListener('mousemove', (ev) => {
      const hover = this.engine?.hitTestEnemy(ev.clientX, ev.clientY);
      canvas.style.cursor = hover ? 'crosshair' : 'default';
    });

    const skipDlg = Boolean(activeFarm?.active);
    this.engine = new BattleEngine(canvas, chapter, stage, (snap) => this.syncHud(snap), skipDlg);
    this.engine.start();
    sfx.startBattleAmbience(chapter.realm);

    const startAudioOnce = () => {
      sfx.unlock();
      sfx.syncAmbienceMute();
      window.removeEventListener('pointerdown', startAudioOnce);
    };
    window.addEventListener('pointerdown', startAudioOnce, { passive: true });

    window.addEventListener('keydown', this.onKeyDownBound);
  }

  public destroy(): void {
    if (this.farmNextTimer !== null) {
      window.clearTimeout(this.farmNextTimer);
      this.farmNextTimer = null;
    }
    sfx.stopBattleAmbience();
    this.engine?.destroy();
    window.removeEventListener('keydown', this.onKeyDownBound);
    this.cards.clear();
  }

  private tryUlti(id: HeroId): void {
    if (this.engine?.triggerUlti(id) && !this.hintHidden) {
      this.hintHidden = true;
      this.rootEl?.querySelector('[data-role="hint"]')?.classList.add('is-hidden');
    }
  }

  private buildUltiCards(el: HTMLElement): void {
    const row = el.querySelector<HTMLElement>('[data-role="ulti-row"]')!;
    row.innerHTML = '';

    const activeSet = new Set(playerStore.getActiveSquad());
    for (const h of HEROES.filter((hero) => activeSet.has(hero.id))) {
      const sec = SECONDARY_SKILLS[h.id];
      const hRar = playerStore.getHeroRarity(h.id);
      const hAwk = FEATURE_FLAGS.awakening ? playerStore.getHeroAwakening(h.id) : 0;
      const awkInfo = describeAwakening(hAwk);
      const skinSrc = playerStore.getHeroDisplayImage(h.id);
      const skinFilter = playerStore.getHeroDisplayFilter(h.id);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `ulti-card realm-${h.realm}${hAwk > 0 ? ' has-awk-border' : ''}${awkInfo.prismatic ? ' is-awk-prism' : ''}`;
      btn.style.setProperty('--u-accent', h.accent);
      if (hAwk > 0) {
        btn.style.setProperty('--awk-border', awkInfo.color);
        btn.style.setProperty('--awk-glow', awkInfo.glow);
      }
      btn.innerHTML = `
        <div class="ulti-card-thumb">
          <img src="${skinSrc}" alt="${h.name}" style="object-position:${h.objectPosition}${skinFilter ? `;filter:${skinFilter}` : ''}" draggable="false" />
          <span class="ulti-key">${h.hotkey}</span>
          <span class="hero-rarity-badge is-${hRar} is-xxs ulti-rar-chip">${HERO_RARITY_META[hRar].short}</span>
          <span class="ulti-lane-tag" data-r="lane">AVT</span>
          <span class="ulti-ready-chip is-hidden" data-r="ready">PRÊT</span>
          <span class="ulti-ko is-hidden" data-r="ko">K.O.</span>
        </div>
        <div class="ulti-card-body">
          <div class="ulti-card-head">
            <span class="ulti-hero-name">${h.name}</span>
            ${hAwk > 0 ? renderAwakeningStarsHtml(hAwk, true) : ''}
            <span class="ulti-hero-lv">NV.${playerStore.getHeroLevel(h.id)} · R.${playerStore.getHeroUltiLevel(h.id)}</span>
            <span class="ulti-buff-chip is-hidden" data-r="buff">ATK↑</span>
          </div>
          <div class="ulti-skill-row">
            <span class="ulti-skill-name">${h.ultiName}</span>
            <span class="sec-pips" title="Compétence auto (4 coups) : ${sec.name} — ${sec.summary}">
              <i class="sec-pip" data-p="0"></i>
              <i class="sec-pip" data-p="1"></i>
              <i class="sec-pip" data-p="2"></i>
              <i class="sec-pip" data-p="3"></i>
            </span>
          </div>
          <div class="ulti-bars">
            <div class="u-bar-track">
              <div class="u-bar-hp" data-r="hp" style="width:100%"></div>
              <div class="u-bar-shield" data-r="shield" style="width:0%"></div>
            </div>
            <div class="u-bar-track is-energy">
              <div class="u-bar-en" data-r="en" style="width:0%"></div>
              <div class="u-bar-en-ex" data-r="en-ex" style="width:0%"></div>
              <span class="u-bar-text" data-r="en-txt">0%</span>
            </div>
          </div>
        </div>
      `;
      btn.addEventListener('click', () => this.tryUlti(h.id));
      row.appendChild(btn);

      this.cards.set(h.id, {
        btn,
        laneBadge: btn.querySelector('[data-r="lane"]')!,
        hpFill: btn.querySelector('[data-r="hp"]')!,
        shieldFill: btn.querySelector('[data-r="shield"]')!,
        enFill: btn.querySelector('[data-r="en"]')!,
        enExFill: btn.querySelector('[data-r="en-ex"]')!,
        enText: btn.querySelector('[data-r="en-txt"]')!,
        buffBadge: btn.querySelector('[data-r="buff"]')!,
        readyBadge: btn.querySelector('[data-r="ready"]')!,
        koOverlay: btn.querySelector('[data-r="ko"]')!,
        secPips: Array.from(btn.querySelectorAll<HTMLElement>('.sec-pip')),
      });
    }
  }

  private syncHud(snap: BattleHudSnapshot): void {
    const el = this.rootEl;
    if (!el) return;

    // Timer
    const timerEl = el.querySelector('[data-role="timer"]');
    if (timerEl) {
      const m = Math.floor(snap.elapsedSec / 60);
      const s = snap.elapsedSec % 60;
      timerEl.textContent = `${m}:${s < 10 ? '0' : ''}${s}`;
    }

    const waveEl = el.querySelector('[data-role="wave"]');
    if (waveEl && snap.waveTotal > 1) {
      waveEl.textContent = `VAGUE ${snap.waveIndex + 1}/${snap.waveTotal}`;
      waveEl.classList.remove('is-hidden');
    }

    // #026 Weather tag
    const weatherEl = el.querySelector('[data-role="weather"]');
    if (weatherEl) {
      weatherEl.textContent = `${snap.weatherIcon} ${snap.weatherLabel}`;
    }

    // #044 Graphics quality & #045 Pixel Crisp buttons
    const gfxBtn = el.querySelector('[data-role="gfx"]');
    if (gfxBtn) {
      gfxBtn.textContent = GRAPHICS_PROFILES[snap.graphicsQuality].shortLabel;
      gfxBtn.classList.toggle('is-active', snap.graphicsQuality === 'ultra');
    }
    const crispBtn = el.querySelector('[data-role="crisp"]');
    if (crispBtn) {
      crispBtn.textContent = snap.pixelCrisp ? 'NET' : 'DOUX';
      crispBtn.classList.toggle('is-active', snap.pixelCrisp);
    }

    // #039 Dramatic Boss Entrance calligraphic banner
    const biEl = el.querySelector<HTMLElement>('[data-role="boss-intro"]');
    if (biEl) {
      if (snap.bossIntro && !snap.dialogue) {
        if (biEl.classList.contains('is-hidden')) {
          biEl.style.setProperty('--bi-accent', snap.bossIntro.accent);
          el.querySelector('[data-role="bib-name"]')!.textContent = `♛ ${snap.bossIntro.name}`;
          el.querySelector('[data-role="bib-sub"]')!.textContent = snap.bossIntro.title;
          biEl.classList.remove('is-hidden');
        }
      } else {
        biEl.classList.add('is-hidden');
      }
    }

    // #003 Speed ×1 / ×2 / ×3
    const speedBtn = el.querySelector('[data-role="speed"]');
    if (speedBtn) {
      speedBtn.textContent = `×${snap.speed}`;
      speedBtn.classList.toggle('is-active', snap.speed >= 2);
      speedBtn.classList.toggle('is-turbo', snap.speed === 3);
    }
    const autoBtn = el.querySelector('[data-role="auto"]');
    if (autoBtn) {
      autoBtn.classList.toggle('is-active', snap.autoUlti);
    }
    const muteBtn = el.querySelector('[data-role="mute"]');
    if (muteBtn) {
      muteBtn.textContent = snap.muted ? '✕' : '♪';
      muteBtn.classList.toggle('is-active', !snap.muted);
    }
    const pauseBtn = el.querySelector('[data-role="pause"]');
    if (pauseBtn) {
      pauseBtn.textContent = snap.paused ? '▶' : '⏸';
      pauseBtn.classList.toggle('is-active', snap.paused);
    }
    const pauseOverlay = el.querySelector<HTMLElement>('[data-role="pause-overlay"]');
    if (pauseOverlay) {
      pauseOverlay.classList.toggle('is-hidden', !snap.paused || Boolean(snap.result));
      if (snap.paused) {
        const sp = pauseOverlay.querySelector('[data-pause-act="speed"]');
        const au = pauseOverlay.querySelector('[data-pause-act="auto"]');
        const mu = pauseOverlay.querySelector('[data-pause-act="mute"]');
        if (sp) sp.textContent = `VITESSE : ×${snap.speed}`;
        if (au) au.textContent = `AUTO-ULTI : ${snap.autoUlti ? 'ON' : 'OFF'}`;
        if (mu) mu.textContent = `SON : ${snap.muted ? 'MUET' : 'ON'}`;
      }
    }

    // Split-Sun Team Resonance chain indicator + banner
    const resBar = el.querySelector<HTMLElement>('[data-role="res-chain"]');
    if (resBar) {
      const activeChain = snap.resonance.chainIds.length > 0 && snap.resonance.timer > 0 && !snap.result;
      resBar.classList.toggle('is-hidden', !activeChain);
      if (activeChain) {
        const pct = Math.max(0, Math.min(100, (snap.resonance.timer / snap.resonance.maxTimer) * 100));
        const fill = resBar.querySelector<HTMLElement>('[data-role="res-fill"]');
        if (fill) fill.style.width = `${pct}%`;
        const slots = resBar.querySelector<HTMLElement>('[data-role="res-slots"]');
        if (slots) {
          const count = snap.resonance.chainIds.length;
          slots.innerHTML = [1, 2, 3]
            .map((n) => `<span class="rcb-pip${n <= count ? ' is-lit' : ''}"></span>`)
            .join('');
        }
        const hint = resBar.querySelector<HTMLElement>('[data-role="res-hint"]');
        if (hint) {
          hint.textContent =
            snap.resonance.chainIds.length === 1
              ? `1/3 · +1 Ultime = DUO (${snap.resonance.timer.toFixed(1)}s)`
              : `2/3 · +1 Ultime = ✦ CATACLYSME ! (${snap.resonance.timer.toFixed(1)}s)`;
        }
      }
    }
    const resBanner = el.querySelector<HTMLElement>('[data-role="res-banner"]');
    if (resBanner) {
      const b = snap.resonance.banner;
      if (b && !snap.result) {
        resBanner.classList.remove('is-hidden');
        resBanner.classList.toggle('is-cataclysm', b.tier === 3);
        if (this.lastResonanceBannerKey !== b.key) {
          this.lastResonanceBannerKey = b.key;
          const tEl = resBanner.querySelector('[data-role="rb-title"]');
          const sEl = resBanner.querySelector('[data-role="rb-sub"]');
          if (tEl) tEl.textContent = b.title;
          if (sEl) sEl.textContent = b.subtitle;
          resBanner.classList.remove('is-pop');
          void resBanner.offsetWidth;
          resBanner.classList.add('is-pop');
        }
      } else {
        resBanner.classList.add('is-hidden');
      }
    }

    // #005 Floating Combo counter
    const comboEl = el.querySelector<HTMLElement>('[data-role="combo"]')!;
    if (snap.combo.count >= 2 && !snap.result) {
      comboEl.classList.remove('is-hidden');
      comboEl.dataset.tier = String(snap.combo.tier);
      el.querySelector('[data-role="combo-num"]')!.textContent = String(snap.combo.count);
      const bonusEl = el.querySelector('[data-role="combo-bonus"]')!;
      if (snap.combo.pctBonus > 0) {
        bonusEl.classList.remove('is-hidden');
        bonusEl.textContent = `⚡ ÉNERGIE +${snap.combo.pctBonus}%`;
      } else {
        bonusEl.classList.add('is-hidden');
      }
      if (snap.combo.pulse !== this.lastComboPulse) {
        this.lastComboPulse = snap.combo.pulse;
        comboEl.classList.remove('is-pop');
        void comboEl.offsetWidth;
        comboEl.classList.add('is-pop');
      }
    } else {
      comboEl.classList.add('is-hidden');
    }

    // #011 Focus target pill
    const focusEl = el.querySelector<HTMLElement>('[data-role="focus-pill"]')!;
    if (snap.focusedEnemyName && !snap.result) {
      focusEl.classList.remove('is-hidden');
      el.querySelector('[data-role="focus-name"]')!.textContent = `FOCUS · ${snap.focusedEnemyName}`;
    } else {
      focusEl.classList.add('is-hidden');
    }

    // #014 Segmented Boss / Elite HP bar + #009 status badges
    const bossHud = el.querySelector<HTMLElement>('[data-role="boss-hud"]')!;
    if (snap.boss) {
      bossHud.classList.remove('is-hidden');
      bossHud.classList.toggle('is-elite-hud', snap.boss.isElite);
      const tagEl = el.querySelector('[data-role="boss-tag"]')!;
      tagEl.textContent = snap.boss.isElite ? '◆ ÉLITE' : '♛ BOSS';
      el.querySelector('[data-role="boss-name"]')!.textContent = snap.boss.name;
      el.querySelector('[data-role="boss-hp"]')!.textContent = `${snap.boss.hp.toLocaleString('fr-FR')} / ${snap.boss.maxHp.toLocaleString('fr-FR')}`;

      const segs = Math.max(1, snap.boss.segments);
      const segSize = snap.boss.maxHp / segs;
      const curSegIdx =
        snap.boss.hp <= 0 ? 0 : Math.min(segs - 1, Math.floor((snap.boss.hp - 0.001) / segSize));
      const curSegPct =
        snap.boss.hp <= 0
          ? 0
          : Math.min(100, Math.max(0, ((snap.boss.hp - curSegIdx * segSize) / segSize) * 100));

      const topLayer = BOSS_BAR_LAYERS[curSegIdx % BOSS_BAR_LAYERS.length];
      const fillEl = el.querySelector<HTMLElement>('[data-role="boss-fill"]')!;
      fillEl.style.width = `${curSegPct}%`;
      fillEl.style.background = topLayer.fill;
      fillEl.style.boxShadow = `0 0 12px ${topLayer.glow}`;

      const underEl = el.querySelector<HTMLElement>('[data-role="boss-under"]')!;
      if (curSegIdx > 0) {
        const prevLayer = BOSS_BAR_LAYERS[(curSegIdx - 1) % BOSS_BAR_LAYERS.length];
        underEl.style.width = '100%';
        underEl.style.background = prevLayer.fill;
        underEl.style.opacity = '0.52';
      } else {
        underEl.style.width = '0%';
      }

      const segBadge = el.querySelector<HTMLElement>('[data-role="boss-seg"]')!;
      if (segs > 1) {
        segBadge.classList.remove('is-hidden');
        segBadge.textContent = `×${curSegIdx + 1}`;
        segBadge.style.borderColor = topLayer.edge;
        segBadge.style.color = topLayer.edge;
      } else {
        segBadge.classList.add('is-hidden');
      }

      const flashEl = el.querySelector<HTMLElement>('[data-role="boss-flash"]')!;
      flashEl.style.opacity = snap.boss.barBreakFlash > 0 ? String(Math.min(0.95, snap.boss.barBreakFlash * 2.8)) : '0';

      // Boss statuses (#009)
      const stWrap = el.querySelector<HTMLElement>('[data-role="boss-statuses"]')!;
      const stKey = snap.boss.statuses.map((s) => `${s.id}:${s.timer}`).join('|');
      if (stKey !== this.lastBossStatusKey) {
        this.lastBossStatusKey = stKey;
        if (snap.boss.statuses.length === 0) {
          stWrap.classList.add('is-hidden');
          stWrap.innerHTML = '';
        } else {
          stWrap.classList.remove('is-hidden');
          stWrap.innerHTML = snap.boss.statuses
            .map(
              (s) =>
                `<span class="boss-st-pill" style="--st-col:${s.color};--st-bg:${s.bg}">${s.short} <b>${s.timer}s</b></span>`,
            )
            .join('');
        }
      }

      const chWrap = el.querySelector('[data-role="boss-charge"]')!;
      if (snap.boss.charging) {
        chWrap.classList.remove('is-hidden');
        (el.querySelector('[data-role="boss-charge-fill"]') as HTMLElement).style.width =
          `${Math.min(100, snap.boss.chargeProgress * 100)}%`;
        el.querySelector('[data-role="boss-charge-text"]')!.textContent =
          `⚠ ${snap.boss.chargeSkillName} — INTERROMPS AVEC SÉRA [1]`;
      } else {
        chWrap.classList.add('is-hidden');
      }
      el.querySelector('[data-role="boss-stun"]')!.classList.toggle('is-hidden', !snap.boss.stunned);
    } else {
      bossHud.classList.add('is-hidden');
    }

    // Hero ulti cards (#007 200% EX overcharge + #016 lane tag + #018 secondary skill pips)
    for (const h of snap.heroes) {
      const dom = this.cards.get(h.id);
      if (!dom) continue;
      dom.btn.classList.toggle('is-ready', h.ready);
      dom.btn.classList.toggle('is-overcharged', h.overcharged);
      dom.btn.classList.toggle('is-ko', !h.alive);
      dom.laneBadge.textContent = h.laneCode;
      const tactic = getLaneTactic(h.laneIndex);
      dom.laneBadge.title = `${tactic.label} : ${tactic.detailRule}`;
      dom.laneBadge.setAttribute('aria-label', dom.laneBadge.title);
      dom.laneBadge.classList.toggle('is-front', h.laneCode === 'AVT');
      dom.hpFill.style.width = `${Math.max(0, (h.hp / h.maxHp) * 100)}%`;
      dom.shieldFill.style.width = `${Math.min(100, (h.shield / h.maxHp) * 100)}%`;
      dom.enFill.style.width = `${Math.min(100, h.energy)}%`;
      dom.enExFill.style.width = `${Math.max(0, Math.min(100, h.energy - 100))}%`;
      dom.enText.textContent = h.overcharged
        ? '✦ SURCHARGE EX 200%'
        : h.ready
          ? `PRÊT · ${h.energy}%`
          : `${h.energy}%`;
      dom.buffBadge.classList.toggle('is-hidden', !h.atkBuffed || !h.alive);
      dom.readyBadge.classList.toggle('is-hidden', !h.ready);
      dom.readyBadge.textContent = h.overcharged ? '✦ EX' : 'PRÊT';
      dom.koOverlay.classList.toggle('is-hidden', h.alive);
      if (!h.alive) dom.koOverlay.textContent = `${h.reviveTimer}s`;

      // #018 Secondary skill 4-hit pip counter
      dom.secPips.forEach((pip, idx) => {
        pip.classList.toggle('is-lit', idx < h.secondaryCount);
        pip.classList.toggle('is-next', h.secondaryCount === 3);
      });
    }

    // Epic Seven Ulti Cut-In overlay (#007 supports EX golden/prismatic variant)
    const cutinEl = el.querySelector<HTMLElement>('[data-role="cutin"]')!;
    if (snap.cutIn) {
      cutinEl.classList.remove('is-hidden');
      const ciKey = `${snap.cutIn.heroId}:${snap.cutIn.isEx ? 'ex' : 'std'}`;
      if (this.lastCutInKey !== ciKey) {
        this.lastCutInKey = ciKey;
        cutinEl.style.setProperty('--ci-accent', snap.cutIn.accent);
        cutinEl.classList.toggle('is-ex', snap.cutIn.isEx);
        const img = el.querySelector<HTMLImageElement>('[data-role="cutin-img"]')!;
        img.src = snap.cutIn.image;
        img.style.objectPosition = snap.cutIn.cutInPosition;
        cutinEl.classList.toggle('is-full-cutin', snap.cutIn.hasFullCutIn);
        cutinEl.classList.toggle('is-sprite-cutin', !snap.cutIn.hasFullCutIn);
        el.querySelector('[data-role="cutin-kicker"]')!.textContent = snap.cutIn.isEx
          ? `✦ ${snap.cutIn.heroName} · SURCHARGE EX · RANG ${snap.cutIn.ultiLevel}`
          : `${snap.cutIn.heroName} · ULTIME RANG ${snap.cutIn.ultiLevel}`;
        el.querySelector('[data-role="cutin-title"]')!.textContent = snap.cutIn.ultiName;
        el.querySelector('[data-role="cutin-tag"]')!.textContent = snap.cutIn.ultiTag;
        el.querySelector('[data-role="cutin-orbit"]')!.innerHTML =
          snap.cutIn.realm === 'light' ? buildLightOrbitSvg() : buildDarkOrbitSvg();
        cutinEl.classList.remove('is-anim');
        void cutinEl.offsetWidth;
        cutinEl.classList.add('is-anim');
      }
    } else {
      this.lastCutInKey = '';
      cutinEl.classList.add('is-hidden');
      cutinEl.classList.remove('is-anim', 'is-ex');
    }

    // Boss story dialogue
    const dlgEl = el.querySelector<HTMLElement>('[data-role="dialogue"]')!;
    if (snap.dialogue) {
      const key = `${snap.dialogue.index}:${snap.dialogue.entry.text}`;
      dlgEl.classList.remove('is-hidden');
      if (key !== this.lastDlgKey) {
        this.lastDlgKey = key;
        const d = snap.dialogue.entry;
        dlgEl.style.setProperty('--dlg-accent', d.accent);
        const img = el.querySelector<HTMLImageElement>('[data-role="dlg-img"]')!;
        img.src = d.portrait;
        img.style.objectPosition = d.objectPosition;
        el.querySelector('[data-role="dlg-name"]')!.textContent = d.speakerName;
        el.querySelector('[data-role="dlg-role"]')!.textContent = d.speakerRole ?? '';
        el.querySelector('[data-role="dlg-step"]')!.textContent = `${snap.dialogue.index + 1}/${snap.dialogue.total}`;
        el.querySelector('[data-role="dlg-text"]')!.textContent = d.text;
      }
    } else {
      this.lastDlgKey = '';
      dlgEl.classList.add('is-hidden');
    }

    // Victory / Defeat / Auto-Farm chaining (#017)
    if (snap.result && !this.shownResult) {
      this.shownResult = true;
      const farm = autoFarmManager.get(this.chapterId, this.stageId);
      if (farm && farm.active) {
        const outcome = autoFarmManager.recordRun(
          snap.result.victory,
          snap.result.goldEarned,
          snap.result.shardsEarned,
          snap.result.gearDrops,
        );
        if (!outcome.done && outcome.snapshot) {
          const s = outcome.snapshot;
          const lootEl = el.querySelector('[data-role="af-loot"]');
          if (lootEl) lootEl.textContent = `+${s.totalGold} OR · +${s.totalShards} ✦`;
          const toast = el.querySelector<HTMLElement>('[data-role="af-toast"]')!;
          toast.classList.remove('is-hidden');
          const gearText = FEATURE_FLAGS.equipment && snap.result.gearDrops.length > 0
            ? `, ${snap.result.gearDrops.length} équipement${snap.result.gearDrops.length > 1 ? 's' : ''} !`
            : '';
          toast.innerHTML = `★ VICTOIRE ${s.wins}/${s.targetRuns} (+${snap.result.goldEarned} OR, +${snap.result.shardsEarned} ✦${gearText}) · Prochain combat…`;
          this.farmNextTimer = window.setTimeout(() => {
            this.navigate({
              name: 'battle',
              chapterId: this.chapterId,
              stageId: this.stageId,
              autoFarm: true,
            });
          }, 950);
          return;
        }
        el.querySelector('[data-role="autofarm"]')?.classList.add('is-hidden');
        if (outcome.snapshot) {
          autoFarmManager.clear();
          this.showAutoFarmSummary(el, outcome.snapshot);
          return;
        }
      }
      this.showResultOverlay(el, snap.result);
    }
  }

  private renderDropRows(
    drops: Array<{ def: BattleResult['gearDrops'][number]['def']; isFirstClear: boolean }>,
  ): string {
    return drops
      .map((drop, i) => {
        const rar = RARITY_META[drop.def.rarity];
        return `
          <div class="result-gear-drop rarity-${drop.def.rarity}" style="--g-color:${rar.color};--g-glow:${rar.glow};--g-bg:${rar.bg}">
            <div class="rgd-icon">${renderEquipmentIcon(drop.def.icon)}</div>
            <div class="rgd-info">
              <span class="rgd-kicker">✦ BUTIN ALÉATOIRE · ${rar.label}</span>
              <span class="rgd-name">${drop.def.name}</span>
            </div>
            <button type="button" class="rgd-btn" data-equip-drop="${i}">ÉQUIPER ›</button>
          </div>
        `;
      })
      .join('');
  }

  private showResultOverlay(el: HTMLElement, res: BattleResult): void {
    const {
      victory,
      goldEarned,
      shardsEarned,
      wasFirstClear,
      starsEarned,
      elapsedSec,
      maxCombo,
      resonancesTriggered,
      heroStats,
      bonusBlitzKey,
      gearDrops,
      unlockedChapterName,
    } = res;
    const overlay = el.querySelector<HTMLElement>('[data-role="result"]')!;
    const card = el.querySelector<HTMLElement>('[data-role="result-card"]')!;
    const next = victory ? findNextStage(this.chapterId, this.stageId) : null;
    const dropsHtml = FEATURE_FLAGS.equipment ? this.renderDropRows(gearDrops) : '';

    const buildMvpRows = (metric: 'damage' | 'healing' | 'taken'): string => {
      const total = Math.max(
        1,
        heroStats.reduce((sum, s) => sum + s[metric], 0),
      );
      const maxVal = Math.max(1, ...heroStats.map((s) => s[metric]));
      const sorted = [...heroStats].sort((a, b) => b[metric] - a[metric]);
      return sorted
        .map((s) => {
          const val = s[metric];
          const pct = Math.round((val / total) * 100);
          const barW = val > 0 ? Math.max(6, Math.round((val / maxVal) * 100)) : 0;
          const barColor =
            metric === 'healing' ? '#6effc2' : metric === 'taken' ? '#7fd6ff' : s.accent;
          return `
            <div class="mvp-row${s.isMvp ? ' is-mvp' : ''}" style="--m-accent:${barColor}">
              <div class="mvp-avatar">
                <img src="${s.image}" alt="${s.name}" style="object-position:${s.objectPosition}${s.skinFilter ? `;filter:${s.skinFilter}` : ''}" />
                ${s.isMvp ? '<span class="mvp-crown" title="Meilleur héros du combat">♛</span>' : ''}
              </div>
              <div class="mvp-main">
                <div class="mvp-head">
                  <span class="mvp-name">${s.name}${s.isMvp ? ' <em>MVP</em>' : ''}</span>
                  <span class="mvp-sub">${s.ultis} Ulti · ${s.crits} Crit</span>
                  <strong class="mvp-val">${val.toLocaleString('fr-FR')} <span>(${pct}%)</span></strong>
                </div>
                <div class="mvp-track">
                  <div class="mvp-fill" style="width:${barW}%"></div>
                </div>
              </div>
            </div>
          `;
        })
        .join('');
    };

    const mvpHtml =
      heroStats.length > 0
        ? `<section class="result-mvp-panel" data-role="mvp-panel">
            <div class="mvp-panel-top">
              <span class="mvp-panel-title">♛ BILAN D’ESCOUADE</span>
              <div class="mvp-tabs">
                <button type="button" class="mvp-tab is-active" data-mvp-tab="damage">DÉGÂTS</button>
                <button type="button" class="mvp-tab" data-mvp-tab="healing">SOINS</button>
                <button type="button" class="mvp-tab" data-mvp-tab="taken">TANK</button>
              </div>
            </div>
            <div class="mvp-rows" data-role="mvp-rows">${buildMvpRows('damage')}</div>
          </section>`
        : '';

    const starsHtml = victory
      ? `<div class="result-stars" aria-label="${starsEarned} étoiles sur 3">
          ${[1, 2, 3]
            .map((n) => `<span class="r-star${n <= starsEarned ? ' is-lit' : ''}">★</span>`)
            .join('')}
        </div>
        <div class="result-stats-chips">
          <span>⏱ ${elapsedSec}s</span>
          ${maxCombo >= 2 ? `<span>⚡ MAX ${maxCombo} HITS</span>` : ''}
          ${resonancesTriggered > 0 ? `<span class="is-res">✦ ${resonancesTriggered} RÉSONANCE${resonancesTriggered > 1 ? 'S' : ''}</span>` : ''}
          ${starsEarned === 3 ? `<span class="is-blitz">⚡ BLITZ DÉBLOQUÉ</span>` : `<span>3★ : 0 K.O. & ≤ 40s</span>`}
        </div>`
      : '';

    card.className = `result-card rpg-panel ${victory ? 'is-victory' : 'is-defeat'}`;
    card.innerHTML = `
      <div class="result-kicker">${victory ? (wasFirstClear ? '★ 1ʳᵉ VICTOIRE ★' : '★ ÉTAPE ACCOMPLIE ★') : 'REPLI STRATÉGIQUE'}</div>
      <h2 class="result-title">${victory ? 'VICTOIRE' : 'DÉFAITE'}</h2>
      ${starsHtml}
      ${
        unlockedChapterName
          ? `<div class="result-unlock-banner">✦ NOUVEAU CHAPITRE DÉBLOQUÉ · ${unlockedChapterName}</div>`
          : ''
      }
      ${
        victory
          ? `<div class="result-rewards-row">
              <div class="result-reward">
                <span class="rpg-gold-gem"></span>
                <span>+${goldEarned} OR</span>
              </div>
              <div class="result-reward is-shards">
                <span class="rpg-shard-gem"></span>
                <span>+${shardsEarned} ÉCLATS</span>
              </div>
              ${bonusBlitzKey ? `<div class="result-reward is-blitz-key"><span>⚡ +1 CLÉ BLITZ</span></div>` : ''}
            </div>
            ${dropsHtml ? `<div class="result-drops-list">${dropsHtml}</div>` : ''}`
          : `<p class="result-tip">Améliore tes héros, leurs Ultimes (Éclats Astraux) ou échange ta formation (ARR / MIL / AVT) dans Campagne.</p>`
      }
      ${mvpHtml}
      <div class="result-actions">
        ${
          next
            ? `<button type="button" class="rpg-cta-btn is-affordable" data-act="next">
                <span class="rpg-cta-main">${next.isNewChapter ? `OUVRIR ${next.code}` : `SUIVANT · ${next.code}`}</span>
              </button>`
            : ''
        }
        <button type="button" class="${next ? 'rpg-ghost-btn' : 'rpg-cta-btn is-affordable'}" data-act="retry">
          <span class="rpg-cta-main">REJOUER</span>
        </button>
        ${
          victory
            ? `<button type="button" class="rpg-ghost-btn is-farm-btn" data-act="farm5" title="Enchaîne 5 combats automatiques">↻ AUTO-FARM ×5</button>`
            : ''
        }
        <button type="button" class="rpg-ghost-btn" data-act="heroes">HÉROS</button>
        <button type="button" class="rpg-ghost-btn" data-act="campaign">CAMPAGNE</button>
      </div>
    `;

    card.querySelectorAll<HTMLButtonElement>('[data-mvp-tab]').forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => {
        const metric = tabBtn.dataset.mvpTab as 'damage' | 'healing' | 'taken';
        card.querySelectorAll('[data-mvp-tab]').forEach((b) => b.classList.remove('is-active'));
        tabBtn.classList.add('is-active');
        const rows = card.querySelector('[data-role="mvp-rows"]');
        if (rows) rows.innerHTML = buildMvpRows(metric);
        sfx.playClick();
      });
    });
    card.querySelectorAll<HTMLButtonElement>('[data-equip-drop]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.equipDrop);
        const drop = gearDrops[idx]?.def;
        if (!drop) return;
        const heroId: HeroId =
          drop.realm === 'dark' ? 'velian' : drop.realm === 'rift' ? 'elya' : 'sera';
        sfx.playClick();
        this.navigate({ name: 'heroes', heroId, tab: 'gear', slot: drop.slot });
      });
    });
    card.querySelector('[data-act="next"]')?.addEventListener('click', () => {
      if (!next) return;
      sfx.playClick();
      this.navigate({ name: 'battle', chapterId: next.chapterId, stageId: next.stageId });
    });
    card.querySelector('[data-act="retry"]')?.addEventListener('click', () => {
      sfx.playClick();
      this.navigate({ name: 'battle', chapterId: this.chapterId, stageId: this.stageId });
    });
    card.querySelector('[data-act="farm5"]')?.addEventListener('click', () => {
      sfx.playClick();
      const { stage } = findChapterAndStage(this.chapterId, this.stageId);
      autoFarmManager.start(this.chapterId, this.stageId, stage.code, stage.name, 5);
      this.navigate({
        name: 'battle',
        chapterId: this.chapterId,
        stageId: this.stageId,
        autoFarm: true,
      });
    });
    card.querySelector('[data-act="heroes"]')?.addEventListener('click', () => {
      sfx.playClick();
      this.navigate({ name: 'heroes' });
    });
    card.querySelector('[data-act="campaign"]')?.addEventListener('click', () => {
      sfx.playBack();
      this.navigate({ name: 'campaign', chapterId: this.chapterId });
    });

    overlay.classList.remove('is-hidden');
  }

  private showAutoFarmSummary(el: HTMLElement, s: AutoFarmSession): void {
    const overlay = el.querySelector<HTMLElement>('[data-role="result"]')!;
    const card = el.querySelector<HTMLElement>('[data-role="result-card"]')!;
    const dropsHtml = FEATURE_FLAGS.equipment ? this.renderDropRows(s.drops) : '';

    card.className = `result-card rpg-panel ${s.wins > 0 ? 'is-victory' : 'is-defeat'}`;
    card.innerHTML = `
      <div class="result-kicker">↻ AUTO-FARM ${s.stoppedEarly ? 'INTERROMPU' : 'TERMINÉ'} · ${s.stageCode}</div>
      <h2 class="result-title">${s.wins} / ${s.targetRuns} VICTOIRES</h2>
      <div class="result-rewards-row">
        <div class="result-reward">
          <span class="rpg-gold-gem"></span>
          <span>+${s.totalGold.toLocaleString('fr-FR')} OR</span>
        </div>
        <div class="result-reward is-shards">
          <span class="rpg-shard-gem"></span>
          <span>+${s.totalShards.toLocaleString('fr-FR')} ÉCLATS</span>
        </div>
      </div>
      ${
        FEATURE_FLAGS.equipment
          ? dropsHtml
            ? `<div class="result-drops-list is-scrollable">${dropsHtml}</div>`
            : `<p class="result-tip">Aucun équipement bonus obtenu sur cette série.</p>`
          : ''
      }
      <div class="result-actions">
        <button type="button" class="rpg-cta-btn is-affordable" data-act="farm-again">
          <span class="rpg-cta-main">↻ RELANCER ×5</span>
        </button>
        <button type="button" class="rpg-ghost-btn" data-act="heroes">HÉROS</button>
        <button type="button" class="rpg-ghost-btn" data-act="campaign">CAMPAGNE</button>
      </div>
    `;

    if (FEATURE_FLAGS.equipment) {
      card.querySelectorAll<HTMLButtonElement>('[data-equip-drop]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.equipDrop);
          const drop = s.drops[idx]?.def;
          if (!drop) return;
          const heroId: HeroId =
            drop.realm === 'dark' ? 'velian' : drop.realm === 'rift' ? 'elya' : 'sera';
          sfx.playClick();
          this.navigate({ name: 'heroes', heroId, tab: 'gear', slot: drop.slot });
        });
      });
    }
    card.querySelector('[data-act="farm-again"]')?.addEventListener('click', () => {
      sfx.playClick();
      autoFarmManager.start(s.chapterId, s.stageId, s.stageCode, s.stageName, 5);
      this.navigate({
        name: 'battle',
        chapterId: this.chapterId,
        stageId: this.stageId,
        autoFarm: true,
      });
    });
    card.querySelector('[data-act="heroes"]')?.addEventListener('click', () => {
      sfx.playClick();
      this.navigate({ name: 'heroes' });
    });
    card.querySelector('[data-act="campaign"]')?.addEventListener('click', () => {
      sfx.playBack();
      this.navigate({ name: 'campaign', chapterId: this.chapterId });
    });

    overlay.classList.remove('is-hidden');
  }
}
