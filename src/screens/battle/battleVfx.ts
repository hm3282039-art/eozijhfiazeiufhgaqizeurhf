import type { GraphicsQuality, Realm } from '../../core/types';
import { FEATURE_FLAGS } from '../../core/featureFlags';
import { applyCanvasSmoothing, GRAPHICS_PROFILES } from '../../core/graphicsPrefs';
import {
  drawBackgroundAtmosphere,
  drawBossDangerZone,
  drawFloorBounceLights,
  drawForegroundPostFx,
} from './battleAtmosphere';
import { drawStatusIconRow, hasStatus } from './battleStatuses';
import {
  drawAnimatedReflection,
  drawBwImpactFrame,
  drawChromaticShockwave,
  drawDynamicShadow,
  drawGroundDecals,
  drawHeroIdleSignature,
  drawLootDrops,
  drawParallaxArena,
  drawPixelShards,
  drawSoulReviveAura,
  drawWeaponRarityHalo,
  type GroundDecal,
  type LootChestDrop,
  type PixelDeathShard,
} from './battleVfxExtras';
import type { BattleWeatherSystem } from './battleWeather';
import type {
  Afterimage,
  BattleEffect,
  BattleEnemy,
  BattleHero,
  BattleParticle,
  BattleProjectile,
  FloatingPopup,
} from './battleTypes';

/**
 * Loads pixel-art PNGs and caches solid-tinted offscreen silhouette canvases
 * for exact pixel-accurate white hit flashes, rim glows & ghost afterimages.
 */
class SpriteCache {
  private map = new Map<string, HTMLImageElement>();
  private tints = new Map<string, HTMLCanvasElement>();

  public get(src: string): HTMLImageElement | null {
    let img = this.map.get(src);
    if (!img) {
      img = new Image();
      img.decoding = 'async';
      img.src = src;
      this.map.set(src, img);
    }
    return img.complete && img.naturalWidth > 0 ? img : null;
  }

  public getSilhouette(src: string, color: string): HTMLCanvasElement | null {
    const key = `${src}|${color}`;
    const existing = this.tints.get(key);
    if (existing) return existing;

    const img = this.get(src);
    if (!img) return null;

    const scale = Math.min(1, 480 / Math.max(img.naturalWidth, img.naturalHeight));
    const cw = Math.max(1, Math.round(img.naturalWidth * scale));
    const ch = Math.max(1, Math.round(img.naturalHeight * scale));
    const off = document.createElement('canvas');
    off.width = cw;
    off.height = ch;
    const octx = off.getContext('2d');
    if (!octx) return null;

    octx.drawImage(img, 0, 0, cw, ch);
    octx.globalCompositeOperation = 'source-in';
    octx.fillStyle = color;
    octx.fillRect(0, 0, cw, ch);
    this.tints.set(key, off);
    return off;
  }

  public preload(srcs: string[]): void {
    for (const s of srcs) this.get(s);
  }
}

export const battleImages = new SpriteCache();

function snap(v: number, px: number): number {
  return Math.round(v / px) * px;
}

function drawPixelRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  px: number,
): void {
  ctx.fillRect(snap(x, px), snap(y, px), Math.max(px, snap(w, px)), Math.max(px, snap(h, px)));
}

function drawPixelCross(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  arm: number,
  px: number,
): void {
  const sx = snap(cx, px);
  const sy = snap(cy, px);
  const a = Math.max(px, snap(arm, px));
  ctx.fillRect(sx - a, sy, a * 2 + px, px);
  ctx.fillRect(sx, sy - a, px, a * 2 + px);
}

function drawPixelDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rad: number,
  px: number,
): void {
  const steps = Math.max(1, Math.round(rad / px));
  const sx = snap(cx, px);
  const sy = snap(cy, px);
  for (let row = -steps; row <= steps; row++) {
    const hw = (steps - Math.abs(row)) * px;
    ctx.fillRect(sx - hw, sy + row * px, hw * 2 + px, px);
  }
}

function drawPixelLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  thick: number,
  px: number,
): void {
  const dist = Math.hypot(x2 - x1, y2 - y1);
  const steps = Math.max(1, Math.ceil(dist / (px * 0.85)));
  const t = Math.max(px, snap(thick, px));
  const half = t * 0.5;
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const bx = snap(x1 + (x2 - x1) * f - half, px);
    const by = snap(y1 + (y2 - y1) * f - half, px);
    ctx.fillRect(bx, by, t, t);
  }
}

function drawPixelArc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  a0: number,
  a1: number,
  maxThick: number,
  px: number,
): void {
  const steps = Math.max(8, Math.ceil((Math.abs(a1 - a0) * r) / (px * 0.85)));
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const taper = Math.sin(f * Math.PI);
    const t = Math.max(px, snap(maxThick * taper, px));
    const a = a0 + (a1 - a0) * f;
    const bx = snap(cx + Math.cos(a) * r - t * 0.5, px);
    const by = snap(cy + Math.sin(a) * r - t * 0.5, px);
    ctx.fillRect(bx, by, t, t);
  }
}

function drawPixelRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  thick: number,
  px: number,
  dashed = false,
  phase = 0,
): void {
  const circ = Math.PI * (rx + ry);
  const steps = Math.max(14, Math.ceil(circ / (px * 1.1)));
  const t = Math.max(px, snap(thick, px));
  for (let i = 0; i < steps; i++) {
    if (dashed && Math.floor(i / 2) % 2 === 1) continue;
    const a = phase + (i / steps) * Math.PI * 2;
    const bx = snap(cx + Math.cos(a) * rx - t * 0.5, px);
    const by = snap(cy + Math.sin(a) * ry - t * 0.5, px);
    ctx.fillRect(bx, by, t, t);
  }
}

