import type { ScreenController } from '../core/types';
import { HUB_ACTIONS } from './hubConfig';
import type { HubActionConfig, HubActionId, HubRealm } from './hubTypes';
import { HubState } from './hubState';
import { HubCanvasRenderer } from './HubCanvasRenderer';
import { HubActionButton } from './components/HubActionButton';
import { hubAudio } from './hubAudio';
import { bindSettingsMenu, renderSettingsMenuHtml } from '../screens/settingsMenu';
import { bindVersionBadge, renderVersionBadgeHtml } from './VersionBadge';
import { bindAdminPanel, renderAdminButtonHtml } from '../screens/adminPanel';

/**
 * Pure, full-bleed atmospheric Home Hub containing ONLY the two access portals:
 * "CAMPAGNE" (left, light realm) and "HÉROS" (right, dark realm).
 * - #056 soft harmonic hover chime (solar harp / nocturnal crystal)
 * - #057 plunging zoom left/right before opening destination screen
 * - #063 golden dust (left) & sapphire fireflies (right) reacting to mouse movement
 * - #065 relaxing golden/celestial water ripple on sky click
 */
export class HubScreen implements ScreenController {
  private readonly onNavigate?: (action: HubActionId) => void;
  private readonly hubState = new HubState();
  private readonly buttons = new Map<HubActionId, HubActionButton>();

  private root: HTMLElement | null = null;
  private renderer: HubCanvasRenderer | null = null;
  private unsubState: (() => void) | null = null;
  private settingsCleanup: (() => void) | null = null;
  private adminCleanup: (() => void) | null = null;
  private versionCleanup: (() => void) | null = null;
  private navTimer: number | null = null;
  private navigating = false;
  private lastTrailAt = 0;

  private readonly onPointerMove: (ev: PointerEvent) => void;
  private readonly onPointerLeave: () => void;
  private readonly onPointerDown: (ev: PointerEvent) => void;
  private readonly onKeyDown: (ev: KeyboardEvent) => void;

  constructor(onNavigate?: (action: HubActionId) => void) {
    this.onNavigate = onNavigate;

    this.onPointerMove = (ev: PointerEvent) => {
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      const nx = (ev.clientX / w) * 2 - 1;
      const ny = (ev.clientY / h) * 2 - 1;
      this.hubState.setPointer(nx, ny);

      // #063 Lift subtle golden dust (left) or sapphire fireflies (right) on cursor drift
      const now = performance.now();
      if (now - this.lastTrailAt > 46 && !this.navigating) {
        this.lastTrailAt = now;
        this.renderer?.emitCursorTrail(ev.clientX, ev.clientY);
      }
    };

    this.onPointerLeave = () => {
      this.hubState.releasePointer();
    };

    // #056 auto-unlock Web Audio + #065 relaxing water/light ripple when clicking the Hub sky
    this.onPointerDown = (ev: PointerEvent) => {
      hubAudio.unlock();
      if (this.navigating) return;
      const target = ev.target as HTMLElement | null;
      if (target && target.closest('.hub-btn, [data-settings-menu]')) return;
      const realm: HubRealm = ev.clientX <= window.innerWidth * 0.56 ? 'light' : 'dark';
      this.renderer?.emitSkyRipple(ev.clientX, ev.clientY, realm);
      hubAudio.playSkyRipple(realm);
    };

    this.onKeyDown = (ev: KeyboardEvent) => {
      hubAudio.unlock();
      if (ev.key === 'Escape' && this.hubState.snapshot.selectedAction && !this.navigating) {
        this.hubState.clearSelected();
      }
    };
  }

