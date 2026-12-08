import { ARMILLARY_ORBITS, LIGHT_NODES, SPLIT_SUN, SUN_SHARDS } from '../hubConfig';
import type { CameraState, ImageProjection } from '../hubTypes';

export class LightingLayer {
  public render(
    ctx: CanvasRenderingContext2D,
    proj: ImageProjection,
    camera: CameraState,
    elapsed: number,
  ): void {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    this.drawVolumetricRays(ctx, proj, camera, elapsed);
    this.drawSplitSunCorona(ctx, proj, camera, elapsed);
    this.drawArmillaryGlints(ctx, proj, camera, elapsed);
    this.drawShardSparkles(ctx, proj, camera, elapsed);
    this.drawCityLights(ctx, proj, camera, elapsed);

    ctx.restore();
  }

  private drawVolumetricRays(
    ctx: CanvasRenderingContext2D,
    proj: ImageProjection,
    camera: CameraState,
    elapsed: number,
  ): void {
    // Warm sunlit god-rays radiating from the golden left half of the split sun
    const lx = proj.toScreenX(SPLIT_SUN.lightHalfX, 1.02);
    const ly = proj.toScreenY(SPLIT_SUN.centerY, 1.02);
    const maxLen = Math.hypot(proj.drawW * 0.52, proj.drawH * 0.72);
    const lBoost = 1 + camera.lightBoost * 0.55;

    const lightRays = [
      { angle: 2.04, spread: 0.075, alpha: 0.055, speed: 0.28, phase: 0.3 },
      { angle: 2.34, spread: 0.095, alpha: 0.05, speed: 0.22, phase: 1.9 },
      { angle: 2.66, spread: 0.085, alpha: 0.042, speed: 0.32, phase: 3.4 },
      { angle: 1.72, spread: 0.07, alpha: 0.048, speed: 0.25, phase: 4.7 },
    ];

    for (const r of lightRays) {
      const sway = Math.sin(elapsed * r.speed + r.phase) * 0.022;
      const pulse = 0.78 + Math.sin(elapsed * (r.speed * 1.6) + r.phase) * 0.22;
      const a1 = r.angle + sway - r.spread * 0.5;
      const a2 = r.angle + sway + r.spread * 0.5;
      const g = ctx.createRadialGradient(lx, ly, proj.drawW * 0.04, lx, ly, maxLen);
      g.addColorStop(0, `rgba(255, 228, 142, ${r.alpha * pulse * lBoost})`);
      g.addColorStop(0.5, `rgba(255, 202, 102, ${r.alpha * 0.38 * pulse * lBoost})`);
      g.addColorStop(1, 'rgba(255, 190, 88, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx + Math.cos(a1) * maxLen, ly + Math.sin(a1) * maxLen);
      ctx.lineTo(lx + Math.cos(a2) * maxLen, ly + Math.sin(a2) * maxLen);
      ctx.closePath();
      ctx.fill();
    }

    // Cool amethyst-sapphire twilight beams fanning gently toward the right cathedral
    const rx = proj.toScreenX(SPLIT_SUN.darkHalfX, 1.02);
    const ry = proj.toScreenY(SPLIT_SUN.centerY, 1.02);
    const dBoost = 1 + camera.darkBoost * 0.65;
    const darkRays = [
      { angle: 0.88, spread: 0.085, alpha: 0.038, speed: 0.24, phase: 1.1 },
      { angle: 1.24, spread: 0.075, alpha: 0.042, speed: 0.29, phase: 2.8 },
    ];
    for (const r of darkRays) {
      const sway = Math.cos(elapsed * r.speed + r.phase) * 0.02;
      const pulse = 0.76 + Math.sin(elapsed * (r.speed * 1.5) + r.phase) * 0.24;
      const a1 = r.angle + sway - r.spread * 0.5;
      const a2 = r.angle + sway + r.spread * 0.5;
      const g = ctx.createRadialGradient(rx, ry, proj.drawW * 0.04, rx, ry, maxLen * 0.9);
      g.addColorStop(0, `rgba(156, 128, 255, ${r.alpha * pulse * dBoost})`);
      g.addColorStop(0.5, `rgba(98, 178, 255, ${r.alpha * 0.35 * pulse * dBoost})`);
      g.addColorStop(1, 'rgba(82, 112, 224, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + Math.cos(a1) * maxLen * 0.9, ry + Math.sin(a1) * maxLen * 0.9);
      ctx.lineTo(rx + Math.cos(a2) * maxLen * 0.9, ry + Math.sin(a2) * maxLen * 0.9);
      ctx.closePath();
      ctx.fill();
    }
  }

  private drawSplitSunCorona(
    ctx: CanvasRenderingContext2D,
    proj: ImageProjection,
    camera: CameraState,
    elapsed: number,
  ): void {
    const sunR = proj.drawW * SPLIT_SUN.radius;
    const pulseL = 0.88 + Math.sin(elapsed * 1.1) * 0.12;
    const pulseR = 0.88 + Math.cos(elapsed * 0.98 + 0.9) * 0.12;

    // Golden molten solar half
    const lx = proj.toScreenX(SPLIT_SUN.lightHalfX, 1.02);
    const ly = proj.toScreenY(SPLIT_SUN.centerY, 1.02);
    const la = (0.19 + camera.lightBoost * 0.16) * pulseL;
    const lg = ctx.createRadialGradient(lx, ly, sunR * 0.25, lx, ly, sunR * 2.4);
    lg.addColorStop(0, `rgba(255, 242, 184, ${la})`);
    lg.addColorStop(0.42, `rgba(255, 198, 86, ${la * 0.44})`);
    lg.addColorStop(1, 'rgba(255, 165, 52, 0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(lx, ly, sunR * 2.4, 0, Math.PI * 2);
    ctx.fill();

    // Eclipsed amethyst-sapphire half
    const rx = proj.toScreenX(SPLIT_SUN.darkHalfX, 1.02);
    const ry = proj.toScreenY(SPLIT_SUN.centerY, 1.02);
    const ra = (0.21 + camera.darkBoost * 0.18) * pulseR;
    const rg = ctx.createRadialGradient(rx, ry, sunR * 0.44, rx, ry, sunR * 2.25);
    rg.addColorStop(0, `rgba(116, 178, 255, ${ra * 0.42})`);
    rg.addColorStop(0.36, `rgba(162, 92, 255, ${ra * 0.72})`);
    rg.addColorStop(0.72, `rgba(92, 146, 255, ${ra * 0.26})`);
    rg.addColorStop(1, 'rgba(64, 52, 168, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(rx, ry, sunR * 2.25, 0, Math.PI * 2);
    ctx.fill();
  }

  /** Delicate traveling highlights gliding softly around the painted celestial armillary rings */
  private drawArmillaryGlints(
    ctx: CanvasRenderingContext2D,
    proj: ImageProjection,
    camera: CameraState,
    elapsed: number,
  ): void {
    for (const o of ARMILLARY_ORBITS) {
      const cx = proj.toScreenX(o.cx, 1.02);
      const cy = proj.toScreenY(o.cy, 1.02);
      const rx = proj.drawW * o.rx;
      const ry = proj.drawW * o.ry;
      const head = elapsed * o.speed + o.phase;
      const boost = o.realm === 'light' ? 1 + camera.lightBoost * 0.65 : 1 + camera.darkBoost * 0.65;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(o.tilt);

      // Tapered luminous arc segments
      const steps = 10;
      for (let i = 0; i < steps; i++) {
        const t0 = i / steps;
        const t1 = (i + 1) / steps;
        const a0 = head - o.arcSpan * (1 - t0);
        const a1 = head - o.arcSpan * (1 - t1);
        const env = Math.sin(t0 * Math.PI);
        ctx.strokeStyle = `rgba(${o.color}, ${0.24 * env * boost})`;
        ctx.lineWidth = Math.max(1.2, proj.drawW * 0.0018 * env);
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, a0, a1);
        ctx.stroke();
      }

      // Tiny traveling starhead pearl on the ring
      const px = Math.cos(head) * rx;
      const py = Math.sin(head) * ry;
      const pr = Math.max(6, proj.drawW * 0.011);
      const pg = ctx.createRadialGradient(px, py, 0, px, py, pr);
      pg.addColorStop(0, `rgba(255, 255, 255, ${0.42 * boost})`);
      pg.addColorStop(0.4, `rgba(${o.color}, ${0.22 * boost})`);
      pg.addColorStop(1, `rgba(${o.color}, 0)`);
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  /** Subtle twinkling four-point flares across the fractured crystals suspended in the split sun */
  private drawShardSparkles(
    ctx: CanvasRenderingContext2D,
    proj: ImageProjection,
    camera: CameraState,
    elapsed: number,
  ): void {
    const boost = 1 + (camera.lightBoost + camera.darkBoost) * 0.35;
    SUN_SHARDS.forEach((s, idx) => {
      const wave = Math.sin(elapsed * (1.8 + (idx % 3) * 0.55) + idx * 1.65);
      if (wave < 0.25) return;
      const intensity = ((wave - 0.25) / 0.75) ** 2 * 0.65 * boost;
      const sx = proj.toScreenX(s.x, 1.03);
      const sy = proj.toScreenY(s.y, 1.03);
      const arm = Math.max(4, proj.drawW * (0.006 + (idx % 2) * 0.003) * (0.6 + intensity * 0.5));
      const isLeft = s.x < 0.5;
      const tint = isLeft ? '255, 240, 186' : '188, 224, 255';

      ctx.strokeStyle = `rgba(${tint}, ${intensity})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(sx - arm, sy);
      ctx.lineTo(sx + arm, sy);
      ctx.moveTo(sx, sy - arm * 1.15);
      ctx.lineTo(sx, sy + arm * 1.15);
      ctx.stroke();

      ctx.fillStyle = `rgba(255, 255, 255, ${intensity * 0.9})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.4, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  private drawCityLights(
    ctx: CanvasRenderingContext2D,
    proj: ImageProjection,
    camera: CameraState,
    elapsed: number,
  ): void {
    for (const node of LIGHT_NODES) {
      const sx = proj.toScreenX(node.x, 1.0);
      const sy = proj.toScreenY(node.y, 1.0);
      const realmBoost =
        node.realm === 'light'
          ? camera.lightBoost * 0.55
          : node.realm === 'dark'
            ? camera.darkBoost * 0.6
            : (camera.lightBoost + camera.darkBoost) * 0.25;

      const flicker =
        0.78 +
        Math.sin(elapsed * node.speed + node.phase) * 0.16 +
        Math.sin(elapsed * node.speed * 2.5 + node.phase * 1.4) * 0.06;

      const radius = proj.drawW * node.radius * (0.94 + flicker * 0.1 + realmBoost * 0.18);
      const alpha = node.intensity * flicker * (1 + realmBoost);

      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, radius);
      g.addColorStop(0, `rgba(${node.color}, ${alpha})`);
      g.addColorStop(0.45, `rgba(${node.color}, ${alpha * 0.34})`);
      g.addColorStop(1, `rgba(${node.color}, 0)`);

      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
