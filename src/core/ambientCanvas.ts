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
  kind?: 'dust'|'ember'|'fog'|'bird'|'leaf'|'petal'|'sand'|'glow';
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
      const kind = i % 13 === 0 ? 'bird' : i % 9 === 0 ? 'ember' : i % 17 === 0 ? 'leaf' : i % 19 === 0 ? 'petal' : i % 11 === 0 ? 'fog' : 'dust';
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
      // 26 soleil teinte 5min cycle + 27 lune halo
      const cycle = (this.time % 300)/300; // 0..1 over 5min
      const sunHue = 38 + Math.sin(cycle*Math.PI*2)*8; // warm shift
      const sunAlpha = 0.04 + Math.sin(cycle*Math.PI)*0.05;
      ctx.fillStyle = `hsla(${sunHue}, 90%, 62%, ${sunAlpha})`;
      ctx.fillRect(0,0,this.w,this.h*0.18);
      // lune
      const moonX = this.w*0.82 + Math.cos(cycle*Math.PI*2)*6;
      const moonY = this.h*0.10;
      const moonGrad = ctx.createRadialGradient(moonX, moonY, 6, moonX, moonY, 48);
      moonGrad.addColorStop(0,'rgba(255,250,210,0.95)');
      moonGrad.addColorStop(0.3,'rgba(255,240,160,0.35)');
      moonGrad.addColorStop(1,'rgba(255,240,160,0)');
      ctx.fillStyle=moonGrad; ctx.beginPath(); ctx.arc(moonX,moonY,48,0,Math.PI*2); ctx.fill();
      ctx.fillStyle='rgba(255,252,220,0.98)'; ctx.beginPath(); ctx.arc(moonX,moonY,10,0,Math.PI*2); ctx.fill();
      // 25 aurora pour constellation/dark
      if((this.mode as string)==='constellation' || this.realm==='dark'){
        ctx.save(); ctx.globalAlpha=0.18+Math.sin(this.time*0.4)*0.06;
        ctx.strokeStyle='rgba(120,255,210,0.5)'; ctx.lineWidth=18; ctx.shadowColor='rgba(80,255,180,0.6)'; ctx.shadowBlur=18;
        ctx.beginPath();
        for(let x=0;x<this.w;x+=8){ const y=this.h*0.12 + Math.sin(x*0.008 + this.time*0.6)*22 + Math.cos(x*0.003)*8; if(x===0) ctx.moveTo(x,y); else ctx.lineTo(x,y); }
        ctx.stroke(); ctx.restore();
      }
      // 30 phare faisceau qui balaie
      {
        const sweep = (this.time*0.35)% (Math.PI*2);
        const cx = this.w*0.5; const cy = this.h*0.88;
        const ang = Math.sin(sweep)*0.55; // -0.55..0.55 rad
        ctx.save(); ctx.globalAlpha=0.09; ctx.fillStyle='rgba(255,240,180,1)';
        ctx.beginPath(); ctx.moveTo(cx,cy); ctx.lineTo(cx+Math.cos(ang-Math.PI/2)*this.w*0.6, cy+Math.sin(ang-Math.PI/2)*this.h*0.9); ctx.lineTo(cx+Math.cos(ang-Math.PI/2+0.18)*this.w*0.55, cy+Math.sin(ang-Math.PI/2+0.18)*this.h*0.9); ctx.closePath(); ctx.fill(); ctx.restore();
      }
      // 33 cristal refraction + 34 arc-en-ciel sol
      {
        const cx=this.w*0.5; const cy=this.h*0.52;
        const cr=ctx.createRadialGradient(cx,cy,4,cx,cy,this.w*0.14);
        cr.addColorStop(0,'rgba(255,255,255,0.18)'); cr.addColorStop(0.25,'rgba(180,220,255,0.10)'); cr.addColorStop(0.6,'rgba(180,120,255,0.06)'); cr.addColorStop(1,'rgba(0,0,0,0)');
        ctx.fillStyle=cr; ctx.beginPath(); ctx.arc(cx,cy,this.w*0.14,0,Math.PI*2); ctx.fill();
        // rainbow on floor
        const rb=ctx.createLinearGradient(0,this.h*0.82,this.w,this.h*0.82);
        rb.addColorStop(0,'rgba(255,0,80,0.10)'); rb.addColorStop(0.2,'rgba(255,180,0,0.10)'); rb.addColorStop(0.4,'rgba(80,255,120,0.10)'); rb.addColorStop(0.6,'rgba(80,180,255,0.10)'); rb.addColorStop(0.8,'rgba(180,80,255,0.10)'); rb.addColorStop(1,'rgba(255,0,80,0.10)');
        ctx.fillStyle=rb; ctx.fillRect(0,this.h*0.80,this.w,14);
      }
      // 24 sable voile si desert (constellation light warm) - subtle
      if(this.realm==='light' && (this.mode as string)==='constellation'){
        ctx.fillStyle=`rgba(210,180,120,${0.04+Math.sin(this.time*0.2)*0.01})`;
        ctx.fillRect(0,this.h*0.45,this.w,this.h*0.12);
      }
      // Lot3 41-60: fissure pulse, lave bulles, givre bords, vignette, bloom, grain
      // 41 fissure pulse rouge (subtle cracks)
      {
        const pulse = 0.28 + Math.sin(this.time*1.4)*0.12;
        ctx.strokeStyle=`rgba(255,60,40,${pulse*0.35})`; ctx.lineWidth=2; ctx.shadowColor='rgba(255,40,20,0.6)'; ctx.shadowBlur=6;
        ctx.beginPath();
        const fx=this.w*0.68, fy=this.h*0.72;
        ctx.moveTo(fx,fy); ctx.lineTo(fx+8,fy-14); ctx.lineTo(fx+2,fy-22); ctx.lineTo(fx+12,fy-34);
        ctx.stroke(); ctx.shadowBlur=0;
      }
      // 42 lave bulles
      {
        for(let i=0;i<3;i++){ const bx=this.w*(0.72+i*0.06)+Math.sin(this.time*1.1+i)*4; const by=this.h*0.86 + Math.sin(this.time*2+i*1.3)*3;
          const r=3+Math.sin(this.time*2.5+i)*1.2; ctx.fillStyle=`rgba(255,120,30,${0.5+Math.sin(this.time*3+i)*0.2})`;
          ctx.beginPath(); ctx.arc(bx,by,Math.max(0.5,r),0,Math.PI*2); ctx.fill(); }
      }
      // 43 givre bords (si realm dark) + 46 vignette
      {
        if(this.realm==='dark'){
          const frost=ctx.createRadialGradient(this.w*0.5,this.h*0.5, this.w*0.35, this.w*0.5,this.h*0.5, this.w*0.7);
          frost.addColorStop(0,'rgba(180,220,255,0)'); frost.addColorStop(1,'rgba(160,210,255,0.18)');
          ctx.fillStyle=frost; ctx.fillRect(0,0,this.w,this.h);
        }
        // vignette douce
        const vig=ctx.createRadialGradient(this.w*0.5,this.h*0.5, this.h*0.3, this.w*0.5,this.h*0.5, this.w*0.8);
        vig.addColorStop(0,'rgba(0,0,0,0)'); vig.addColorStop(1,'rgba(0,0,0,0.38)');
        ctx.fillStyle=vig; ctx.fillRect(0,0,this.w,this.h);
        // 47 bloom sur sources (halo central)
        ctx.fillStyle=`rgba(255,220,120,${0.06+Math.sin(this.time*0.9)*0.02})`;
        ctx.beginPath(); ctx.arc(this.w*0.5,this.h*0.5,this.w*0.08,0,Math.PI*2); ctx.fill();
      }
      // 50 grain pellicule 2% (noise dots)
      {
        ctx.save(); ctx.globalAlpha=0.025;
        for(let i=0;i<40;i++){ const gx=(Math.random()*this.w)|0; const gy=(Math.random()*this.h)|0; ctx.fillStyle= Math.random()>0.5 ? '#fff':'#000'; ctx.fillRect(gx,gy,1,1); }
        ctx.restore();
      }
      // 52 vague chaleur (heat shimmer line)
      {
        ctx.save(); ctx.globalAlpha=0.08; ctx.strokeStyle='rgba(255,200,80,0.6)'; ctx.lineWidth=1;
        ctx.beginPath();
        for(let x=0;x<this.w;x+=6){ const y=this.h*0.68 + Math.sin(x*0.015 + this.time*2.5)*4; if(x===0) ctx.moveTo(x,y); else ctx.lineTo(x,y); }
        ctx.stroke(); ctx.restore();
      }
      // Lot4 61-80: herbe, fleur jour/nuit, horloge, ombre nuages, arc-en-ciel, flaques, rosée, vitrail, chandelier, feu, fumée, drapeau
      // herbe qui ondule
      {
        ctx.save(); ctx.strokeStyle='rgba(80,140,60,0.22)'; ctx.lineWidth=1;
        for(let i=0;i<12;i++){ const hx=this.w*(0.05+i*0.08)+Math.sin(this.time*0.8+i)*6; const hy=this.h*0.92; const lean=Math.sin(this.time*0.6+i*0.7)*6;
          ctx.beginPath(); ctx.moveTo(hx,hy); ctx.quadraticCurveTo(hx+lean*0.5, hy-10, hx+lean, hy-16); ctx.stroke(); }
        ctx.restore();
      }
      // fleur jour/nuit
      {
        const isDay = Math.sin((this.time%300)/300*Math.PI*2)>0;
        const fx=this.w*0.08, fy=this.h*0.88; ctx.fillStyle=isDay?'rgba(255,160,200,0.9)':'rgba(120,100,140,0.5)';
        for(let k=0;k<5;k++){ const a=k*Math.PI*2/5; const px=fx+Math.cos(a)*5; const py=fy+Math.sin(a)*5; ctx.beginPath(); ctx.ellipse(px,py,4,6,a,0,Math.PI*2); ctx.fill(); }
        ctx.fillStyle='rgba(255,220,0,0.95)'; ctx.beginPath(); ctx.arc(fx,fy,3,0,Math.PI*2); ctx.fill();
      }
      // ombre nuages qui glisse
      {
        const cx = (this.time*8)%(this.w+120) -60; const cy=this.h*0.55;
        ctx.fillStyle='rgba(0,0,0,0.07)'; ctx.beginPath(); ctx.ellipse(cx,cy,60,18,0,0,Math.PI*2); ctx.ellipse(cx+90,cy+6,45,12,0,0,Math.PI*2); ctx.fill();
      }
      // arc-en-ciel après pluie (visible quand cycle 0.7-0.85)
      {
        const cyc=(this.time%300)/300; if(cyc>0.68 && cyc<0.86){
          const a=0.35*(1-Math.abs(cyc-0.77)/0.09);
          ctx.strokeStyle=`rgba(255,255,255,${a*0.12})`; ctx.lineWidth=42; ctx.beginPath(); ctx.arc(this.w*0.5,this.h*0.85,this.w*0.32, Math.PI, 0); ctx.stroke();
          const cols=['255,0,80','255,180,0','255,255,0','0,220,120','80,180,255','140,80,255']; let w=38;
          for(let ci=0;ci<6;ci++){ ctx.strokeStyle=`rgba(${cols[ci]},${a*0.22})`; ctx.lineWidth=w; ctx.beginPath(); ctx.arc(this.w*0.5,this.h*0.85,this.w*0.32 - ci*4, Math.PI,0); ctx.stroke(); w-=2; }
        }
      }
      // flaques + reflet éclair + rosée
      {
        ctx.fillStyle='rgba(120,180,220,0.12)'; ctx.beginPath(); ctx.ellipse(this.w*0.22,this.h*0.84,28,8,0,0,Math.PI*2); ctx.ellipse(this.w*0.78,this.h*0.84,22,6,0,0,Math.PI*2); ctx.fill();
        // rosée perle matin (cycle 0-0.1)
        const cyc=(this.time%300)/300; if(cyc<0.15){
          const da=0.18*(1-cyc/0.15);
          for(let i=0;i<6;i++){ const rx=this.w*(0.2+i*0.12); const ry=this.h*0.78; ctx.fillStyle=`rgba(180,220,255,${da})`; ctx.beginPath(); ctx.arc(rx,ry,1.4,0,Math.PI*2); ctx.fill(); }
        }
      }
      // chandelier qui balance
      {
        const swing=Math.sin(this.time*1.1)*4; ctx.strokeStyle='rgba(90,70,40,0.6)'; ctx.lineWidth=1.2; ctx.beginPath(); ctx.moveTo(this.w*0.5, this.h*0.08); ctx.lineTo(this.w*0.5+swing, this.h*0.14); ctx.stroke();
        ctx.fillStyle=`rgba(255,220,120,${0.5+Math.sin(this.time*9)*0.12})`; ctx.beginPath(); ctx.arc(this.w*0.5+swing, this.h*0.15, 7,0,Math.PI*2); ctx.fill();
      }
      // Lot5 81-100: corde, rideau, papier, carte, livre, encre, sceau, fil or, épingle, boussole, polaire, constellation, météore, dirigeable, dragon
      // corde qui pend
      { ctx.strokeStyle='rgba(110,90,60,0.35)'; ctx.lineWidth=1.4; const cx=this.w*0.94; const sway=Math.sin(this.time*1.4)*5; ctx.beginPath(); ctx.moveTo(cx,this.h*0.12); ctx.bezierCurveTo(cx+sway*0.3,this.h*0.22, cx+sway*0.7,this.h*0.32, cx+sway,this.h*0.42); ctx.stroke(); }
      // rideau ondule (en haut à droite)
      { ctx.fillStyle='rgba(140,30,40,0.10)'; const rx=this.w*0.88; for(let y=this.h*0.14; y<this.h*0.42; y+=6){ const ox=Math.sin(y*0.04 + this.time*1.2)*4; ctx.fillRect(rx+ox, y, 28, 5); } }
      // papier qui s'envole
      { const t=(this.time*0.08)%1; const px=this.w*(0.3+t*0.5); const py=this.h*(0.65 - t*0.45) + Math.sin(t*12)*6; const rot=Math.sin(t*8)*0.4;
        ctx.save(); ctx.translate(px,py); ctx.rotate(rot); ctx.fillStyle='rgba(250,240,210,0.85)'; ctx.fillRect(-6,-8,12,9); ctx.fillStyle='rgba(0,0,0,0.12)'; ctx.fillRect(-6,1,12,1.2); ctx.restore(); }
      // fil or qui relie + épingle + boussole
      { ctx.strokeStyle='rgba(255,215,90,0.55)'; ctx.lineWidth=1.5; ctx.setLineDash([4,3]); ctx.lineDashOffset= -this.time*12; ctx.beginPath(); ctx.moveTo(this.w*0.12,this.h*0.28); ctx.lineTo(this.w*0.88,this.h*0.28); ctx.stroke(); ctx.setLineDash([]);
        // épingle qui s'enfonce
        const ex=this.w*0.5; const ey=this.h*0.28; const press=1+Math.sin(this.time*0.8)*0.5;
        ctx.fillStyle='rgba(200,40,40,0.95)'; ctx.beginPath(); ctx.arc(ex,ey,4+press,0,Math.PI*2); ctx.fill();
        // boussole
        const bx=this.w*0.92, by=this.h*0.32; const ang=this.time*0.9;
        ctx.strokeStyle='rgba(255,215,90,0.9)'; ctx.lineWidth=1.4; ctx.beginPath(); ctx.arc(bx,by,10,0,Math.PI*2); ctx.stroke();
        ctx.fillStyle='#ff4d4d'; ctx.beginPath(); ctx.moveTo(bx,by); ctx.lineTo(bx+Math.cos(ang)*8, by+Math.sin(ang)*8); ctx.lineTo(bx+Math.cos(ang+2.5)*3, by+Math.sin(ang+2.5)*3); ctx.closePath(); ctx.fill();
      }
      // étoile polaire + constellation + météore + dirigeable + dragon
      { // polaire
        ctx.fillStyle='rgba(255,255,255,0.95)'; ctx.shadowColor='#fff'; ctx.shadowBlur=10; ctx.beginPath(); ctx.arc(this.w*0.5,this.h*0.06,2.8,0,Math.PI*2); ctx.fill(); ctx.shadowBlur=0;
        // constellation qui se dessine
        const stars=[[0.46,0.07],[0.48,0.09],[0.5,0.06],[0.52,0.09],[0.54,0.07]];
        ctx.strokeStyle='rgba(180,210,255,0.55)'; ctx.lineWidth=1; ctx.beginPath();
        for(let i=0;i<stars.length;i++){ const sx=this.w*stars[i][0], sy=this.h*stars[i][1]; if(i===0) ctx.moveTo(sx,sy); else ctx.lineTo(sx,sy); ctx.fillStyle='rgba(180,210,255,0.9)'; ctx.fillRect(sx-1,sy-1,2,2); }
        ctx.stroke();
        // météore
        const mt=(this.time*0.07)%1; if(mt>0.82){ const prog=(mt-0.82)/0.18; const mx=this.w*(0.85 - prog*0.7); const my=this.h*(0.04 + prog*0.32); ctx.strokeStyle=`rgba(255,180,80,${0.9*(1-prog)})`; ctx.lineWidth=1.8; ctx.beginPath(); ctx.moveTo(mx,my); ctx.lineTo(mx-14,my+4); ctx.stroke(); }
        // dirigeable qui passe toutes les 25s
        const dt=(this.time*0.7)%30; if(dt<7){ const dx= this.w*(1.1 - dt/7*1.3); const dy=this.h*0.18; ctx.fillStyle='rgba(180,160,120,0.55)'; ctx.beginPath(); ctx.ellipse(dx,dy,18,7,0,0,Math.PI*2); ctx.fill(); ctx.fillStyle='rgba(120,100,60,0.5)'; ctx.fillRect(dx-8,dy-2,6,4); }
        // dragon ombre au loin
        const drgT=(this.time*0.02)%1; if(drgT>0.88){ const prog=(drgT-0.88)/0.12; const ddx=this.w*(1.2 - prog*1.6); const ddy=this.h*(0.22 + Math.sin(prog*6)*0.02); ctx.fillStyle=`rgba(20,20,20,${0.35*(1-prog*0.5)})`; ctx.beginPath(); ctx.moveTo(ddx,ddy); ctx.lineTo(ddx-10,ddy-4); ctx.lineTo(ddx-18,ddy); ctx.lineTo(ddx-10,ddy+3); ctx.closePath(); ctx.fill(); }
      }
      // feu de camp étincelles + fumée
      {
        for(let i=0;i<4;i++){ const ex=this.w*0.12 + Math.sin(this.time*2+i)*3; const ey=this.h*(0.78 - ((this.time*0.15+i*0.3)%0.18));
          ctx.fillStyle=`rgba(255,${120+i*20},20,${0.7-i*0.12})`; ctx.fillRect(ex,ey,1.6,1.6); }
        // fumée volutes
        ctx.save(); ctx.globalAlpha=0.09; ctx.strokeStyle='rgba(200,200,190,0.6)'; ctx.lineWidth=2;
        ctx.beginPath();
        for(let y=this.h*0.72; y>this.h*0.45; y-=8){ const x=this.w*0.13 + Math.sin((this.h*0.72 - y)*0.04 + this.time*0.7)*6; if(y===this.h*0.72) ctx.moveTo(x,y); else ctx.lineTo(x,y); }
        ctx.stroke(); ctx.restore();
      }
      // 54 ondulation bouclier (pulse ring)
      {
        const pr = (this.time*0.7)%2; const alpha = 0.25*(1-pr/2);
        ctx.strokeStyle=`rgba(120,200,255,${alpha})`; ctx.lineWidth=2; ctx.beginPath(); ctx.arc(this.w*0.5,this.h*0.5, 18+pr*22,0,Math.PI*2); ctx.stroke();
      }
      // 29 étoile filante rare chaque ~18s (acceleré pour voir)
      {
        const t = this.time % 18; if(t<1.2){
          const prog=t/1.2; const sx=this.w*0.75 - prog*this.w*0.5; const sy=this.h*0.08 + prog*this.h*0.25;
          ctx.strokeStyle=`rgba(255,255,255,${0.9*(1-prog)})`; ctx.lineWidth=2; ctx.shadowColor='#fff'; ctx.shadowBlur=8;
          ctx.beginPath(); ctx.moveTo(sx,sy); ctx.lineTo(sx-18- prog*40, sy+6); ctx.stroke(); ctx.shadowBlur=0;
        }
      }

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
      if ((m as any).kind==='leaf') {
        const rot = this.time*1.2 + m.phase;
        ctx.save(); ctx.translate(sx,sy); ctx.rotate(rot);
        ctx.fillStyle=`rgba(214,110,30,${0.55*pulse})`;
        ctx.beginPath(); ctx.ellipse(0,0,5,3,0,0,Math.PI*2); ctx.fill();
        ctx.strokeStyle=`rgba(90,40,10,0.35)`; ctx.lineWidth=0.8; ctx.beginPath(); ctx.moveTo(-4,0); ctx.lineTo(4,0); ctx.stroke();
        ctx.restore(); continue;
      }
      if ((m as any).kind==='petal') {
        ctx.fillStyle=`rgba(255,180,210,${0.55*pulse})`;
        ctx.beginPath(); ctx.ellipse(sx,sy,3.5,2.2, Math.sin(this.time+m.phase)*0.6, 0, Math.PI*2); ctx.fill();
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
