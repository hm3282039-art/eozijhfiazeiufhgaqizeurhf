import { GRAPHICS_PROFILES } from '../core/graphicsPrefs';
import { sfx } from '../core/sfx';
import { playerStore } from '../core/store';
import { computeRealTimeHubTint } from '../hub/effects/hubAmbientDetails';

/** Compact top-bar settings: technical options live in one readable popover. */
export function renderSettingsMenuHtml(): string {
  return `
    <div class="settings-menu" data-settings-menu>
      <button
        type="button"
        class="rpg-pref-btn settings-toggle"
        data-settings-toggle
        aria-haspopup="true"
        aria-expanded="false"
        title="Réglages : graphismes, pixel, son et teinte"
      >
        <span aria-hidden="true">⚙️</span>
        <span>RÉGLAGES</span>
      </button>
      <div class="settings-popover is-hidden" data-settings-popover>
        <div class="settings-popover-title">RÉGLAGES</div>
        <button type="button" class="settings-option" data-setting="tint">
          <span>☀ Teinte du Hub</span>
          <b data-setting-value="tint"></b>
        </button>
        <button type="button" class="settings-option" data-setting="gfx">
          <span>▣ Graphismes</span>
          <b data-setting-value="gfx"></b>
        </button>
        <button type="button" class="settings-option" data-setting="crisp">
          <span>▦ Pixel Crisp</span>
          <b data-setting-value="crisp"></b>
        </button>
        <button type="button" class="settings-option" data-setting="mute">
          <span>♪ Son</span>
          <b data-setting-value="mute"></b>
        </button>
      </div>
    </div>
  `;
}

export function syncSettingsMenu(root: HTMLElement | null): void {
  if (!root) return;
  const save = playerStore.snapshot;
  const tint = computeRealTimeHubTint();
  const values: Record<string, string> = {
    tint: save.hubRealTimeTint ? `AUTO · ${tint.label.toUpperCase()}` : 'FIXE',
    gfx: GRAPHICS_PROFILES[save.graphicsQuality].shortLabel,
    crisp: save.pixelCrisp ? 'NET' : 'DOUX',
    mute: save.muted ? 'COUPÉ' : 'ACTIVÉ',
  };
  for (const [key, value] of Object.entries(values)) {
    const node = root.querySelector<HTMLElement>(`[data-setting-value="${key}"]`);
    if (node) node.textContent = value;
  }
  root.querySelector('[data-setting="gfx"]')?.classList.toggle('is-active', save.graphicsQuality === 'ultra');
  root.querySelector('[data-setting="crisp"]')?.classList.toggle('is-active', save.pixelCrisp);
  root.querySelector('[data-setting="mute"]')?.classList.toggle('is-active', !save.muted);
  root.querySelector('[data-setting="tint"]')?.classList.toggle('is-active', save.hubRealTimeTint);
}

