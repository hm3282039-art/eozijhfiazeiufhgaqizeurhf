/**
 * Commutateurs des systèmes temporairement retirés de l'expérience.
 *
 * Les données, la sauvegarde et les mécaniques historiques restent présentes dans
 * le code. Les passer à `true` réactive leur interface et leurs effets sans
 * migration de sauvegarde.
 */
export const FEATURE_FLAGS = {
  familiars: false,
  awakening: false,
  equipment: false,
  specializations: false,
  skins: false,
} as const;

export const MAX_SQUAD_SIZE = 5;
export const DEFAULT_SQUAD_SIZE = 3;

export type FeatureName = keyof typeof FEATURE_FLAGS;

export function isFeatureEnabled(feature: FeatureName): boolean {
  return FEATURE_FLAGS[feature];
}