import { BANNER_GLOWS, BRIDGE_GLINTS, MIST_BANDS, WATERFALL_MISTS } from '../hubConfig';
import type { CameraState, ImageProjection } from '../hubTypes';

export class BannerAndAtmosphereLayer {
  public render(
    ctx: CanvasRenderingContext2D,
    proj: ImageProjection,
    camera: CameraState,
    elapsed: number,
  ): void {
    this.drawWaterfallShimmer(ctx, proj, elapsed);
    this.drawChasmClouds(ctx, proj, elapsed);
    this.drawBannerRipples(ctx, proj, camera, elapsed);
    this.drawBridgeGlints(ctx, proj, camera, elapsed);
  }

  /** Soft moving spray & specular light flowing downward along the city waterfalls */
  private drawWaterfallShimmer(
    ctx: CanvasRenderingContext2D,
    proj: ImageProjection,
    elapsed: number,
  ): void {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    for (const wf of WATERFALL_MISTS) {
      const cx = proj.toScreenX(wf.x, 1.01);
      const topY = proj.toScreenY(wf.y, 1.01);
      const w = proj.drawW * wf.width;
      const h = proj.drawH * wf.height;

      for (let i = 0; i < 2; i++) {
        const t = ((elapsed * wf.speed * 0.28 + wf.phase + i * 0.5) % 1 + 1) % 1;
        const env = Math.sin(t * Math.PI);
        const py = topY + t * h;
        const r = Math.max(w * 0.65, 10);
        const g = ctx.createRadialGradient(cx, py, 0, cx, py, r);
        g.addColorStop(0, `rgba(${wf.color}, ${0.14 * env})`);
        g.addColorStop(1, `rgba(${wf.color}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  /** Gentle sea of clouds drifting slowly across the lower abyss */
  private drawChasmClouds(
    ctx: CanvasRenderingContext2D,
    proj: ImageProjection,
    elapsed: number,
  ): void {
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';

    for (const m of MIST_BANDS) {
      const drift = Math.sin(elapsed * m.speed + m.phase) * m.driftAmp;
      const bob = Math.cos(elapsed * m.speed * 0.8 + m.phase) * 0.008;
      const cx = proj.toScreenX(m.x + drift, 1.15);
      const cy = proj.toScreenY(m.y + bob, 1.15);
      const rx = proj.drawW * m.rx;
      const ry = proj.drawH * m.ry;
      const pulse = 0.84 + Math.sin(elapsed * 0.36 + m.phase) * 0.16;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / Math.max(1, rx));
      const grad = ctx.createRadialGradient(0, 0, rx * 0.06, 0, 0, rx);
      grad.addColorStop(0, `rgba(${m.color}, ${m.alpha * pulse})`);
      grad.addColorStop(0.55, `rgba(${m.color}, ${m.alpha * 0.36 * pulse})`);
      grad.addColorStop(1, `rgba(${m.color}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  /** Discreet traveling light wave simulating wind gliding down the silk banners */
  private drawBannerRipples(
    ctx: CanvasRenderingContext2D,
    proj: ImageProjection,
    camera: CameraState,
    elapsed: number,
  ): void {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    for (const b of BANNER_GLOWS) {
      const cycle = ((elapsed * b.speed * 0.22 + b.phase) % 1 + 1) % 1;
      const env = Math.sin(cycle * Math.PI);
      const sway = Math.sin(elapsed * b.speed + b.phase) * (proj.drawW * 0.0025);
      const cx = proj.toScreenX(b.x, 1.0) + sway;
      const cy = proj.toScreenY(b.y + b.height * cycle, 1.0);
      const rx = proj.drawW * b.width * 0.85;
      const ry = proj.drawH * b.height * 0.24;
      const boost = b.realm === 'light' ? 1 + camera.lightBoost * 0.45 : 1 + camera.darkBoost * 0.45;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / Math.max(1, rx));
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      g.addColorStop(0, `rgba(${b.color}, ${0.22 * env * boost})`);
      g.addColorStop(1, `rgba(${b.color}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  /** Discreet traveling light glints across the connecting arched viaducts */
  private drawBridgeGlints(
    ctx: CanvasRenderingContext2D,
    proj: ImageProjection,
    camera: CameraState,
    elapsed: number,
  ): void {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    for (const bg of BRIDGE_GLINTS) {
      const cycle = ((elapsed * 0.12 + bg.phase) % 1 + 1) % 1;
      const envelope = Math.sin(cycle * Math.PI);
      if (envelope <= 0.05) continue;

      const x = bg.x1 + (bg.x2 - bg.x1) * cycle;
      const sx = proj.toScreenX(x, 1.01);
      const sy = proj.toScreenY(bg.y, 1.01);
      const r = proj.drawW * 0.015;

      let rgb = '240, 248, 255';
      let boost = 1;
      if (bg.realm === 'light') {
        rgb = '255, 228, 146';
        boost = 1 + camera.lightBoost * 0.6;
      } else if (bg.realm === 'dark') {
        rgb = '126, 224, 255';
        boost = 1 + camera.darkBoost * 0.6;
      }

      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
      g.addColorStop(0, `rgba(${rgb}, ${0.34 * envelope * boost})`);
      g.addColorStop(0.5, `rgba(${rgb}, ${0.12 * envelope * boost})`);
      g.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}
