import type { Realm } from '../../core/types';
import type { BattleEnemy, BattleHero, BattleProjectile } from './battleTypes';

/**
 * Deterministic HD-2D background lighting & atmospheric depth layer
 * (*Octopath Traveler* / *Sea of Stars* / *Grand Summoners* inspired).
 * Draws directly in arena-space on top of the 32-bit HD pixel-art backdrop.
 */
export function drawBackgroundAtmosphere(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  realm: Realm,
  time: number,
  scale: number,
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  if (realm === 'light') {
    // 1. Warm golden-hour solar zenith bloom from upper-left sky
    const sunPulse = 0.22 + Math.sin(time * 0.85) * 0.04;
    const sunG = ctx.createRadialGradient(w * 0.12, h * 0.06, 10, w * 0.12, h * 0.06, w * 0.56);
    sunG.addColorStop(0, `rgba(255, 244, 196, ${sunPulse})`);
    sunG.addColorStop(0.35, `rgba(255, 206, 106, ${sunPulse * 0.45})`);
    sunG.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = sunG;
    ctx.fillRect(0, 0, w, h);

    // 2. Layered swaying volumetric diagonal golden god rays
    for (let i = 0; i < 5; i++) {
      const baseX = w * (0.08 + i * 0.19) + Math.sin(time * (0.36 + i * 0.05) + i * 1.3) * 20 * scale;
      const topW = w * (0.048 + (i % 2) * 0.036);
      const spread = w * 0.3;
      const alpha = (0.045 + (i % 3 === 0 ? 0.025 : 0)) + Math.sin(time * 0.68 + i * 1.7) * 0.016;
      const rayGrad = ctx.createLinearGradient(baseX, 0, baseX + spread * 0.7, h * 0.86);
      rayGrad.addColorStop(0, `rgba(255, 238, 174, ${alpha * 1.4})`);
      rayGrad.addColorStop(0.55, `rgba(255, 210, 118, ${alpha * 0.85})`);
      rayGrad.addColorStop(1, 'rgba(255, 196, 94, 0)');
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(baseX, 0);
      ctx.lineTo(baseX + topW, 0);
      ctx.lineTo(baseX + spread + topW * 1.4, h * 0.88);
      ctx.lineTo(baseX + spread, h * 0.88);
      ctx.closePath();
      ctx.fill();
    }

    // 3. Shimmering sunlit waterfall mist halos (left & right cathedral wings)
    for (const wx of [0.095, 0.9]) {
      const mistA = 0.14 + Math.sin(time * 1.8 + wx * 10) * 0.04;
      const mg = ctx.createRadialGradient(w * wx, h * 0.64, 4, w * wx, h * 0.64, w * 0.11);
      mg.addColorStop(0, `rgba(182, 246, 255, ${mistA})`);
      mg.addColorStop(0.5, `rgba(255, 234, 176, ${mistA * 0.55})`);
      mg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.ellipse(w * wx, h * 0.64, w * 0.11, h * 0.08, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Four live flickering gilded solar balustrade braziers
    const braziers = [0.182, 0.382, 0.618, 0.818];
    for (let i = 0; i < braziers.length; i++) {
      const bx = w * braziers[i];
      const by = h * 0.625;
      const flicker = 0.8 + Math.sin(time * 11.4 + i * 2.1) * 0.12 + Math.sin(time * 17.7 + i) * 0.08;
      const rad = 58 * scale * flicker;
      const bg = ctx.createRadialGradient(bx, by, 2, bx, by, rad);
      bg.addColorStop(0, `rgba(255, 244, 180, ${0.42 * flicker})`);
      bg.addColorStop(0.35, `rgba(255, 178, 54, ${0.24 * flicker})`);
      bg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(bx, by, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Breathing molten-gold central zodiac terrace rune glow
    const runeA = 0.16 + Math.sin(time * 1.4) * 0.05;
    const rg = ctx.createRadialGradient(w * 0.5, h * 0.82, 10, w * 0.5, h * 0.82, w * 0.22);
    rg.addColorStop(0, `rgba(255, 224, 118, ${runeA})`);
    rg.addColorStop(0.6, `rgba(245, 176, 58, ${runeA * 0.45})`);
    rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.save();
    ctx.translate(w * 0.5, h * 0.82);
    ctx.scale(1, 0.26);
    ctx.fillStyle = rg;
    ctx.translate(-w * 0.5, -h * 0.82);
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.82, w * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 6. Twinkling glints on floating golden armillary spheres
    const glints = [
      [0.24, 0.16],
      [0.83, 0.11],
      [0.65, 0.04],
      [0.7, 0.5],
      [0.4, 0.27],
    ];
    for (let i = 0; i < glints.length; i++) {
      const p = Math.pow(0.5 + 0.5 * Math.sin(time * 2.6 + i * 1.9), 4);
      if (p < 0.15) continue;
      const gx = Math.round(w * glints[i][0]);
      const gy = Math.round(h * glints[i][1]);
      const arm = Math.round((4 + p * 10) * scale);
      ctx.fillStyle = `rgba(255, 250, 218, ${0.85 * p})`;
      ctx.fillRect(gx - arm, gy - 1, arm * 2, 2);
      ctx.fillRect(gx - 1, gy - arm, 2, arm * 2);
    }
  } else {
    // 1. Pulsing celestial eclipse corona bloom + subtle ethereal halo
    const ex = w * 0.366;
    const ey = h * 0.224;
    const corPulse = 0.22 + Math.sin(time * 1.2) * 0.05;
    const eg = ctx.createRadialGradient(ex, ey, 42 * scale, ex, ey, w * 0.36);
    eg.addColorStop(0, `rgba(116, 226, 255, ${corPulse})`);
    eg.addColorStop(0.28, `rgba(148, 102, 255, ${corPulse * 0.52})`);
    eg.addColorStop(0.65, `rgba(74, 48, 172, ${corPulse * 0.18})`);
    eg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = eg;
    ctx.fillRect(0, 0, w, h);

    // 2. Diagonal cool moonlight rays sweeping from eclipse across cathedral terrace
    for (let i = 0; i < 4; i++) {
      const rx = w * (0.22 + i * 0.17) + Math.cos(time * 0.32 + i * 1.4) * 18 * scale;
      const rw = w * (0.045 + (i % 2) * 0.025);
      const a = 0.036 + Math.sin(time * 0.72 + i * 1.6) * 0.014;
      const mg = ctx.createLinearGradient(rx, h * 0.1, rx + w * 0.18, h * 0.88);
      mg.addColorStop(0, `rgba(130, 224, 255, ${a * 1.3})`);
      mg.addColorStop(0.6, `rgba(164, 118, 255, ${a * 0.7})`);
      mg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx + rw, 0);
      ctx.lineTo(rx + w * 0.19 + rw * 1.5, h * 0.9);
      ctx.lineTo(rx + w * 0.19, h * 0.9);
      ctx.closePath();
      ctx.fill();
    }

    // 3. Four live flickering cyan crystal braziers on the balustrade + stained-glass window pulse
    const braziers = [0.174, 0.377, 0.622, 0.826];
    for (let i = 0; i < braziers.length; i++) {
      const bx = w * braziers[i];
      const by = h * 0.618;
      const flicker = 0.82 + Math.sin(time * 10.6 + i * 2.4) * 0.11 + Math.cos(time * 16.3 + i) * 0.07;
      const rad = 64 * scale * flicker;
      const bg = ctx.createRadialGradient(bx, by, 2, bx, by, rad);
      bg.addColorStop(0, `rgba(190, 252, 255, ${0.44 * flicker})`);
      bg.addColorStop(0.35, `rgba(56, 204, 255, ${0.26 * flicker})`);
      bg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(bx, by, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // Breathing luminous cyan arcane runes etched across the terrace floor
    const runeA = 0.22 + Math.sin(time * 1.65) * 0.06;
    for (const [rx, rSize] of [
      [0.5, 0.21],
      [0.19, 0.1],
      [0.81, 0.1],
    ]) {
      ctx.save();
      ctx.translate(w * rx, h * 0.82);
      ctx.scale(1, 0.26);
      const rg = ctx.createRadialGradient(0, 0, 4, 0, 0, w * rSize);
      rg.addColorStop(0, `rgba(92, 212, 255, ${runeA})`);
      rg.addColorStop(0.65, `rgba(116, 98, 255, ${runeA * 0.4})`);
      rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(0, 0, w * rSize, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Twinkling high-altitude nebula star crosses
    const stars = [
      [0.12, 0.14],
      [0.24, 0.09],
      [0.52, 0.12],
      [0.61, 0.18],
      [0.48, 0.31],
      [0.18, 0.34],
      [0.57, 0.07],
    ];
    for (let i = 0; i < stars.length; i++) {
      const p = Math.pow(0.5 + 0.5 * Math.sin(time * 2.9 + i * 2.3), 3);
      if (p < 0.2) continue;
      const sx = Math.round(w * stars[i][0]);
      const sy = Math.round(h * stars[i][1]);
      const arm = Math.round((3 + p * 8) * scale);
      ctx.fillStyle = i % 2 === 0 ? `rgba(180, 240, 255, ${0.85 * p})` : `rgba(222, 186, 255, ${0.85 * p})`;
      ctx.fillRect(sx - arm, sy - 1, arm * 2, 2);
      ctx.fillRect(sx - 1, sy - arm, 2, arm * 2);
    }
  }

  ctx.restore();
}

/**
 * Dynamic soft specular light pools cast onto the polished marble floor
 * directly below heroes, bosses, Ulti-ready auras, and flying projectiles.
 */
export function drawFloorBounceLights(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  heroes: BattleHero[],
  enemies: BattleEnemy[],
  projectiles: BattleProjectile[],
  time: number,
  scale: number,
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  const drawPool = (cx: number, cy: number, rx: number, color: string, alpha: number) => {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, 0.27);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, rx);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  for (const hr of heroes) {
    if (!hr.alive) continue;
    const ready = hr.energy >= 100;
    const active = hr.animPhase === 'strike' || hr.animPhase === 'ulti';
    const baseA = active ? 0.34 : ready ? 0.26 + Math.sin(time * 6 + hr.animSeed) * 0.07 : 0.11;
    drawPool(
      (hr.x + hr.recoilX) * w,
      hr.y * h - 2 * scale,
      (active ? 105 : ready ? 90 : 68) * scale,
      hr.def.accent,
      baseA,
    );
  }

  for (const en of enemies) {
    if (en.state === 'dead') continue;
    const charging = en.state === 'charge' || en.state === 'boss_slam';
    const baseA = charging
      ? 0.36 + Math.sin(time * 14) * 0.1
      : en.def.isBoss
        ? 0.24 + Math.sin(time * 3.2) * 0.05
        : en.state === 'strike'
          ? 0.26
          : 0.1;
    drawPool(
      (en.x + en.recoilX) * w,
      en.y * h - 2 * scale,
      (en.def.isBoss ? 158 : 70) * scale,
      charging ? '#ff4a6e' : en.def.accent,
      baseA,
    );
  }

  // Glowing magic projectile reflection gliding along the marble tiles underneath!
  for (const pr of projectiles) {
    drawPool(pr.x * w, h * 0.815, 48 * scale, pr.color, 0.26);
  }

  ctx.restore();
}

/**
 * Draws an ominous pulsing crimson ground telegraph rune-zone beneath the hero squad
 * whenever a Boss is winding up an interruptible special attack!
 */
export function drawBossDangerZone(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  chargeProgress: number,
  time: number,
  scale: number,
): void {
  const cx = w * 0.24;
  const cy = h * 0.805;
  const rx = 250 * scale;
  const ry = 54 * scale;
  const pulse = 0.55 + Math.sin(time * 15) * 0.25;

  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  // Soft crimson warning pool
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 12, 0, 0, rx);
  g.addColorStop(0, `rgba(255, 58, 98, ${0.22 * pulse})`);
  g.addColorStop(0.7, `rgba(255, 86, 62, ${0.14 * pulse})`);
  g.addColorStop(1, 'rgba(255, 40, 80, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();

  // Inner expanding fill indicator showing exact impact timing!
  const fillR = rx * Math.max(0.08, Math.min(1, chargeProgress));
  ctx.fillStyle = `rgba(255, 68, 102, ${0.18 + chargeProgress * 0.16})`;
  ctx.beginPath();
  ctx.arc(0, 0, fillR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = `rgba(255, 224, 128, ${0.75 * pulse})`;
  ctx.lineWidth = 3 * scale;
  ctx.stroke();

  // Outer dashed rotating boundary ring
  ctx.rotate(time * 0.9);
  ctx.setLineDash([14 * scale, 10 * scale]);
  ctx.strokeStyle = `rgba(255, 74, 110, ${0.82 * pulse})`;
  ctx.lineWidth = 3.5 * scale;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

/**
 * Foreground HD-2D bokeh orbs, subtle atmospheric floor mist,
 * cinematic filmic vignette, Ulti radial focus lines & boss danger edge pulse.
 */
export function drawForegroundPostFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  realm: Realm,
  time: number,
  skyDarken: number,
  bossCharge: number, // 0 if none, >0..1 while charging
  scale: number,
): void {
  ctx.save();

  // 1. Soft curling foreground floor mist near the bottom balustrade
  const mistRgb = realm === 'light' ? '255, 228, 168' : '124, 152, 255';
  const mistGrad = ctx.createLinearGradient(0, h * 0.79, 0, h * 0.96);
  mistGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  mistGrad.addColorStop(0.55, `rgba(${mistRgb}, ${realm === 'light' ? 0.055 : 0.065})`);
  mistGrad.addColorStop(1, 'rgba(6, 4, 16, 0)');
  ctx.fillStyle = mistGrad;
  ctx.fillRect(0, h * 0.79, w, h * 0.17);

  // 2. Drifting out-of-focus foreground HD-2D bokeh orbs (subtle parallax depth)
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 8; i++) {
    const seed = i * 1.73 + 0.4;
    const bx = (((seed * 0.31 + time * (0.018 + (i % 3) * 0.007)) % 1.2) - 0.1) * w;
    const by = ((0.88 - ((time * (0.022 + (i % 2) * 0.01) + i * 0.13) % 0.95)) + 0.05) * h;
    const rad = (14 + (i % 4) * 9) * scale;
    const alpha = (0.075 + Math.sin(time * 1.6 + seed * 3) * 0.03) * (1 - skyDarken * 0.4);
    const col =
      realm === 'light'
        ? i % 2 === 0
          ? '255, 232, 146'
          : '255, 248, 214'
        : i % 2 === 0
          ? '120, 220, 255'
          : '188, 134, 255';
    const g = ctx.createRadialGradient(bx, by, 0, bx, by, rad);
    g.addColorStop(0, `rgba(${col}, ${alpha * 1.4})`);
    g.addColorStop(0.55, `rgba(${col}, ${alpha * 0.55})`);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(bx, by, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Dramatic radial energy speedlines during Ultimates
  if (skyDarken > 0.25) {
    const lineAlpha = Math.min(0.22, (skyDarken - 0.25) * 0.32);
    ctx.strokeStyle = realm === 'light' ? `rgba(255, 238, 170, ${lineAlpha})` : `rgba(148, 224, 255, ${lineAlpha})`;
    ctx.lineWidth = 2 * scale;
    const cx = w * 0.5;
    const cy = h * 0.52;
    const maxR = Math.hypot(cx, cy) * 1.05;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + Math.floor(time * 12) * 0.07;
      const inner = maxR * (0.48 + ((i * 7) % 5) * 0.055);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
      ctx.lineTo(cx + Math.cos(a) * maxR, cy + Math.sin(a) * maxR);
      ctx.stroke();
    }
  }

  // 4. Filmic edge vignette for high contrast & jewel-like framing
  ctx.globalCompositeOperation = 'source-over';
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.28, w * 0.5, h * 0.5, w * 0.72);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(
    1,
    realm === 'light' ? 'rgba(12, 8, 22, 0.42)' : 'rgba(5, 3, 16, 0.54)',
  );
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  // 5. Crimson danger vignette pulse while Boss charges special
  if (bossCharge > 0) {
    const dangerA = (0.14 + bossCharge * 0.2) * (0.65 + 0.35 * Math.sin(time * 14));
    const dv = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.24, w * 0.5, h * 0.5, w * 0.68);
    dv.addColorStop(0, 'rgba(255, 30, 70, 0)');
    dv.addColorStop(1, `rgba(220, 22, 68, ${dangerA})`);
    ctx.fillStyle = dv;
    ctx.fillRect(0, 0, w, h);
  }

  ctx.restore();
}
