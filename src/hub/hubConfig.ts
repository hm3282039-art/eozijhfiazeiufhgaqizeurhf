import type {
  ArmillaryOrbit,
  BannerGlow,
  BridgeGlint,
  HubActionConfig,
  LightNode,
  MistBand,
  NormalizedPoint,
  WaterfallMist,
} from './hubTypes';

export const HUB_BACKGROUND_ASSET = './assets/hub/citadel-split-sun-px.png?v=px4';
export const HUB_ASSET_DEFAULT_SIZE = { width: 1360, height: 768 } as const;

/** The three primary destinations, all reachable from the central Hub. */
export const HUB_ACTIONS: readonly HubActionConfig[] = [
  {
    id: 'campaign',
    label: 'CAMPAGNE',
    realm: 'light',
    focusBiasX: -0.46,
  },
  {
    id: 'heroes',
    label: 'HÉROS',
    realm: 'dark',
    focusBiasX: 0.46,
  },
  {
    id: 'summon',
    label: 'INVOCATION',
    realm: 'dark',
    focusBiasX: 0.46,
  },
] as const;

/** Calibrated focal landmarks for public/assets/hub/citadel-split-sun-px.png (1360x768) */
export const SPLIT_SUN = {
  centerX: 0.501,
  centerY: 0.314,
  lightHalfX: 0.448,
  darkHalfX: 0.554,
  radius: 0.108, // relative to drawn image width
} as const;

/** Fractured luminous glints drifting along the central zigzag solar fissure */
export const SUN_SHARDS: readonly NormalizedPoint[] = [
  { x: 0.502, y: 0.155 },
  { x: 0.514, y: 0.212 },
  { x: 0.494, y: 0.264 },
  { x: 0.512, y: 0.314 },
  { x: 0.491, y: 0.365 },
  { x: 0.509, y: 0.415 },
  { x: 0.496, y: 0.466 },
  { x: 0.503, y: 0.525 },
] as const;

/** Traveling luminous energy glints gliding along the golden & violet astrolabe rings */
export const ARMILLARY_ORBITS: readonly ArmillaryOrbit[] = [
  {
    cx: 0.498,
    cy: 0.312,
    rx: 0.175,
    ry: 0.044,
    tilt: -0.13,
    speed: 0.24,
    phase: 2.4,
    arcSpan: 0.62,
    color: '255, 232, 152',
    realm: 'light',
  },
  {
    cx: 0.501,
    cy: 0.312,
    rx: 0.153,
    ry: 0.146,
    tilt: 0.0,
    speed: 0.14,
    phase: 4.1,
    arcSpan: 0.46,
    color: '255, 224, 136',
    realm: 'light',
  },
  {
    cx: 0.501,
    cy: 0.316,
    rx: 0.176,
    ry: 0.058,
    tilt: -0.1,
    speed: -0.18,
    phase: 0.5,
    arcSpan: 0.54,
    color: '176, 158, 255',
    realm: 'dark',
  },
] as const;

/** Calibrated glowing nodes: sunlit marble domes (left), glowing chasm (center), sapphire lancets & crystal lamps (right) */
export const LIGHT_NODES: readonly LightNode[] = [
  // Light citadel — golden domes, terraces & astrolabe crests
  { x: 0.095, y: 0.23, radius: 0.036, color: '255, 222, 126', intensity: 0.26, speed: 1.2, phase: 0.4, realm: 'light' },
  { x: 0.198, y: 0.34, radius: 0.028, color: '255, 216, 118', intensity: 0.22, speed: 1.5, phase: 1.8, realm: 'light' },
  { x: 0.276, y: 0.4, radius: 0.024, color: '255, 220, 124', intensity: 0.22, speed: 1.7, phase: 3.1, realm: 'light' },
  { x: 0.334, y: 0.46, radius: 0.022, color: '255, 214, 118', intensity: 0.2, speed: 1.4, phase: 4.2, realm: 'light' },
  { x: 0.391, y: 0.132, radius: 0.026, color: '255, 234, 156', intensity: 0.3, speed: 1.9, phase: 0.9, realm: 'light' },
  { x: 0.352, y: 0.748, radius: 0.022, color: '140, 232, 255', intensity: 0.3, speed: 2.3, phase: 2.1, realm: 'light' },
  { x: 0.096, y: 0.728, radius: 0.022, color: '255, 218, 122', intensity: 0.22, speed: 2.0, phase: 1.4, realm: 'light' },

  // Central astrolabe apex & golden luminous rift pouring through the clouds
  { x: 0.502, y: 0.056, radius: 0.028, color: '255, 238, 178', intensity: 0.32, speed: 1.6, phase: 0.6, realm: 'rift' },
  { x: 0.502, y: 0.555, radius: 0.055, color: '255, 230, 156', intensity: 0.32, speed: 1.3, phase: 1.7, realm: 'rift' },
  { x: 0.501, y: 0.685, radius: 0.052, color: '255, 226, 148', intensity: 0.28, speed: 1.15, phase: 3.2, realm: 'rift' },
  { x: 0.502, y: 0.815, radius: 0.058, color: '255, 232, 168', intensity: 0.24, speed: 1.25, phase: 4.5, realm: 'rift' },

  // Dark citadel — gothic rose window, sapphire lancets & arcane crystal lanterns
  { x: 0.608, y: 0.132, radius: 0.026, color: '214, 194, 255', intensity: 0.3, speed: 1.85, phase: 2.6, realm: 'dark' },
  { x: 0.888, y: 0.505, radius: 0.048, color: '108, 192, 255', intensity: 0.44, speed: 1.4, phase: 0.5, realm: 'dark' },
  { x: 0.888, y: 0.602, radius: 0.042, color: '192, 134, 255', intensity: 0.38, speed: 1.7, phase: 1.9, realm: 'dark' },
  { x: 0.946, y: 0.338, radius: 0.036, color: '96, 168, 255', intensity: 0.34, speed: 1.5, phase: 3.4, realm: 'dark' },
  { x: 0.954, y: 0.618, radius: 0.038, color: '106, 198, 255', intensity: 0.34, speed: 1.6, phase: 4.1, realm: 'dark' },
  { x: 0.723, y: 0.592, radius: 0.028, color: '96, 218, 255', intensity: 0.46, speed: 2.3, phase: 1.1, realm: 'dark' },
  { x: 0.804, y: 0.678, radius: 0.028, color: '96, 214, 255', intensity: 0.44, speed: 2.5, phase: 2.7, realm: 'dark' },
  { x: 0.928, y: 0.662, radius: 0.032, color: '152, 178, 255', intensity: 0.48, speed: 2.2, phase: 0.8, realm: 'dark' },
  { x: 0.977, y: 0.752, radius: 0.028, color: '176, 152, 255', intensity: 0.42, speed: 2.6, phase: 3.9, realm: 'dark' },
  { x: 0.744, y: 0.728, radius: 0.024, color: '92, 204, 255', intensity: 0.38, speed: 2.4, phase: 1.6, realm: 'dark' },
  { x: 0.588, y: 0.735, radius: 0.026, color: '132, 208, 255', intensity: 0.34, speed: 2.1, phase: 4.6, realm: 'dark' },
] as const;