  public mount(container: HTMLElement): void {
    const screen = document.createElement('main');
    screen.className = 'hub-stage';
    screen.setAttribute('aria-label', 'Accueil du jeu');

    const canvas = document.createElement('canvas');
    canvas.className = 'hub-canvas';
    canvas.setAttribute('aria-hidden', 'true');

    const vignette = document.createElement('div');
    vignette.className = 'hub-vignette';
    vignette.setAttribute('aria-hidden', 'true');

    const nav = document.createElement('nav');
    nav.className = 'hub-actions';
    nav.setAttribute('aria-label', 'Navigation principale');

    this.buttons.clear();
    for (const cfg of HUB_ACTIONS) {
      const btn = new HubActionButton(cfg, {
        onHoverChange: (hovered) => this.handleHover(cfg, hovered),
        onSelect: (cx, cy) => this.handleSelect(cfg, cx, cy),
      });
      this.buttons.set(cfg.id, btn);
      nav.appendChild(btn.element);
    }

    const settings = document.createElement('div');
    settings.className = 'hub-settings';
    settings.innerHTML = `${renderSettingsMenuHtml()}${renderAdminButtonHtml()}`;
    const versionEl = document.createElement('div');
    versionEl.innerHTML = renderVersionBadgeHtml();

    screen.append(canvas, vignette, nav, settings, versionEl.firstElementChild!);
    this.versionCleanup = bindVersionBadge(screen as HTMLElement);
    container.replaceChildren(screen);
    this.root = screen;

    this.unsubState = this.hubState.subscribe(() => this.syncClasses());

    this.renderer = new HubCanvasRenderer(canvas, this.hubState);
    this.renderer.start();
    this.settingsCleanup = bindSettingsMenu(settings);
    this.adminCleanup = bindAdminPanel(settings);

    window.addEventListener('pointermove', this.onPointerMove, { passive: true });
    window.addEventListener('pointerleave', this.onPointerLeave, { passive: true });
    window.addEventListener('blur', this.onPointerLeave);
    screen.addEventListener('pointerdown', this.onPointerDown, { passive: true });
    window.addEventListener('keydown', this.onKeyDown);
  }

  private handleHover(cfg: HubActionConfig, hovered: boolean): void {
    if (this.navigating) return;
    if (hovered) {
      this.hubState.setHovered(cfg.id);
      hubAudio.playHover(cfg.realm);
    } else if (this.hubState.snapshot.hoveredAction === cfg.id) {
      this.hubState.setHovered(null);
    }
  }

  private handleSelect(cfg: HubActionConfig, clientX: number, clientY: number): void {
    if (this.navigating) return;
    const isNowSelected = this.hubState.snapshot.selectedAction === cfg.id
      ? cfg.id
      : this.hubState.toggleSelected(cfg.id);

    hubAudio.playSelect(cfg.realm, Boolean(isNowSelected));
    this.renderer?.emitSelectionPulse(clientX, clientY, cfg.realm);

    if (this.onNavigate) {
      this.navigating = true;
      // #057 Cinematic plunging zoom toward the chosen realm (left solar / right eclipse)
      this.renderer?.startPlunge(cfg.realm);
      this.root?.classList.add('is-plunging', `is-plunging--${cfg.realm}`);
      if (this.navTimer !== null) window.clearTimeout(this.navTimer);
      this.navTimer = window.setTimeout(() => {
        this.onNavigate?.(cfg.id);
      }, 360);
    }
  }

  private syncClasses(): void {
    const root = this.root;
    if (!root) return;
    const { hoveredAction, selectedAction, ready } = this.hubState.snapshot;

    root.classList.toggle('is-ready', ready);
    const isDarkAction = (id: HubActionId | null) => id === 'heroes' || id === 'summon';
    root.classList.toggle('is-hover-light', hoveredAction === 'campaign');
    root.classList.toggle('is-hover-dark', isDarkAction(hoveredAction));
    root.classList.toggle('is-selected-light', selectedAction === 'campaign');
    root.classList.toggle('is-selected-dark', isDarkAction(selectedAction));
    root.querySelector('.hub-actions')?.classList.toggle('has-selection', Boolean(selectedAction));

    for (const [id, btn] of this.buttons) {
      btn.setSelected(selectedAction === id);
    }
  }

  public destroy(): void {
    this.versionCleanup?.();
    if (this.navTimer !== null) {
      window.clearTimeout(this.navTimer);
      this.navTimer = null;
    }
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerleave', this.onPointerLeave);
    window.removeEventListener('blur', this.onPointerLeave);
    this.root?.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('keydown', this.onKeyDown);
    this.unsubState?.();
    this.unsubState = null;
    this.settingsCleanup?.();
    this.settingsCleanup = null;
    this.adminCleanup?.();
    this.adminCleanup = null;
    this.renderer?.destroy();
    this.renderer = null;
    this.root = null;
  }
}
