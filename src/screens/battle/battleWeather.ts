import type { GraphicsQuality, Realm } from '../../core/types';
import { GRAPHICS_PROFILES } from '../../core/graphicsPrefs';

export type WeatherKind =
  | 'solar_calm'
  | 'golden_breeze'
  | 'spark_rain'
  | 'solar_storm'
  | 'eclipse_calm'
  | 'amethyst_mist'
  | 'astral_dusk'
  | 'total_eclipse';

export interface StageWeatherPreset {
  kind: WeatherKind;
  label: string;
  icon: string;
  /** Transition dusk/dawn grade applied on stages X-8 and X-9 (#043). */
  isDuskTransition: boolean;
  /** Shooting stars enabled in night sky (#049). */
  shootingStars: boolean;
  wildlifeKind: 'butterfly' | 'firefly';
  baseWindX: number;
  baseFallY: number;
  particleCount: number;
  palette: readonly string[];
  /** Optional mist/storm atmospheric tint. */
  overlayTop: string;
  overlayBottom: string;
  mistColor?: string;
}

interface WeatherMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  windVx: number;
  windVy: number;
  size: number;
  rot: number;
  vRot: number;
  alpha: number;
  color: string;
  grounded: boolean;
  groundTimer: number;
  shape: 'petal' | 'spark' | 'flake' | 'ash';
}

interface WildlifeCritter {
  x: number;
  y: number;
  vx: number;
  baseY: number;
  phase: number;
  speed: number;
  size: number;
  color: string;
  glow: string;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  life: number;
  maxLife: number;
  color: string;
}

/**
 * Resolves the unique dynamic weather & day/night transition preset per stage (#026, #043).
 */
export function resolveStageWeather(
  chapterNumber: number,
  stageNumber: number,
  realm: Realm,
): StageWeatherPreset {
  const isSolar = realm === 'light' || chapterNumber === 1;
  if (isSolar) {
    if (stageNumber >= 10) {
      return {
        kind: 'solar_storm',
        label: 'Tempête Solaire',
        icon: '☀',
        isDuskTransition: false,
        shootingStars: false,
        wildlifeKind: 'butterfly',
        baseWindX: -0.14,
        baseFallY: 0.17,
        particleCount: 62,
        palette: ['#fff3b8', '#ffcf5c', '#ff9b38', '#ff6e36'],
        overlayTop: 'rgba(255, 162, 52, 0.16)',
        overlayBottom: 'rgba(130, 48, 12, 0.14)',
        mistColor: 'rgba(255, 198, 102, 0.08)',
      };
    }
    if (stageNumber >= 8) {
      return {
        kind: 'spark_rain',
        label: 'Crépuscule d’Étincelles',
        icon: '🌇',
        isDuskTransition: true,
        shootingStars: true,
        wildlifeKind: 'butterfly',
        baseWindX: -0.055,
        baseFallY: 0.21,
        particleCount: 52,
        palette: ['#ffe89e', '#ffb566', '#ff8b78', '#fff8dc'],
        overlayTop: 'rgba(148, 46, 86, 0.24)',
        overlayBottom: 'rgba(255, 136, 54, 0.16)',
      };
    }
    if (stageNumber >= 4) {
      return {
        kind: 'golden_breeze',
        label: 'Brise Dorée',
        icon: '✦',
        isDuskTransition: false,
        shootingStars: false,
        wildlifeKind: 'butterfly',
        baseWindX: 0.072,
        baseFallY: 0.048,
        particleCount: 40,
        palette: ['#fff2ba', '#f9d371', '#ffe49e', '#ffffff'],
        overlayTop: 'rgba(255, 224, 134, 0.06)',
        overlayBottom: 'rgba(255, 200, 102, 0.05)',
      };
    }
    return {
      kind: 'solar_calm',
      label: 'Soleil Calme',
      icon: '☼',
      isDuskTransition: false,
      shootingStars: false,
      wildlifeKind: 'butterfly',
      baseWindX: 0.018,
      baseFallY: 0.024,
      particleCount: 28,
      palette: ['#fff6d2', '#fbe190', '#ffffff'],
      overlayTop: 'rgba(255, 236, 174, 0.04)',
      overlayBottom: 'rgba(0, 0, 0, 0)',
    };
  }

  // Dark / Eclipse / Rift chapters
  if (stageNumber >= 10) {
    return {
      kind: 'total_eclipse',
      label: 'Éclipse Totale',
      icon: '🌑',
      isDuskTransition: false,
      shootingStars: true,
      wildlifeKind: 'firefly',
      baseWindX: -0.06,
      baseFallY: -0.095,
      particleCount: 64,
      palette: ['#ff6e8e', '#c688ff', '#7ce8ff', '#ffe29a'],
      overlayTop: 'rgba(26, 6, 44, 0.34)',
      overlayBottom: 'rgba(116, 22, 66, 0.2)',
      mistColor: 'rgba(176, 68, 128, 0.09)',
    };
  }
  if (stageNumber >= 8) {
    return {
      kind: 'astral_dusk',
      label: 'Crépuscule Astral',
      icon: '☄',
      isDuskTransition: true,
      shootingStars: true,
      wildlifeKind: 'firefly',
      baseWindX: -0.04,
      baseFallY: 0.078,
      particleCount: 52,
      palette: ['#9ee8ff', '#d4a6ff', '#ff9ec2', '#ffffff'],
      overlayTop: 'rgba(78, 18, 86, 0.28)',
      overlayBottom: 'rgba(24, 14, 58, 0.22)',
      mistColor: 'rgba(148, 92, 232, 0.08)',
    };
  }
  if (stageNumber >= 4) {
    return {
      kind: 'amethyst_mist',
      label: 'Brume d’Améthyste',
      icon: '✧',
      isDuskTransition: false,
      shootingStars: true,
      wildlifeKind: 'firefly',
      baseWindX: -0.032,
      baseFallY: 0.032,
      particleCount: 44,
      palette: ['#d2a4ff', '#8ee6ff', '#b278ff', '#f2e8ff'],
      overlayTop: 'rgba(56, 20, 96, 0.16)',
      overlayBottom: 'rgba(104, 48, 168, 0.14)',
      mistColor: 'rgba(178, 114, 255, 0.1)',
    };
  }
  return {
    kind: 'eclipse_calm',
    label: 'Nuit d’Éclipse',
    icon: '☾',
    isDuskTransition: false,
    shootingStars: true,
    wildlifeKind: 'firefly',
    baseWindX: -0.016,
    baseFallY: -0.022,
    particleCount: 32,
    palette: ['#82e2ff', '#c6a2ff', '#ffffff'],
    overlayTop: 'rgba(12, 16, 46, 0.12)',
    overlayBottom: 'rgba(0, 0, 0, 0)',
  };
}

