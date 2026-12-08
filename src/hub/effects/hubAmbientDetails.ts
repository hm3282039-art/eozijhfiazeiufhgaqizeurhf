import { SUN_SHARDS } from '../hubConfig';
import type { CameraState, ImageProjection } from '../hubTypes';

interface HubSkyBird {
  x: number;
  y: number;
  baseY: number;
  vx: number;
  flapSpeed: number;
  phase: number;
  scale: number;
  realm: 'light' | 'dark';
}

interface HubPixelCloud {
  x: number;
  y: number;
  vx: number;
  w: number;
  h: number;
  layer: 0 | 1;
  alpha: number;
  seed: number;
}

interface FoamBubble {
  fallIdx: number;
  rx: number; // -0.5..0.5 of fall width
  life: number;
  maxLife: number;
  size: number;
  vy: number;
}

/** 3 small astrolabe discs calibrated to public/assets/hub/citadel-split-sun-px.png (#061). */
const SMALL_ASTRO_DISCS: ReadonlyArray<{
  x: number;
  y: number;
  r: number; // relative to drawW
  speed: number;
  color: string;
  secondary: string;
  runes: number;
}> = [
  { x: 0.391, y: 0.132, r: 0.021, speed: 0.42, color: '255, 232, 148', secondary: '255, 250, 214', runes: 8 },
  { x: 0.502, y: 0.056, r: 0.016, speed: -0.55, color: '255, 240, 186', secondary: '154, 232, 255', runes: 6 },
  { x: 0.608, y: 0.132, r: 0.021, speed: -0.4, color: '188, 174, 255', secondary: '132, 224, 255', runes: 8 },
];

/** Bases of the 3 left waterfalls + right mini-fall for pixel foam animation (#060). */
const WATERFALL_BASES: ReadonlyArray<{ x: number; y: number; w: number; color: string }> = [
  { x: 0.171, y: 0.728, w: 0.046, color: '226, 250, 255' },
  { x: 0.244, y: 0.706, w: 0.036, color: '230, 252, 255' },
  { x: 0.308, y: 0.674, w: 0.026, color: '234, 252, 255' },
  { x: 0.722, y: 0.802, w: 0.015, color: '186, 226, 255' },
];

/** Returns a subtle optional real-time day/night tint grade based on local clock hour (#058). */
export function computeRealTimeHubTint(hour = new Date().getHours()): {
  label: string;
  topColor: string;
  bottomColor: string;
  blend: GlobalCompositeOperation;
} {
  if (hour >= 5 && hour < 9) {
    // Dawn rose-gold wash
    return {
      label: 'Aube',
      topColor: 'rgba(255, 168, 142, 0.09)',
      bottomColor: 'rgba(255, 206, 132, 0.06)',
      blend: 'screen',
    };
  }
  if (hour >= 9 && hour < 17) {
    // Crisp sunlit zenith
    return {
      label: 'Jour',
      topColor: 'rgba(255, 242, 202, 0.05)',
      bottomColor: 'rgba(180, 220, 255, 0.03)',
      blend: 'screen',
    };
  }
  if (hour >= 17 && hour < 21) {
    // Warm amber-violet twilight
    return {
      label: 'Crépuscule',
      topColor: 'rgba(218, 110, 96, 0.1)',
      bottomColor: 'rgba(116, 62, 164, 0.09)',
      blend: 'soft-light',
    };
  }
  // Calm starlit night
  return {
    label: 'Nuit',
    topColor: 'rgba(16, 24, 68, 0.18)',
    bottomColor: 'rgba(10, 12, 42, 0.14)',
    blend: 'multiply',
  };
}

/**
 * Pure-canvas living pixel-art details calibrated to the Split-Sun Hub (#053–#061):
 * - #053 Distant miniature pixel birds (left) & shadow drakes (right)
 * - #054 Slow drifting layered pixel clouds beneath the two central floating islands
 * - #055 Subtle crackling lightning along the Split-Sun zigzag fissure every 6–10s
 * - #058 Optional subtle real-time clock day/night tint
 * - #059 Animated water reflections in the right cathedral sapphire basin
 * - #060 Animated pixelated waterfall foam at the feet of the 3 left cascades
 * - #061 Rotating fine rune halos around the 3 small astrolabe discs
 */
export class HubAmbientDetailsLayer {
  private birds: HubSkyBird[] = [];
  private clouds: HubPixelCloud[] = [];
  private foam: FoamBubble[] = [];

