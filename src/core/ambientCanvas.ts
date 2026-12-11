import type { Realm } from './types';

export type AmbientMode = 'sanctuary' | 'constellation';

interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  speed: number;
  twinkle: boolean;
  bokeh: boolean;
  warm: boolean;
  kind?: 'dust'|'ember'|'fog'|'bird';
}

/**
 * Lightweight 60fps floating starlight, bokeh & ember particle canvas
 * shared by the Hero Sanctuary ("HÉROS") and Campaign Star-Chart ("CAMPAGNE").
 */
export class AmbientParticleLayer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly mode: AmbientMode;
  private realm: Realm;
  private motes: AmbientMote[] = [];
  private rafId = 0;
  private lastTs = 0;
  private time = 0;
  private w = 1280;
  private h = 720;
  private dpr = 1;
  private readonly onResizeBound: () => void;

  constructor(canvas: HTMLCanvasElement, mode: AmbientMode, initialRealm: Realm = 'light') {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D context unavailable');
    this.ctx = ctx;
    this.mode = mode;
    this.realm = initialRealm;
    this.onResizeBound = () => this.resize();
    this.seedMotes();
  }

  public setRealm(realm: Realm): void {
    this.realm = realm;
  }

  public start(): void {
    this.resize();
    window.addEventListener('resize', this.onResizeBound, { passive: true });
    this.lastTs = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - this.lastTs) / 1000));
      this.lastTs = now;
      this.time += dt;
      this.update(dt);
      this.draw();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResizeBound);
  }

  private resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.w = Math.max(1, rect.width || window.innerWidth);
    this.h = Math.max(1, rect.height || window.innerHeight);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
  }

  private seedMotes(): void {
    const count = this.mode === 'sanctuary' ? 88 : 94;
    this.motes = Array.from({ length: count }, (_, i) => {
      const x = Math.random();
      const bokeh = i % 7 === 0;
      const twinkle = this.mode === 'constellation' ? i % 2 === 0 : i % 4 === 0;
      const kind = i % 13 === 0 ? 'bird' : i % 9 === 0 ? 'ember' : i % 11 === 0 ? 'fog' : 'dust';
      return {
        x,
        y: Math.random(),
        vx: (Math.random() - 0.5) * (bokeh ? 0.012 : 0.009),
        vy:
          this.mode === 'sanctuary'
            ? kind==='bird' ? -0.04 - Math.random()*0.02 : kind==='fog' ? -0.002 : -(0.012 + Math.random() * 0.028)
            : -(0.004 + Math.random() * 0.012),
        size: bokeh ? 7 + Math.random() * 14 : kind==='bird' ? 3 : kind==='fog' ? 22+Math.random()*30 : 1.4 + Math.random() * 2.6,
        phase: Math.random() * Math.PI * 2,
        speed: 1.4 + Math.random() * 2.6,
        twinkle,
        bokeh,
        warm: x < 0.5,
        kind,
      };
    });
  }

  private update(dt: number): void {
    for (const m of this.motes) {
      m.x += (m.vx + Math.sin(this.time * 0.7 + m.phase) * 0.004) * dt;
      m.y += m.vy * dt;
      if (m.y < -0.05) {
        m.y = 1.05;
        m.x = Math.random();
        m.warm = m.x < 0.5;
      }
      if (m.x < -0.05) m.x = 1.05;
      if (m.x > 1.05) m.x = -0.05;
    }
  }

  private draw(): void {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);

    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    // Lot 1: rayons volumétriques qui bougent + poussière + brume basse
    if (this.mode === 'sanctuary') {
      const drift = Math.sin(this.time*0.22)*0.018;
      const pulseL = 0.06 + Math.sin(this.time * 1.1) * 0.018;
      ctx.fillStyle = `rgba(255, 212, 118, ${pulseL})`;
      ctx.beginPath();
      ctx.moveTo(this.w * (0.04+drift), 0);
      ctx.lineTo(this.w * (0.24+drift), 0);
      ctx.lineTo(this.w * (0.48+drift*0.5), this.h * 0.92);
      ctx.lineTo(this.w * (0.28+drift*0.5), this.h * 0.92);
      ctx.closePath();
      ctx.fill();
      const pulseR = 0.055 + Math.cos(this.time * 0.95) * 0.016;
      ctx.fillStyle = `rgba(116, 198, 255, ${pulseR})`;
      ctx.beginPath();
      ctx.moveTo(this.w * (0.96+drift), 0);
      ctx.lineTo(this.w * (0.76+drift), 0);
      ctx.lineTo(this.w * (0.52+drift*0.5), this.h * 0.92);
      ctx.lineTo(this.w * (0.72+drift*0.5), this.h * 0.92);
      ctx.closePath();
      ctx.fill();
      // brume basse qui rampe
      const fogY = this.h*0.78;
      const fogGrad = ctx.createLinearGradient(0, fogY, 0, this.h);
      fogGrad.addColorStop(0, 'rgba(220,210,180,0)');
      fogGrad.addColorStop(0.5, `rgba(220,210,180,${0.07+Math.sin(this.time*0.3)*0.02})`);
      fogGrad.addColorStop(1, 'rgba(180,170,150,0.12)');
      ctx.fillStyle=fogGrad;
      ctx.fillRect(0, fogY, this.w, this.h-fogY);

      // Flickering torch halos left (gold) & right (cyan)
      const flk = 0.86 + Math.sin(this.time * 9.3) * 0.14;
      const gL = ctx.createRadialGradient(
        this.w * 0.06,
        this.h * 0.84,
        4,
        this.w * 0.06,
        this.h * 0.84,
        this.w * 0.16,
      );
      gL.addColorStop(0, `rgba(255, 198, 86, ${0.22 * flk})`);
      gL.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gL;
      ctx.fillRect(0, this.h * 0.45, this.w * 0.3, this.h * 0.55);

      const gR = ctx.createRadialGradient(
        this.w * 0.94,
        this.h * 0.84,
        4,
        this.w * 0.94,
        this.h * 0.84,
        this.w * 0.16,
      );
      gR.addColorStop(0, `rgba(82, 224, 255, ${0.22 * flk})`);
      gR.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gR;
      ctx.fillRect(this.w * 0.7, this.h * 0.45, this.w * 0.3, this.h * 0.55);
    }

    for (const m of this.motes) {
      const sx = m.x * this.w;
      const sy = m.y * this.h;
      const pulse = 0.42 + 0.58 * Math.sin(this.time * m.speed + m.phase);
      // Lot 1: oiseaux en V + braises + brume
      if ((m as any).kind==='bird') {
        if (this.mode!=='sanctuary') continue;
        if (sy<this.h*0.15 || sy>this.h*0.45) continue;
        ctx.fillStyle=`rgba(30,30,30,${0.55*pulse})`;
        ctx.beginPath();
        ctx.moveTo(sx-3, sy); ctx.lineTo(sx, sy-2); ctx.lineTo(sx+3, sy);
        ctx.strokeStyle=`rgba(20,20,20,${0.4*pulse})`; ctx.lineWidth=1; ctx.stroke();
        continue;
      }
      if ((m as any).kind==='fog') {
        ctx.fillStyle=`rgba(210,200,170,${0.04*pulse})`;
        ctx.beginPath(); ctx.ellipse(sx, sy, (m.size*3), m.size*0.6, 0, 0, Math.PI*2); ctx.fill();
        continue;
      }
      if ((m as any).kind==='ember') {
        ctx.fillStyle=`rgba(255,120,40,${0.5*pulse})`;
        ctx.beginPath(); ctx.arc(sx, sy, 1.2, 0, Math.PI*2); ctx.fill();
        continue;
      }

      let rgb = '255, 226, 140';
      if (this.mode === 'sanctuary') {
        if (m.x > 0.34 && m.x < 0.66) {
          rgb =
            this.realm === 'light'
              ? '255, 222, 132'
              : this.realm === 'dark'
                ? '130, 214, 255'
                : '208, 178, 255';
        } else {
          rgb = m.x < 0.5 ? '255, 208, 112' : '116, 214, 255';
        }
      } else {
        rgb =
          this.realm === 'light'
            ? m.warm
              ? '255, 226, 144'
              : '255, 248, 220'
            : this.realm === 'dark'
              ? m.warm
                ? '134, 218, 255'
                : '198, 152, 255'
              : '160, 240, 255';
      }

      if (m.bokeh) {
        const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, m.size);
        g.addColorStop(0, `rgba(${rgb}, ${0.2 * pulse})`);
        g.addColorStop(0.5, `rgba(${rgb}, ${0.08 * pulse})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(sx, sy, m.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (m.twinkle) {
        const arm = m.size * (1.2 + pulse * 1.4);
        ctx.fillStyle = `rgba(${rgb}, ${0.72 * pulse})`;
        ctx.fillRect(Math.round(sx - arm), Math.round(sy - 0.8), Math.round(arm * 2), 1.6);
        ctx.fillRect(Math.round(sx - 0.8), Math.round(sy - arm), 1.6, Math.round(arm * 2));
        ctx.fillStyle = `rgba(255, 255, 255, ${0.85 * pulse})`;
        ctx.fillRect(Math.round(sx - 1), Math.round(sy - 1), 2, 2);
      } else {
        ctx.fillStyle = `rgba(${rgb}, ${0.64 * pulse})`;
        const s = Math.max(2, Math.round(m.size));
        ctx.fillRect(Math.round(sx), Math.round(sy), s, s);
      }
    }

    ctx.restore();
  }
}
