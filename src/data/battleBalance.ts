/**
 * Équilibrage global de campagne.
 *
 * Les premiers prototypes alignaient les PV ennemis sur un héros isolé alors
 * que cinq combattants partagent désormais l’arène. Ces multiplicateurs
 * rétablissent une durée de combat lisible (environ 15–30 s) tout en gardant
 * une progression régulière jusqu’au chapitre 30.
 */
export function getEnemyHpBalanceMultiplier(chapterNumber: number): number {
  const chapter = Math.max(1, Math.min(30, Math.floor(chapterNumber)));
  return 8.0 + (chapter - 1) * 0.04;
}

export function getEnemyAtkBalanceMultiplier(chapterNumber: number): number {
  const chapter = Math.max(1, Math.min(30, Math.floor(chapterNumber)));
  return 6.4 + (chapter - 1) * 0.34;
}

/** Niveau indicatif pour l’équilibrage et les outils de test. */
export function getChapterRecommendedLevel(chapterNumber: number): number {
  const chapter = Math.max(1, Math.min(30, Math.floor(chapterNumber)));
  return Math.max(1, Math.round(chapter * 2));
}