/**
 * Interactive HD-2D weather, wildlife (golden butterflies / cyan fireflies),
 * dash wind-blown ground petals, dusk transition grade & shooting stars.
 * Implements Bible #026, #037, #042, #043, #049.
 */
export class BattleWeatherSystem {
  public readonly preset: StageWeatherPreset;
  private motes: WeatherMote[] = [];
  private critters: WildlifeCritter[] = [];
  private stars: ShootingStar[] = [];
  private starCooldown = 1.6;

  constructor(chapterNumber: number, stageNumber: number, realm: Realm) {
    this.preset = resolveStageWeather(chapterNumber, stageNumber, realm);
    this.seed();
  }

  private seed(): void {
    const count = Math.max(48, this.preset.particleCount);
    for (let i = 0; i < count; i++) {
      this.motes.push(this.makeMote(Math.random(), Math.random() * 0.92, i % 5 === 0));
    }

    const critterCount = 6;
    for (let i = 0; i < critterCount; i++) {
      const isButterfly = this.preset.wildlifeKind === 'butterfly';
      const dir = i % 2 === 0 ? 1 : -1;
      this.critters.push({
        x: Math.random(),
        y: 0.24 + Math.random() * 0.42,
        baseY: 0.24 + Math.random() * 0.42,
        vx: dir * (isButterfly ? 0.024 + Math.random() * 0.02 : 0.012 + Math.random() * 0.015),
        phase: Math.random() * Math.PI * 2,
        speed: isButterfly ? 9.5 + Math.random() * 4 : 2.8 + Math.random() * 1.8,
        size: isButterfly ? 4.2 + Math.random() * 1.8 : 2.6 + Math.random() * 1.6,
        color: isButterfly
          ? i % 3 === 0
            ? '#fff7cc'
            : '#ffd966'
          : i % 2 === 0
            ? '#7ef0ff'
            : '#d4a6ff',
        glow: isButterfly ? 'rgba(255, 224, 112, 0.55)' : 'rgba(126, 232, 255, 0.65)',
      });
    }
  }

