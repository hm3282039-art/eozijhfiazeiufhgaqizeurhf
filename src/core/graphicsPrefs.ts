import type { GraphicsQuality } from './types';

export interface GraphicsProfile {
  quality: GraphicsQuality;
  label: string;
  shortLabel: string;
  particleMult: number;
  enableReflections: boolean;
  enableWildlife: boolean;
  enableChromatic: boolean;
  enableParallax: boolean;
  enableIdleAuras: boolean;
  enableDecals: boolean;
  maxWeatherParticles: number;
}

export const GRAPHICS_PROFILES: Record<GraphicsQuality, GraphicsProfile> = {
  low: {
    quality: 'low',
    label: 'BAS (Perf)',
    shortLabel: 'BAS',
    particleMult: 0.42,
    enableReflections: false,
    enableWildlife: false,
    enableChromatic: false,
    enableParallax: false,
    enableIdleAuras: false,
    enableDecals: true,
    maxWeatherParticles: 16,
  },
  high: {
    quality: 'high',
    label: 'ÉLEVÉ (60 FPS)',
    shortLabel: 'ÉLEVÉ',
    particleMult: 1.0,
    enableReflections: true,
    enableWildlife: true,
    enableChromatic: true,
    enableParallax: true,
    enableIdleAuras: true,
    enableDecals: true,
    maxWeatherParticles: 46,
  },
  ultra: {
    quality: 'ultra',
    label: 'ULTRA (HD-2D+)',
    shortLabel: 'ULTRA',
    particleMult: 1.55,
    enableReflections: true,
    enableWildlife: true,
    enableChromatic: true,
    enableParallax: true,
    enableIdleAuras: true,
    enableDecals: true,
    maxWeatherParticles: 76,
  },
};

export function applyGraphicsPrefsToDom(quality: GraphicsQuality, pixelCrisp: boolean): void {
  if (typeof document === 'undefined' || !document.body) return;
  document.body.dataset.gfx = quality;
  document.body.classList.toggle('is-pixel-crisp', pixelCrisp);
}

/** Configure canvas sprite smoothing respecting the Pixel Crisp toggle (#045). */
export function applyCanvasSmoothing(ctx: CanvasRenderingContext2D, pixelCrisp: boolean): void {
  ctx.imageSmoothingEnabled = !pixelCrisp;
  if (!pixelCrisp) {
    ctx.imageSmoothingQuality = 'high';
  }
}

export function nextGraphicsQuality(current: GraphicsQuality): GraphicsQuality {
  if (current === 'low') return 'high';
  if (current === 'high') return 'ultra';
  return 'low';
}
