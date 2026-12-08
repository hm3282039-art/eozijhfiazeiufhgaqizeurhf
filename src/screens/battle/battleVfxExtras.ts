import type { EquipmentRarity, HeroId, Realm } from '../../core/types';
import { RARITY_META } from '../../data/equipmentData';

export interface GroundDecal {
  kind: 'crack_solar' | 'slash_void' | 'holy_ring' | 'scorch_ex';
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  radius: number; // reference px at 1280x720
  angle: number;
  life: number;
  maxLife: number;
}

export interface PixelDeathShard {
  x: number; // normalized
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  swirl: number;
}

export interface LootChestDrop {
  x: number;
  y: number; // ground y (normalized)
  z: number; // height above ground (normalized)
  vx: number;
  vz: number;
  bounces: number;
  rarity: EquipmentRarity | 'gold';
  label: string;
  age: number;
}

/**
 * Multi-layer HD-2D horizontal parallax arena drawing (#027).
 * Splits the arena backdrop into 4 depth bands (sky, distant towers, bridge arches, marble floor)
 * so camera dashes, zooms and boss slams produce convincing Octopath-style depth.
 */
export function drawParallaxArena(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number,
  panX: number, // normalized approx -0.05..+0.05
  enableParallax: boolean,
): void {
  const overScale = enableParallax ? 1.075 : 1.0;
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const canvasRatio = w / h;
  let drawW = w * overScale;
  let drawH = h * overScale;
  if (canvasRatio > imgRatio) {
    drawH = drawW / imgRatio;
  } else {
    drawW = drawH * imgRatio;
  }
  const baseOx = (w - drawW) * 0.5;
  const baseOy = (h - drawH) * 0.5;

  if (!enableParallax || Math.abs(panX) < 0.0004) {
    ctx.drawImage(img, baseOx, baseOy, drawW, drawH);
    return;
  }

  // 4 overlapping depth slices with soft seam overlap (2px) to prevent cracks
  const bands: ReadonlyArray<{ y0: number; y1: number; factor: number }> = [
    { y0: 0.0, y1: 0.34, factor: 0.22 }, // Sky & split sun
    { y0: 0.335, y1: 0.56, factor: 0.52 }, // Distant spires / pillars
    { y0: 0.555, y1: 0.72, factor: 0.82 }, // Bridge balustrade / arches
    { y0: 0.715, y1: 1.0, factor: 1.18 }, // Foreground marble arena floor
  ];

  const maxShift = w * 0.032;
  for (const b of bands) {
    const sy = Math.floor(b.y0 * img.naturalHeight);
    const sh = Math.ceil((b.y1 - b.y0) * img.naturalHeight);
    const dy = baseOy + b.y0 * drawH;
    const dh = (b.y1 - b.y0) * drawH + 1.5;
    const dx = baseOx - Math.max(-maxShift, Math.min(maxShift, panX * w * b.factor));
    ctx.drawImage(img, 0, sy, img.naturalWidth, sh, dx, dy, drawW, dh);
  }
}

/**
 * Temporary glowing cracks, void slashes & holy seals etched on the arena floor (#033).
 * Slowly cools and fades over ~6 seconds.
 */