function drawSoftBloom(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
  alpha: number,
): void {
  if (alpha <= 0.01 || r <= 1) return;
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  fx = 0.5,
  fy = 0.5,
): void {
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const ir = iw / ih;
  const dr = dw / dh;
  let sx = 0;
  let sy = 0;
  let sw = iw;
  let sh = ih;
  if (ir > dr) {
    sw = ih * dr;
    sx = (iw - sw) * fx;
  } else {
    sh = iw / dr;
    sy = (ih - sh) * fy;
  }
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function drawAfterimages(
  ctx: CanvasRenderingContext2D,
  list: Afterimage[],
  baseHeight: number,
  accent: string,
  viewW: number,
  viewH: number,
  scale: number,
): void {
  for (const af of list) {
    const ghost = battleImages.getSilhouette(af.image, accent);
    const raw = battleImages.get(af.image);
    if (!ghost || !raw) continue;
    const h = baseHeight * af.heightScale * scale;
    const w = h * (raw.naturalWidth / raw.naturalHeight);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = af.alpha * 0.52;
    ctx.drawImage(ghost, af.x * viewW - w * af.anchorX, (af.y + af.jumpY) * viewH - h, w, h);
    ctx.restore();
  }
}

export interface FamiliarRenderInfo {
  name: string;
  image: string;
  accent: string;
  glow: string;
  progress: number; // 0..1 recharge bar (15s)
  castFlash: number; // 0..1 burst when casting
  x: number; // normalized arena x
  y: number; // normalized arena y
}

export interface BattleRenderState {
  arenaImage: string;
  chapterRealm: Realm;
  time: number;
  shakeX: number;
  shakeY: number;
  cameraZoom: number;
  cameraPanX: number; // #027 parallax follow offset
  graphicsQuality: GraphicsQuality; // #044
  pixelCrisp: boolean; // #045
  skyDarken: number;
  screenFlash: number;
  screenFlashColor: string;
  focusedEnemyUid: number | null; // #011 tactical focus reticle
  impactFrameTimer: number; // #012 brief anime B/W flash on boss KO
  koSlowMoAlpha: number; // #012 0..1 boss finisher slow-mo vignette & speedlines
  koFocusX: number;
  koFocusY: number;
  chromaticTimer: number; // #036 RGB split shockwave timer (~0.14s)
  chromaticX: number;
  chromaticY: number;
  bwImpactTimer: number; // #040 45ms B/W impact frame on 7th slash / boss slam
  bwImpactX: number;
  bwImpactY: number;
  weather: BattleWeatherSystem | null; // #026 #037 #042 #043 #049
  decals: readonly GroundDecal[]; // #033 cooling arena floor cracks/slashes
  pixelShards: readonly PixelDeathShard[]; // #032 enemy pixel-dissolve shards
  lootDrops: readonly LootChestDrop[]; // #046 bouncing Diablo-beam loot chests
  familiar: FamiliarRenderInfo | null; // #099 floating squad familiar spirit
  heroes: BattleHero[];
  enemies: BattleEnemy[];
  projectiles: BattleProjectile[];
  effects: BattleEffect[];
  particles: BattleParticle[];
  popups: FloatingPopup[];
}

export function renderBattleCanvas(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  st: BattleRenderState,
): void {
  const scale = Math.max(0.5, Math.min(1.22, Math.min(viewW / 1280, viewH / 720)));
  const px = Math.max(2, Math.round(3.2 * scale));
  const gfx = GRAPHICS_PROFILES[st.graphicsQuality];

  const chargingBoss = st.enemies.find((e) => e.def.isBoss && e.state === 'charge') ?? null;

  ctx.save();
  applyCanvasSmoothing(ctx, st.pixelCrisp); // #045

  // Subtle breathing camera drift + Ulti/crit zoom + impact shake
  const driftX = Math.sin(st.time * 0.34) * 3.8;
  const driftY = Math.cos(st.time * 0.27) * 1.9;
  const zoom = 1.028 * st.cameraZoom;
  ctx.translate(
    Math.round(viewW * 0.5 + st.shakeX + driftX),
    Math.round(viewH * 0.5 + st.shakeY + driftY),
  );
  ctx.scale(zoom, zoom);
  ctx.translate(-viewW * 0.5, -viewH * 0.5);

  // 1. 32-bit HD Pixel-Art Arena with 4-layer depth parallax (#027)
  const arenaImg = battleImages.get(st.arenaImage);
  if (arenaImg) {
    drawParallaxArena(ctx, arenaImg, viewW, viewH, st.cameraPanX, gfx.enableParallax);
  } else {
    ctx.fillStyle = st.chapterRealm === 'light' ? '#2c2214' : '#120d26';
    ctx.fillRect(0, 0, viewW, viewH);
  }

  // 2. Real-time HD-2D volumetric lighting, braziers, waterfall mist, runes & eclipse corona
  drawBackgroundAtmosphere(ctx, viewW, viewH, st.chapterRealm, st.time, scale);

  // 2b. Sky weather grade, X-8/X-9 dusk day-night transition, eclipse corona & shooting stars (#026 #043 #049)
  st.weather?.drawSkyLayer(ctx, viewW, viewH, st.time, st.graphicsQuality);

  if (st.skyDarken > 0.01) {
    ctx.fillStyle = `rgba(6, 4, 20, ${st.skyDarken * 0.74})`;
    ctx.fillRect(-48, -48, viewW + 96, viewH + 96);
  }

  // Soft bottom dock readability veil
  const dockFade = ctx.createLinearGradient(0, viewH * 0.78, 0, viewH);
  dockFade.addColorStop(0, 'rgba(6, 4, 16, 0)');
  dockFade.addColorStop(1, 'rgba(5, 3, 14, 0.78)');
  ctx.fillStyle = dockFade;
  ctx.fillRect(0, viewH * 0.78, viewW, viewH * 0.22);

  // 3. Perspective floor effects + cooling ground cracks/void slashes (#033) + boss danger zone
  if (chargingBoss) {
    drawBossDangerZone(ctx, viewW, viewH, chargingBoss.chargeProgress, st.time, scale);
  }
  if (gfx.enableDecals && st.decals.length > 0) {
    drawGroundDecals(ctx, st.decals, viewW, viewH, scale);
  }
  drawFloorEffects(ctx, st.effects, viewW, viewH, scale, px);

  // 4. Dynamic specular bounce light pools on the polished marble floor under every unit & spell
  drawFloorBounceLights(ctx, viewW, viewH, st.heroes, st.enemies, st.projectiles, st.time, scale);

  // 5. Ground dust clouds drawn right behind boots
  drawDustParticles(ctx, st.particles, viewW, viewH, px);

  // 6. Depth-sorted full-body animated HD pixel-art sprites
  type DrawEntry = { z: number; draw: () => void };
  const drawList: DrawEntry[] = [];

  for (const h of st.heroes) {
    const activeBoost =
      h.animPhase === 'strike' || h.animPhase === 'dash' || h.animPhase === 'ulti' ? 0.08 : 0;
    drawList.push({
      z: h.y + activeBoost,
      draw: () =>
        drawHeroSprite(
          ctx,
          h,
          st.chapterRealm,
          viewW,
          viewH,
          scale,
          px,
          st.time,
          gfx.enableReflections,
          gfx.enableIdleAuras,
        ),
    });
  }
  for (const e of st.enemies) {
    if (e.deathAlpha <= 0.01) continue;
    const activeBoost =
      e.state === 'strike' || e.state === 'dash' || e.state === 'boss_slam' ? 0.08 : 0;
    const isFocused = st.focusedEnemyUid === e.uid && e.state !== 'dead';
    drawList.push({
      z: e.y + activeBoost,
      draw: () =>
        drawEnemySprite(
          ctx,
          e,
          st.chapterRealm,
          viewW,
          viewH,
          scale,
          px,
          st.time,
          isFocused,
          gfx.enableReflections,
        ),
    });
  }
  drawList.sort((a, b) => a.z - b.z);
  for (const item of drawList) item.draw();

  // 6b. Bouncing pixel-art loot chests with Diablo-style vertical rarity beams (#046)
  if (st.lootDrops.length > 0) {
    drawLootDrops(ctx, st.lootDrops, viewW, viewH, st.time, scale);
  }

  // 6c. Enemy death pixel-dissolve shards swept skyward (#032)
  if (st.pixelShards.length > 0) {
    drawPixelShards(ctx, st.pixelShards, viewW, viewH, scale);
  }

  // #099 Floating Squad Familiar / Spirit hovering above the team (casts every 15s)
  if (st.familiar) {
    drawBattleFamiliar(ctx, st.familiar, viewW, viewH, st.time, scale);
  }

  // 7. Layered Bloom + Pixel-Art Projectiles
  drawProjectiles(ctx, st.projectiles, viewW, viewH, scale, px);

  // 8. Aerial HD-2D Combat & Ulti VFX (slashes, void rift cuts, pillars, domes, aurora!)
  drawAerialEffects(ctx, st.effects, viewW, viewH, scale, px);

  // 9. Luminous Pixel Particles (sparks, `+` crosses, diamond shards, golden feathers, motes)
  drawGlowParticles(ctx, st.particles, viewW, viewH, scale, px);

  // 9b. Dynamic weather motes, wind-blown ground petals & butterflies/fireflies (#026 #037 #042)
  st.weather?.drawForegroundLayer(ctx, viewW, viewH, st.time, scale, st.graphicsQuality);

  // 10. Foreground HD-2D bokeh orbs, curling mist, filmic vignette & radial Ulti speed lines
  drawForegroundPostFx(
    ctx,
    viewW,
    viewH,
    st.chapterRealm,
    st.time,
    st.skyDarken,
    chargingBoss ? chargingBoss.chargeProgress : 0,
    scale,
  );

  // 10b. Boss KO Slow-Mo radial speedlines & anime impact frame (#012)
  if (st.koSlowMoAlpha > 0.01) {
    drawBossKoSlowMoOverlay(ctx, viewW, viewH, st.koFocusX, st.koFocusY, st.koSlowMoAlpha, st.time, px);
  }

  // 11. Juicy Gradient Arcade Floating Damage / Crit / Heal / Status Popups (always razor-crisp on top!)
  drawPopups(ctx, st.popups, viewW, viewH, scale, px);

  ctx.restore();

  if (st.impactFrameTimer > 0.005) {
    drawAnimeImpactFrame(ctx, viewW, viewH, st.koFocusX, st.koFocusY, st.impactFrameTimer);
  } else if (st.bwImpactTimer > 0.002) {
    // #040 Crisp 45ms B/W impact frame on final Vélian slash / Boss slam / Zenith burst
    drawBwImpactFrame(ctx, viewW, viewH, st.bwImpactTimer, st.bwImpactX, st.bwImpactY);
  } else if (st.screenFlash > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = st.screenFlashColor;
    ctx.globalAlpha = st.screenFlash * 0.42;
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.restore();
  }

  // #036 Chromatic aberration RGB split shockwave (~120ms) on heavy impacts
  if (gfx.enableChromatic && st.chromaticTimer > 0.002) {
    drawChromaticShockwave(ctx, viewW, viewH, st.chromaticTimer, st.chromaticX, st.chromaticY);
  }
}

function drawGroundShadow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  airHeight: number,
  accent: string,
  realm: Realm,
  px: number,
  time: number,
  opts: { isBoss?: boolean; ready?: boolean; danger?: boolean; buffed?: boolean },
): void {
  const shrink = Math.max(0.5, 1 - airHeight * 4.2);
  const srx = rx * shrink;
  const sry = srx * 0.23;

  ctx.save();
  // Soft directional cast shadow matching arena light angle (solar upper-left → slight right cast!)
  const shiftX = (realm === 'light' ? 12 : 6) * shrink;
  ctx.fillStyle = `rgba(6, 4, 18, ${0.26 * shrink})`;
  ctx.beginPath();
  ctx.ellipse(cx + shiftX, cy + 2, srx * 1.24, sry * 1.32, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tight ambient occlusion contact shadow under boots
  const ao = ctx.createRadialGradient(cx, cy, 2, cx, cy, srx);
  ao.addColorStop(0, `rgba(4, 2, 12, ${0.76 * shrink})`);
  ao.addColorStop(0.65, `rgba(6, 4, 16, ${0.46 * shrink})`);
  ao.addColorStop(1, 'rgba(6, 4, 16, 0)');
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, sry / srx);
  ctx.fillStyle = ao;
  ctx.beginPath();
  ctx.arc(0, 0, srx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Radiant pixel aura ring when Ulti ready, Boss, Danger, or ATK Buffed
  if (opts.danger || opts.ready || opts.isBoss || opts.buffed) {
    ctx.globalCompositeOperation = 'screen';
    const ringColor = opts.danger ? '#ff4a6e' : opts.ready ? accent : opts.buffed ? '#ffe88a' : accent;
    ctx.fillStyle = ringColor;
    ctx.globalAlpha = opts.danger
      ? 0.7 + Math.sin(time * 16) * 0.28
      : opts.ready
        ? 0.62 + Math.sin(time * 6.5) * 0.24
        : opts.isBoss
          ? 0.4
          : 0.36;
    drawPixelRing(ctx, cx, cy, rx * 1.06, rx * 0.26, px, px, true, time * (opts.danger ? 2.6 : 0.95));
    if (opts.ready || opts.danger) {
      ctx.globalAlpha *= 0.6;
      drawPixelRing(ctx, cx, cy, rx * 1.28, rx * 0.31, px * 0.85, px, true, -time * 1.25);
    }
  }
  ctx.restore();
}

/**
 * Draws a subtle polished-marble reflection directly beneath a grounded sprite's boots.
 */
function drawMarbleReflection(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  groundX: number,
  groundY: number,
  anchorOffset: number,
  drawW: number,
  drawH: number,
  airHeight: number,
  opacity: number,
): void {
  const fade = opacity * Math.max(0, 1 - airHeight * 9);
  if (fade <= 0.015) return;
  const clipH = drawH * 0.22;
  ctx.save();
  ctx.beginPath();
  ctx.rect(groundX - anchorOffset - 8, groundY - 2, drawW + 16, clipH);
  ctx.clip();
  ctx.translate(groundX, groundY - 2);
  ctx.scale(1, -0.34);
  ctx.globalAlpha = fade;
  ctx.drawImage(img, -anchorOffset, -drawH, drawW, drawH);
  ctx.restore();
}

export function resolveHeroPose(h: BattleHero): { src: string; hScale: number; anchorX: number } {
  // #029 Dedicated K.O. kneeling pose when downed
  if (!h.alive && h.def.koImage) {
    return {
      src: h.def.koImage,
      hScale: h.def.koHeightScale ?? 0.9,
      anchorX: h.def.koAnchorX ?? h.def.spriteAnchorX,
    };
  }
  // #029 Brief hurt pose flash on hit during idle
  if (h.alive && h.hitJitter > 0.045 && h.animPhase === 'idle' && h.def.hurtImage) {
    return {
      src: h.def.hurtImage,
      hScale: h.def.koHeightScale ?? 0.93,
      anchorX: h.def.koAnchorX ?? h.def.spriteAnchorX,
    };
  }
  if (h.animPhase === 'strike') {
    return {
      src: h.def.attackImage,
      hScale: h.def.attackHeightScale ?? 1,
      anchorX: h.def.attackAnchorX ?? h.def.spriteAnchorX,
    };
  }
  // #031 Dedicated Ulti pose for ALL 3 heroes (Séra, Vélian & Élya!)
  if (h.animPhase === 'ulti') {
    if (h.def.ultiImage) {
      return {
        src: h.def.ultiImage,
        hScale: h.def.ultiHeightScale ?? 1.05,
        anchorX: h.def.ultiAnchorX ?? h.def.spriteAnchorX,
      };
    }
    return {
      src: h.def.attackImage,
      hScale: h.def.attackHeightScale ?? 1,
      anchorX: h.def.attackAnchorX ?? h.def.spriteAnchorX,
    };
  }
  // #030 Dedicated Victory pose for ALL 3 heroes!
  if (h.animPhase === 'victory') {
    if (h.def.victoryImage) {
      return {
        src: h.def.victoryImage,
        hScale: h.def.victoryHeightScale ?? 1.02,
        anchorX: h.def.victoryAnchorX ?? h.def.spriteAnchorX,
      };
    }
    if (h.def.ultiImage) {
      return {
        src: h.def.ultiImage,
        hScale: h.def.ultiHeightScale ?? 1.05,
        anchorX: h.def.ultiAnchorX ?? h.def.spriteAnchorX,
      };
    }
  }
  return { src: h.skinImage || h.def.image, hScale: 1, anchorX: h.def.spriteAnchorX };
}

/** #099 Draws the floating HD pixel-art Squad Familiar hovering over the team with its 15s recharge bar. */
function drawBattleFamiliar(
  ctx: CanvasRenderingContext2D,
  fam: FamiliarRenderInfo,
  viewW: number,
  viewH: number,
  time: number,
  scale: number,
): void {
  const img = battleImages.get(fam.image);
  const bob = Math.sin(time * 3.1) * 8 * scale;
  const cx = fam.x * viewW;
  const cy = fam.y * viewH + bob;
  const targetH = 82 * scale * (1 + fam.castFlash * 0.28);

  ctx.save();
  // Soft celestial spirit halo
  drawSoftBloom(ctx, cx, cy, targetH * (0.85 + fam.castFlash * 0.6), fam.accent, 0.34 + fam.castFlash * 0.45);

  if (fam.castFlash > 0.05) {
    ctx.strokeStyle = fam.accent;
    ctx.globalAlpha = fam.castFlash * 0.85;
    ctx.lineWidth = Math.max(2, 3 * scale);
    ctx.beginPath();
    ctx.arc(cx, cy, targetH * (0.55 + (1 - fam.castFlash) * 1.1), 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  if (img && img.naturalWidth > 0) {
    const drawW = targetH * (img.naturalWidth / img.naturalHeight);
    const wingTilt = Math.sin(time * 4.4) * 0.055;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(wingTilt);
    ctx.drawImage(img, -drawW * 0.5, -targetH * 0.5, drawW, targetH);
    ctx.restore();
  }

  // Tiny crisp 15s spell recharge bar beneath the familiar
  const bw = 46 * scale;
  const bh = Math.max(3, 4 * scale);
  const bx = cx - bw * 0.5;
  const by = cy + targetH * 0.48 + 4 * scale;
  ctx.fillStyle = 'rgba(10, 8, 22, 0.78)';
  ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
  ctx.fillStyle = fam.accent;
  ctx.fillRect(bx, by, bw * Math.max(0, Math.min(1, fam.progress)), bh);
  ctx.restore();
}

function resolveEnemyPose(e: BattleEnemy, time: number): { src: string; hScale: number; anchorX: number } {
  const isAttacking =
    e.state === 'strike' ||
    e.state === 'boss_slam' ||
    (e.state === 'charge' && (e.chargeProgress > 0.45 || Math.sin(time * 12) > 0.2));
  if (isAttacking) {
    return {
      src: e.def.attackImage,
      hScale: e.def.attackHeightScale ?? 1,
      anchorX: e.def.attackAnchorX ?? e.def.spriteAnchorX,
    };
  }
  return { src: e.def.image, hScale: 1, anchorX: e.def.spriteAnchorX };
}

function drawHeroSprite(
  ctx: CanvasRenderingContext2D,
  h: BattleHero,
  realm: Realm,
  viewW: number,
  viewH: number,
  scale: number,
  px: number,
  time: number,
  enableReflections = true,
  enableIdleAuras = true,
): void {
  const pose = resolveHeroPose(h);
  const img = battleImages.get(pose.src) ?? battleImages.get(h.def.image);
  if (!img) return;
  const activeSrc = battleImages.get(pose.src) ? pose.src : h.def.image;

  const drawH = h.def.spriteHeight * pose.hScale * scale;
  const drawW = drawH * (img.naturalWidth / img.naturalHeight);
  const jitterX = h.hitJitter > 0 ? Math.sin(time * 75) * 5.2 * scale * (h.hitJitter / 0.14) : 0;
  const groundX = (h.x + h.recoilX) * viewW + jitterX;
  const groundY = h.y * viewH;
  const airOffset = h.jumpY * viewH;
  const airHeight = Math.max(0, -h.jumpY);
  const jumpPx = Math.max(0, -airOffset);
  const anchorOffset = drawW * pose.anchorX;

  // Real silhouette ghost trails during dash, retreat & Vélian's Ulti warp
  if (h.afterimages.length > 0) {
    drawAfterimages(ctx, h.afterimages, h.def.spriteHeight, h.def.accent, viewW, viewH, scale);
  }

  // Animated shimmering marble puddle reflection under boots (#035)
  if (h.alive && enableReflections) {
    drawAnimatedReflection(
      ctx,
      img,
      groundX - anchorOffset,
      groundY - 2,
      drawW,
      drawH,
      time,
      h.animSeed * 4,
      realm === 'light' ? 0.2 : 0.25,
      jumpPx,
    );
  }

  // Dynamic stretched shadow shrinking as hero jumps/levitates (#041)
  drawDynamicShadow(ctx, groundX, groundY - 4 * scale, 62 * scale, 15 * scale, jumpPx, realm, h.alive ? 1 : 0.65);

  drawGroundShadow(ctx, groundX, groundY - 4 * scale, 58 * scale, airHeight, h.def.accent, realm, px, time, {
    ready: h.alive && h.energy >= 100,
    buffed: h.alive && h.atkBuffTimer > 0,
  });

  // Back-layer hero signature idle animation (#028: astrolabe for Élya)
  if (h.alive && enableIdleAuras && h.def.id === 'elya') {
    drawHeroIdleSignature(ctx, 'elya', groundX, groundY + airOffset, drawH, time, scale);
  }

  // Weapon rarity evolving aura (#034: Rare / Epic / Legendary gold / Mythic prismatic!)
  if (h.alive && enableIdleAuras && FEATURE_FLAGS.equipment) {
    drawWeaponRarityHalo(ctx, h.weaponRarity, groundX, groundY + airOffset, drawH, time, scale);
  }

  // Downed K.O. floating soul aura awaiting revive (#029)
  if (!h.alive) {
    drawSoulReviveAura(ctx, groundX, groundY, drawH, time, scale, h.def.accent);
  }

  // Backlight halo behind hero when Ulti is ready or during Ulti/strike
  if (h.alive && (h.animPhase === 'ulti' || h.energy >= 100)) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const isUlti = h.animPhase === 'ulti';
    drawSoftBloom(
      ctx,
      groundX,
      groundY + airOffset - drawH * 0.48,
      (isUlti ? 140 : 88) * scale,
      h.def.accent,
      isUlti ? 0.36 : 0.14 + Math.sin(time * 6 + h.animSeed) * 0.05,
    );
    ctx.restore();
  }

  // Weapon-charge glint star during windup
  if (h.alive && h.animPhase === 'windup') {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const gp = h.phaseTimer / Math.max(0.01, h.phaseDuration);
    const gx = groundX + (h.def.isMelee ? 22 : 34) * scale;
    const gy = groundY + airOffset - drawH * 0.58;
    drawSoftBloom(ctx, gx, gy, 28 * scale, h.def.accent, Math.sin(gp * Math.PI) * 0.55);
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = Math.sin(gp * Math.PI);
    drawPixelCross(ctx, gx, gy, (10 + gp * 13) * scale, px);
    ctx.restore();
  }

  ctx.save();
  ctx.translate(groundX, groundY + airOffset);
  ctx.rotate(h.tilt);
  // Subtle cape/robe wind sway & breathing skew during idle/victory (#028)
  if (h.alive && (h.animPhase === 'idle' || h.animPhase === 'victory')) {
    const sway = Math.sin(time * 2.6 + h.animSeed * 2.3) * 0.022;
    ctx.transform(1, 0, sway, 1, 0, 0);
  }
  ctx.scale(h.scaleX, h.scaleY);

  if (!h.alive) {
    ctx.globalAlpha = 0.72;
    ctx.filter = h.skinFilter
      ? `${h.skinFilter} saturate(0.42) brightness(0.72)`
      : 'saturate(0.42) brightness(0.72)';
  } else {
    if (h.skinFilter) {
      ctx.filter = h.skinFilter;
    }
    if (h.animPhase === 'ulti') {
      ctx.shadowColor = h.def.accent;
      ctx.shadowBlur = 24;
    } else if (h.animPhase === 'strike') {
      ctx.shadowColor = h.def.accent;
      ctx.shadowBlur = 16;
    } else if (h.energy >= 100) {
      ctx.shadowColor = h.def.accent;
      ctx.shadowBlur = 13 + Math.sin(time * 6.5) * 5;
    }
  }

  // Subtle ambient rim highlight offset behind sprite to integrate into arena lighting!
  if (h.alive) {
    const rimCol = realm === 'light' ? '#ffe094' : '#7ed8ff';
    const rimMask = battleImages.getSilhouette(activeSrc, rimCol);
    if (rimMask) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = realm === 'light' ? 0.2 : 0.22;
      ctx.shadowBlur = 0;
      ctx.drawImage(rimMask, -anchorOffset - 2 * scale, -drawH - 2 * scale, drawW, drawH);
      ctx.restore();
    }
  }

  ctx.drawImage(img, -anchorOffset, -drawH, drawW, drawH);
  ctx.shadowBlur = 0;

  // Pixel-accurate silhouette white hit flash / mint heal flash
  if (h.hitFlash > 0) {
    const mask = battleImages.getSilhouette(activeSrc, '#ffffff');
    if (mask) {
      ctx.globalAlpha = Math.min(0.9, h.hitFlash * 6.5);
      ctx.drawImage(mask, -anchorOffset, -drawH, drawW, drawH);
    }
  } else if (h.healFlash > 0) {
    const mask = battleImages.getSilhouette(activeSrc, '#88ffda');
    if (mask) {
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = Math.min(0.58, h.healFlash * 1.45);
      ctx.drawImage(mask, -anchorOffset, -drawH, drawW, drawH);
    }
  }

  ctx.restore();

  // Front-layer weapon idle flames/sparks for Séra & Vélian (#028)
  if (h.alive && enableIdleAuras && (h.def.id === 'sera' || h.def.id === 'velian')) {
    drawHeroIdleSignature(ctx, h.def.id, groundX, groundY + airOffset, drawH, time, scale);
  }

  // Rising luminous pixel sparkles when Ulti is 100% READY (prismatic storm at 200% EX #007!)
  if (h.alive && h.energy >= 100 && h.animPhase !== 'enter') {
    const isEx = h.energy >= 200;
    const exCols = ['#fff8c8', '#7ce8ff', '#ff7fb0', '#ffd662', '#ffffff'];
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    if (isEx) {
      ctx.fillStyle = '#ff98c4';
      ctx.globalAlpha = 0.45 + Math.sin(time * 9) * 0.2;
      drawPixelRing(
        ctx,
        groundX,
        groundY - 4 * scale,
        74 * scale,
        19 * scale,
        px * 1.15,
        px,
        true,
        time * 2.2,
      );
    }
    const count = isEx ? 9 : 5;
    for (let i = 0; i < count; i++) {
      const p = (time * (isEx ? 1.65 : 1.2) + i * (1 / count) + h.animSeed) % 1;
      const spx = groundX + Math.sin(p * 5.6 + i * 2.1) * (isEx ? 48 : 38) * scale;
      const spy = groundY + airOffset - 8 * scale - p * drawH * 0.94;
      ctx.fillStyle = isEx ? exCols[i % exCols.length] : i % 2 === 0 ? '#ffffff' : h.def.accent;
      ctx.globalAlpha = Math.sin(p * Math.PI) * (isEx ? 0.96 : 0.88);
      drawPixelCross(ctx, spx, spy, px * (isEx ? 1.8 : i % 2 === 0 ? 1.5 : 1), px);
    }
    ctx.restore();
  }

  // Radiant Golden Aegis Shield Dome
  if (h.alive && h.shield > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const pulse = 0.64 + Math.sin(time * 6.2 + h.animSeed) * 0.22;
    const scy = groundY + airOffset - drawH * 0.48;
    const srx = 58 * scale;
    const sry = drawH * 0.53;
    const sg = ctx.createRadialGradient(groundX, scy, srx * 0.35, groundX, scy, srx * 1.15);
    sg.addColorStop(0, 'rgba(255, 224, 120, 0.03)');
    sg.addColorStop(0.75, `rgba(255, 224, 120, ${0.18 * pulse})`);
    sg.addColorStop(1, `rgba(255, 248, 200, ${0.34 * pulse})`);
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(groundX, scy, srx, sry, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fff2b2';
    ctx.globalAlpha = 0.88 * pulse;
    drawPixelArc(ctx, groundX, scy, srx, -Math.PI * 0.62, Math.PI * 0.62, px * 1.35, px);
    drawPixelRing(ctx, groundX, scy, srx, sry, px * 0.72, px, true, time * 0.95);
    ctx.restore();
  }

  // Ornate bevelled pixel HP + trailing ghost drain + Shield bar + ATK↑ pip + status badges (#009)
  if (h.alive && h.animPhase !== 'victory') {
    const barY = groundY + airOffset - h.def.spriteHeight * scale - 14 * scale;
    drawOrnateHpBar(
      ctx,
      groundX,
      barY,
      82 * scale,
      8 * scale,
      h.hp / h.maxHp,
      h.displayHp / h.maxHp,
      '#28c982',
      '#6cffbc',
      '#c8ffe5',
      h.shield > 0 ? Math.min(1, h.shield / h.maxHp) : 0,
      h.atkBuffTimer > 0,
      px,
    );
    if (h.statuses.length > 0) {
      drawStatusIconRow(ctx, groundX, barY - 6 * scale, h.statuses, px, time);
    }
  }
}

function drawEnemySprite(
  ctx: CanvasRenderingContext2D,
  e: BattleEnemy,
  realm: Realm,
  viewW: number,
  viewH: number,
  scale: number,
  px: number,
  time: number,
  isFocused = false,
  enableReflections = true,
): void {
  const pose = resolveEnemyPose(e, time);
  const img = battleImages.get(pose.src) ?? battleImages.get(e.def.image);
  if (!img) return;
  const activeSrc = battleImages.get(pose.src) ? pose.src : e.def.image;

  const isBoss = e.def.isBoss;
  const drawH = e.def.spriteHeight * pose.hScale * scale;
  const drawW = drawH * (img.naturalWidth / img.naturalHeight);
  const chargeShake =
    e.state === 'charge'
      ? Math.round(Math.sin(time * (32 + e.chargeProgress * 30)) * (2.5 + e.chargeProgress * 4.5) * scale)
      : e.state === 'stun'
        ? Math.round(Math.sin(time * 24) * 2 * scale)
        : e.hitJitter > 0
          ? Math.round(Math.sin(time * 78) * 5.8 * scale * (e.hitJitter / 0.14))
          : 0;

  const groundX = (e.x + e.recoilX) * viewW + chargeShake;
  const groundY = e.y * viewH;
  const airOffset = e.jumpY * viewH;
  const airHeight = Math.max(0, -e.jumpY);
  const jumpPx = Math.max(0, -airOffset);
  const anchorOffset = drawW * pose.anchorX;

  ctx.save();
  ctx.globalAlpha = e.state === 'dead' ? Math.max(0, e.deathAlpha) : 1;

  if (e.afterimages.length > 0 && e.state !== 'dead') {
    drawAfterimages(ctx, e.afterimages, e.def.spriteHeight, e.def.accent, viewW, viewH, scale);
  }

  if (e.state !== 'dead' && enableReflections) {
    drawAnimatedReflection(
      ctx,
      img,
      groundX - anchorOffset,
      groundY - 2,
      drawW,
      drawH,
      time,
      e.uid * 3.1,
      realm === 'light' ? 0.16 : 0.22,
      jumpPx,
    );
  }

  // Dynamic stretched shadow shrinking during boss sky-drop intro & slams (#041)
  drawDynamicShadow(
    ctx,
    groundX,
    groundY - 4 * scale,
    (isBoss ? 112 : 62) * scale,
    (isBoss ? 26 : 15) * scale,
    jumpPx,
    realm,
    e.state === 'dead' ? Math.max(0, e.deathAlpha) : 1,
  );

  drawGroundShadow(
    ctx,
    groundX,
    groundY - 5 * scale,
    (isBoss ? 112 : 60) * scale,
    airHeight,
    e.def.accent,
    realm,
    px,
    time,
    {
      isBoss,
      danger: e.state === 'charge' || e.state === 'boss_slam',
    },
  );

  // Imposing subtle backlight aura behind Bosses
  if (isBoss && e.state !== 'dead') {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const cy = groundY + airOffset - drawH * 0.48;
    const charging = e.state === 'charge' || e.state === 'boss_slam';
    drawSoftBloom(
      ctx,
      groundX,
      cy,
      (charging ? 185 + e.chargeProgress * 55 : 145) * scale,
      charging ? '#ff4a6e' : e.def.accent,
      charging ? 0.36 + Math.sin(time * 14) * 0.12 : 0.18 + Math.sin(time * 2.8) * 0.05,
    );

    // Stepped rotating pixel danger mandala behind Boss while charging!
    if (e.state === 'charge') {
      const r = (102 + e.chargeProgress * 50) * scale;
      ctx.fillStyle = '#ff4a6e';
      ctx.globalAlpha = 0.62 + Math.sin(time * 16) * 0.28;
      drawPixelRing(ctx, groundX, cy, r, r, px * 1.45, px, true, time * 2.6);
      ctx.fillStyle = '#ffe378';
      ctx.globalAlpha = 0.58;
      drawPixelRing(ctx, groundX, cy, r * 0.72, r * 0.72, px, px, true, -time * 3.3);
    }
    ctx.restore();
  }

  const deathSink = e.state === 'dead' ? (1 - e.deathAlpha) * 22 * scale : 0;

  ctx.save();
  ctx.translate(groundX, groundY + airOffset + deathSink);
  ctx.rotate(e.tilt);
  ctx.scale(e.scaleX, e.scaleY);

  // Subtle rim highlight matching arena light direction
  if (e.state !== 'dead') {
    const rimCol = e.state === 'charge' ? '#ff6484' : realm === 'light' ? '#ffe094' : '#7ed8ff';
    const rimMask = battleImages.getSilhouette(activeSrc, rimCol);
    if (rimMask) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = e.state === 'charge' ? 0.38 : 0.2;
      ctx.drawImage(rimMask, -anchorOffset - 2 * scale, -drawH - 2 * scale, drawW, drawH);
      ctx.restore();
    }
  }

  if (e.def.hueShift) {
    ctx.filter = e.def.hueShift;
  }
  if (e.state === 'charge' || e.state === 'boss_slam') {
    ctx.shadowColor = '#ff4a6e';
    ctx.shadowBlur = 22 + e.chargeProgress * 20;
  } else if (e.state === 'strike') {
    ctx.shadowColor = e.def.accent;
    ctx.shadowBlur = 18;
  } else if (isBoss) {
    ctx.shadowColor = e.def.accent;
    ctx.shadowBlur = 14;
  }

  ctx.drawImage(img, -anchorOffset, -drawH, drawW, drawH);
  ctx.filter = 'none';
  ctx.shadowBlur = 0;

  // Pixel-accurate silhouette white hit-flash, boss charge flash or frost/burn status tint (#009)
  if (e.hitFlash > 0) {
    const mask = battleImages.getSilhouette(activeSrc, '#ffffff');
    if (mask) {
      ctx.globalAlpha = Math.min(0.92, e.hitFlash * 6.8) * (e.state === 'dead' ? e.deathAlpha : 1);
      ctx.drawImage(mask, -anchorOffset, -drawH, drawW, drawH);
    }
  } else if (e.state === 'charge' && Math.sin(time * 22) > 0.35) {
    const mask = battleImages.getSilhouette(activeSrc, '#ff5278');
    if (mask) {
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 0.28 + e.chargeProgress * 0.24;
      ctx.drawImage(mask, -anchorOffset, -drawH, drawW, drawH);
    }
  } else if (e.state !== 'dead' && hasStatus(e.statuses, 'frost')) {
    const mask = battleImages.getSilhouette(activeSrc, '#6edcff');
    if (mask) {
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 0.16 + Math.sin(time * 5) * 0.04;
      ctx.drawImage(mask, -anchorOffset, -drawH, drawW, drawH);
    }
  } else if (e.state !== 'dead' && hasStatus(e.statuses, 'burn')) {
    const mask = battleImages.getSilhouette(activeSrc, '#ff8e33');
    if (mask) {
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 0.14 + Math.sin(time * 10) * 0.05;
      ctx.drawImage(mask, -anchorOffset, -drawH, drawW, drawH);
    }
  }

  ctx.restore();

  // Golden rotating tactical FOCUS reticle (#011)
  if (isFocused && e.state !== 'dead') {
    const fcy = groundY + airOffset - drawH * 0.48;
    const fRad = (isBoss ? 86 : 48) * scale;
    const pulse = 1 + Math.sin(time * 7.5) * 0.07;
    const r = fRad * pulse;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = '#ffe374';
    ctx.globalAlpha = 0.85;
    drawPixelRing(
      ctx,
      groundX,
      groundY - 4 * scale,
      (isBoss ? 128 : 68) * scale,
      (isBoss ? 30 : 16) * scale,
      px * 1.1,
      px,
      true,
      -time * 2.4,
    );
    // 4 crisp corner brackets framing the targeted enemy
    const bLen = Math.max(8, Math.round(14 * scale));
    const bT = Math.max(2, px);
    ctx.fillStyle = '#fff099';
    ctx.globalAlpha = 0.92;
    const lx = Math.round(groundX - r);
    const rx = Math.round(groundX + r);
    const ty = Math.round(fcy - r * 0.72);
    const by = Math.round(fcy + r * 0.72);
    // Top-left
    ctx.fillRect(lx, ty, bLen, bT);
    ctx.fillRect(lx, ty, bT, bLen);
    // Top-right
    ctx.fillRect(rx - bLen, ty, bLen, bT);
    ctx.fillRect(rx - bT, ty, bT, bLen);
    // Bottom-left
    ctx.fillRect(lx, by - bT, bLen, bT);
    ctx.fillRect(lx, by - bLen, bT, bLen);
    // Bottom-right
    ctx.fillRect(rx - bLen, by - bT, bLen, bT);
    ctx.fillRect(rx - bT, by - bLen, bT, bLen);
    ctx.restore();

    // Small crisp "FOCUS" tag above the reticle
    ctx.save();
    const fz = Math.max(8, Math.round(9.5 * scale));
    ctx.font = `700 ${fz}px 'Silkscreen', monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tagY = groundY - 4 * scale + (isBoss ? 22 : 16) * scale;
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#090612';
    ctx.strokeText('▼ FOCUS', groundX, tagY);
    ctx.fillStyle = '#ffe87a';
    ctx.fillText('▼ FOCUS', groundX, tagY);
    ctx.restore();
  }

  // Orbiting pixel stun crosses (`+`)
  if (e.state === 'stun') {
    const syTop = groundY - e.def.spriteHeight * scale - 14 * scale;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < 3; i++) {
      const a = time * 5.8 + (i * Math.PI * 2) / 3;
      const ox = Math.cos(a) * (isBoss ? 52 : 30) * scale;
      const oy = Math.sin(a) * 8 * scale;
      ctx.fillStyle = '#ffe86b';
      drawPixelCross(ctx, groundX + ox, syTop + oy, px * 1.5, px);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(snap(groundX + ox, px), snap(syTop + oy, px), px, px);
    }
    ctx.restore();
  }

  ctx.restore();

  if (!isBoss && e.state !== 'dead') {
    const barY = groundY + airOffset - e.def.spriteHeight * scale - 14 * scale;
    drawOrnateHpBar(
      ctx,
      groundX,
      barY,
      82 * scale,
      8 * scale,
      e.hp / e.maxHp,
      e.displayHp / e.maxHp,
      '#c81f48',
      '#ff4f72',
      '#ffb8c8',
      0,
      false,
      px,
    );
    if (e.statuses.length > 0) {
      drawStatusIconRow(ctx, groundX, barY - 6 * scale, e.statuses, px, time);
    }
  } else if (isBoss && e.state !== 'dead' && e.statuses.length > 0) {
    drawStatusIconRow(
      ctx,
      groundX,
      groundY + airOffset - e.def.spriteHeight * scale - 22 * scale,
      e.statuses,
      px,
      time,
    );
  }
}

function drawOrnateHpBar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  w: number,
  h: number,
  ratio: number,
  ghostRatio: number,
  colorDark: string,
  colorBright: string,
  highlight: string,
  shieldRatio: number,
  atkBuffed: boolean,
  px: number,
): void {
  const b = Math.max(2, Math.round(px * 0.6));
  const bx = Math.round(cx - w * 0.5);
  const by = Math.round(y);
  const bw = Math.round(w);
  const bh = Math.max(7, Math.round(h));

  ctx.save();
  // Drop shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
  ctx.fillRect(bx - b + 1, by - b + 2, bw + b * 2, bh + b * 2);

  // Outer obsidian-gold metallic frame
  ctx.fillStyle = '#090612';
  ctx.fillRect(bx - b, by - b, bw + b * 2, bh + b * 2);
  ctx.fillStyle = 'rgba(255, 236, 186, 0.45)';
  ctx.fillRect(bx - 1, by - 1, bw + 2, 1);
  ctx.fillStyle = 'rgba(255, 236, 186, 0.16)';
  ctx.fillRect(bx - 1, by + bh, bw + 2, 1);

  // Side corner jewel notches
  ctx.fillStyle = 'rgba(245, 204, 118, 0.72)';
  ctx.fillRect(bx - b, by, 1, bh);
  ctx.fillRect(bx + bw + b - 1, by, 1, bh);

  // Inner trough
  ctx.fillStyle = '#181128';
  ctx.fillRect(bx, by, bw, bh);

  // Smooth trailing white/gold damage drain ghost bar!
  const gw = Math.max(0, Math.min(bw, Math.round(bw * ghostRatio)));
  const fw = Math.max(0, Math.min(bw, Math.round(bw * ratio)));
  if (gw > fw) {
    ctx.fillStyle = '#fff2c2';
    ctx.fillRect(bx + fw, by, gw - fw, bh);
  }

  // Gradient jewel HP fill
  if (fw > 0) {
    const grad = ctx.createLinearGradient(bx, by, bx + bw, by);
    grad.addColorStop(0, colorDark);
    grad.addColorStop(1, colorBright);
    ctx.fillStyle = grad;
    ctx.fillRect(bx, by, fw, bh);
    // Crisp top specular shine
    ctx.fillStyle = highlight;
    ctx.globalAlpha = 0.75;
    ctx.fillRect(bx, by, fw, Math.max(2, Math.floor(bh * 0.3)));
    ctx.globalAlpha = 1;
  }

  // Subtle 25% tactical notches
  ctx.fillStyle = 'rgba(8, 5, 16, 0.36)';
  for (let i = 1; i <= 3; i++) {
    ctx.fillRect(bx + Math.round((bw * i) / 4), by, 1, bh);
  }

  // Shield overlay ribbon
  if (shieldRatio > 0) {
    const sw = Math.min(bw, Math.round(bw * shieldRatio));
    ctx.fillStyle = '#ffe06e';
    ctx.fillRect(bx, by, sw, Math.max(2, Math.ceil(bh * 0.52)));
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(bx, by, sw, 1);
  }

  // Tiny glowing ATK↑ diamond pip to the right of bar
  if (atkBuffed) {
    ctx.fillStyle = '#ffe88a';
    drawPixelDiamond(ctx, bx + bw + b + 5, by + bh * 0.5, 3, 2);
  }
  ctx.restore();
}

function drawProjectiles(
  ctx: CanvasRenderingContext2D,
  projectiles: BattleProjectile[],
  viewW: number,
  viewH: number,
  scale: number,
  px: number,
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (const p of projectiles) {
    for (let i = 0; i < p.trail.length; i++) {
      const pt = p.trail[i];
      const frac = (i + 1) / p.trail.length;
      const tx = pt.x * viewW;
      const ty = pt.y * viewH;
      drawSoftBloom(ctx, tx, ty, p.radius * frac * 2.8 * scale, p.color, frac * 0.25);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = frac * 0.65;
      const sz = Math.max(px, p.radius * frac * 1.45);
      drawPixelRect(ctx, tx - sz * 0.5, ty - sz * 0.5, sz, sz, px);
    }
    ctx.globalAlpha = 1;
    const sx = p.x * viewW;
    const sy = p.y * viewH;

    if (p.visual === 'kael_arrow') {
      // Kael — piercing light arrow: long luminous shaft, sharp head and twin fletching.
      const ang = Math.atan2(p.vy * viewH, p.vx * viewW);
      const len = (p.isCrit ? 62 : 48) * scale;
      const w = Math.max(px, (p.isCrit ? 4.2 : 3.1) * scale);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(ang);
      drawSoftBloom(ctx, 0, 0, p.radius * 6.2 * scale, '#7df2c8', 0.62);
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = 'rgba(125,242,200,0.42)';
      ctx.fillRect(-len * 0.9, -w * 1.8, len * 1.3, w * 3.6);
      ctx.fillStyle = p.color;
      ctx.fillRect(-len * 0.55, -w * 0.62, len, w * 1.24);
      ctx.fillStyle = '#fff7c7';
      ctx.fillRect(-len * 0.42, -w * 0.2, len * 0.9, Math.max(px * 0.7, w * 0.4));
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(len * 0.72, 0);
      ctx.lineTo(len * 0.34, -w * 1.45);
      ctx.lineTo(len * 0.42, 0);
      ctx.lineTo(len * 0.34, w * 1.45);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff1a8';
      ctx.beginPath();
      ctx.moveTo(-len * 0.48, 0);
      ctx.lineTo(-len * 0.82, -w * 1.7);
      ctx.lineTo(-len * 0.68, 0);
      ctx.lineTo(-len * 0.82, w * 1.7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      continue;
    }

    if (p.visual === 'solenne_eclipse') {
      // Solenne — dark lunar projectile: black moon disc, pink corona and orbiting shards.
      const r = p.radius * 1.55 * scale;
      ctx.save();
      ctx.translate(sx, sy);
      drawSoftBloom(ctx, 0, 0, r * 3.4, '#d45cff', 0.58);
      ctx.globalCompositeOperation = 'screen';
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = 0.9;
      ctx.lineWidth = Math.max(px, 2.4 * scale);
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#c8b0ff';
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.42, p.life * 2.8, p.life * 2.8 + Math.PI * 1.25);
      ctx.stroke();
      for (let i = 0; i < 3; i++) {
        const a = p.life * 3.2 + (i * Math.PI * 2) / 3;
        const ox = Math.cos(a) * r * 1.6;
        const oy = Math.sin(a) * r * 1.6;
        ctx.fillStyle = i === 1 ? '#ffffff' : '#e5b5ff';
        ctx.globalAlpha = 0.9;
        drawPixelDiamond(ctx, ox, oy, 3.4 * scale, px);
      }
      ctx.globalCompositeOperation = 'source-over';
      const moon = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.08, 0, 0, r);
      moon.addColorStop(0, '#251334');
      moon.addColorStop(0.68, '#0b0714');
      moon.addColorStop(1, '#030208');
      ctx.globalAlpha = 1;
      ctx.fillStyle = moon;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 0.75;
      ctx.strokeStyle = '#fff0f8';
      ctx.lineWidth = Math.max(px * 0.7, scale);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.94, Math.PI * 1.08, Math.PI * 1.72);
      ctx.stroke();
      ctx.restore();
      continue;
    }

    drawSoftBloom(ctx, sx, sy, p.radius * 5.2 * scale, p.color, 0.52);
    ctx.fillStyle = p.color;
    drawPixelDiamond(ctx, sx, sy, p.radius * 2.15, px);
    ctx.fillStyle = p.coreColor;
    drawPixelDiamond(ctx, sx, sy, p.radius * 1.0, px);
    drawPixelCross(ctx, sx, sy, p.radius * 2.8, px);
  }
  ctx.restore();
}

/**
 * Perspective ground-plane effects rendered UNDER the sprites (astrolabe circles,
 * expanding floor shockwave ellipses, glowing impact floor fissures).
 */
function drawFloorEffects(
  ctx: CanvasRenderingContext2D,
  effects: BattleEffect[],
  viewW: number,
  viewH: number,
  scale: number,
  px: number,
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  for (const ef of effects) {
    const p = Math.min(1, ef.timer / ef.duration);
    const alpha = Math.pow(1 - p, 1.3);
    const sx = ef.x * viewW;
    const sy = ef.y * viewH;

    if (ef.kind === 'ground_ring') {
      const ease = 1 - Math.pow(1 - p, 2.6);
      const rx = (22 + ease * ef.radius) * scale;
      const ry = rx * 0.25;
      ctx.fillStyle = ef.color;
      ctx.globalAlpha = alpha * 0.88;
      drawPixelRing(ctx, sx, sy, rx, ry, (1 - p * 0.65) * 9 * scale, px);
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = alpha * 0.7;
      drawPixelRing(ctx, sx, sy, rx * 0.82, ry * 0.82, px * 0.9, px, true, p * 2.2);
    } else if (ef.kind === 'cracks') {
      const fade = p < 0.15 ? p / 0.15 : Math.pow(1 - (p - 0.15) / 0.85, 1.4);
      const r = ef.radius * scale;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(1, 0.27);
      drawSoftBloom(ctx, 0, 0, r * 1.05, ef.color, fade * 0.42);
      const rays = 8;
      for (let i = 0; i < rays; i++) {
        const a = (i / rays) * Math.PI * 2 + (ef.angle ?? 0.3);
        const len = r * (0.68 + ((i * 13) % 5) * 0.08);
        const midX = Math.cos(a + 0.12) * len * 0.52;
        const midY = Math.sin(a + 0.12) * len * 0.52;
        const endX = Math.cos(a) * len;
        const endY = Math.sin(a) * len;
        ctx.strokeStyle = ef.color;
        ctx.globalAlpha = fade * 0.95;
        ctx.lineWidth = (4.5 - p * 2.5) * scale;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(midX, midY);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.globalAlpha = fade * 0.85;
        ctx.lineWidth = 1.6 * scale;
        ctx.stroke();
      }
      ctx.restore();
    } else if (ef.kind === 'astrolabe') {
      const pop = p < 0.18 ? 1 - Math.pow(1 - p / 0.18, 3) : 1;
      const fade = p > 0.65 ? (1 - p) / 0.35 : 1;
      const r = ef.radius * scale * (0.72 + pop * 0.28);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(1, 0.26);
      drawSoftBloom(ctx, 0, 0, r * 1.2, ef.color, fade * 0.34);

      ctx.rotate(p * 2.4);
      ctx.strokeStyle = ef.color;
      ctx.globalAlpha = fade * 0.9;
      ctx.lineWidth = 4 * scale;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = ef.secondary;
      ctx.lineWidth = 2.2 * scale;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
      ctx.stroke();

      // Inscribed 6-pointed sacred star (two counter-rotated triangles)
      for (let t = 0; t < 2; t++) {
        ctx.beginPath();
        for (let k = 0; k <= 3; k++) {
          const a = (k / 3) * Math.PI * 2 + (t * Math.PI) / 3;
          const vx = Math.cos(a) * r * 0.78;
          const vy = Math.sin(a) * r * 0.78;
          if (k === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.stroke();
      }

      // Outer rune ticks
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.84, Math.sin(a) * r * 0.84);
        ctx.lineTo(Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.98);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  ctx.restore();
}

/**
 * Aerial layered bloom + crisp pixel-art combat & Ultimate VFX rendered OVER sprites.
 */
function drawAerialEffects(
  ctx: CanvasRenderingContext2D,
  effects: BattleEffect[],
  viewW: number,
  viewH: number,
  scale: number,
  px: number,
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  for (const ef of effects) {
    if (ef.kind === 'ground_ring' || ef.kind === 'cracks' || ef.kind === 'astrolabe') continue;
    const p = Math.min(1, ef.timer / ef.duration);
    const alpha = Math.pow(1 - p, 1.32);
    const sx = ef.x * viewW;
    const sy = ef.y * viewH;

    if (ef.kind === 'slash') {
      const r = ef.radius * scale * (0.95 + p * 0.58);
      const ang = ef.angle ?? 0;
      drawSoftBloom(ctx, sx, sy, r * 1.55, ef.color, alpha * 0.48);
      ctx.fillStyle = ef.color;
      ctx.globalAlpha = alpha;
      drawPixelArc(ctx, sx, sy, r, ang - 1.32, ang + 1.32, (1 - p) * 24 * scale, px);
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = alpha * 1.05;
      drawPixelArc(ctx, sx, sy, r * 1.06, ang - 1.02, ang + 1.02, (1 - p) * 10 * scale, px);
      if (p < 0.42) {
        drawPixelCross(ctx, sx + Math.cos(ang) * r * 0.5, sy + Math.sin(ang) * r * 0.5, (1 - p / 0.42) * 22 * scale, px);
        ctx.globalAlpha = alpha * 0.65;
        drawSoftBloom(ctx, sx + Math.cos(ang) * r * 0.55, sy + Math.sin(ang) * r * 0.55, 18 * scale, '#fff', alpha * 0.7);
      }
    } else if (ef.kind === 'rift_cut') {
      const x2 = (ef.x2 ?? ef.x + 0.25) * viewW;
      const y2 = (ef.y2 ?? ef.y - 0.2) * viewH;
      const grow = Math.min(1, p / 0.18);
      const cx2 = sx + (x2 - sx) * grow;
      const cy2 = sy + (y2 - sy) * grow;
      const midX = (sx + cx2) * 0.5;
      const midY = (sy + cy2) * 0.5;

      // Soft dimensional glow line
      drawSoftBloom(ctx, midX, midY, 130 * scale, ef.color, alpha * 0.32);
      ctx.fillStyle = ef.secondary;
      ctx.globalAlpha = alpha * 0.72;
      drawPixelLine(ctx, sx, sy, cx2, cy2, (1 - p * 0.62) * 30 * scale, px);
      ctx.fillStyle = ef.color;
      ctx.globalAlpha = alpha * 0.96;
      drawPixelLine(ctx, sx, sy, cx2, cy2, (1 - p * 0.7) * 14 * scale, px);
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = alpha;
      drawPixelLine(ctx, sx, sy, cx2, cy2, (1 - p * 0.78) * 5.5 * scale, px);

      // Tiny jagged astral lightning cracks shooting off the slash!
      if (p < 0.6) {
        ctx.strokeStyle = '#d4f4ff';
        ctx.globalAlpha = alpha * 0.8;
        ctx.lineWidth = 2 * scale;
        const nx = -(y2 - sy);
        const ny = x2 - sx;
        const nLen = Math.max(1, Math.hypot(nx, ny));
        for (let b = 0; b < 3; b++) {
          const t = 0.25 + b * 0.25;
          const bx = sx + (cx2 - sx) * t;
          const by = sy + (cy2 - sy) * t;
          const dir = b % 2 === 0 ? 1 : -1;
          const jLen = (18 + b * 8) * scale * (1 - p);
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(bx + (nx / nLen) * jLen * 0.55 * dir + 6, by + (ny / nLen) * jLen * 0.55 * dir);
          ctx.lineTo(bx + (nx / nLen) * jLen * dir, by + (ny / nLen) * jLen * dir);
          ctx.stroke();
        }
        drawPixelCross(ctx, midX, midY, (1 - p) * 34 * scale, px);
      }
    } else if (ef.kind === 'dome') {
      const ease = 1 - Math.pow(1 - p, 2.8);
      const r = (48 + ease * ef.radius) * scale;
      const g = ctx.createRadialGradient(sx, sy, r * 0.25, sx, sy, r);
      g.addColorStop(0, 'rgba(255, 240, 170, 0.04)');
      g.addColorStop(0.75, `rgba(255, 214, 98, ${alpha * 0.24})`);
      g.addColorStop(1, `rgba(255, 248, 212, ${alpha * 0.42})`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = ef.color;
      ctx.globalAlpha = alpha * 0.96;
      drawPixelRing(ctx, sx, sy, r, r, (1 - p * 0.6) * 16 * scale, px);
      ctx.fillStyle = '#fffce6';
      ctx.globalAlpha = alpha;
      drawPixelRing(ctx, sx, sy, r * 0.88, r * 0.88, px * 1.5, px, true, p * 2.8);
      ctx.fillStyle = '#ffe585';
      ctx.globalAlpha = alpha * 0.85;
      drawPixelRing(ctx, sx, sy + 72 * scale, r * 1.08, r * 0.28, px * 2, px);
    } else if (ef.kind === 'pillar') {
      const pw = Math.max(px * 2, snap(ef.radius * scale * (1 - p * 0.52), px));
      // Soft radiant light shaft halo
      const pg = ctx.createLinearGradient(sx - pw * 2.2, 0, sx + pw * 2.2, 0);
      pg.addColorStop(0, 'rgba(255, 232, 138, 0)');
      pg.addColorStop(0.5, `rgba(255, 236, 158, ${alpha * 0.36})`);
      pg.addColorStop(1, 'rgba(255, 232, 138, 0)');
      ctx.fillStyle = pg;
      ctx.fillRect(sx - pw * 2.2, 0, pw * 4.4, sy);

      ctx.fillStyle = ef.color;
      ctx.globalAlpha = alpha * 0.5;
      drawPixelRect(ctx, sx - pw, 0, pw * 2, sy, px);
      ctx.fillStyle = '#fff9d6';
      ctx.globalAlpha = alpha * 0.86;
      drawPixelRect(ctx, sx - pw * 0.45, 0, pw * 0.9, sy, px);
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = alpha;
      drawPixelRect(ctx, sx - px, 0, px * 2, sy, px);
      drawSoftBloom(ctx, sx, sy, pw * 2.6, '#fff2b0', alpha * 0.55);
    } else if (ef.kind === 'aurora') {
      const fade = p < 0.2 ? p / 0.2 : Math.pow(1 - (p - 0.2) / 0.8, 1.3);
      const rw = ef.radius * scale;
      for (let i = 0; i < 4; i++) {
        const ox = (i - 1.5) * rw * 0.55 + Math.sin(p * 6 + i * 1.7) * 18 * scale;
        const col = i % 2 === 0 ? ef.color : ef.secondary;
        const ag = ctx.createLinearGradient(sx + ox, 0, sx + ox, sy);
        ag.addColorStop(0, 'rgba(0,0,0,0)');
        ag.addColorStop(0.35, col);
        ag.addColorStop(0.85, col);
        ag.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = fade * 0.22;
        ctx.fillStyle = ag;
        ctx.fillRect(sx + ox - rw * 0.24, 0, rw * 0.48, sy);
      }
    } else if (ef.kind === 'heal_wave') {
      const ease = 1 - Math.pow(1 - p, 2.3);
      const r = (36 + ease * ef.radius) * scale;
      drawSoftBloom(ctx, sx, sy - 60 * scale, r * 0.72, ef.color, alpha * 0.28);
      ctx.fillStyle = ef.color;
      ctx.globalAlpha = alpha * 0.94;
      drawPixelRing(ctx, sx, sy, r, r * 0.3, (1 - p * 0.5) * 10 * scale, px);
      ctx.fillStyle = ef.secondary;
      ctx.globalAlpha = alpha * 0.92;
      drawPixelRing(ctx, sx, sy - ease * 102 * scale, r * 0.84, r * 0.25, px * 1.5, px, true, p * 3.2);
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = alpha * 0.8;
      drawPixelRing(ctx, sx, sy - ease * 176 * scale, r * 0.58, r * 0.18, px, px, true, -p * 3.8);
    } else if (ef.kind === 'light_arrow') {
      const x2 = (ef.x2 ?? ef.x + 0.3) * viewW;
      const y2 = (ef.y2 ?? ef.y) * viewH;
      const travel = Math.min(1, p / 0.58);
      const eased = 1 - Math.pow(1 - travel, 3);
      const tipX = sx + (x2 - sx) * eased;
      const tipY = sy + (y2 - sy) * eased;
      const tailT = Math.max(0, eased - 0.42);
      const tailX = sx + (x2 - sx) * tailT;
      const tailY = sy + (y2 - sy) * tailT;
      const ang = Math.atan2(y2 - sy, x2 - sx);
      const fade = p > 0.68 ? (1 - p) / 0.32 : 1;

      drawSoftBloom(ctx, tipX, tipY, 95 * scale, ef.color, 0.5 * fade);
      ctx.lineCap = 'round';
      ctx.strokeStyle = ef.color;
      ctx.globalAlpha = 0.42 * fade;
      ctx.lineWidth = 17 * scale;
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
      ctx.strokeStyle = ef.secondary;
      ctx.globalAlpha = 0.88 * fade;
      ctx.lineWidth = 5.5 * scale;
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = fade;
      ctx.lineWidth = Math.max(px, 1.8 * scale);
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
      ctx.lineCap = 'butt';

      const head = (p < 0.7 ? 20 : 15) * scale;
      ctx.save();
      ctx.translate(tipX, tipY);
      ctx.rotate(ang);
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = fade;
      ctx.beginPath();
      ctx.moveTo(head * 1.25, 0);
      ctx.lineTo(-head * 0.3, -head * 0.64);
      ctx.lineTo(head * 0.12, 0);
      ctx.lineTo(-head * 0.3, head * 0.64);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      if (p > 0.46) {
        const hitP = Math.min(1, (p - 0.46) / 0.54);
        ctx.globalAlpha = (1 - hitP) * fade;
        drawPixelCross(ctx, x2, y2, (1 - hitP) * ef.radius * 0.42 * scale, px);
        ctx.fillStyle = ef.secondary;
        drawPixelRing(ctx, x2, y2, hitP * ef.radius * 0.55 * scale, hitP * ef.radius * 0.55 * scale, px * 1.5, px);
      }
    } else if (ef.kind === 'eclipse') {
      const appear = Math.min(1, p / 0.18);
      const fade = p > 0.7 ? (1 - p) / 0.3 : 1;
      const r = ef.radius * scale * (0.72 + appear * 0.28);
      ctx.save();
      ctx.translate(sx, sy);

      // Violet/pink solar corona, visible before and after the dark lunar disc.
      ctx.globalCompositeOperation = 'screen';
      drawSoftBloom(ctx, 0, 0, r * 1.48, ef.color, 0.55 * fade);
      for (let i = 0; i < 3; i++) {
        ctx.strokeStyle = i === 1 ? ef.secondary : ef.color;
        ctx.globalAlpha = (0.55 - i * 0.12) * fade;
        ctx.lineWidth = (5 - i) * scale;
        ctx.beginPath();
        ctx.arc(0, 0, r * (1.08 + i * 0.11), p * (1.4 + i * 0.3) + i, p * (1.4 + i * 0.3) + Math.PI * (1.15 + i * 0.18));
        ctx.stroke();
      }
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + p * 0.65;
        const inner = r * (1.16 + (i % 3) * 0.035);
        const outer = r * (1.36 + (i % 4) * 0.09) * (0.92 + appear * 0.08);
        ctx.strokeStyle = i % 2 === 0 ? ef.color : ef.secondary;
        ctx.globalAlpha = (0.28 + (i % 3) * 0.1) * fade;
        ctx.lineWidth = Math.max(px, 1.6 * scale);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
        ctx.lineTo(Math.cos(a + 0.035) * outer, Math.sin(a + 0.035) * outer);
        ctx.stroke();
      }

      // The moon itself must stay dark, hence source-over rather than additive blending.
      ctx.globalCompositeOperation = 'source-over';
      const moon = ctx.createRadialGradient(-r * 0.18, -r * 0.22, r * 0.06, 0, 0, r);
      moon.addColorStop(0, '#24132f');
      moon.addColorStop(0.62, '#0c0815');
      moon.addColorStop(0.9, '#05030b');
      moon.addColorStop(1, '#1b0c25');
      ctx.globalAlpha = Math.min(1, appear * 1.4) * fade;
      ctx.fillStyle = moon;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 0.82 * fade;
      ctx.strokeStyle = '#ffe7f5';
      ctx.lineWidth = Math.max(px, 2 * scale);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.93, Math.PI * 1.08, Math.PI * 1.68);
      ctx.stroke();
      ctx.fillStyle = '#fff5ff';
      for (let i = 0; i < 5; i++) {
        const a = i * 2.17 + p * 1.3;
        const d = r * (0.3 + (i % 3) * 0.17);
        ctx.globalAlpha = (0.35 + (i % 2) * 0.3) * fade;
        drawPixelDiamond(ctx, Math.cos(a) * d, Math.sin(a) * d, (2.2 + (i % 2)) * scale, px);
      }
      ctx.restore();
    } else if (ef.kind === 'boss_burst' || ef.kind === 'ring') {
      const r = ef.radius * scale * (0.25 + p * 1.18);
      drawSoftBloom(ctx, sx, sy, r * 1.1, ef.color, alpha * (ef.kind === 'boss_burst' ? 0.42 : 0.3));
      ctx.fillStyle = ef.color;
      ctx.globalAlpha = alpha * 0.95;
      drawPixelRing(
        ctx,
        sx,
        sy,
        r,
        ef.kind === 'boss_burst' ? r * 0.68 : r,
        (1 - p * 0.6) * (ef.kind === 'boss_burst' ? 20 : 8) * scale,
        px,
      );
      if (ef.kind === 'boss_burst') {
        ctx.fillStyle = ef.secondary;
        ctx.globalAlpha = alpha * 0.85;
        drawPixelRing(ctx, sx, sy, r * 0.72, r * 0.5, px * 2.1, px, true, p * 4.4);
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = alpha * 0.8;
        drawPixelRing(ctx, sx, sy, r * 0.45, r * 0.32, px * 1.4, px);
      }
    } else if (ef.kind === 'nova') {
      // E7 NOVA — white-hot core that detonates outward with shock ring + radial spikes
      const exp = 1 - Math.pow(1 - p, 3.2);
      const r = (18 + exp * ef.radius) * scale;
      const core = Math.max(0, 1 - p * 1.6);
      drawSoftBloom(ctx, sx, sy, r * 1.2, ef.color, alpha * 0.5);
      drawSoftBloom(ctx, sx, sy, r * 0.55, '#ffffff', core * 0.85);
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = core * 0.92;
      ctx.beginPath(); ctx.arc(sx, sy, r * 0.18 * (0.6 + core * 0.8), 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = ef.color;
      ctx.globalAlpha = alpha * 0.92;
      drawPixelRing(ctx, sx, sy, r, r, (1 - p * 0.55) * 14 * scale, px);
      ctx.strokeStyle = ef.secondary;
      ctx.globalAlpha = alpha * 0.7;
      ctx.lineWidth = 2 * scale;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + p * 0.5;
        ctx.beginPath(); ctx.moveTo(sx + Math.cos(a) * r * 0.82, sy + Math.sin(a) * r * 0.82);
        ctx.lineTo(sx + Math.cos(a) * r * 1.18, sy + Math.sin(a) * r * 1.18); ctx.stroke();
      }
    } else if (ef.kind === 'vortex') {
      // E7 VORTEX — spiralling wind tunnel sucking inward
      const r = ef.radius * scale * (0.45 + (1 - p) * 0.55);
      drawSoftBloom(ctx, sx, sy, r * 1.15, ef.color, alpha * 0.38);
      for (let arm = 0; arm < 3; arm++) {
        ctx.strokeStyle = arm === 1 ? ef.secondary : ef.color;
        ctx.globalAlpha = alpha * (0.85 - arm * 0.15);
        ctx.lineWidth = (4 - arm) * scale;
        ctx.beginPath();
        for (let t = 0; t <= 1; t += 0.04) {
          const a = t * Math.PI * 2.8 + arm * 2.09 + p * 5.5;
          const rad = r * (1 - t * 0.88);
          const x = sx + Math.cos(a) * rad;
          const y = sy + Math.sin(a) * rad * 0.55;
          if (t === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = alpha * 0.6;
      drawPixelCross(ctx, sx, sy, (1 - p) * 18 * scale, px);
    } else if (ef.kind === 'tide') {
      // E7 TIDE — horizontal tidal wall sweeping across
      const w = ef.radius * scale * 1.9;
      const h = w * 0.28;
      const prog = 1 - Math.pow(1 - p, 2.4);
      const curX = sx + (ef.x2 !== undefined ? (ef.x2 * viewW - sx) * prog : prog * 140 * scale);
      drawSoftBloom(ctx, curX, sy, w * 0.6, ef.color, alpha * 0.42);
      const grad = ctx.createLinearGradient(curX - w * 0.5, sy - h, curX + w * 0.5, sy + h);
      grad.addColorStop(0, 'rgba(0,0,0,0)'); grad.addColorStop(0.3, ef.color); grad.addColorStop(0.55, ef.secondary); grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad; ctx.globalAlpha = alpha * 0.82;
      ctx.fillRect(curX - w * 0.5, sy - h * 0.5, w, h);
      ctx.fillStyle = '#ffffff'; ctx.globalAlpha = alpha * 0.55;
      ctx.fillRect(curX - w * 0.38, sy - h * 0.72, w * 0.76, Math.max(px, 2 * scale));
      // foam crest droplets
      for (let i = 0; i < 5; i++) {
        drawPixelDiamond(ctx, curX - w * 0.32 + i * w * 0.16 + Math.sin(p * 8 + i) * 6 * scale, sy - h * 0.62, 3 * scale, px);
      }
    } else if (ef.kind === 'prism_beam') {
      // E7 PRISM_BEAM — 7-colour refracted beam splitting from a point
      const len = ef.radius * scale;
      const rainbow = [ef.color, ef.secondary, '#ffd86b', '#7df2c8', '#77e8ff', '#a48fff', '#ffb7e5'];
      for (let i = 0; i < 7; i++) {
        const off = (i - 3) * 0.12;
        const x2 = (ef.x2 ?? ef.x + 0.28) * viewW + off * 40 * scale;
        const y2 = (ef.y2 ?? ef.y + 0.06) * viewH + off * 22 * scale;
        ctx.strokeStyle = rainbow[i % rainbow.length];
        ctx.globalAlpha = alpha * 0.72;
        ctx.lineWidth = (5 - Math.abs(i - 3) * 0.5) * scale;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + (x2 - sx) * Math.min(1, p / 0.22), sy + (y2 - sy) * Math.min(1, p / 0.22)); ctx.stroke();
      }
      drawSoftBloom(ctx, sx, sy, 48 * scale, '#ffffff', alpha * 0.45);
    } else if (ef.kind === 'thorn_rose') {
      // E7 THORN_ROSE — blooming rose sigil with thorn vines
      const r = ef.radius * scale * (0.45 + (1 - p) * 0.55);
      drawSoftBloom(ctx, sx, sy, r * 1.25, ef.color, alpha * 0.4);
      // 5-petaled rose
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + p * 0.8;
        const px2 = sx + Math.cos(a) * r * 0.52;
        const py = sy + Math.sin(a) * r * 0.52 * 0.62;
        ctx.fillStyle = i % 2 === 0 ? ef.color : ef.secondary;
        ctx.globalAlpha = alpha * 0.92;
        ctx.beginPath(); ctx.ellipse(px2, py, r * 0.38, r * 0.22, a, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#ffffff'; ctx.globalAlpha = alpha * 0.85;
      ctx.beginPath(); ctx.arc(sx, sy, r * 0.14, 0, Math.PI * 2); ctx.fill();
      // thorn vines radiating
      ctx.strokeStyle = '#3a1e2e'; ctx.globalAlpha = alpha * 0.7; ctx.lineWidth = 2.5 * scale;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.32;
        ctx.beginPath(); ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(a) * r * 1.25, sy + Math.sin(a) * r * 1.25 * 0.35); ctx.stroke();
      }
    } else if (ef.kind === 'lightning') {
      // E7 LIGHTNING — branching sky bolt
      const x2 = (ef.x2 ?? ef.x) * viewW;
      const y2 = (ef.y2 ?? ef.y + 0.32) * viewH;
      const segs = 7;
      let lx = sx, ly = sy;
      ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = alpha * 0.95; ctx.lineWidth = 3.2 * scale;
      ctx.beginPath(); ctx.moveTo(lx, ly);
      for (let s = 1; s <= segs; s++) {
        const t = s / segs;
        const nx = sx + (x2 - sx) * t + (Math.random() - 0.5) * 18 * scale * (1 - Math.abs(t - 0.5));
        const ny = sy + (y2 - sy) * t;
        ctx.lineTo(nx, ny);
        if (s % 3 === 0) {
          ctx.stroke(); ctx.beginPath(); ctx.moveTo(nx, ny);
          const bx = nx + (Math.random() - 0.5) * 26 * scale;
          const by = ny + 18 * scale;
          ctx.lineTo(bx, by); ctx.stroke(); ctx.beginPath(); ctx.moveTo(nx, ny);
        }
        lx = nx; ly = ny;
      }
      ctx.stroke();
      drawSoftBloom(ctx, x2, y2, 52 * scale, ef.color, alpha * 0.55);
      ctx.fillStyle = ef.color; ctx.globalAlpha = alpha * 0.9;
      drawPixelRing(ctx, x2, y2, 26 * scale, 26 * scale * 0.34, px, px);
    } else if (ef.kind === 'clone_slash') {
      // E7 CLONE_SLASH — multiple translucent afterimage slashes
      const clones = 3;
      for (let c = 0; c < clones; c++) {
        const offA = (c - 1) * 0.18;
        const offP = c * 0.06;
        const pp = Math.max(0, p - offP);
        const aAlpha = alpha * (1 - pp * 0.6) * (1 - c * 0.16);
        const r = ef.radius * scale * (0.92 + pp * 0.4);
        const ang = (ef.angle ?? 0) + offA;
        ctx.fillStyle = c === 1 ? '#ffffff' : ef.color;
        ctx.globalAlpha = aAlpha * 0.95;
        drawPixelArc(ctx, sx + c * 8 * scale, sy + c * 3 * scale, r, ang - 1.18, ang + 1.18, (1 - pp) * 16 * scale, px);
      }
      drawSoftBloom(ctx, sx, sy, ef.radius * 0.9 * scale, ef.color, alpha * 0.32);
    } else if (ef.kind === 'berserk_swipe') {
      // E7 BERSERK_SWIPE — massive brutal cleave with black-red aura scar
      const r = ef.radius * scale * (0.88 + p * 0.62);
      const ang = ef.angle ?? -0.55;
      drawSoftBloom(ctx, sx, sy, r * 1.45, '#1a0a0a', alpha * 0.55);
      drawSoftBloom(ctx, sx, sy, r * 1.0, ef.color, alpha * 0.42);
      ctx.fillStyle = ef.color; ctx.globalAlpha = alpha * 0.92;
      drawPixelArc(ctx, sx, sy, r, ang - 1.35, ang + 1.35, (1 - p * 0.5) * 28 * scale, px);
      ctx.fillStyle = '#ffffff'; ctx.globalAlpha = alpha * 0.88;
      drawPixelArc(ctx, sx, sy, r * 1.05, ang - 1.05, ang + 1.05, (1 - p) * 10 * scale, px);
      // ground scar
      ctx.strokeStyle = '#e02020'; ctx.globalAlpha = alpha * 0.6; ctx.lineWidth = 6 * scale;
      ctx.beginPath(); ctx.moveTo(sx - r * 0.72, sy + 28 * scale); ctx.lineTo(sx + r * 0.72, sy + 28 * scale); ctx.stroke();
    } else if (ef.kind === 'phoenix_wing') {
      // E7 PHOENIX_WING — twin fire wings unfurling
      const w = ef.radius * scale;
      drawSoftBloom(ctx, sx, sy, w * 1.2, ef.color, alpha * 0.42);
      drawSoftBloom(ctx, sx, sy, w * 0.85, ef.secondary, alpha * 0.35);
      for (const side of [-1, 1]) {
        ctx.save(); ctx.translate(sx, sy); ctx.scale(side, 1);
        ctx.fillStyle = ef.color; ctx.globalAlpha = alpha * 0.88;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(w * 0.42, -w * 0.62, w * 0.92, -w * 0.18);
        ctx.quadraticCurveTo(w * 0.58, w * 0.12, 0, 0);
        ctx.fill();
        ctx.fillStyle = ef.secondary; ctx.globalAlpha = alpha * 0.72;
        ctx.beginPath();
        ctx.moveTo(2 * scale, -2 * scale);
        ctx.quadraticCurveTo(w * 0.32, -w * 0.42, w * 0.68, -w * 0.12);
        ctx.quadraticCurveTo(w * 0.38, w * 0.04, 2 * scale, -2 * scale);
        ctx.fill();
        ctx.restore();
        // falling feathers
        for (let f = 0; f < 3; f++) {
          const fx = sx + side * (w * 0.28 + f * w * 0.18);
          const fy = sy - w * 0.2 + p * 60 * scale + f * 12 * scale;
          ctx.fillStyle = f % 2 === 0 ? '#ffd86b' : '#ff8c2e';
          ctx.globalAlpha = alpha * (1 - p * 0.7);
          drawPixelDiamond(ctx, fx, fy, 3.5 * scale, px);
        }
      }
      ctx.fillStyle = '#ffffff'; ctx.globalAlpha = alpha * 0.65;
      ctx.beginPath(); ctx.arc(sx, sy, w * 0.12, 0, Math.PI * 2); ctx.fill();
    }
  }

  ctx.restore();
}

function drawDustParticles(
  ctx: CanvasRenderingContext2D,
  particles: BattleParticle[],
  viewW: number,
  viewH: number,
  px: number,
): void {
  ctx.save();
  for (const p of particles) {
    if (p.kind !== 'dust') continue;
    const f = p.life / p.maxLife;
    ctx.globalAlpha = Math.max(0, Math.min(0.58, f * 0.7));
    ctx.fillStyle = p.color;
    const sz = Math.max(px * 1.4, snap(p.size * (1.4 - f * 0.48) * px * 0.65, px));
    ctx.fillRect(snap(p.x * viewW - sz * 0.5, px), snap(p.y * viewH - sz * 0.5, px), sz, sz);
  }
  ctx.restore();
}

function drawGlowParticles(
  ctx: CanvasRenderingContext2D,
  particles: BattleParticle[],
  viewW: number,
  viewH: number,
  scale: number,
  px: number,
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (const p of particles) {
    if (p.kind === 'dust') continue;
    const a = Math.max(0, Math.min(1, (p.life / p.maxLife) * 1.75));
    const sx = p.x * viewW;
    const sy = p.y * viewH;
    const sz = Math.max(px, snap(p.size * (px * 0.56), px));
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;

    if (p.kind === 'feather') {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(Math.sin(p.life * 8) * 0.6 + 0.4);
      ctx.fillStyle = p.color;
      ctx.fillRect(-sz * 1.6, -px * 0.5, sz * 3.2, px);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-sz * 0.8, -px * 0.35, sz * 1.6, Math.max(1, px * 0.6));
      ctx.restore();
    } else if (p.kind === 'petal') {
      drawSoftBloom(ctx, sx, sy, sz * 2.4 * scale, p.color, a * 0.25);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      drawPixelCross(ctx, sx, sy, sz, px);
    } else if (p.kind === 'shard') {
      drawSoftBloom(ctx, sx, sy, sz * 2.2 * scale, p.color, a * 0.25);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      drawPixelDiamond(ctx, sx, sy, sz, px);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(snap(sx, px), snap(sy, px), px, px);
    } else {
      ctx.fillRect(snap(sx, px), snap(sy, px), sz, sz);
    }
  }
  ctx.restore();
}

function drawPopups(
  ctx: CanvasRenderingContext2D,
  popups: FloatingPopup[],
  viewW: number,
  viewH: number,
  scale: number,
  px: number,
): void {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const pop of popups) {
    const kind = pop.kind ?? (pop.isCrit ? 'crit' : 'normal');
    const p = 1 - pop.life / pop.maxLife;
    const alpha = p > 0.68 ? Math.max(0, (1 - p) / 0.32) : 1;

    // Stylized punch/bounce curve per popup type (#004)
    let punch = 1;
    if (kind === 'crit' || kind === 'break' || kind === 'ex') {
      punch =
        p < 0.09
          ? 0.45 + (p / 0.09) * 0.92
          : p < 0.24
            ? 1.37 - ((p - 0.09) / 0.15) * 0.37
            : p < 0.34
              ? 1 + Math.sin(((p - 0.24) / 0.1) * Math.PI) * 0.11
              : 1;
    } else if (kind === 'blocked' || kind === 'status') {
      punch = p < 0.12 ? 0.8 + (p / 0.12) * 0.24 : 1;
    } else {
      punch =
        p < 0.1
          ? 0.62 + (p / 0.1) * 0.54
          : p < 0.22
            ? 1.16 - ((p - 0.1) / 0.12) * 0.16
            : 1;
    }

    const fontSize = Math.max(10, Math.round(pop.size * 0.9 * scale * punch));
    const sx = Math.round(pop.x * viewW);
    const sy = Math.round(pop.y * viewH);

    // Radiant pixel starburst halo behind CRIT / RUPTURE / EX hits!
    if ((pop.isCrit || kind === 'break' || kind === 'ex') && p < 0.58) {
      const sa = Math.pow(1 - p / 0.58, 1.25) * alpha;
      const haloCol = kind === 'break' ? '#d48cff' : kind === 'ex' ? '#7ce8ff' : pop.color;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      drawSoftBloom(ctx, sx, sy, fontSize * (kind === 'ex' ? 1.9 : 1.5), haloCol, sa * 0.52);
      ctx.globalAlpha = sa * 0.85;
      ctx.fillStyle = kind === 'break' ? '#f3d8ff' : '#fff9d6';
      drawPixelCross(ctx, sx, sy, fontSize * (kind === 'ex' ? 1.2 : 0.98), px);
      ctx.restore();
    } else if (kind === 'shield' && p < 0.48) {
      const sa = (1 - p / 0.48) * alpha * 0.36;
      drawSoftBloom(ctx, sx, sy, fontSize * 1.1, '#78d8ff', sa);
    } else if (kind === 'heal' && p < 0.48) {
      const sa = (1 - p / 0.48) * alpha * 0.34;
      drawSoftBloom(ctx, sx, sy, fontSize * 1.1, '#68ffbc', sa);
    }

    ctx.globalAlpha = alpha;
    ctx.font = `700 ${fontSize}px 'Silkscreen', 'Courier New', monospace`;
    const off = Math.max(2, Math.round(fontSize * 0.13));

    // Tiny micro-tag above stylized popups (CRIT, SOIN, BOUCLIER, RUPTURE, EX, etc.)
    if (pop.subLabel) {
      const subSize = Math.max(8, Math.round(fontSize * 0.38));
      ctx.font = `700 ${subSize}px 'Silkscreen', 'Courier New', monospace`;
      ctx.lineWidth = Math.max(2, Math.round(subSize * 0.3));
      ctx.strokeStyle = '#090512';
      ctx.strokeText(pop.subLabel, sx, sy - fontSize * 0.72);
      ctx.fillStyle =
        kind === 'heal'
          ? '#c4ffea'
          : kind === 'shield'
            ? '#ccf0ff'
            : kind === 'break'
              ? '#ecc8ff'
              : kind === 'ex'
                ? '#ffd4ec'
                : '#fff5b8';
      ctx.fillText(pop.subLabel, sx, sy - fontSize * 0.72);
      ctx.font = `700 ${fontSize}px 'Silkscreen', 'Courier New', monospace`;
    }

    // Crisp drop shadow + thick dark ink stroke
    ctx.fillStyle = '#070410';
    ctx.fillText(pop.text, sx + off, sy + off);
    ctx.lineWidth = Math.max(kind === 'blocked' ? 2 : 3, Math.round(fontSize * 0.25));
    ctx.strokeStyle = kind === 'break' ? '#200638' : kind === 'shield' ? '#041a2b' : '#0a0616';
    ctx.lineJoin = 'round';
    ctx.strokeText(pop.text, sx, sy);

    // Metallic vertical gradient fill styled per popup type (#004)
    const tg = ctx.createLinearGradient(sx, sy - fontSize * 0.46, sx, sy + fontSize * 0.46);
    if (kind === 'ex') {
      tg.addColorStop(0, '#ffffff');
      tg.addColorStop(0.32, '#86ecff');
      tg.addColorStop(0.66, '#ffe478');
      tg.addColorStop(1, '#ff78b0');
    } else if (kind === 'break') {
      tg.addColorStop(0, '#ffffff');
      tg.addColorStop(0.45, '#df9eff');
      tg.addColorStop(1, '#8c44ff');
    } else if (kind === 'shield') {
      tg.addColorStop(0, '#ffffff');
      tg.addColorStop(0.48, '#8be4ff');
      tg.addColorStop(1, '#3aa8e8');
    } else if (kind === 'heal') {
      tg.addColorStop(0, '#ecfff7');
      tg.addColorStop(0.5, '#6effc2');
      tg.addColorStop(1, '#22c27e');
    } else if (kind === 'blocked') {
      tg.addColorStop(0, '#e2e6f0');
      tg.addColorStop(1, '#8c94a8');
    } else if (kind === 'crit') {
      tg.addColorStop(0, pop.topColor ?? '#fffde0');
      tg.addColorStop(0.48, pop.color);
      tg.addColorStop(1, pop.bottomColor ?? '#ff8c26');
    } else {
      tg.addColorStop(0, pop.topColor ?? '#ffffff');
      tg.addColorStop(0.55, pop.color);
      tg.addColorStop(1, pop.bottomColor ?? pop.color);
    }
    ctx.fillStyle = tg;
    ctx.fillText(pop.text, sx, sy);
  }

  ctx.restore();
}

/** Anime high-contrast black & white radial flash right on the boss KO hit (#012). */
function drawAnimeImpactFrame(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  fx: number,
  fy: number,
  timer: number,
): void {
  const cx = fx * viewW;
  const cy = fy * viewH;
  const maxR = Math.hypot(viewW, viewH);
  const invert = Math.floor(timer * 48) % 2 === 0;

  ctx.save();
  ctx.fillStyle = invert ? 'rgba(255, 252, 240, 0.88)' : 'rgba(8, 5, 16, 0.86)';
  ctx.fillRect(0, 0, viewW, viewH);

  // Sharp anime radial rays emanating from the slain boss
  ctx.fillStyle = invert ? '#090612' : '#fff8e2';
  const rays = 28;
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2 + (invert ? 0.04 : 0);
    const spread = i % 3 === 0 ? 0.055 : 0.025;
    const inner = maxR * (i % 2 === 0 ? 0.08 : 0.14);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a - spread) * maxR, cy + Math.sin(a - spread) * maxR);
    ctx.lineTo(cx + Math.cos(a + spread) * maxR, cy + Math.sin(a + spread) * maxR);
    ctx.closePath();
    ctx.fill();
  }

  // Blinding core circle
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxR * 0.24);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.55, invert ? 'rgba(255,244,190,0.75)' : 'rgba(255,255,255,0.65)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, maxR * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Cinematic slow-mo speedlines & golden burst vignette while the boss dissolves (#012). */
function drawBossKoSlowMoOverlay(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  fx: number,
  fy: number,
  alpha: number,
  time: number,
  px: number,
): void {
  const cx = fx * viewW;
  const cy = fy * viewH;
  const maxR = Math.hypot(viewW, viewH);

  ctx.save();
  // Dark dramatic cinema letterbox vignette
  const vg = ctx.createRadialGradient(cx, cy, maxR * 0.12, cx, cy, maxR * 0.65);
  vg.addColorStop(0, 'rgba(255, 232, 160, 0)');
  vg.addColorStop(1, `rgba(6, 4, 16, ${0.62 * alpha})`);
  ctx.fillStyle = vg;
  ctx.fillRect(-40, -40, viewW + 80, viewH + 80);

  // Thin crisp white/gold speedlines converging on the defeated boss
  ctx.globalCompositeOperation = 'screen';
  const count = 24;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.sin(i * 1.9) * 0.08 + time * 0.12;
    const inner = maxR * (0.18 + ((i * 37) % 10) * 0.015);
    ctx.strokeStyle = i % 3 === 0 ? '#ffe896' : '#ffffff';
    ctx.globalAlpha = alpha * (i % 2 === 0 ? 0.34 : 0.18);
    ctx.lineWidth = Math.max(1.5, px * (i % 4 === 0 ? 0.85 : 0.45));
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * maxR, cy + Math.sin(a) * maxR);
    ctx.stroke();
  }

  // Subtle horizontal cinema bars
  const barH = Math.round(viewH * 0.055 * alpha);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 0.88 * alpha;
  ctx.fillStyle = '#05030d';
  ctx.fillRect(-48, -48, viewW + 96, barH + 48);
  ctx.fillRect(-48, viewH - barH, viewW + 96, barH + 48);
  ctx.restore();
}
