import type {
  ChapterDefinition,
  EnemyId,
  Realm,
  StageDefinition,
  WaveDefinition,
} from '../core/types';
import { getChapterBackground } from './chapterBackgrounds';

const MAP_POSITIONS: ReadonlyArray<{ x: number; y: number }> = [
  { x: 11, y: 27 },
  { x: 30, y: 22 },
  { x: 50, y: 29 },
  { x: 70, y: 21 },
  { x: 89, y: 28 },
  { x: 11, y: 74 },
  { x: 30, y: 68 },
  { x: 50, y: 75 },
  { x: 70, y: 67 },
  { x: 89, y: 72 },
];

const ENEMY_X = [0.64, 0.75, 0.85, 0.91, 0.58] as const;

interface ExtraChapterTheme {
  name: string;
  shortName: string;
  subtitle: string;
  realm: Realm;
  emblem: string;
}

const THEMES: readonly ExtraChapterTheme[] = [
  { name: 'Les Jardins d’Opale', shortName: 'Opale', subtitle: 'Les racines de l’aube', realm: 'light', emblem: '❋' },
  { name: 'La Citadelle de Verre', shortName: 'Cristal', subtitle: 'Miroirs de l’aurore', realm: 'rift', emblem: '◇' },
  { name: 'Les Dunes d’Ambre', shortName: 'Ambre', subtitle: 'Le souffle des anciens', realm: 'light', emblem: '◈' },
  { name: 'Le Sanctuaire des Marées', shortName: 'Marée', subtitle: 'Le chant englouti', realm: 'rift', emblem: '≈' },
  { name: 'La Forteresse d’Obsidienne', shortName: 'Obsidienne', subtitle: 'Le rempart sans lune', realm: 'dark', emblem: '⬟' },
  { name: 'Les Cimes d’Argent', shortName: 'Argent', subtitle: 'Au-dessus des nuages', realm: 'light', emblem: '△' },
  { name: 'Le Labyrinthe de Corail', shortName: 'Corail', subtitle: 'Les spirales vivantes', realm: 'rift', emblem: '⌁' },
  { name: 'La Nécropole Céleste', shortName: 'Nécropole', subtitle: 'La mémoire des astres', realm: 'dark', emblem: '♱' },
  { name: 'Les Forges du Crépuscule', shortName: 'Forge', subtitle: 'Le métal et la braise', realm: 'dark', emblem: '♨' },
  { name: 'Le Palais des Tempêtes', shortName: 'Tempête', subtitle: 'La cour du tonnerre', realm: 'rift', emblem: 'ϟ' },
  { name: 'Les Racines du Néant', shortName: 'Néant', subtitle: 'Sous le monde visible', realm: 'dark', emblem: '⌘' },
  { name: 'La Couronne de Givre', shortName: 'Givre', subtitle: 'L’hiver éternel', realm: 'light', emblem: '❄' },
  { name: 'Le Désert des Échos', shortName: 'Écho', subtitle: 'Les voix de sable', realm: 'rift', emblem: '◎' },
  { name: 'La Cathédrale d’Astral', shortName: 'Astral', subtitle: 'Les vitraux du cosmos', realm: 'light', emblem: '✧' },
  { name: 'Les Îles Inversées', shortName: 'Inversion', subtitle: 'Le ciel sous les pieds', realm: 'rift', emblem: '↯' },
  { name: 'Le Réacteur Solaire', shortName: 'Réacteur', subtitle: 'Le cœur de la fournaise', realm: 'light', emblem: '☀' },
  { name: 'Le Seuil de Minuit', shortName: 'Minuit', subtitle: 'L’heure sans étoiles', realm: 'dark', emblem: '☾' },
  { name: 'Le Jardin des Étoiles', shortName: 'Étoile', subtitle: 'La floraison céleste', realm: 'rift', emblem: '✦' },
  { name: 'Le Cœur de la Faille', shortName: 'Faille', subtitle: 'Le battement originel', realm: 'dark', emblem: '✺' },
  { name: 'Le Trône de l’Aurore', shortName: 'Aurore', subtitle: 'La dernière constellation', realm: 'light', emblem: '👑' },
  { name: 'Le Bastion des Cendres', shortName: 'Cendres', subtitle: 'La braise sous les ruines', realm: 'dark', emblem: '♨' },
  { name: 'Les Jardins de Lune', shortName: 'Lune', subtitle: 'Les pétales d’argent', realm: 'light', emblem: '☾' },
  { name: 'La Fosse aux Étoiles', shortName: 'Abysse', subtitle: 'Le puits céleste', realm: 'rift', emblem: '✺' },
  { name: 'Le Rempart d’Émeraude', shortName: 'Émeraude', subtitle: 'La muraille vivante', realm: 'light', emblem: '⬢' },
  { name: 'Les Cryptes d’Opale', shortName: 'Cryptes', subtitle: 'Les veines du passé', realm: 'dark', emblem: '◇' },
  { name: 'Le Zénith Interdit', shortName: 'Zénith', subtitle: 'La porte sans ombre', realm: 'light', emblem: '☀' },
  { name: 'L’Œil du Soleil Fendu', shortName: 'Œil', subtitle: 'Le dernier regard de l’astre', realm: 'rift', emblem: '◉' },
];

const STAGE_NAMES = [
  'Avant-postes',
  'Passerelle',
  'Sanctuaire extérieur',
  'Galerie des veilleurs',
  'Bastion d’élite',
  'Faille intérieure',
  'Dôme des échos',
  'Passage de l’oracle',
  'Citadelle intérieure',
  'Trône du gardien',
] as const;