  private boltCooldown = 4.2;
  private boltTimer = 0;
  private boltDuration = 0.34;
  private boltJitter: Array<{ dx: number; dy: number }> = [];
  private branchIdx = 3;
  private branchDir = 1;

  constructor() {
    this.seedBirds();
    this.seedClouds();
    this.seedFoam();
  }

  private seedBirds(): void {
    // Distant tiny sunlit birds gliding between left floating spires
    for (let i = 0; i < 5; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      const by = 0.24 + (i % 4) * 0.068 + Math.random() * 0.02;
      this.birds.push({
        x: 0.14 + Math.random() * 0.28,
        y: by,
        baseY: by,
        vx: dir * (0.009 + Math.random() * 0.007),
        flapSpeed: 4.8 + Math.random() * 2.4,
        phase: Math.random() * Math.PI * 2,
        scale: 0.72 + Math.random() * 0.42,
        realm: 'light',
      });
    }
    // Distant miniature shadow drakes soaring across the nocturnal right towers
    for (let i = 0; i < 4; i++) {
      const dir = i % 2 === 0 ? -1 : 1;
      const by = 0.23 + i * 0.066 + Math.random() * 0.02;
      this.birds.push({
        x: 0.58 + Math.random() * 0.26,
        y: by,
        baseY: by,
        vx: dir * (0.0085 + Math.random() * 0.0065),
        flapSpeed: 3.1 + Math.random() * 1.4,
        phase: Math.random() * Math.PI * 2,
        scale: 0.85 + Math.random() * 0.45,
        realm: 'dark',
      });
    }
  }

  private seedClouds(): void {
    // Slow layered pixel-art cloud puffs drifting beneath the two central floating islands (#054)
    const specs: ReadonlyArray<{ x: number; y: number; w: number; h: number; layer: 0 | 1; vx: number }> = [
      { x: 0.34, y: 0.755, w: 0.068, h: 0.02, layer: 0, vx: 0.0034 },
      { x: 0.44, y: 0.79, w: 0.082, h: 0.024, layer: 1, vx: 0.0046 },
      { x: 0.52, y: 0.768, w: 0.064, h: 0.019, layer: 0, vx: 0.0029 },
      { x: 0.59, y: 0.815, w: 0.086, h: 0.024, layer: 1, vx: 0.0042 },
      { x: 0.66, y: 0.772, w: 0.062, h: 0.018, layer: 0, vx: 0.0031 },
      { x: 0.39, y: 0.848, w: 0.095, h: 0.025, layer: 1, vx: 0.005 },
      { x: 0.54, y: 0.865, w: 0.09, h: 0.024, layer: 1, vx: 0.0038 },
      { x: 0.47, y: 0.725, w: 0.052, h: 0.015, layer: 0, vx: 0.0025 },
    ];
    specs.forEach((s, i) => {
      this.clouds.push({
        ...s,
        alpha: s.layer === 0 ? 0.22 : 0.28,
        seed: i * 1.73,
      });
    });
  }

  private seedFoam(): void {
    for (let fi = 0; fi < WATERFALL_BASES.length; fi++) {
      const count = fi === 3 ? 5 : 10 - fi;
      for (let i = 0; i < count; i++) {
        this.foam.push({
          fallIdx: fi,
          rx: (Math.random() - 0.5),
          life: Math.random() * 1.2,
          maxLife: 0.85 + Math.random() * 0.75,
          size: 1.4 + Math.random() * 1.8,
          vy: -(0.006 + Math.random() * 0.011),
        });
      }
    }
  }

  private triggerFissureBolt(): void {
    this.boltTimer = this.boltDuration;
    this.boltCooldown = 6.0 + Math.random() * 4.0; // Every 6–10 seconds (#055)
    this.boltJitter = SUN_SHARDS.map(() => ({
      dx: (Math.random() - 0.5) * 0.012,
      dy: (Math.random() - 0.5) * 0.008,
    }));
    this.branchIdx = 1 + Math.floor(Math.random() * (SUN_SHARDS.length - 3));
    this.branchDir = Math.random() > 0.5 ? 1 : -1;
  }

