export type HubActionId = 'campaign' | 'heroes' | 'summon';
export type HubRealm = 'light' | 'dark';

export interface HubActionConfig {
  id: HubActionId;
  label: string;
  realm: HubRealm;
  focusBiasX: number;
}

export interface NormalizedPoint {
  x: number;
  y: number;
}

export interface LightNode {
  x: number;
  y: number;
  radius: number; // normalized relative to drawn image width
  color: string;
  intensity: number;
  speed: number;
  phase: number;
  realm: HubRealm | 'rift';
}

export interface ArmillaryOrbit {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  tilt: number; // radians
  speed: number;
  phase: number;
  arcSpan: number; // radians
  color: string;
  realm: HubRealm;
}

export interface BannerGlow {
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  speed: number;
  phase: number;
  realm: HubRealm;
}

export interface WaterfallMist {
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  speed: number;
  phase: number;
}

export interface BridgeGlint {
  x1: number;
  x2: number;
  y: number;
  realm: HubRealm | 'rift';
  phase: number;
}

export interface MistBand {
  x: number;
  y: number;
  rx: number;
  ry: number;
  driftAmp: number;
  speed: number;
  alpha: number;
  color: string;
  phase: number;
}

export interface AmbientParticle {
  x: number; // normalized 0..1 across artwork
  y: number; // normalized 0..1 across artwork
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  maxAlpha: number;
  life: number;
  maxLife: number;
  depth: number; // parallax multiplier (1.06 .. 1.75)
  realm: HubRealm | 'rift';
  kind: 'mote' | 'star' | 'bokeh';
  twinkleSpeed: number;
  twinklePhase: number;
  burst?: boolean;
}

export interface SelectionRipple {
  x: number; // viewport CSS px
  y: number; // viewport CSS px
  radius: number;
  maxRadius: number;
  rotation: number;
  life: number;
  maxLife: number;
  realm: HubRealm;
}

export interface CameraState {
  offsetX: number; // normalized pan offset (-1..1)
  offsetY: number;
  zoom: number;
  lightBoost: number; // 0..1 emphasis when hovering/selecting CAMPAGNE
  darkBoost: number;  // 0..1 emphasis when hovering/selecting HÉROS
}

export interface ImageProjection {
  drawX: number;
  drawY: number;
  drawW: number;
  drawH: number;
  viewW: number;
  viewH: number;
  toScreenX: (nx: number, depth?: number) => number;
  toScreenY: (ny: number, depth?: number) => number;
}

export interface HubStateSnapshot {
  hoveredAction: HubActionId | null;
  selectedAction: HubActionId | null;
  pointerX: number; // -1..1
  pointerY: number; // -1..1
  pointerActive: boolean;
  ready: boolean;
}
