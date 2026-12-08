import { CAMERA_CONFIG, HUB_ACTIONS } from '../hubConfig';
import type { CameraState, HubRealm, HubStateSnapshot } from '../hubTypes';

export class CameraController {
  public readonly state: CameraState = {
    offsetX: 0,
    offsetY: 0,
    zoom: CAMERA_CONFIG.baseOverscan,
    lightBoost: 0,
    darkBoost: 0,
  };

  /** #057 Plunging zoom toward the golden realm (left) or nocturnal cathedral (right) on click. */
  private plungeRealm: HubRealm | null = null;

  public startPlunge(realm: HubRealm): void {
    this.plungeRealm = realm;
  }

  public update(dt: number, elapsed: number, hub: HubStateSnapshot, reducedMotion: boolean): void {
    const activeFocusId = hub.hoveredAction ?? hub.selectedAction;
    const activeCfg = activeFocusId ? HUB_ACTIONS.find((a) => a.id === activeFocusId) : undefined;

    let targetX = 0;
    let targetY = 0;
    let targetZoom: number = CAMERA_CONFIG.baseOverscan;
    let damping: number = CAMERA_CONFIG.damping;

    if (this.plungeRealm && !reducedMotion) {
      // Deep cinematic dive into the chosen realm right before the astrolabe veil closes (#057)
      targetX = this.plungeRealm === 'light' ? -1.45 : 1.45;
      targetY = -0.18;
      targetZoom = CAMERA_CONFIG.baseOverscan + 0.21;
      damping = 5.4;
    } else if (!reducedMotion) {
      // Gentle cinematic breathing drift when idle
      const driftX = Math.sin(elapsed * 0.24) * CAMERA_CONFIG.driftAmpX;
      const driftY = Math.cos(elapsed * 0.19) * CAMERA_CONFIG.driftAmpY;

      const ptrWeight = hub.pointerActive ? 0.68 : 0;
      const biasX = activeCfg ? activeCfg.focusBiasX : 0;

      targetX = Math.max(-1, Math.min(1, driftX * (1 - ptrWeight * 0.6) + hub.pointerX * ptrWeight + biasX));
      targetY = Math.max(-1, Math.min(1, driftY * (1 - ptrWeight * 0.6) + hub.pointerY * ptrWeight));

      if (hub.selectedAction) {
        targetZoom += CAMERA_CONFIG.selectedZoomDelta;
      } else if (hub.hoveredAction) {
        targetZoom += CAMERA_CONFIG.hoverZoomDelta;
      }
    }

    const targetLight =
      this.plungeRealm === 'light'
        ? 1.35
        : hub.hoveredAction === 'campaign'
          ? 1
          : hub.selectedAction === 'campaign'
            ? 0.85
            : 0;
    const targetDark =
      this.plungeRealm === 'dark'
        ? 1.35
        : hub.hoveredAction === 'heroes'
          ? 1
          : hub.selectedAction === 'heroes'
            ? 0.85
            : 0;

    const k = 1 - Math.exp(-damping * dt);
    this.state.offsetX += (targetX - this.state.offsetX) * k;
    this.state.offsetY += (targetY - this.state.offsetY) * k;
    this.state.zoom += (targetZoom - this.state.zoom) * k;
    this.state.lightBoost += (targetLight - this.state.lightBoost) * Math.min(1, k * 1.35);
    this.state.darkBoost += (targetDark - this.state.darkBoost) * Math.min(1, k * 1.35);
  }
}