const REALM_LABELS: Record<Realm, string> = {
  light: 'Lumière',
  dark: 'Obscurité',
  rift: 'Brèche',
};

const ACCENTS: Record<Realm, string> = {
  light: '#f5c762',
  dark: '#9b8cff',
  rift: '#67e8d2',
};

function romanize(value: number): string {
  const table: ReadonlyArray<[number, string]> = [
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let n = value;
  let out = '';
  for (const [amount, glyph] of table) {
    while (n >= amount) {
      out += glyph;
      n -= amount;
    }
  }
  return out;
}

function enemyPool(realm: Realm, stageIndex: number): EnemyId[] {
  if (realm === 'light') {
    return stageIndex >= 5 ? ['sentinel', 'halberdier', 'shade'] : ['sentinel', 'halberdier'];
  }
  if (realm === 'dark') {
    return stageIndex >= 5 ? ['shade', 'reaper', 'halberdier'] : ['shade', 'reaper'];
  }
  return stageIndex >= 5 ? ['halberdier', 'shade', 'reaper'] : ['halberdier', 'shade'];
}

function bossFor(realm: Realm): EnemyId {
  return realm === 'light' ? 'boss_alabaster' : 'boss_noctis';
}

function makeWave(
  realm: Realm,
  chapterNumber: number,
  stageIndex: number,
): WaveDefinition {
  const tier = chapterNumber - 3;
  const mult = 1.78 + (tier - 1) * 0.43 + stageIndex * 0.055;
  const atkMult = 1.35 + (tier - 1) * 0.22 + stageIndex * 0.035;
  const isBoss = stageIndex === 9;
  const pool = enemyPool(realm, stageIndex);
  const enemyCount = isBoss ? 3 : Math.min(5, 2 + (stageIndex >= 2 ? 1 : 0) + (stageIndex >= 5 ? 1 : 0) + (stageIndex >= 7 ? 1 : 0));
  const enemies: WaveDefinition['enemies'] = [];

  if (isBoss) {
    enemies.push({
      id: bossFor(realm),
      x: 0.78,
      y: 0.8,
      hpMult: +(mult * 1.25).toFixed(2),
      atkMult: +(atkMult * 1.08).toFixed(2),
    });
  }

  for (let i = 0; i < enemyCount; i += 1) {
    enemies.push({
      id: pool[(i + stageIndex) % pool.length],
      x: ENEMY_X[i % ENEMY_X.length],
      y: 0.77 + (i % 3) * 0.025,
      hpMult: +(mult * (0.88 + (i % 3) * 0.08)).toFixed(2),
      atkMult: +(atkMult * (0.9 + (i % 2) * 0.06)).toFixed(2),
    });
  }

  return { isBoss: isBoss || undefined, enemies };
}

function buildStages(theme: ExtraChapterTheme, chapterNumber: number): StageDefinition[] {
  const tier = chapterNumber - 3;
  return STAGE_NAMES.map((stageName, stageIndex) => {
    const isBoss = stageIndex === 9;
    const isElite = stageIndex === 4 || stageIndex === 8;
    const recommendedPower =
      Math.round((15500 + (tier - 1) * 5200 + stageIndex * 620) / 100) * 100;
    return {
      id: `${chapterNumber}-${stageIndex + 1}`,
      number: stageIndex + 1,
      code: `${romanize(chapterNumber)} · ${stageIndex + 1}`,
      name: `${theme.shortName} · ${stageName}`,
      summary: isBoss
        ? `Le gardien de ${theme.name} déploie toute sa puissance. Prépare les Ultimes et la formation.`
        : isElite
          ? `Une escouade d’élite garde ${stageName.toLowerCase()} de ${theme.name}.`
          : `Les défenseurs de ${theme.name} convergent vers ${stageName.toLowerCase()}.`,
      isBoss,
      isElite: isElite || undefined,
      recommendedPower,
      rewardGold: Math.round(90 + tier * 30 + stageIndex * 20 + (isBoss ? 180 : isElite ? 70 : 0)),
      firstClearBonus: Math.round(130 + tier * 42 + stageIndex * 24),
      rewardShards: 4 + Math.floor(tier / 2) + (isBoss ? 10 : isElite ? 5 : 0),
      firstClearShards: 8 + Math.floor(tier / 2) + (isBoss ? 16 : isElite ? 8 : 0),
      mapPos: MAP_POSITIONS[stageIndex],
      waves: [makeWave(theme.realm, chapterNumber, stageIndex)],
    };
  });
}

function buildExtraChapters(): ChapterDefinition[] {
  return THEMES.map((theme, index) => {
    const chapterNumber = index + 4;
    return {
      id: `ch${chapterNumber}-extra`,
      number: chapterNumber,
      roman: romanize(chapterNumber),
      name: theme.name,
      subtitle: theme.subtitle,
      realm: theme.realm,
      realmLabel: REALM_LABELS[theme.realm],
      accent: ACCENTS[theme.realm],
      arenaImage: getChapterBackground(chapterNumber),
      requiresStageId: `${chapterNumber - 1}-10`,
      description: `${theme.subtitle}. Dix nouvelles étapes mènent au gardien de ${theme.name}, avec des ennemis renforcés et un boss de chapitre.`,
      stages: buildStages(theme, chapterNumber),
    };
  });
}

export const EXTRA_CHAPTERS: readonly ChapterDefinition[] = buildExtraChapters();