  private makeMote(x: number, y: number, allowGrounded = false): WeatherMote {
    const p = this.preset;
    const shape: WeatherMote['shape'] =
      p.kind === 'spark_rain' || p.kind === 'solar_storm'
        ? 'spark'
        : p.kind === 'total_eclipse'
          ? 'ash'
          : p.kind === 'amethyst_mist' || p.kind === 'astral_dusk'
            ? 'flake'
            : 'petal';
    const grounded = allowGrounded && (shape === 'petal' || shape === 'flake') && y > 0.72;
    return {
      x,
      y: grounded ? 0.76 + Math.random() * 0.11 : y,
      vx: p.baseWindX * (0.7 + Math.random() * 0.6),
      vy: p.baseFallY * (0.7 + Math.random() * 0.6),
      windVx: 0,
      windVy: 0,
      size: shape === 'petal' ? 3.5 + Math.random() * 3.2 : shape === 'spark' ? 2.4 + Math.random() * 2.4 : 2.8 + Math.random() * 2.6,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 4.2,
      alpha: 0.42 + Math.random() * 0.46,
      color: p.palette[Math.floor(Math.random() * p.palette.length)],
      grounded,
      groundTimer: grounded ? 2 + Math.random() * 4 : 0,
      shape,
    };
  }

  /**
   * Pushes nearby ground/air petals, feathers & sparks when a character dashes fast (#042).
   */
  public applyWindImpulse(normX: number, normY: number, dirVx: number, radius = 0.14): void {
    const strength = Math.max(-0.48, Math.min(0.48, dirVx * 0.52));
    if (Math.abs(strength) < 0.04) return;
    for (const m of this.motes) {
      const dx = m.x - normX;
      const dy = m.y - normY;
      const dist = Math.hypot(dx, dy);
      if (dist > radius) continue;
      const falloff = 1 - dist / radius;
      m.grounded = false;
      m.groundTimer = 0;
      m.windVx += (strength + (Math.random() - 0.5) * 0.09) * falloff;
      m.windVy -= (0.1 + Math.random() * 0.14) * falloff;
      m.vRot += (strength > 0 ? 1 : -1) * 7 * falloff;
    }
  }

  public update(dt: number, time: number, quality: GraphicsQuality): void {
    const prof = GRAPHICS_PROFILES[quality];
    const activeCount = Math.min(this.motes.length, Math.round(prof.maxWeatherParticles));

    for (let i = 0; i < activeCount; i++) {
      const m = this.motes[i];
      if (m.grounded) {
        m.groundTimer -= dt;
        m.x += Math.sin(time * 1.4 + i) * 0.002 * dt;
        if (m.groundTimer <= 0) {
          this.motes[i] = this.makeMote(Math.random(), -0.04, false);
        }
        continue;
      }

      const sway = m.shape === 'petal' || m.shape === 'flake' ? Math.sin(time * 2.4 + i * 1.7) * 0.018 : 0;
      m.x += (m.vx + m.windVx + sway) * dt;
      m.y += (m.vy + m.windVy) * dt;
      m.rot += m.vRot * dt;

      // Damping of dash wind gusts
      const damp = Math.pow(0.18, dt);
      m.windVx *= damp;
      m.windVy *= damp;
      if (m.windVy < 0 && m.vy >= 0) m.windVy += 0.22 * dt;

      // Ground rest for interactive petals/flakes (#042)
      if ((m.shape === 'petal' || m.shape === 'flake') && m.vy > 0 && m.y >= 0.78 + (i % 7) * 0.012 && Math.abs(m.windVy) < 0.05) {
        if (i % 3 === 0) {
          m.grounded = true;
          m.groundTimer = 3.2 + (i % 5) * 0.9;
          continue;
        }
      }

      // Wrap around screen edges
      if (m.x < -0.05) m.x = 1.05;
      else if (m.x > 1.05) m.x = -0.05;
      if (m.vy >= 0 && m.y > 0.94) {
        this.motes[i] = this.makeMote(Math.random(), -0.03, false);
      } else if (m.vy < 0 && m.y < -0.05) {
        this.motes[i] = this.makeMote(Math.random(), 0.9, false);
      }
    }

    // Wildlife (#037)
    if (prof.enableWildlife) {
      for (const c of this.critters) {
        c.phase += dt * c.speed;
        c.x += c.vx * dt;
        c.y = c.baseY + Math.sin(c.phase * 0.45) * 0.035;
        if (c.x < -0.06) {
          c.x = 1.05;
          c.baseY = 0.22 + Math.random() * 0.44;
        } else if (c.x > 1.06) {
          c.x = -0.05;
          c.baseY = 0.22 + Math.random() * 0.44;
        }
      }
    }

    // Shooting stars (#049)
    if (this.preset.shootingStars && quality !== 'low') {
      this.starCooldown -= dt;
      if (this.starCooldown <= 0) {
        this.starCooldown =
          this.preset.kind === 'astral_dusk' || this.preset.kind === 'total_eclipse'
            ? 2.0 + Math.random() * 2.8
            : 3.6 + Math.random() * 4.5;
        const fromRight = Math.random() > 0.35;
        this.stars.push({
          x: fromRight ? 0.45 + Math.random() * 0.52 : 0.08 + Math.random() * 0.45,
          y: 0.03 + Math.random() * 0.22,
          vx: (fromRight ? -1 : 1) * (0.34 + Math.random() * 0.2),
          vy: 0.14 + Math.random() * 0.1,
          len: 0.065 + Math.random() * 0.055,
          life: 0,
          maxLife: 0.65 + Math.random() * 0.38,
          color:
            this.preset.kind === 'total_eclipse'
              ? '#ff9ec2'
              : this.preset.kind === 'spark_rain'
                ? '#ffe49e'
                : '#b2f2ff',
        });
      }
      for (let i = this.stars.length - 1; i >= 0; i--) {
        const s = this.stars[i];
        s.life += dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        if (s.life >= s.maxLife) this.stars.splice(i, 1);
      }
    }
  }

