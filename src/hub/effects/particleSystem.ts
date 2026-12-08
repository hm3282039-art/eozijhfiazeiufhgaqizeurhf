import type { AmbientParticle, CameraState, HubRealm, ImageProjection } from '../hubTypes';

interface HubShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  life: number;
  maxLife: number;
  color: string;
}

const BASE_PARTICLE_COUNT = 64;

export class ParticleSystem {
  private particles: AmbientParticle[] = [];
  private shootingStars: HubShootingStar[] = [];
  private starTimer = 2.4;

  constructor() {
    for (let i = 0; i < BASE_PARTICLE_COUNT; i++) {
      const p = this.createAmbientParticle(i);
      p.life = Math.random() * p.maxLife;
      this.particles.push(p);
    }
  }

  private createAmbientParticle(seedIdx: number): AmbientParticle {
    const roll = seedIdx % 10;
    const kindRoll = seedIdx % 11;
    const kind: AmbientParticle['kind'] =
      kindRoll === 0 ? 'bokeh' : kindRoll % 3 === 0 ? 'star' : 'mote';

    let realm: HubRealm | 'rift';
    let x: number;
    let y: number;
    let vx: number;
    let vy: number;

    if (roll < 4) {
      realm = 'light';
      x = 0.02 + Math.random() * 0.44;
      y = 0.18 + Math.random() * 0.78;
      vx = 0.002 + Math.random() * 0.006;
      vy = -(0.005 + Math.random() * 0.013);
    } else if (roll < 8) {
      realm = 'dark';
      x = 0.54 + Math.random() * 0.44;
      y = 0.16 + Math.random() * 0.8;
      vx = -(0.002 + Math.random() * 0.006);
      vy = -(0.005 + Math.random() * 0.014);
    } else {
      realm = 'rift';
      x = 0.5 + (Math.random() - 0.5) * 0.08;
      y = 0.12 + Math.random() * 0.84;
      vx = (Math.random() - 0.5) * 0.005;
      vy = -(0.01 + Math.random() * 0.018);
    }

    const maxLife = kind === 'bokeh' ? 7 + Math.random() * 5 : 4.5 + Math.random() * 5.2;
    return {
      x,
      y,
      vx,
      vy,
      size:
        kind === 'bokeh'
          ? 7 + Math.random() * 10
          : kind === 'star'
            ? 1.8 + Math.random() * 2.2
            : 1.0 + Math.random() * 2.0,
      alpha: 0,
      maxAlpha:
        kind === 'bokeh'
          ? 0.14
          : realm === 'rift'
            ? 0.78
            : 0.62,
      life: 0,
      maxLife,
      depth: kind === 'bokeh' ? 1.55 + Math.random() * 0.2 : 1.08 + Math.random() * 0.44,
      realm,
      kind,
      twinkleSpeed: kind === 'star' ? 2.4 + Math.random() * 2.4 : 1.4 + Math.random() * 2.0,
      twinklePhase: Math.random() * Math.PI * 2,
    };
  }

  /** #063 Gentle golden dust (left) or sapphire fireflies (right) lifted as the mouse drifts across the Hub. */
  public spawnCursorTrail(normX: number, normY: number): void {
    if (this.particles.length > 150) return;
    const realm: HubRealm | 'rift' =
      normX < 0.47 ? 'light' : normX > 0.53 ? 'dark' : 'rift';
    const count = 2;
    for (let i = 0; i < count; i++) {
      const isStar = realm === 'dark' ? Math.random() < 0.55 : Math.random() < 0.28;
      this.particles.push({
        x: normX + (Math.random() - 0.5) * 0.016,
        y: normY + (Math.random() - 0.5) * 0.014,
        vx: (Math.random() - 0.5) * 0.018 + (realm === 'light' ? 0.005 : -0.005),
        vy: -(0.018 + Math.random() * 0.028),
        size: isStar ? 1.8 + Math.random() * 1.4 : 1.1 + Math.random() * 1.3,
        alpha: 0.72,
        maxAlpha: realm === 'dark' ? 0.82 : 0.72,
        life: 0,
        maxLife: 0.7 + Math.random() * 0.55,
        depth: 1.24,
        realm,
        kind: isStar ? 'star' : 'mote',
        twinkleSpeed: 5.5 + Math.random() * 3.5,
        twinklePhase: Math.random() * Math.PI * 2,
        burst: true,
      });
    }
  }

