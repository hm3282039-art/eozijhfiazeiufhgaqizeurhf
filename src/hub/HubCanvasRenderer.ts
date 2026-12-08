import { applyCanvasSmoothing } from '../core/graphicsPrefs';
import { playerStore } from '../core/store';
import { CAMERA_CONFIG, HUB_ASSET_DEFAULT_SIZE, HUB_BACKGROUND_ASSET } from './hubConfig';
import type { HubState } from './hubState';
import type { HubRealm, ImageProjection } from './hubTypes';
import { CameraController } from './effects/cameraController';
import { LightingLayer } from './effects/lightingLayer';
import { BannerAndAtmosphereLayer } from './effects/bannerLayer';
import { ParticleSystem } from './effects/particleSystem';
import { RippleLayer } from './effects/rippleLayer';
import { HubAmbientDetailsLayer } from './effects/hubAmbientDetails';

export class HubCanvasRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly hubState: HubState;

  private readonly camera = new CameraController();
  private readonly lighting = new LightingLayer();
  private readonly atmosphere = new BannerAndAtmosphereLayer();
  private readonly ambientDetails = new HubAmbientDetailsLayer();
  private readonly particles = new ParticleSystem();
  private readonly ripples = new RippleLayer();

  private readonly bgImage = new Image();
  private imageLoaded = false;
  private imageFade = 0;

  private rafId = 0;
  private readyTimeoutId = 0;
  private lastTimestamp = 0;
  private elapsed = 0;
  private viewW = 1;
  private viewH = 1;
  private dpr = 1;
  private reducedMotion = false;
  private lastProjection: ImageProjection | null = null;
  private motionQuery: MediaQueryList;

  private readonly handleResizeBound: () => void;
  private readonly handleMotionChangeBound: (ev: MediaQueryListEvent) => void;

  constructor(canvas: HTMLCanvasElement, hubState: HubState) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('2D rendering context unavailable');
    }
    this.ctx = ctx;
    this.hubState = hubState;

    this.motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.reducedMotion = this.motionQuery.matches;

    this.handleResizeBound = () => this.resize();
    this.handleMotionChangeBound = (ev: MediaQueryListEvent) => {
      this.reducedMotion = ev.matches;
    };

    this.bgImage.decoding = 'async';
    this.bgImage.addEventListener('load', () => {
      this.imageLoaded = true;
      this.hubState.setReady(true);
    });
    this.bgImage.addEventListener('error', () => {
      this.hubState.setReady(true);
    });
    this.bgImage.src = HUB_BACKGROUND_ASSET;
    if (this.bgImage.complete && this.bgImage.naturalWidth > 0) {
      this.imageLoaded = true;
      this.hubState.setReady(true);
    }
    this.readyTimeoutId = window.setTimeout(() => this.hubState.setReady(true), 600);
  }

  public start(): void {
    this.resize();
    window.addEventListener('resize', this.handleResizeBound, { passive: true });
    this.motionQuery.addEventListener('change', this.handleMotionChangeBound);

    this.lastTimestamp = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - this.lastTimestamp) / 1000));
      this.lastTimestamp = now;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
    window.clearTimeout(this.readyTimeoutId);
    window.removeEventListener('resize', this.handleResizeBound);
    this.motionQuery.removeEventListener('change', this.handleMotionChangeBound);
  }

  public emitSelectionPulse(clientX: number, clientY: number, realm: HubRealm): void {
    const rect = this.canvas.getBoundingClientRect();
    const localX = clientX - rect.left;
    const localY = clientY - rect.top;

    this.ripples.trigger(localX, localY, realm, this.viewW);

    if (this.lastProjection && !this.reducedMotion) {
      const { drawX, drawY, drawW, drawH } = this.lastProjection;
      const nx = (localX - drawX) / Math.max(1, drawW);
      const ny = (localY - drawY) / Math.max(1, drawH);
      this.particles.spawnSelectionBurst(nx, ny, realm);
    }
  }

  private resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.viewW = Math.max(1, rect.width || window.innerWidth);
    this.viewH = Math.max(1, rect.height || window.innerHeight);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.round(this.viewW * this.dpr);
    this.canvas.height = Math.round(this.viewH * this.dpr);
  }

  private computeProjection(): ImageProjection {
    const imgW =
      this.imageLoaded && this.bgImage.naturalWidth > 0
        ? this.bgImage.naturalWidth
        : HUB_ASSET_DEFAULT_SIZE.width;
    const imgH =
      this.imageLoaded && this.bgImage.naturalHeight > 0
        ? this.bgImage.naturalHeight
        : HUB_ASSET_DEFAULT_SIZE.height;
    const imgRatio = imgW / imgH;
    const viewRatio = this.viewW / this.viewH;

    const zoom = this.camera.state.zoom;
    let drawW: number;
    let drawH: number;
    if (viewRatio > imgRatio) {
      drawW = this.viewW * zoom;
      drawH = drawW / imgRatio;
    } else {
      drawH = this.viewH * zoom;
      drawW = drawH * imgRatio;
    }

    // Protect the colossal Split Sun & Armillary Rings vertically on ultrawide displays
    const extraX = Math.max(0, drawW - this.viewW);
    const extraY = Math.max(0, drawH - this.viewH);
    const verticalAnchor = viewRatio > imgRatio ? 0.28 : 0.48;

    const maxSafePanX = Math.min(extraX * 0.48, this.viewW * CAMERA_CONFIG.maxPanX);
    const maxSafePanY = Math.min(extraY * 0.44, this.viewH * CAMERA_CONFIG.maxPanY);
    const panPxX = -this.camera.state.offsetX * maxSafePanX;
    const panPxY = -this.camera.state.offsetY * maxSafePanY;

    const drawX = (this.viewW - drawW) * 0.5 + panPxX;
    const drawY = (this.viewH - drawH) * verticalAnchor + panPxY;

    return {
      drawX,
      drawY,
      drawW,
      drawH,
      viewW: this.viewW,
      viewH: this.viewH,
      toScreenX: (nx: number, depth = 1) =>
        (this.viewW - drawW) * 0.5 + nx * drawW + panPxX * depth,
      toScreenY: (ny: number, depth = 1) =>
        (this.viewH - drawH) * verticalAnchor + ny * drawH + panPxY * depth,
    };
  }

  private update(dt: number): void {
    const animDt = this.reducedMotion ? dt * 0.15 : dt;
    this.elapsed += animDt;

    if (this.imageLoaded && this.imageFade < 1) {
      this.imageFade = Math.min(1, this.imageFade + dt * 2.5);
    }

    this.camera.update(dt, this.elapsed, this.hubState.snapshot, this.reducedMotion);
    this.ambientDetails.update(animDt, this.elapsed);
    this.particles.update(animDt, this.elapsed);
    this.ripples.update(dt);
  }

  /** #057 Starts a plunging camera zoom left (light) or right (dark) before entering the screen. */
  public startPlunge(realm: HubRealm): void {
    this.camera.startPlunge(realm);
  }

  /** #063 Emits gentle golden dust (left) or sapphire fireflies (right) under the pointer. */
  public emitCursorTrail(clientX: number, clientY: number): void {
    if (this.reducedMotion) return;
    const proj = this.lastProjection;
    if (!proj) return;
    const nx = (clientX - proj.drawX) / proj.drawW;
    const ny = (clientY - proj.drawY) / proj.drawH;
    if (nx < 0 || nx > 1 || ny < 0 || ny > 1) return;
    this.particles.spawnCursorTrail(nx, ny);
  }

  /** #065 Emits a relaxing golden/celestial water ripple anywhere the player clicks in the Hub sky. */
  public emitSkyRipple(clientX: number, clientY: number, realm: HubRealm): void {
    this.ripples.triggerSkyRipple(clientX, clientY, realm, this.viewW);
    const proj = this.lastProjection;
    if (!proj) return;
    const nx = Math.max(0.02, Math.min(0.98, (clientX - proj.drawX) / proj.drawW));
    const ny = Math.max(0.02, Math.min(0.98, (clientY - proj.drawY) / proj.drawH));
    this.particles.spawnSkySpark(nx, ny, realm);
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    applyCanvasSmoothing(ctx, playerStore.snapshot.pixelCrisp);

    this.drawBackdropFallback(ctx);

    const proj = this.computeProjection();
    this.lastProjection = proj;

    if (this.imageLoaded) {
      ctx.save();
      ctx.globalAlpha = this.imageFade;
      ctx.drawImage(this.bgImage, proj.drawX, proj.drawY, proj.drawW, proj.drawH);
      ctx.restore();
    }

    // Subtle filmic ambient layers calibrated onto the citadel
    this.atmosphere.render(ctx, proj, this.camera.state, this.elapsed);
    this.ambientDetails.render(
      ctx,
      proj,
      this.camera.state,
      this.elapsed,
      playerStore.snapshot.hubRealTimeTint,
    );
    this.lighting.render(ctx, proj, this.camera.state, this.elapsed);
    this.particles.render(ctx, proj, this.camera.state);
    this.ripples.render(ctx);

    this.drawRealmFocusWash(ctx);
  }

  private drawBackdropFallback(ctx: CanvasRenderingContext2D): void {
    const grad = ctx.createLinearGradient(0, 0, this.viewW, 0);
    grad.addColorStop(0, '#4a3824');
    grad.addColorStop(0.45, '#7a5d3b');
    grad.addColorStop(0.5, '#9ec9e8');
    grad.addColorStop(0.55, '#2b204d');
    grad.addColorStop(1, '#100d24');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.viewW, this.viewH);
  }

  private drawRealmFocusWash(ctx: CanvasRenderingContext2D): void {
    const { lightBoost, darkBoost } = this.camera.state;
    if (lightBoost < 0.01 && darkBoost < 0.01) return;

    ctx.save();
    if (lightBoost > 0.01) {
      const g = ctx.createLinearGradient(0, 0, this.viewW, 0);
      g.addColorStop(0, `rgba(255, 212, 118, ${0.08 * lightBoost})`);
      g.addColorStop(0.46, 'rgba(0, 0, 0, 0)');
      g.addColorStop(1, `rgba(8, 6, 20, ${0.18 * lightBoost})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }
    if (darkBoost > 0.01) {
      const g = ctx.createLinearGradient(0, 0, this.viewW, 0);
      g.addColorStop(0, `rgba(14, 10, 6, ${0.18 * darkBoost})`);
      g.addColorStop(0.54, 'rgba(0, 0, 0, 0)');
      g.addColorStop(1, `rgba(116, 178, 255, ${0.09 * darkBoost})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }
    ctx.restore();
  }
}