  /** Draws sky-level weather: dusk day/night transition grade, eclipse corona & shooting stars. */
  public drawSkyLayer(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number,
    quality: GraphicsQuality,
  ): void {
    const p = this.preset;
    ctx.save();

    // Subtle day/night / weather grade (#026, #043)
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, p.overlayTop);
    grad.addColorStop(1, p.overlayBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Extra dusk low-angle crimson-gold rays on stages X-8 and X-9 (#043)
    if (p.isDuskTransition) {
      ctx.globalCompositeOperation = 'screen';
      const horizonG = ctx.createRadialGradient(w * 0.5, h * 0.44, 10, w * 0.5, h * 0.44, w * 0.58);
      if (p.kind === 'spark_rain') {
        horizonG.addColorStop(0, 'rgba(255, 134, 68, 0.24)');
        horizonG.addColorStop(0.5, 'rgba(182, 54, 102, 0.12)');
        horizonG.addColorStop(1, 'rgba(0, 0, 0, 0)');
      } else {
        horizonG.addColorStop(0, 'rgba(196, 86, 255, 0.22)');
        horizonG.addColorStop(0.5, 'rgba(255, 76, 134, 0.11)');
        horizonG.addColorStop(1, 'rgba(0, 0, 0, 0)');
      }
      ctx.fillStyle = horizonG;
      ctx.fillRect(0, 0, w, h * 0.72);
    }

    // Total Eclipse crimson-violet corona in sky on 2-10 (#026)
    if (p.kind === 'total_eclipse') {
      const cx = w * 0.5;
      const cy = h * 0.22;
      const r = Math.min(w, h) * 0.11;
      const pulse = 1 + Math.sin(time * 2.2) * 0.06;
      ctx.globalCompositeOperation = 'screen';
      const cg = ctx.createRadialGradient(cx, cy, r * 0.72, cx, cy, r * 2.6 * pulse);
      cg.addColorStop(0, 'rgba(255, 224, 162, 0.48)');
      cg.addColorStop(0.28, 'rgba(255, 72, 118, 0.34)');
      cg.addColorStop(0.65, 'rgba(138, 66, 226, 0.14)');
      cg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 2.6 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = 'rgba(8, 4, 18, 0.88)';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.78, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 198, 138, 0.82)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // Drifting mist bands (amethyst mist / solar storm / total eclipse)
    if (p.mistColor && quality !== 'low') {
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < 3; i++) {
        const mx = ((time * (0.018 + i * 0.008) + i * 0.37) % 1.4 - 0.2) * w;
        const my = h * (0.52 + i * 0.12);
        const mg = ctx.createRadialGradient(mx, my, 10, mx, my, w * 0.28);
        mg.addColorStop(0, p.mistColor);
        mg.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.ellipse(mx, my, w * 0.28, h * 0.09, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Shooting stars (#049)
    if (this.stars.length > 0) {
      ctx.globalCompositeOperation = 'lighter';
      for (const s of this.stars) {
        const k = s.life / s.maxLife;
        const alpha = k < 0.2 ? k / 0.2 : Math.pow(1 - (k - 0.2) / 0.8, 1.3);
        const hx = s.x * w;
        const hy = s.y * h;
        const mag = Math.hypot(s.vx, s.vy) || 1;
        const tx = hx - (s.vx / mag) * s.len * w;
        const ty = hy - (s.vy / mag) * s.len * h;
        const sg = ctx.createLinearGradient(hx, hy, tx, ty);
        sg.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
        sg.addColorStop(0.35, s.color);
        sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.strokeStyle = sg;
        ctx.lineWidth = 2;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        // Pixel star head
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(hx) - 1, Math.round(hy) - 1, 3, 3);
      }
    }

    ctx.restore();
  }

  /** Draws foreground weather particles, ground petals & animated butterflies/fireflies. */
  public drawForegroundLayer(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number,
    scale: number,
    quality: GraphicsQuality,
  ): void {
    const prof = GRAPHICS_PROFILES[quality];
    const activeCount = Math.min(this.motes.length, Math.round(prof.maxWeatherParticles));

    ctx.save();

    // Weather motes / petals / sparks / flakes (#026, #042)
    for (let i = 0; i < activeCount; i++) {
      const m = this.motes[i];
      const px = m.x * w;
      const py = m.y * h;
      const sz = Math.max(1.5, m.size * scale);

      ctx.save();
      ctx.globalAlpha = m.grounded ? m.alpha * 0.68 : m.alpha;
      if (m.shape === 'spark') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = m.color;
        ctx.lineWidth = Math.max(1.3, sz * 0.48);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - (m.vx + m.windVx) * w * 0.045, py - (m.vy + m.windVy) * h * 0.045);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(px - 1), Math.round(py - 1), 2, 2);
      } else if (m.shape === 'petal') {
        ctx.translate(px, py);
        ctx.rotate(m.grounded ? 0.15 : m.rot);
        ctx.fillStyle = m.color;
        ctx.fillRect(-sz, -sz * 0.42, sz * 2, sz * 0.84);
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha *= 0.45;
        ctx.fillRect(-sz * 0.5, -sz * 0.35, sz * 0.7, sz * 0.35);
      } else if (m.shape === 'flake') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = m.color;
        const r = Math.round(sz);
        ctx.fillRect(Math.round(px - r * 0.5), Math.round(py - r * 0.5), Math.max(2, r), Math.max(2, r));
      } else {
        // Rising eclipse ash
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = m.color;
        ctx.fillRect(Math.round(px), Math.round(py), Math.max(2, Math.round(sz)), Math.max(2, Math.round(sz)));
      }
      ctx.restore();
    }