/** Binds the popover and returns its cleanup function. */
export function bindSettingsMenu(root: HTMLElement): () => void {
  const unbindActionMenus = bindActionMenus(root);
  const menu = root.querySelector<HTMLElement>('[data-settings-menu]');
  const toggle = root.querySelector<HTMLButtonElement>('[data-settings-toggle]');
  const popover = root.querySelector<HTMLElement>('[data-settings-popover]');
  if (!menu || !toggle || !popover) return unbindActionMenus;

  const close = () => {
    popover.classList.add('is-hidden');
    menu.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
  };
  const open = () => {
    popover.classList.remove('is-hidden');
    menu.classList.add('is-open');
    toggle.setAttribute('aria-expanded', 'true');
  };

  const onToggle = (ev: Event) => {
    ev.stopPropagation();
    sfx.playClick();
    if (popover.classList.contains('is-hidden')) open();
    else close();
  };
  const onPopoverClick = (ev: Event) => {
    ev.stopPropagation();
    const btn = (ev.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-setting]');
    if (!btn) return;
    const setting = btn.dataset.setting;
    if (setting === 'tint') playerStore.toggleHubRealTimeTint();
    else if (setting === 'gfx') playerStore.cycleGraphicsQuality();
    else if (setting === 'crisp') playerStore.togglePixelCrisp();
    else if (setting === 'mute') {
      playerStore.toggleMuted();
      sfx.syncAmbienceMute();
    } else return;
    sfx.playClick();
    syncSettingsMenu(root);
  };
  const onDocumentClick = (ev: Event) => {
    if (!menu.contains(ev.target as Node)) close();
  };
  const onKeyDown = (ev: KeyboardEvent) => {
    if (ev.key !== 'Escape' || popover.classList.contains('is-hidden')) return;
    ev.preventDefault();
    ev.stopPropagation();
    close();
  };

  toggle.addEventListener('click', onToggle);
  popover.addEventListener('click', onPopoverClick);
  document.addEventListener('click', onDocumentClick);
  document.addEventListener('keydown', onKeyDown, true);
  syncSettingsMenu(root);

  return () => {
    toggle.removeEventListener('click', onToggle);
    popover.removeEventListener('click', onPopoverClick);
    document.removeEventListener('click', onDocumentClick);
    document.removeEventListener('keydown', onKeyDown, true);
    unbindActionMenus();
  };
}

function bindActionMenus(root: HTMLElement): () => void {
  const cleanups: Array<() => void> = [];

  root.querySelectorAll<HTMLElement>('[data-action-menu]').forEach((menu) => {
    const toggle = menu.querySelector<HTMLButtonElement>('[data-action-toggle]');
    const popover = menu.querySelector<HTMLElement>('[data-action-popover]');
    if (!toggle || !popover) return;

    const close = () => {
      popover.classList.add('is-hidden');
      menu.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
    };
    const open = () => {
      popover.classList.remove('is-hidden');
      menu.classList.add('is-open');
      toggle.setAttribute('aria-expanded', 'true');
    };
    const onToggle = (ev: Event) => {
      ev.stopPropagation();
      sfx.playClick();
      if (popover.classList.contains('is-hidden')) open();
      else close();
    };
    const onPopoverClick = () => {
      close();
    };
    const onDocumentClick = (ev: Event) => {
      if (!menu.contains(ev.target as Node)) close();
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape' || popover.classList.contains('is-hidden')) return;
      ev.preventDefault();
      ev.stopPropagation();
      close();
    };

    toggle.addEventListener('click', onToggle);
    popover.addEventListener('click', onPopoverClick);
    document.addEventListener('click', onDocumentClick);
    document.addEventListener('keydown', onKeyDown, true);
    cleanups.push(() => {
      toggle.removeEventListener('click', onToggle);
      popover.removeEventListener('click', onPopoverClick);
      document.removeEventListener('click', onDocumentClick);
      document.removeEventListener('keydown', onKeyDown, true);
    });
  });

  return () => {
    for (const cleanup of cleanups) cleanup();
  };
}
/**
 * Generic topbar dropdown used for non-technical actions (AFK, quêtes, etc.).
 * The menu content keeps its own data-role hooks, so screens can bind their
 * existing handlers without duplicating popover behaviour.
 */
export function renderActionMenuHtml(label: string, icon: string, title: string, body: string): string {
  return `
    <div class="settings-menu topbar-action-menu" data-action-menu>
      <button
        type="button"
        class="rpg-pref-btn settings-toggle"
        data-action-toggle
        aria-haspopup="true"
        aria-expanded="false"
        title="${title}"
      >
        <span aria-hidden="true">${icon}</span>
        <span>${label}</span>
        <span class="topbar-menu-caret" aria-hidden="true">▾</span>
      </button>
      <div class="settings-popover is-hidden" data-action-popover>
        <div class="settings-popover-title">${title}</div>
        ${body}
      </div>
    </div>
  `;
}