  public update(dt: number, elapsed: number): void {
    // #053 Distant birds & drakes
    for (const b of this.birds) {
      b.x += b.vx * dt;
      b.y = b.baseY + Math.sin(elapsed * 0.95 + b.phase) * 0.011;
      if (b.realm === 'light') {
        if (b.x > 0.455) b.x = 0.11;
        else if (b.x < 0.11) b.x = 0.455;
      } else {
        if (b.x > 0.855) b.x = 0.545;
        else if (b.x < 0.545) b.x = 0.855;
      }
    }

    // #054 Slow drifting pixel clouds under the 2 central islands
    for (const c of this.clouds) {
      c.x += c.vx * dt;
      if (c.x > 0.72) c.x = 0.28;
    }

    // #055 Subtle Split-Sun fissure lightning every 6–10s
    if (this.boltTimer > 0) {
      this.boltTimer = Math.max(0, this.boltTimer - dt);
    } else {
      this.boltCooldown -= dt;
      if (this.boltCooldown <= 0) {
        this.triggerFissureBolt();
      }
    }

    // #060 Waterfall base foam bubbles
    for (const f of this.foam) {
      f.life += dt;
      if (f.life >= f.maxLife) {
        f.life = 0;
        f.rx = Math.random() - 0.5;
        f.size = 1.4 + Math.random() * 1.9;
      }
    }
  }

  public render(
    ctx: CanvasRenderingContext2D,
    proj: ImageProjection,
    camera: CameraState,
    elapsed: number,
    realTimeTintEnabled: boolean,
  ): void {
    const px = Math.max(1.5, Math.round(proj.drawW / 680));

    this.drawSmallAstrolabeRunes(ctx, proj, camera, elapsed, px);
    this.drawFissureLightning(ctx, proj, elapsed, px);
    this.drawDistantBirds(ctx, proj, elapsed, px);
    this.drawDriftingPixelClouds(ctx, proj, elapsed, px);
    this.drawWaterfallFoam(ctx, proj, elapsed, px);
    this.drawCathedralBasinReflections(ctx, proj, camera, elapsed, px);

    if (realTimeTintEnabled) {
      this.drawRealTimeTint(ctx, proj);
    }
  }