/** No hanging silk banners on the pixel-art hub backdrop */
export const BANNER_GLOWS: readonly BannerGlow[] = [] as const;

/** Subtle cascading shimmer on the left marble waterfalls, right fall & central luminous rift */
export const WATERFALL_MISTS: readonly WaterfallMist[] = [
  { x: 0.168, y: 0.678, width: 0.044, height: 0.135, color: '216, 248, 255', speed: 1.15, phase: 0.3 },
  { x: 0.244, y: 0.654, width: 0.036, height: 0.125, color: '220, 248, 255', speed: 1.32, phase: 1.8 },
  { x: 0.308, y: 0.625, width: 0.028, height: 0.11, color: '228, 250, 255', speed: 1.25, phase: 3.2 },
  { x: 0.722, y: 0.755, width: 0.016, height: 0.088, color: '186, 224, 255', speed: 1.4, phase: 2.4 },
  { x: 0.502, y: 0.68, width: 0.046, height: 0.26, color: '255, 242, 198', speed: 0.85, phase: 0.0 },
] as const;

/** Discreet traveling light glints along the connecting arched viaducts */
export const BRIDGE_GLINTS: readonly BridgeGlint[] = [
  { x1: 0.435, x2: 0.562, y: 0.735, realm: 'rift', phase: 0.2 },
  { x1: 0.03, x2: 0.265, y: 0.508, realm: 'light', phase: 1.9 },
  { x1: 0.376, x2: 0.46, y: 0.57, realm: 'light', phase: 3.1 },
  { x1: 0.566, x2: 0.665, y: 0.582, realm: 'dark', phase: 4.2 },
] as const;

/** Rolling soft atmospheric sea of clouds suspended across the lower chasm */
export const MIST_BANDS: readonly MistBand[] = [
  { x: 0.22, y: 0.79, rx: 0.19, ry: 0.08, driftAmp: 0.028, speed: 0.2, alpha: 0.12, color: '255, 236, 206', phase: 0.4 },
  { x: 0.39, y: 0.89, rx: 0.22, ry: 0.095, driftAmp: 0.032, speed: 0.17, alpha: 0.14, color: '255, 238, 212', phase: 1.9 },
  { x: 0.5, y: 0.91, rx: 0.2, ry: 0.105, driftAmp: 0.024, speed: 0.15, alpha: 0.15, color: '255, 240, 202', phase: 3.2 },
  { x: 0.63, y: 0.88, rx: 0.22, ry: 0.095, driftAmp: 0.03, speed: 0.18, alpha: 0.13, color: '176, 178, 238', phase: 4.5 },
  { x: 0.76, y: 0.82, rx: 0.17, ry: 0.075, driftAmp: 0.026, speed: 0.21, alpha: 0.1, color: '152, 162, 228', phase: 2.3 },
] as const;

export const CAMERA_CONFIG = {
  baseOverscan: 1.07,
  hoverZoomDelta: 0.026,
  selectedZoomDelta: 0.038,
  maxPanX: 0.028,
  maxPanY: 0.016,
  driftAmpX: 0.15,
  driftAmpY: 0.11,
  damping: 3.4,
} as const;