    // Animated golden butterflies & cyan fireflies (#037)
    if (prof.enableWildlife) {
      const isButterfly = this.preset.wildlifeKind === 'butterfly';
      for (const c of this.critters) {
        const cx = c.x * w;
        const cy = c.y * h;
        const sz = c.size * scale;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        if (isButterfly) {
          const flap = Math.abs(Math.cos(c.phase));
          const wingW = Math.max(1.2, sz * (0.4 + flap * 1.15));
          const wingH = sz * 0.88;
          ctx.translate(cx, cy);
          ctx.fillStyle = c.glow;
          ctx.beginPath();
          ctx.arc(0, 0, sz * 2.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = c.color;
          // Crisp pixel wings
          ctx.fillRect(Math.round(-wingW - 0.5), Math.round(-wingH), Math.round(wingW), Math.round(wingH));
          ctx.fillRect(Math.round(0.5), Math.round(-wingH), Math.round(wingW), Math.round(wingH));
          ctx.fillRect(Math.round(-wingW * 0.7), 0, Math.round(wingW * 0.7), Math.round(wingH * 0.65));
          ctx.fillRect(0, 0, Math.round(wingW * 0.7), Math.round(wingH * 0.65));
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(-1, -Math.round(wingH * 0.6), 2, Math.round(wingH));
        } else {
          const pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(c.phase + time));
          const rad = sz * (3.2 + pulse * 1.6);
          const fg = ctx.createRadialGradient(cx, cy, 0.5, cx, cy, rad);
          fg.addColorStop(0, '#ffffff');
          fg.addColorStop(0.28, c.color);
          fg.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.globalAlpha = 0.4 + pulse * 0.58;
          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.arc(cx, cy, rad, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    ctx.restore();
  }
}