  /** #061 Fine rotating rune halos around the 3 small astrolabe discs. */
  private drawSmallAstrolabeRunes(
    ctx: CanvasRenderingContext2D,
    proj: ImageProjection,
    camera: CameraState,
    elapsed: number,
    px: number,
  ): void {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const boost = 1 + (camera.lightBoost + camera.darkBoost) * 0.25;

    for (let idx = 0; idx < SMALL_ASTRO_DISCS.length; idx++) {
      const d = SMALL_ASTRO_DISCS[idx];
      const cx = proj.toScreenX(d.x, 1.0);
      const cy = proj.toScreenY(d.y, 1.0);
      const rad = d.r * proj.drawW;
      const pulse = 0.34 + Math.sin(elapsed * 2.1 + idx * 1.6) * 0.1;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(elapsed * d.speed);
      ctx.strokeStyle = `rgba(${d.color}, ${pulse * boost})`;
      ctx.lineWidth = Math.max(1, px * 0.55);
      ctx.setLineDash([px * 2.2, px * 2.2]);
      ctx.beginPath();
      ctx.arc(0, 0, rad * 1.24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Orbiting pixel rune ticks
      ctx.fillStyle = `rgba(${d.secondary}, ${Math.min(0.85, (pulse + 0.22) * boost)})`;
      for (let i = 0; i < d.runes; i++) {
        const a = (i / d.runes) * Math.PI * 2;
        const rx = Math.round(Math.cos(a) * rad * 1.42);
        const ry = Math.round(Math.sin(a) * rad * 1.42);
        ctx.fillRect(rx - Math.round(px * 0.5), ry - Math.round(px * 0.5), px, px);
        if (i % 2 === 0) {
          ctx.fillRect(rx + Math.round(Math.cos(a) * px), ry + Math.round(Math.sin(a) * px), px, px);
        }
      }
      ctx.restore();

      // Inner counter-rotating subtle hairline ring
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-elapsed * d.speed * 1.45);
      ctx.strokeStyle = `rgba(${d.secondary}, ${pulse * 0.65})`;
      ctx.lineWidth = Math.max(0.8, px * 0.4);
      ctx.setLineDash([px * 1.5, px * 3]);
      ctx.beginPath();
      ctx.arc(0, 0, rad * 0.86, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  /** #055 Subtle crackling lightning bolt down the Split-Sun zigzag fissure every 6–10s. */
  private drawFissureLightning(
    ctx: CanvasRenderingContext2D,
    proj: ImageProjection,
    elapsed: number,
    px: number,
  ): void {
    if (this.boltTimer <= 0 || this.boltJitter.length === 0) return;
    const progress = 1 - this.boltTimer / this.boltDuration; // 0 -> 1
    // Double-flicker envelope so it feels like real celestial static
    const flicker =
      progress < 0.2
        ? progress / 0.2
        : progress < 0.36
          ? 0.25
          : progress < 0.56
            ? 0.95
            : Math.max(0, (1 - progress) / 0.44);
    if (flicker <= 0.04) return;

    const pts = SUN_SHARDS.map((p, i) => ({
      x: proj.toScreenX(p.x + this.boltJitter[i].dx * 0.45, 1.0),
      y: proj.toScreenY(p.y + this.boltJitter[i].dy * 0.4, 1.0),
    }));

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Soft bloom along central fissure
    const mid = pts[3];
    const g = ctx.createRadialGradient(mid.x, mid.y, 4, mid.x, mid.y, proj.drawW * 0.095);
    g.addColorStop(0, `rgba(255, 248, 224, ${0.32 * flicker})`);
    g.addColorStop(0.5, `rgba(174, 224, 255, ${0.14 * flicker})`);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(mid.x, mid.y, proj.drawW * 0.095, 0, Math.PI * 2);
    ctx.fill();

    // Outer cyan-gold crackle stroke
    ctx.strokeStyle =
      Math.sin(elapsed * 80) > 0
        ? `rgba(255, 228, 138, ${0.62 * flicker})`
        : `rgba(148, 224, 255, ${0.62 * flicker})`;
    ctx.lineWidth = px * 2.1;
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();

    // Razor-crisp white core bolt
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.9 * flicker})`;
    ctx.lineWidth = Math.max(1, px * 0.85);
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();

    // Small lateral pixel fork spark
    const forkOrigin = pts[this.branchIdx];
    const forkLen = proj.drawW * 0.026 * this.branchDir;
    ctx.strokeStyle =
      this.branchDir < 0
        ? `rgba(255, 234, 152, ${0.72 * flicker})`
        : `rgba(182, 166, 255, ${0.72 * flicker})`;
    ctx.lineWidth = Math.max(1, px * 0.7);
    ctx.beginPath();
    ctx.moveTo(forkOrigin.x, forkOrigin.y);
    ctx.lineTo(forkOrigin.x + forkLen * 0.52, forkOrigin.y + proj.drawH * 0.014);
    ctx.lineTo(forkOrigin.x + forkLen, forkOrigin.y + proj.drawH * 0.006);
    ctx.stroke();

    ctx.restore();
  }

  /** #053 Distant tiny pixel birds (solar left) & shadow drakes (eclipse right). */
  private drawDistantBirds(
    ctx: CanvasRenderingContext2D,
    proj: ImageProjection,
    elapsed: number,
    px: number,
  ): void {
    ctx.save();
    for (const b of this.birds) {
      const sx = Math.round(proj.toScreenX(b.x, 1.04));
      const sy = Math.round(proj.toScreenY(b.y, 1.04));
      const u = Math.max(1, Math.round(px * 0.65 * b.scale));
      const flap = Math.sin(elapsed * b.flapSpeed + b.phase);
      const wingY = flap > 0.25 ? -u : flap < -0.35 ? u : 0;

      // Soft fade near realm edges
      const edgeFade =
        b.realm === 'light'
          ? Math.min(1, (b.x - 0.11) / 0.05, (0.455 - b.x) / 0.05)
          : Math.min(1, (b.x - 0.545) / 0.05, (0.855 - b.x) / 0.05);
      ctx.globalAlpha = Math.max(0, edgeFade) * (b.realm === 'light' ? 0.68 : 0.72);

      if (b.realm === 'light') {
        // Warm golden-ivory pixel gull silhouette
        ctx.fillStyle = '#fff5cf';
        ctx.fillRect(sx, sy, u, u);
        ctx.fillRect(sx - u, sy + wingY, u, u);
        ctx.fillRect(sx - u * 2, sy + wingY * 2, u, u);
        ctx.fillRect(sx + u, sy + wingY, u, u);
        ctx.fillRect(sx + u * 2, sy + wingY * 2, u, u);
      } else {
        // Distant miniature eclipse drake with subtle violet-cyan wing rim
        const dir = b.vx >= 0 ? 1 : -1;
        ctx.fillStyle = '#1b1636';
        ctx.fillRect(sx - u, sy, u * 3, u);
        ctx.fillRect(sx - u * 2, sy + wingY, u * 2, u);
        ctx.fillRect(sx - u * 3, sy + wingY * 2, u, u);
        ctx.fillRect(sx + u * 2, sy + wingY, u * 2, u);
        ctx.fillRect(sx + u * 3, sy + wingY * 2, u, u);
        // Tiny trailing tail
        ctx.fillRect(sx - dir * u * 2, sy + u, u, u);
        // Moonlight glint along wing edge
        ctx.fillStyle = '#a4c8ff';
        ctx.globalAlpha *= 0.55;
        ctx.fillRect(sx - u * 2, sy + wingY - 1, u, 1);
        ctx.fillRect(sx + u * 2, sy + wingY - 1, u, 1);
      }
    }
    ctx.restore();
  }

  /** #054 Slow layered soft pixel-art cloud wisps drifting beneath the two central floating islands. */
  private drawDriftingPixelClouds(
    ctx: CanvasRenderingContext2D,
    proj: ImageProjection,
    elapsed: number,
    px: number,
  ): void {
    ctx.save();
    for (const c of this.clouds) {
      const edgeFade = Math.min(1, (c.x - 0.28) / 0.09, (0.72 - c.x) / 0.09);
      if (edgeFade <= 0.02) continue;

      const cx = proj.toScreenX(c.x, c.layer === 0 ? 1.05 : 1.12);
      const cy = proj.toScreenY(
        c.y + Math.sin(elapsed * 0.45 + c.seed) * 0.003,
        c.layer === 0 ? 1.05 : 1.12,
      );
      const cw = c.w * proj.drawW;
      const ch = Math.max(px * 3, c.h * proj.drawH);

      // Blend hue cleanly from warm cream-gold on left to twilight lavender on right
      const t = Math.max(0, Math.min(1, (c.x - 0.43) / 0.14));
      const rTop = Math.round(255 * (1 - t) + 168 * t);
      const gTop = Math.round(234 * (1 - t) + 154 * t);
      const bTop = Math.round(192 * (1 - t) + 216 * t);

      // Soft multi-puff cloud wisps that blend seamlessly into the pixel-art sea of clouds
      const puffs: ReadonlyArray<[number, number, number, number]> = [
        [-0.26, 0.06, 0.34, 0.48],
        [0.0, -0.14, 0.42, 0.62],
        [0.24, 0.04, 0.32, 0.46],
        [0.04, 0.14, 0.52, 0.42],
      ];
      for (const [ox, oy, rx, ry] of puffs) {
        const pxX = cx + ox * cw;
        const pxY = cy + oy * ch;
        const radX = cw * rx;
        const radY = ch * ry;
        const g = ctx.createRadialGradient(pxX, pxY, radX * 0.05, pxX, pxY, radX);
        g.addColorStop(0, `rgba(${rTop}, ${gTop}, ${bTop}, ${(c.alpha * 0.58 * edgeFade).toFixed(3)})`);
        g.addColorStop(0.55, `rgba(${rTop}, ${gTop}, ${bTop}, ${(c.alpha * 0.24 * edgeFade).toFixed(3)})`);
        g.addColorStop(1, `rgba(${rTop}, ${gTop}, ${bTop}, 0)`);
        ctx.fillStyle = g;
        ctx.save();
        ctx.translate(pxX, pxY);
        ctx.scale(1, Math.max(0.25, radY / Math.max(1, radX)));
        ctx.beginPath();
        ctx.arc(0, 0, radX, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  /** #060 Animated pixelated waterfall foam churning at the feet of the 3 left cascades. */
  private drawWaterfallFoam(
    ctx: CanvasRenderingContext2D,
    proj: ImageProjection,
    elapsed: number,
    px: number,
  ): void {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    for (let fi = 0; fi < WATERFALL_BASES.length; fi++) {
      const fb = WATERFALL_BASES[fi];
      const bx = proj.toScreenX(fb.x, 1.0);
      const by = proj.toScreenY(fb.y, 1.0);
      const bw = fb.w * proj.drawW;
      const pulse = 0.28 + Math.sin(elapsed * 4.2 + fi * 1.9) * 0.08;

      // Soft churning mist cushion
      const g = ctx.createRadialGradient(bx, by, 2, bx, by, bw * 0.65);
      g.addColorStop(0, `rgba(${fb.color}, ${pulse})`);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(bx, by, bw * 0.68, bw * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();

      // Horizontal animated pixel foam crest
      const segs = fi === 3 ? 3 : 6;
      for (let s = 0; s < segs; s++) {
        const k = (s / (segs - 1)) - 0.5;
        const jitterY = Math.sin(elapsed * 7.5 + s * 1.7 + fi) * px * 1.2;
        ctx.fillStyle = `rgba(255, 255, 255, ${0.38 + 0.24 * Math.sin(elapsed * 6 + s * 2)})`;
        ctx.fillRect(
          Math.round(bx + k * bw * 0.78 - px),
          Math.round(by + jitterY),
          Math.max(2, Math.round(px * 2.1)),
          Math.max(1.5, Math.round(px * 1.1)),
        );
      }
    }

    // Rising pixel spray droplets
    for (const f of this.foam) {
      const fb = WATERFALL_BASES[f.fallIdx];
      const p = f.life / f.maxLife;
      const alpha = Math.sin(p * Math.PI) * 0.65;
      const sx = proj.toScreenX(fb.x + f.rx * fb.w * 0.9, 1.0);
      const sy = proj.toScreenY(fb.y + f.vy * f.life * 2.4, 1.0);
      const sz = Math.max(1.5, Math.round(px * f.size * 0.55));
      ctx.fillStyle = `rgba(${fb.color}, ${alpha})`;
      ctx.fillRect(Math.round(sx), Math.round(sy), sz, sz);
    }

    ctx.restore();
  }

  /** #059 Shimmering animated water reflections in the right cathedral blue basin. */
  private drawCathedralBasinReflections(
    ctx: CanvasRenderingContext2D,
    proj: ImageProjection,
    camera: CameraState,
    elapsed: number,
    px: number,
  ): void {
    const pools: ReadonlyArray<{ x1: number; y1: number; x2: number; y2: number; rows: number }> = [
      { x1: 0.72, y1: 0.652, x2: 0.812, y2: 0.692, rows: 6 }, // Left sapphire pool
      { x1: 0.842, y1: 0.674, x2: 0.928, y2: 0.708, rows: 5 }, // Right pool beside steps
    ];

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const boost = 1 + camera.darkBoost * 0.45;

    for (let pi = 0; pi < pools.length; pi++) {
      const pool = pools[pi];
      for (let r = 0; r < pool.rows; r++) {
        const kr = (r + 0.5) / pool.rows;
        const ny = pool.y1 + (pool.y2 - pool.y1) * kr;
        const waveShift = Math.sin(elapsed * 2.4 + r * 1.5 + pi * 2.2) * 0.012;
        const nx = pool.x1 + (pool.x2 - pool.x1) * (0.22 + ((r * 0.37) % 0.58)) + waveShift;
        const lenNorm = 0.012 + Math.sin(elapsed * 3.1 + r * 2.3) * 0.005;

        const sx = Math.round(proj.toScreenX(nx, 1.0));
        const sy = Math.round(proj.toScreenY(ny, 1.0));
        const sw = Math.max(px * 2, Math.round(lenNorm * proj.drawW));
        const alpha = (0.18 + 0.16 * (0.5 + 0.5 * Math.sin(elapsed * 3.8 + r * 1.9 + pi))) * boost;

        ctx.fillStyle =
          r % 3 === 0
            ? `rgba(210, 172, 255, ${alpha})`
            : `rgba(128, 224, 255, ${alpha})`;
        ctx.fillRect(sx, sy, sw, Math.max(1.2, Math.round(px * 0.7)));

        // Occasional tiny diamond water sparkle
        if (Math.sin(elapsed * 4.5 + r * 3.7 + pi) > 0.82) {
          ctx.fillStyle = `rgba(245, 252, 255, ${Math.min(0.9, alpha * 2.1)})`;
          ctx.fillRect(sx + Math.round(sw * 0.45), sy - 1, Math.max(2, px), Math.max(2, px));
        }
      }
    }
    ctx.restore();
  }

  /** #058 Very subtle optional real-time day/night tint grade across the Hub. */
  private drawRealTimeTint(ctx: CanvasRenderingContext2D, proj: ImageProjection): void {
    const tint = computeRealTimeHubTint();
    ctx.save();
    ctx.globalCompositeOperation = tint.blend;
    const g = ctx.createLinearGradient(0, 0, 0, proj.viewH);
    g.addColorStop(0, tint.topColor);
    g.addColorStop(1, tint.bottomColor);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, proj.viewW, proj.viewH);
    ctx.restore();
  }
}