export function drawGroundDecals(
  ctx: CanvasRenderingContext2D,
  decals: readonly GroundDecal[],
  w: number,
  h: number,
  scale: number,
): void {
  if (decals.length === 0) return;
  for (const d of decals) {
    const t = Math.max(0, d.life / d.maxLife); // 1 -> 0
    const px = d.x * w;
    const py = d.y * h;
    const r = d.radius * scale;
    const heat = Math.pow(t, 0.55);

    ctx.save();
    ctx.translate(px, py);
    ctx.scale(1, 0.27);
    ctx.rotate(d.angle);

    if (d.kind === 'crack_solar' || d.kind === 'scorch_ex') {
      const isEx = d.kind === 'scorch_ex';
      // Dark charred scorch base
      ctx.globalAlpha = t * 0.62;
      const sg = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 1.15);
      sg.addColorStop(0, 'rgba(10, 4, 2, 0.92)');
      sg.addColorStop(0.55, 'rgba(28, 12, 8, 0.55)');
      sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2);
      ctx.fill();

      // Cooling jagged fracture lines
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = heat * 0.88;
      ctx.strokeStyle = isEx ? '#ff8ac8' : heat > 0.5 ? '#ffcf5c' : '#ff6a26';
      ctx.lineWidth = Math.max(1.8, 3.2 * scale);
      const rays = isEx ? 9 : 7;
      for (let i = 0; i < rays; i++) {
        const a = (i / rays) * Math.PI * 2 + (i % 2) * 0.18;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a + 0.12) * r * 0.44, Math.sin(a + 0.12) * r * 0.44);
        ctx.lineTo(Math.cos(a - 0.09) * r * 0.82, Math.sin(a - 0.09) * r * 0.82);
        ctx.lineTo(Math.cos(a + 0.04) * r * (0.95 + (i % 3) * 0.1), Math.sin(a + 0.04) * r * (0.95 + (i % 3) * 0.1));
        ctx.stroke();
      }
      if (heat > 0.35) {
        ctx.strokeStyle = isEx ? '#9cf2ff' : '#fff8cf';
        ctx.lineWidth = Math.max(1, 1.4 * scale);
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (d.kind === 'slash_void') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = heat * 0.84;
      for (let i = -1; i <= 1; i++) {
        const off = i * r * 0.22;
        ctx.strokeStyle = i === 0 ? '#9ef0ff' : '#b876ff';
        ctx.lineWidth = (i === 0 ? 4 : 2.2) * scale;
        ctx.beginPath();
        ctx.moveTo(-r, off);
        ctx.lineTo(r, off * 0.5);
        ctx.stroke();
      }
    } else {
      // holy_ring
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = heat * 0.65;
      ctx.strokeStyle = '#ffe285';
      ctx.lineWidth = 2.6 * scale;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#d4b4ff';
      ctx.lineWidth = 1.6 * scale;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.66, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/**
 * Stretched dynamic ground shadow reacting to Split-Sun light direction & jump/levitation height (#041).
 */
export function drawDynamicShadow(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  baseRadiusX: number,
  baseRadiusY: number,
  jumpPx: number,
  realm: Realm,
  alphaScale = 1,
): void {
  const heightNorm = Math.min(1, Math.max(0, jumpPx / 180));
  const shrink = 1 - heightNorm * 0.48;
  const stretchX = 1 + heightNorm * 0.16;
  // Solar light comes from upper-left (shadow casts slightly right); Eclipse casts slight left
  const lightOffsetX = (realm === 'light' ? 1 : -0.7) * (6 + jumpPx * 0.18);

  const rx = Math.max(8, baseRadiusX * shrink * stretchX);
  const ry = Math.max(4, baseRadiusY * shrink);
  const alpha = (0.58 - heightNorm * 0.32) * alphaScale;

  ctx.save();
  ctx.translate(px + lightOffsetX, py + 2);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
  g.addColorStop(0, `rgba(4, 3, 12, ${alpha})`);
  g.addColorStop(0.62, `rgba(4, 3, 12, ${alpha * 0.48})`);
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Animated shimmering marble/puddle ground reflection beneath boots (#035).
 * Slices the flipped sprite into subtle horizontally undulating scan-bands.
 */
export function drawAnimatedReflection(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  footY: number,
  drawW: number,
  drawH: number,
  time: number,
  seed: number,
  opacity: number,
  jumpPx: number,
): void {
  if (opacity <= 0.01 || jumpPx > 140) return;
  const jumpFade = Math.max(0, 1 - jumpPx / 140);
  const reflH = drawH * 0.34;
  const strips = 7;
  const stripH = reflH / strips;
  const srcBottomH = img.naturalHeight * 0.56;
  const srcStripH = srcBottomH / strips;

  ctx.save();
  ctx.beginPath();
  ctx.rect(dx - 16, footY + 1, drawW + 32, reflH + 4);
  ctx.clip();

  for (let i = 0; i < strips; i++) {
    const k = i / strips;
    const waveX = Math.sin(time * 4.4 + i * 1.15 + seed) * (1.2 + k * 3.1);
    const bandAlpha = opacity * jumpFade * (1 - k) * (1 - k) * 0.85;
    if (bandAlpha < 0.008) continue;

    ctx.save();
    ctx.globalAlpha = bandAlpha;
    const targetY = footY + 2 + i * stripH;
    // Flip vertically from bottom of sprite downward
    ctx.translate(dx + waveX, targetY + stripH);
    ctx.scale(1, -1);
    const sy = img.naturalHeight - (i + 1) * srcStripH;
    ctx.drawImage(img, 0, sy, img.naturalWidth, srcStripH, 0, 0, drawW, stripH + 0.6);
    ctx.restore();
  }
  ctx.restore();
}

/**
 * Richer idle signature animations per hero (#028):
 * - Élya: rotating pixel astrolabe halo behind her
 * - Séra: rising solar pixel embers hugging her sword side
 * - Vélian: orbiting electric ice-cyan sparks on his blade side
 */
export function drawHeroIdleSignature(
  ctx: CanvasRenderingContext2D,
  heroId: HeroId,
  px: number,
  py: number,
  drawH: number,
  time: number,
  scale: number,
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  if (heroId === 'elya') {
    const cx = px;
    const cy = py - drawH * 0.58;
    const rOuter = drawH * 0.33;
    const rInner = drawH * 0.23;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(time * 0.55);
    ctx.globalAlpha = 0.28 + Math.sin(time * 2.2) * 0.08;
    ctx.strokeStyle = '#f5d47a';
    ctx.lineWidth = Math.max(1.2, 1.8 * scale);
    ctx.setLineDash([6 * scale, 5 * scale]);
    ctx.beginPath();
    ctx.arc(0, 0, rOuter, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // 4 tiny rotating diamond nodes
    ctx.fillStyle = '#fff3c4';
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.fillRect(Math.cos(a) * rOuter - 2, Math.sin(a) * rOuter - 2, 4 * scale, 4 * scale);
    }
    ctx.restore();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-time * 0.85);
    ctx.globalAlpha = 0.24;
    ctx.strokeStyle = '#c8a6ff';
    ctx.lineWidth = Math.max(1, 1.4 * scale);
    ctx.beginPath();
    ctx.arc(0, 0, rInner, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (heroId === 'sera') {
    // Rising crisp pixel solar flames near Sera's sword
    for (let i = 0; i < 5; i++) {
      const k = (time * 1.15 + i * 0.21) % 1;
      const fx = px + drawH * (0.17 + Math.sin(time * 5.2 + i * 2.1) * 0.045);
      const fy = py - drawH * (0.28 + k * 0.46);
      const sz = Math.max(2, (1 - k) * 4.5 * scale);
      ctx.globalAlpha = (1 - k) * 0.65;
      ctx.fillStyle = k < 0.4 ? '#fff6bd' : '#ffad38';
      ctx.fillRect(Math.round(fx - sz * 0.5), Math.round(fy - sz * 0.5), Math.round(sz), Math.round(sz));
    }
  } else {
    // Vélian: sharp cyan electric sparks orbiting his katana
    for (let i = 0; i < 4; i++) {
      const a = time * 3.1 + (i * Math.PI) / 2;
      const sx = px + drawH * 0.14 + Math.cos(a) * drawH * 0.16;
      const sy = py - drawH * 0.42 + Math.sin(a) * drawH * 0.09;
      const flick = Math.sin(time * 14 + i * 3) > -0.2 ? 1 : 0.25;
      ctx.globalAlpha = 0.62 * flick;
      ctx.fillStyle = i % 2 === 0 ? '#8ef0ff' : '#c69eff';
      const s = Math.max(2, Math.round(3.2 * scale));
      ctx.fillRect(Math.round(sx), Math.round(sy), s, s);
      if (flick > 0.8) {
        ctx.strokeStyle = '#d4faff';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + (i % 2 === 0 ? 5 : -5) * scale, sy - 4 * scale);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

/**
 * Weapon rarity aura scaling on battle sprites (#034):
 * - Rare: faint azure rim pulse
 * - Epic: drifting amethyst sparks
 * - Legendary: warm golden glow + rising gilded pixel sparkles
 * - Mythic: rotating prismatic Split-Sun aura + rainbow crystal sparks
 */
export function drawWeaponRarityHalo(
  ctx: CanvasRenderingContext2D,
  rarity: EquipmentRarity,
  px: number,
  py: number,
  drawH: number,
  time: number,
  scale: number,
): void {
  if (rarity === 'common' || rarity === 'uncommon') return;
  const meta = RARITY_META[rarity];

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  if (rarity === 'rare') {
    const g = ctx.createRadialGradient(px, py - drawH * 0.45, 4, px, py - drawH * 0.45, drawH * 0.36);
    g.addColorStop(0, 'rgba(92, 184, 255, 0.12)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py - drawH * 0.45, drawH * 0.36, 0, Math.PI * 2);
    ctx.fill();
  } else if (rarity === 'epic') {
    for (let i = 0; i < 4; i++) {
      const k = (time * 0.72 + i * 0.25) % 1;
      const ex = px + Math.sin(time * 2.5 + i * 1.9) * drawH * 0.24;
      const ey = py - drawH * (0.14 + k * 0.72);
      ctx.globalAlpha = Math.sin(k * Math.PI) * 0.55;
      ctx.fillStyle = meta.color;
      ctx.fillRect(Math.round(ex), Math.round(ey), Math.max(2, Math.round(3 * scale)), Math.max(2, Math.round(3 * scale)));
    }
  } else if (rarity === 'legendary') {
    const pulse = 0.18 + Math.sin(time * 3.1) * 0.05;
    const g = ctx.createRadialGradient(px, py - drawH * 0.44, 6, px, py - drawH * 0.44, drawH * 0.48);
    g.addColorStop(0, `rgba(255, 224, 112, ${pulse})`);
    g.addColorStop(0.6, `rgba(245, 178, 52, ${pulse * 0.45})`);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py - drawH * 0.44, drawH * 0.48, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < 6; i++) {
      const k = (time * 0.85 + i * 0.167) % 1;
      const sx = px + Math.cos(time * 2.2 + i * 1.3) * drawH * 0.28;
      const sy = py - drawH * (0.1 + k * 0.84);
      const a = Math.sin(k * Math.PI);
      ctx.globalAlpha = a * 0.85;
      ctx.fillStyle = i % 2 === 0 ? '#fff9d6' : '#ffd24d';
      const sz = Math.max(2, Math.round(3.6 * scale));
      ctx.fillRect(Math.round(sx - sz * 0.5), Math.round(sy - sz * 0.5), sz, sz);
    }
  } else if (rarity === 'mythic') {
    // Rotating prismatic aura on floor + rainbow crystal shards
    ctx.save();
    ctx.translate(px, py - 2);
    ctx.scale(1, 0.28);
    ctx.rotate(time * 1.4);
    ctx.globalAlpha = 0.42 + Math.sin(time * 3.6) * 0.1;
    const rg = ctx.createLinearGradient(-drawH * 0.36, 0, drawH * 0.36, 0);
    rg.addColorStop(0, '#ffe266');
    rg.addColorStop(0.35, '#ff78b8');
    rg.addColorStop(0.7, '#7ef0ff');
    rg.addColorStop(1, '#c68eff');
    ctx.strokeStyle = rg;
    ctx.lineWidth = 3 * scale;
    ctx.beginPath();
    ctx.arc(0, 0, drawH * 0.34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    const cols = ['#fff2a8', '#ff82c4', '#7ef2ff', '#d4a2ff'];
    for (let i = 0; i < 8; i++) {
      const k = (time * 1.0 + i * 0.125) % 1;
      const sx = px + Math.sin(time * 3 + i * 1.1) * drawH * 0.32;
      const sy = py - drawH * (0.08 + k * 0.9);
      ctx.globalAlpha = Math.sin(k * Math.PI) * 0.9;
      ctx.fillStyle = cols[i % cols.length];
      const sz = Math.max(2, Math.round(4 * scale));
      ctx.fillRect(Math.round(sx), Math.round(sy), sz, sz);
    }
  }
  ctx.restore();
}

/** Gentle floating soul aura on kneeling K.O. hero awaiting revive (#029). */
export function drawSoulReviveAura(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  drawH: number,
  time: number,
  scale: number,
  accent: string,
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const pulse = 0.35 + Math.sin(time * 3.2) * 0.14;
  ctx.save();
  ctx.translate(px, py - 2);
  ctx.scale(1, 0.28);
  ctx.strokeStyle = '#9ceeff';
  ctx.globalAlpha = pulse * 0.8;
  ctx.lineWidth = 2 * scale;
  ctx.setLineDash([5 * scale, 4 * scale]);
  ctx.beginPath();
  ctx.arc(0, 0, drawH * 0.28, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Floating soul wisp above downed hero
  const wx = px + Math.sin(time * 2.1) * 8 * scale;
  const wy = py - drawH * 0.62 + Math.cos(time * 2.9) * 5 * scale;
  const wg = ctx.createRadialGradient(wx, wy, 1, wx, wy, 18 * scale);
  wg.addColorStop(0, '#ffffff');
  wg.addColorStop(0.35, accent);
  wg.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.globalAlpha = 0.68 + Math.sin(time * 4.5) * 0.18;
  ctx.fillStyle = wg;
  ctx.beginPath();
  ctx.arc(wx, wy, 18 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Enemy death pixel-dissolve shards swept skyward (#032). */
export function drawPixelShards(
  ctx: CanvasRenderingContext2D,
  shards: readonly PixelDeathShard[],
  w: number,
  h: number,
  scale: number,
): void {
  if (shards.length === 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const s of shards) {
    const k = Math.max(0, s.life / s.maxLife);
    const sz = Math.max(2, Math.round(s.size * scale * (0.45 + k * 0.65)));
    const sx = Math.round(s.x * w - sz * 0.5);
    const sy = Math.round(s.y * h - sz * 0.5);
    ctx.globalAlpha = Math.min(1, k * 1.25);
    ctx.fillStyle = s.color;
    ctx.fillRect(sx, sy, sz, sz);
    if (k > 0.55) {
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = (k - 0.55) * 1.4;
      ctx.fillRect(sx + 1, sy + 1, Math.max(1, sz - 2), Math.max(1, sz - 2));
    }
  }
  ctx.restore();
}

/** Bouncing pixel-art loot chests / coin pouches with Diablo-style vertical light beams (#046). */
export function drawLootDrops(
  ctx: CanvasRenderingContext2D,
  drops: readonly LootChestDrop[],
  w: number,
  h: number,
  time: number,
  scale: number,
): void {
  if (drops.length === 0) return;
  for (const d of drops) {
    const px = d.x * w;
    const gy = d.y * h;
    const py = gy - d.z * h;
    const isGold = d.rarity === 'gold';
    const rarMeta = d.rarity === 'gold' ? null : RARITY_META[d.rarity];
    const col = rarMeta ? rarMeta.color : '#ffd85c';
    const isHigh = !isGold && (d.rarity === 'epic' || d.rarity === 'legendary' || d.rarity === 'mythic');

    ctx.save();

    // Small ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath();
    ctx.ellipse(px, gy + 2, (isGold ? 7 : 12) * scale, 4 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Diablo-style vertical rarity light beam for equipment chests
    if (!isGold && d.z < 0.04) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const beamH = (d.rarity === 'mythic' ? 250 : d.rarity === 'legendary' ? 210 : isHigh ? 160 : 115) * scale;
      const beamW = (d.rarity === 'mythic' ? 26 : d.rarity === 'legendary' ? 20 : 14) * scale;
      const pulse = 0.72 + Math.sin(time * 5.2 + d.x * 20) * 0.2;
      const bg = ctx.createLinearGradient(px, gy, px, gy - beamH);
      bg.addColorStop(0, col);
      bg.addColorStop(0.55, d.rarity === 'mythic' ? '#7ef0ff' : col);
      bg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.globalAlpha = 0.42 * pulse;
      ctx.fillStyle = bg;
      ctx.fillRect(px - beamW * 0.5, gy - beamH, beamW, beamH);
      // Thin white core pillar
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.55 * pulse;
      ctx.fillRect(px - 1.5 * scale, gy - beamH * 0.85, 3 * scale, beamH * 0.85);
      ctx.restore();
    }

    // Crisp pixel-art mini chest or gold pouch
    const u = Math.max(1.5, Math.round(2.4 * scale));
    if (isGold) {
      ctx.fillStyle = '#5a3608';
      ctx.fillRect(px - u * 2.5, py - u * 4, u * 5, u * 4);
      ctx.fillStyle = '#ffcf48';
      ctx.fillRect(px - u * 2, py - u * 3.5, u * 4, u * 3);
      ctx.fillStyle = '#fff8c4';
      ctx.fillRect(px - u, py - u * 3, u * 1.5, u);
    } else {
      const cw = u * 8;
      const ch = u * 6;
      const lx = Math.round(px - cw * 0.5);
      const ty = Math.round(py - ch);
      // Outer dark pixel outline
      ctx.fillStyle = '#0c0818';
      ctx.fillRect(lx - u * 0.5, ty - u * 0.5, cw + u, ch + u);
      // Chest lid & body in rarity color
      ctx.fillStyle = '#2d1c14';
      ctx.fillRect(lx, ty, cw, ch);
      ctx.fillStyle = col;
      ctx.fillRect(lx, ty, cw, Math.round(ch * 0.42));
      ctx.fillRect(lx, ty + Math.round(ch * 0.78), cw, Math.round(ch * 0.22));
      ctx.fillRect(lx, ty, Math.round(u * 1.1), ch);
      ctx.fillRect(lx + cw - Math.round(u * 1.1), ty, Math.round(u * 1.1), ch);
      // Bright clasp
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(px - u), ty + Math.round(ch * 0.34), u * 2, u * 1.8);

      // Tiny rarity label floating once settled
      if (d.age > 0.35 && d.label) {
        ctx.font = `700 ${Math.max(8, Math.round(8.5 * scale))}px "Silkscreen", monospace`;
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(8, 5, 18, 0.85)';
        const tw = ctx.measureText(d.label).width + 8;
        ctx.fillRect(px - tw * 0.5, ty - 16 * scale, tw, 12 * scale);
        ctx.fillStyle = col;
        ctx.fillText(d.label, px, ty - 7 * scale);
      }
    }
    ctx.restore();
  }
}

/**
 * Chromatic aberration shockwave halo (RGB red/cyan split, ~120ms) on heavy Ultis & Boss slams (#036).
 */
export function drawChromaticShockwave(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timer: number, // counts down from 0.14 -> 0
  cxNorm: number,
  cyNorm: number,
): void {
  if (timer <= 0) return;
  const k = Math.min(1, timer / 0.14); // 1 -> 0
  const prog = 1 - k;
  const cx = cxNorm * w;
  const cy = cyNorm * h;
  const baseR = (40 + prog * Math.max(w, h) * 0.48);
  const split = (4 + k * 14);

  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  // Red channel ring offset left
  ctx.strokeStyle = `rgba(255, 62, 108, ${k * 0.68})`;
  ctx.lineWidth = Math.max(2, k * 16);
  ctx.beginPath();
  ctx.arc(cx - split, cy, baseR, 0, Math.PI * 2);
  ctx.stroke();

  // Cyan channel ring offset right
  ctx.strokeStyle = `rgba(68, 242, 255, ${k * 0.68})`;
  ctx.lineWidth = Math.max(2, k * 16);
  ctx.beginPath();
  ctx.arc(cx + split, cy, baseR, 0, Math.PI * 2);
  ctx.stroke();

  // Subtle vertical RGB edge fringe flash
  const fringeW = Math.round(split * 1.4);
  ctx.fillStyle = `rgba(255, 58, 98, ${k * 0.16})`;
  ctx.fillRect(0, 0, fringeW, h);
  ctx.fillStyle = `rgba(66, 238, 255, ${k * 0.16})`;
  ctx.fillRect(w - fringeW, 0, fringeW, h);
  ctx.restore();
}

/**
 * Crisp 45ms anime black-and-white high-contrast impact frame (#040)
 * triggered on Vélian's final slash, Boss slam & Séra's zenith burst.
 */
export function drawBwImpactFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timer: number, // counts down from ~0.055 -> 0
  fxNorm: number,
  fyNorm: number,
): void {
  if (timer <= 0) return;
  const cx = fxNorm * w;
  const cy = fyNorm * h;
  const invertPhase = timer > 0.025;

  ctx.save();
  ctx.globalCompositeOperation = 'difference';
  ctx.fillStyle = invertPhase ? 'rgba(255, 255, 255, 0.88)' : 'rgba(220, 220, 220, 0.55)';
  ctx.fillRect(0, 0, w, h);

  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = invertPhase ? '#000000' : '#ffffff';
  const rays = 20;
  const maxR = Math.hypot(w, h);
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2 + 0.09;
    ctx.lineWidth = i % 3 === 0 ? 5 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 48, cy + Math.sin(a) * 48);
    ctx.lineTo(cx + Math.cos(a) * maxR, cy + Math.sin(a) * maxR);
    ctx.stroke();
  }
  ctx.restore();
}