  /** #065 Small relaxing burst of luminous water/star droplets on sky click. */
  public spawnSkySpark(normX: number, normY: number, realm: HubRealm): void {
    if (this.particles.length > 170) return;
    const count = 10;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.35;
      const spd = 0.012 + Math.random() * 0.026;
      this.particles.push({
        x: normX,
        y: normY,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd * 0.7 - 0.008,
        size: i % 2 === 0 ? 2.1 : 1.3,
        alpha: 0.82,
        maxAlpha: 0.82,
        life: 0,
        maxLife: 0.75 + Math.random() * 0.45,
        depth: 1.15,
        realm,
        kind: i % 3 === 0 ? 'star' : 'mote',
        twinkleSpeed: 6,
        twinklePhase: Math.random() * Math.PI * 2,
        burst: true,
      });
    }
  }

  public spawnSelectionBurst(normX: number, normY: number, realm: HubRealm): void {
    const count = 24;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const speed = 0.02 + Math.random() * 0.056;
      this.particles.push({
        x: normX + (Math.random() - 0.5) * 0.09,
        y: normY + (Math.random() - 0.5) * 0.018,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed * 0.55 - 0.014,
        size: i % 3 === 0 ? 2.6 + Math.random() * 1.8 : 1.3 + Math.random() * 1.8,
        alpha: 0.95,
        maxAlpha: 0.95,
        life: 0,
        maxLife: 0.85 + Math.random() * 0.65,
        depth: 1.32,
        realm,
        kind: i % 3 === 0 ? 'star' : 'mote',
        twinkleSpeed: 6 + Math.random() * 4,
        twinklePhase: Math.random() * Math.PI * 2,
        burst: true,
      });
    }
  }

  public update(dt: number, elapsed: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        if (p.burst) {
          this.particles.splice(i, 1);
        } else {
          this.particles[i] = this.createAmbientParticle(i);
        }
        continue;
      }

      if (p.burst) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(0.16, dt);
        p.vy *= Math.pow(0.24, dt);
        p.alpha = p.maxAlpha * (1 - p.life / p.maxLife) ** 1.2;
      } else {
        const sway = Math.sin(elapsed * 0.8 + p.twinklePhase) * 0.0035;
        p.x += (p.vx + sway) * dt;
        p.y += p.vy * dt;
        const progress = p.life / p.maxLife;
        const fade = Math.min(1, progress / 0.2) * Math.min(1, (1 - progress) / 0.25);
        const twinkle =
          p.kind === 'bokeh'
            ? 0.8 + Math.sin(elapsed * 0.9 + p.twinklePhase) * 0.2
            : 0.55 + Math.sin(elapsed * p.twinkleSpeed + p.twinklePhase) * 0.45;
        p.alpha = p.maxAlpha * fade * twinkle;
      }
    }

    // Random shooting stars on the nocturnal right half of the Split-Sun Hub (#049)
    this.starTimer -= dt;
    if (this.starTimer <= 0) {
      this.starTimer = 3.2 + Math.random() * 4.8;
      this.shootingStars.push({
        x: 0.62 + Math.random() * 0.34,
        y: 0.03 + Math.random() * 0.2,
        vx: -(0.14 + Math.random() * 0.11),
        vy: 0.065 + Math.random() * 0.055,
        len: 0.045 + Math.random() * 0.042,
        life: 0,
        maxLife: 0.72 + Math.random() * 0.42,
        color: Math.random() > 0.4 ? '146, 232, 255' : '212, 168, 255',
      });
    }
    for (let i = this.shootingStars.length - 1; i >= 0; i--) {
      const s = this.shootingStars[i];
      s.life += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.life >= s.maxLife || s.x < 0.51) {
        this.shootingStars.splice(i, 1);
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D, proj: ImageProjection, camera: CameraState): void {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const scaleFactor = Math.max(0.75, Math.min(1.38, proj.viewW / 1400));

    for (const p of this.particles) {
      if (p.alpha <= 0.008) continue;
      const sx = proj.toScreenX(p.x, p.depth);
      const sy = proj.toScreenY(p.y, p.depth);
      if (sx < -36 || sx > proj.viewW + 36 || sy < -36 || sy > proj.viewH + 36) continue;

      let rgb: string;
      let coreRgb: string;
      let boost = 1;

      if (p.realm === 'light') {
        rgb = '255, 214, 118';
        coreRgb = '255, 250, 224';
        boost = 1 + camera.lightBoost * 0.55;
      } else if (p.realm === 'dark') {
        rgb = p.twinklePhase > Math.PI ? '108, 214, 255' : '176, 128, 255';
        coreRgb = '234, 248, 255';
        boost = 1 + camera.darkBoost * 0.6;
      } else {
        rgb = '210, 240, 255';
        coreRgb = '255, 253, 244';
        boost = 1 + (camera.lightBoost + camera.darkBoost) * 0.28;
      }

      const r = p.size * scaleFactor;
      const alpha = Math.min(1, p.alpha * boost);

      if (p.kind === 'bokeh') {
        // Dreamy soft filmic bokeh disc
        const g = ctx.createRadialGradient(sx, sy, r * 0.12, sx, sy, r);
        g.addColorStop(0, `rgba(${coreRgb}, ${alpha * 0.45})`);
        g.addColorStop(0.65, `rgba(${rgb}, ${alpha * 0.55})`);
        g.addColorStop(0.9, `rgba(${rgb}, ${alpha * 0.7})`);
        g.addColorStop(1, `rgba(${rgb}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }

      // Soft outer glow
      const haloR = r * (p.kind === 'star' ? 4.4 : 3.4);
      const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, haloR);
      grad.addColorStop(0, `rgba(${rgb}, ${alpha * 0.52})`);
      grad.addColorStop(0.5, `rgba(${rgb}, ${alpha * 0.14})`);
      grad.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy, haloR, 0, Math.PI * 2);
      ctx.fill();

      if (p.kind === 'star') {
        // Delicate four-point diamond star glint
        const arm = r * 2.5;
        ctx.strokeStyle = `rgba(${coreRgb}, ${alpha * 0.85})`;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(sx - arm, sy);
        ctx.lineTo(sx + arm, sy);
        ctx.moveTo(sx, sy - arm * 1.15);
        ctx.lineTo(sx, sy + arm * 1.15);
        ctx.stroke();
      }

      ctx.fillStyle = `rgba(${coreRgb}, ${alpha})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r * 0.58, 0, Math.PI * 2);
      ctx.fill();
    }

    // Render crisp shooting stars over the dark right sky (#049)
    for (const s of this.shootingStars) {
      const k = s.life / s.maxLife;
      const alpha = (k < 0.18 ? k / 0.18 : Math.pow(1 - (k - 0.18) / 0.82, 1.35)) * (0.78 + camera.darkBoost * 0.22);
      const hx = proj.toScreenX(s.x, 1.02);
      const hy = proj.toScreenY(s.y, 1.02);
      const mag = Math.hypot(s.vx, s.vy) || 1;
      const tx = proj.toScreenX(s.x - (s.vx / mag) * s.len, 1.02);
      const ty = proj.toScreenY(s.y - (s.vy / mag) * s.len, 1.02);
      const sg = ctx.createLinearGradient(hx, hy, tx, ty);
      sg.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
      sg.addColorStop(0.32, `rgba(${s.color}, ${alpha * 0.8})`);
      sg.addColorStop(1, `rgba(${s.color}, 0)`);
      ctx.strokeStyle = sg;
      ctx.lineWidth = Math.max(1.4, 2.0 * scaleFactor);
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(tx, ty);
      ctx.stroke();

      // Tiny crisp pixel star head
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.fillRect(Math.round(hx - 1.5), Math.round(hy - 1.5), 3, 3);
    }

    ctx.restore();
  }
}
