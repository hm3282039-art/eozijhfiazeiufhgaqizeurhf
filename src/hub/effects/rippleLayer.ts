import type { HubRealm, SelectionRipple } from '../hubTypes';

/**
 * Renders an expanding celestial astrolabe ring burst when CAMPAGNE or HÉROS is selected.
 */
export class RippleLayer {
  private ripples: Array<SelectionRipple & { circular?: boolean }> = [];

  public trigger(x: number, y: number, realm: HubRealm, viewW: number): void {
    this.ripples.push({
      x,
      y,
      radius: 36,
      maxRadius: Math.max(220, Math.min(440, viewW * 0.28)),
      rotation: Math.random() * Math.PI,
      life: 0,
      maxLife: 1.05,
      realm,
    });
  }

  /** #065 Soft relaxing circular golden/water ripple when clicking anywhere in the Hub sky. */
  public triggerSkyRipple(x: number, y: number, realm: HubRealm, viewW: number): void {
    const baseMax = Math.max(96, Math.min(190, viewW * 0.12));
    this.ripples.push({
      x,
      y,
      radius: 8,
      maxRadius: baseMax,
      rotation: Math.random() * Math.PI,
      life: 0,
      maxLife: 1.15,
      realm,
      circular: true,
    });
    // Concentric second softer wave
    this.ripples.push({
      x,
      y,
      radius: 2,
      maxRadius: baseMax * 0.62,
      rotation: Math.random() * Math.PI,
      life: 0,
      maxLife: 0.88,
      realm,
      circular: true,
    });
  }

  public update(dt: number): void {
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.life += dt;
      if (r.life >= r.maxLife) {
        this.ripples.splice(i, 1);
        continue;
      }
      const easeOut = 1 - Math.pow(1 - r.life / r.maxLife, 3.2);
      const startR = r.circular ? 6 : 36;
      r.radius = startR + (r.maxRadius - startR) * easeOut;
      r.rotation += (r.realm === 'light' ? 0.45 : -0.45) * dt;
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    if (this.ripples.length === 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    for (const r of this.ripples) {
      const p = r.life / r.maxLife;
      const alpha = (1 - p) * (1 - p);
      const primary = r.realm === 'light' ? '255, 224, 134' : '128, 214, 255';
      const secondary = r.realm === 'light' ? '255, 248, 214' : '184, 134, 255';

      // Initial soft radial flare flash
      if (p < 0.45) {
        const flashA = (1 - p / 0.45) * 0.28;
        const fr = r.radius * 0.72;
        const fg = ctx.createRadialGradient(r.x, r.y, 0, r.x, r.y, fr);
        fg.addColorStop(0, `rgba(${secondary}, ${flashA})`);
        fg.addColorStop(1, `rgba(${primary}, 0)`);
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(r.x, r.y, fr, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft wide water-light shockwave (circular for sky ripples #065, elliptical for button clicks)
      if (r.circular) {
        const skyCol = r.realm === 'light' ? '255, 224, 134' : '188, 226, 255';
        ctx.strokeStyle = `rgba(${skyCol}, ${alpha * 0.34})`;
        ctx.lineWidth = Math.max(1, (1 - p) * 4.5);
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 250, 226, ${alpha * 0.65})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius * 0.94, 0, Math.PI * 2);
        ctx.stroke();
        continue;
      }

      const ry = r.radius * 0.42;
      ctx.strokeStyle = `rgba(${primary}, ${alpha * 0.36})`;
      ctx.lineWidth = Math.max(1.2, (1 - p) * 9);
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, r.radius, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Razor-thin outer hairline ring
      ctx.strokeStyle = `rgba(${secondary}, ${alpha * 0.78})`;
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, r.radius * 0.96, ry * 0.96, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Inner counter-spaced astrolabe ring with fine tick marks
      const irx = r.radius * 0.76;
      const iry = ry * 0.76;
      ctx.strokeStyle = `rgba(${primary}, ${alpha * 0.48})`;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, irx, iry, 0, 0, Math.PI * 2);
      ctx.stroke();

      const ticks = 12;
      ctx.beginPath();
      for (let t = 0; t < ticks; t++) {
        const a = r.rotation + (t / ticks) * Math.PI * 2;
        const cos = Math.cos(a);
        const sin = Math.sin(a);
        ctx.moveTo(r.x + cos * irx * 0.94, r.y + sin * iry * 0.94);
        ctx.lineTo(r.x + cos * irx * 1.07, r.y + sin * iry * 1.07);
      }
      ctx.stroke();
    }

    ctx.restore();
  }
}
