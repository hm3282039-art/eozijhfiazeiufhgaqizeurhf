import type { HubActionConfig } from '../hubTypes';
import {
  buildDarkFrameSvg,
  buildDarkOrbitSvg,
  buildLightFrameSvg,
  buildLightOrbitSvg,
} from './buttonOrnaments';

export interface HubActionButtonCallbacks {
  onHoverChange: (hovered: boolean) => void;
  onSelect: (clientX: number, clientY: number) => void;
}

/**
 * Luxury fantasy RPG access button ("CAMPAGNE" or "HÉROS") combining:
 * - A slow-revolving celestial armillary astrolabe backdrop echoing the Split Sun
 * - A frosted glass shimmer sweep plate
 * - A distinct bespoke SVG filigree frame (Imperial Solar vs Gothic Eclipse)
 * - Engraved metallic serif label + animated hairline rule
 */
export class HubActionButton {
  public readonly element: HTMLButtonElement;
  public readonly config: HubActionConfig;

  constructor(config: HubActionConfig, callbacks: HubActionButtonCallbacks) {
    this.config = config;
    const isLight = config.realm === 'light';
    const isSummon = config.id === 'summon';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `hub-btn ${isSummon ? 'hub-btn--summon' : isLight ? 'hub-btn--light' : 'hub-btn--dark'}`;
    btn.dataset.action = config.id;
    btn.setAttribute('aria-pressed', 'false');

    const orbitSvg = isLight ? buildLightOrbitSvg() : buildDarkOrbitSvg();
    const frameSvg = isLight ? buildLightFrameSvg() : buildDarkFrameSvg();
    // #067 Refined crisp gilded pixel-art corner accents matching the 32-bit HD Hub backdrop
    const pxBorder = `
      <svg class="hub-btn__px-border" viewBox="0 0 120 34" preserveAspectRatio="none" shape-rendering="crispEdges" aria-hidden="true">
        <rect x="4" y="2" width="3" height="1" class="px-rim"/>
        <rect x="2" y="3" width="2" height="1" class="px-rim"/>
        <rect x="2" y="4" width="1" height="3" class="px-rim"/>
        <rect x="5" y="4" width="1" height="1" class="px-gem"/>
        <rect x="113" y="2" width="3" height="1" class="px-rim"/>
        <rect x="116" y="3" width="2" height="1" class="px-rim"/>
        <rect x="117" y="4" width="1" height="3" class="px-rim"/>
        <rect x="114" y="4" width="1" height="1" class="px-gem"/>
        <rect x="4" y="31" width="3" height="1" class="px-rim"/>
        <rect x="2" y="30" width="2" height="1" class="px-rim"/>
        <rect x="2" y="27" width="1" height="3" class="px-rim"/>
        <rect x="5" y="29" width="1" height="1" class="px-gem"/>
        <rect x="113" y="31" width="3" height="1" class="px-rim"/>
        <rect x="116" y="30" width="2" height="1" class="px-rim"/>
        <rect x="117" y="27" width="1" height="3" class="px-rim"/>
        <rect x="114" y="29" width="1" height="1" class="px-gem"/>
        <rect x="59" y="1" width="2" height="1" class="px-gem"/>
        <rect x="59" y="32" width="2" height="1" class="px-gem"/>
      </svg>
    `;

    btn.innerHTML = `
      <span class="hub-btn__beacon" aria-hidden="true"></span>
      <span class="hub-btn__halo" aria-hidden="true"></span>
      ${orbitSvg}
      <span class="hub-btn__glass" aria-hidden="true"></span>
      ${frameSvg}
      ${pxBorder}
      <span class="hub-btn__sheen" aria-hidden="true"></span>
      <span class="hub-btn__content">
        <span class="hub-btn__label">${config.label}</span>
        <span class="hub-btn__rule" aria-hidden="true">
          <span class="hub-btn__rule-line"></span>
          <span class="hub-btn__rule-dot"></span>
          <span class="hub-btn__rule-line"></span>
        </span>
      </span>
    `;

    btn.addEventListener('pointerenter', () => callbacks.onHoverChange(true));
    btn.addEventListener('pointerleave', () => callbacks.onHoverChange(false));
    btn.addEventListener('focus', () => callbacks.onHoverChange(true));
    btn.addEventListener('blur', () => callbacks.onHoverChange(false));

    btn.addEventListener('click', (ev) => {
      const rect = btn.getBoundingClientRect();
      const cx = ev.clientX > 0 ? ev.clientX : rect.left + rect.width * 0.5;
      const cy = ev.clientY > 0 ? ev.clientY : rect.top + rect.height * 0.5;
      callbacks.onSelect(cx, cy);
    });

    this.element = btn;
  }

  public setSelected(selected: boolean): void {
    this.element.classList.toggle('is-selected', selected);
    this.element.setAttribute('aria-pressed', selected ? 'true' : 'false');
  }
}
