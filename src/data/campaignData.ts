import type { ChapterDefinition, StageDefinition } from '../core/types';
import { HERO_MAP } from './heroesData';
import { ENEMY_MAP } from './enemiesData';
import { EXTRA_CHAPTERS } from './campaignExtraChapters';
import { getChapterBackground } from './chapterBackgrounds';

/**
 * Multi-wave stages unlock later in the campaign (around Chapter 40+).
 * Until then, every chapter has 10 stages and each stage is strictly 1 wave.
 */
export const STAGES_PER_CHAPTER = 10;
export const MULTI_WAVE_UNLOCK_CHAPTER = 40;

/** Clean 2-tier celestial constellation node layout for 10 spacious stages */
const CONSTELLATION_10: ReadonlyArray<{ x: number; y: number }> = [
  // Row 1 (Stages 1 → 5 Élite)
  { x: 11, y: 27 },
  { x: 30, y: 22 },
  { x: 50, y: 29 },
  { x: 70, y: 21 },
  { x: 89, y: 28 },
  // Row 2 (Stages 6 → 10 Boss)
  { x: 11, y: 74 },
  { x: 30, y: 68 },
  { x: 50, y: 75 },
  { x: 70, y: 67 },
  { x: 89, y: 72 },
];

export const CHAPTERS: readonly ChapterDefinition[] = [
  {
    id: 'ch1-solar',
    number: 1,
    roman: 'I',
    name: 'Les Marches Solaires',
    subtitle: 'Bastion de la Lumière',
    realm: 'light',
    realmLabel: 'Lumière',
    accent: '#f5c762',
    arenaImage: getChapterBackground(1),
    description:
      'Les terrasses de marbre et d’or surplombant les cascades ont sombré dans le silence. Dix étapes séparent le parvis du grand pont gardé par le Colosse d’Albâtre.',
    stages: [
      {
        id: '1-1',
        number: 1,
        code: 'I · 1',
        name: 'Parvis des Cascades',
        summary: 'Une sentinelle solitaire et son éclaireur bloquent l’entrée des arches dorées.',
        isBoss: false,
        recommendedPower: 2200,
        rewardGold: 45,
        firstClearBonus: 65,
        rewardShards: 2,
        firstClearShards: 4,
        firstClearGearId: 'w_emerald_sword',
        mapPos: CONSTELLATION_10[0],
        waves: [
          {
            enemies: [
              { id: 'sentinel', x: 0.72, y: 0.79, hpMult: 0.85, atkMult: 0.8 },
              { id: 'sentinel', x: 0.85, y: 0.83, hpMult: 0.78, atkMult: 0.78 },
            ],
          },
        ],
      },
      {
        id: '1-2',
        number: 2,
        code: 'I · 2',
        name: 'Ponton d’Albâtre',
        summary: 'Deux sentinelles coordonnent leur avance sous la brume des chutes.',
        isBoss: false,
        recommendedPower: 2500,
        rewardGold: 52,
        firstClearBonus: 72,
        rewardShards: 2,
        firstClearShards: 5,
        firstClearGearId: 'h_emerald_hood',
        mapPos: CONSTELLATION_10[1],
        waves: [
          {
            enemies: [
              { id: 'sentinel', x: 0.69, y: 0.77, hpMult: 0.98, atkMult: 0.88 },
              { id: 'sentinel', x: 0.83, y: 0.825, hpMult: 0.98, atkMult: 0.88 },
            ],
          },
        ],
      },
      {
        id: '1-3',
        number: 3,
        code: 'I · 3',
        name: 'Escalier des Fontaines',
        summary: 'Un premier automate fissuré surgit parmi la garde royale.',
        isBoss: false,
        recommendedPower: 2750,
        rewardGold: 60,
        firstClearBonus: 82,
        rewardShards: 3,
        firstClearShards: 5,
        firstClearGearId: 'w_solar_rare',
        mapPos: CONSTELLATION_10[2],
        waves: [
          {
            enemies: [
              { id: 'halberdier', x: 0.69, y: 0.81, hpMult: 0.92, atkMult: 0.88 },
              { id: 'sentinel', x: 0.84, y: 0.77, hpMult: 0.95, atkMult: 0.88 },
            ],
          },
        ],
      },
      {
        id: '1-4',
        number: 4,
        code: 'I · 4',
        name: 'Cour des Colonnes',
        summary: 'Trois gardiens verrouillent le passage vers l’arche du méridien.',
        isBoss: false,
        recommendedPower: 3000,
        rewardGold: 68,
        firstClearBonus: 92,
        rewardShards: 3,
        firstClearShards: 6,
        firstClearGearId: 'a_saphir_plate',
        mapPos: CONSTELLATION_10[3],
        waves: [
          {
            enemies: [
              { id: 'sentinel', x: 0.64, y: 0.77, hpMult: 0.88, atkMult: 0.86 },
              { id: 'halberdier', x: 0.77, y: 0.825, hpMult: 0.94, atkMult: 0.9 },
              { id: 'sentinel', x: 0.89, y: 0.775, hpMult: 0.85, atkMult: 0.84 },
            ],
          },
        ],
      },
      {
        id: '1-5',
        number: 5,
        code: 'I · 5',
        name: 'Arche du Méridien',
        summary: 'Escouade d’élite solaire. Utilise la Faille Astrale de Vélian [2] pour balayer la ligne.',
        isElite: true,
        isBoss: false,
        recommendedPower: 3300,
        rewardGold: 95,
        firstClearBonus: 145,
        rewardShards: 6,
        firstClearShards: 14,
        firstClearGearId: 'a_solar_epic',
        mapPos: CONSTELLATION_10[4],
        waves: [
          {
            enemies: [
              { id: 'halberdier', x: 0.65, y: 0.775, hpMult: 1.08, atkMult: 0.98 },
              { id: 'halberdier', x: 0.78, y: 0.83, hpMult: 1.15, atkMult: 1.02 },
              { id: 'sentinel', x: 0.89, y: 0.77, hpMult: 1.0, atkMult: 0.95 },
            ],
          },
        ],
      },
      {
        id: '1-6',
        number: 6,
        code: 'I · 6',
        name: 'Galerie des Astrolabes',
        summary: 'Les cadrans de bronze s’emballent autour d’une patrouille d’automates.',
        isBoss: false,
        recommendedPower: 3550,
        rewardGold: 85,
        firstClearBonus: 112,
        rewardShards: 3,
        firstClearShards: 6,
        firstClearGearId: 'r_rift_rare',
        mapPos: CONSTELLATION_10[5],
        waves: [
          {
            enemies: [
              { id: 'halberdier', x: 0.66, y: 0.815, hpMult: 1.18, atkMult: 1.04 },
              { id: 'sentinel', x: 0.78, y: 0.768, hpMult: 1.15, atkMult: 1.02 },
              { id: 'halberdier', x: 0.89, y: 0.82, hpMult: 1.12, atkMult: 1.02 },
            ],
          },
        ],
      },
      {
        id: '1-7',
        number: 7,
        code: 'I · 7',
        name: 'Balcon des Nuages',
        summary: 'Une phalange lourde protège la balustrade supérieure.',
        isBoss: false,
        recommendedPower: 3800,
        rewardGold: 94,
        firstClearBonus: 124,
        rewardShards: 4,
        firstClearShards: 7,
        firstClearGearId: 'h_solar_rare',
        mapPos: CONSTELLATION_10[6],
        waves: [
          {
            enemies: [
              { id: 'halberdier', x: 0.65, y: 0.772, hpMult: 1.24, atkMult: 1.08 },
              { id: 'halberdier', x: 0.77, y: 0.825, hpMult: 1.28, atkMult: 1.1 },
              { id: 'halberdier', x: 0.89, y: 0.775, hpMult: 1.2, atkMult: 1.06 },
            ],
          },
        ],
      },
      {
        id: '1-8',
        number: 8,
        code: 'I · 8',
        name: 'Nef des Cadrans',
        summary: 'Quatre automates convergent dès que ton escouade franchit le seuil.',
        isBoss: false,
        recommendedPower: 4050,
        rewardGold: 105,
        firstClearBonus: 138,
        rewardShards: 4,
        firstClearShards: 7,
        firstClearGearId: 'w_saphir_blade',
        mapPos: CONSTELLATION_10[7],
        waves: [
          {
            enemies: [
              { id: 'sentinel', x: 0.62, y: 0.77, hpMult: 1.18, atkMult: 1.05 },
              { id: 'halberdier', x: 0.71, y: 0.828, hpMult: 1.28, atkMult: 1.12 },
              { id: 'sentinel', x: 0.81, y: 0.768, hpMult: 1.18, atkMult: 1.05 },
              { id: 'halberdier', x: 0.9, y: 0.82, hpMult: 1.22, atkMult: 1.1 },
            ],
          },
        ],
      },
      {
        id: '1-9',
        number: 9,
        code: 'I · 9',
        name: 'Avant-Poste du Zénith',
        summary: 'La dernière garde avant le Colosse. Prépare l’Égide de Séra [1].',
        isBoss: false,
        recommendedPower: 4300,
        rewardGold: 118,
        firstClearBonus: 155,
        rewardShards: 5,
        firstClearShards: 8,
        firstClearGearId: 'w_zenith_epic',
        mapPos: CONSTELLATION_10[8],
        waves: [
          {
            enemies: [
              { id: 'halberdier', x: 0.64, y: 0.775, hpMult: 1.42, atkMult: 1.18 },
              { id: 'halberdier', x: 0.77, y: 0.83, hpMult: 1.5, atkMult: 1.22 },
              { id: 'halberdier', x: 0.89, y: 0.772, hpMult: 1.38, atkMult: 1.16 },
            ],
          },
        ],
      },
      {
        id: '1-10',
        number: 10,
        code: 'I · 10',
        name: 'Seuil du Grand Pont',
        summary: 'Le Colosse d’Albâtre veille devant le gouffre. Coupe son Marteau du Zénith avec Séra [1] pour ouvrir le Chapitre II.',
        isBoss: true,
        recommendedPower: 4600,
        rewardGold: 180,
        firstClearBonus: 280,
        rewardShards: 10,
        firstClearShards: 24,
        firstClearGearId: 'w_colossus_leg',
        mapPos: CONSTELLATION_10[9],
        introDialogue: [
          {
            speakerName: ENEMY_MAP.boss_alabaster.name,
            speakerRole: ENEMY_MAP.boss_alabaster.title,
            portrait: ENEMY_MAP.boss_alabaster.image,
            objectPosition: ENEMY_MAP.boss_alabaster.objectPosition,
            accent: '#ffae38',
            text: 'L’astre saigne… Nul mortel ne franchira l’arche dorée tant que la flamme du Zénith brûle en moi.',
          },
          {
            speakerName: HERO_MAP.sera.name,
            speakerRole: HERO_MAP.sera.title,
            portrait: HERO_MAP.sera.image,
            objectPosition: HERO_MAP.sera.objectPosition,
            accent: HERO_MAP.sera.accent,
            text: 'Garde mon Ultime prêt ! Dès qu’il charge son marteau, mon Égide du Zénith brisera son assaut.',
          },
        ],
        waves: [
          {
            isBoss: true,
            enemies: [{ id: 'boss_alabaster', x: 0.77, y: 0.825 }],
          },
        ],
      },
    ],
  },
  {
    id: 'ch2-eclipse',
    number: 2,
    roman: 'II',
    name: 'La Nef d’Éclipse',
    subtitle: 'Cathédrale de Minuit',
    realm: 'dark',
    realmLabel: 'Obscurité',
    accent: '#9c8cff',
    arenaImage: getChapterBackground(2),
    requiresStageId: '1-10',
    description:
      'De l’autre côté du gouffre brillent les flèches d’améthyste et les cristaux saphir. Dix étapes à travers la cathédrale jusqu’au chœur de l’Archonte Noctis.',
    stages: [
      {
        id: '2-1',
        number: 1,
        code: 'II · 1',
        name: 'Terrasse des Lanternes',
        summary: 'Des faucheurs crépusculaires t’attendent sous les flammes cyan.',
        isBoss: false,
        recommendedPower: 4850,
        rewardGold: 115,
        firstClearBonus: 145,
        rewardShards: 5,
        firstClearShards: 9,
        firstClearGearId: 'h_eclipse_epic',
        mapPos: CONSTELLATION_10[0],
        waves: [
          {
            enemies: [
              { id: 'shade', x: 0.7, y: 0.772, hpMult: 0.92, atkMult: 0.9 },
              { id: 'shade', x: 0.84, y: 0.825, hpMult: 0.92, atkMult: 0.9 },
            ],
          },
        ],
      },
      {
        id: '2-2',
        number: 2,
        code: 'II · 2',
        name: 'Parvis de Minuit',
        summary: 'Un spectre d’améthyste mène l’assaut au corps à corps.',
        isBoss: false,
        recommendedPower: 5150,
        rewardGold: 126,
        firstClearBonus: 158,
        rewardShards: 5,
        firstClearShards: 9,
        firstClearGearId: 'r_void_orb',
        mapPos: CONSTELLATION_10[1],
        waves: [
          {
            enemies: [
              { id: 'reaper', x: 0.68, y: 0.82, hpMult: 0.94, atkMult: 0.92 },
              { id: 'shade', x: 0.83, y: 0.77, hpMult: 0.96, atkMult: 0.92 },
            ],
          },
        ],
      },
      {
        id: '2-3',
        number: 3,
        code: 'II · 3',
        name: 'Crypte des Vitraux',
        summary: 'La lueur bleue des verrières renforce les ombres.',
        isBoss: false,
        recommendedPower: 5450,
        rewardGold: 138,
        firstClearBonus: 172,
        rewardShards: 6,
        firstClearShards: 10,
        firstClearGearId: 'a_eclipse_epic',
        mapPos: CONSTELLATION_10[2],
        waves: [
          {
            enemies: [
              { id: 'shade', x: 0.65, y: 0.77, hpMult: 0.95, atkMult: 0.94 },
              { id: 'reaper', x: 0.77, y: 0.828, hpMult: 0.98, atkMult: 0.96 },
              { id: 'shade', x: 0.89, y: 0.775, hpMult: 0.92, atkMult: 0.92 },
            ],
          },
        ],
      },
      {
        id: '2-4',
        number: 4,
        code: 'II · 4',
        name: 'Allée des Cristaux',
        summary: 'Salves de projectiles d’éclipse à distance — surveille les PV avec Élya [3].',
        isBoss: false,
        recommendedPower: 5750,
        rewardGold: 150,
        firstClearBonus: 185,
        rewardShards: 6,
        firstClearShards: 10,
        firstClearGearId: 'w_rift_grimoire',
        mapPos: CONSTELLATION_10[3],
        waves: [
          {
            enemies: [
              { id: 'shade', x: 0.65, y: 0.772, hpMult: 1.05, atkMult: 1.0 },
              { id: 'shade', x: 0.77, y: 0.826, hpMult: 1.08, atkMult: 1.02 },
              { id: 'shade', x: 0.89, y: 0.774, hpMult: 1.05, atkMult: 1.0 },
            ],
          },
        ],
      },
      {
        id: '2-5',
        number: 5,
        code: 'II · 5',
        name: 'Cloître d’Améthyste',
        summary: 'Cercle d’élite de la Nef. Enchaîne bouclier et coupe astrale.',
        isElite: true,
        isBoss: false,
        recommendedPower: 6100,
        rewardGold: 188,
        firstClearBonus: 260,
        rewardShards: 10,
        firstClearShards: 22,
        firstClearGearId: 'r_colossus_epic',
        mapPos: CONSTELLATION_10[4],
        waves: [
          {
            enemies: [
              { id: 'reaper', x: 0.65, y: 0.775, hpMult: 1.1, atkMult: 1.04 },
              { id: 'reaper', x: 0.78, y: 0.83, hpMult: 1.18, atkMult: 1.08 },
              { id: 'shade', x: 0.89, y: 0.77, hpMult: 1.08, atkMult: 1.04 },
            ],
          },
        ],
      },
      {
        id: '2-6',
        number: 6,
        code: 'II · 6',
        name: 'Passerelle Saphir',
        summary: 'Trois spectres rapides fendent la brume violette.',
        isBoss: false,
        recommendedPower: 6450,
        rewardGold: 174,
        firstClearBonus: 215,
        rewardShards: 7,
        firstClearShards: 11,
        firstClearGearId: 'h_sun_crown',
        mapPos: CONSTELLATION_10[5],
        waves: [
          {
            enemies: [
              { id: 'reaper', x: 0.65, y: 0.77, hpMult: 1.18, atkMult: 1.08 },
              { id: 'reaper', x: 0.77, y: 0.825, hpMult: 1.22, atkMult: 1.1 },
              { id: 'reaper', x: 0.89, y: 0.775, hpMult: 1.15, atkMult: 1.06 },
            ],
          },
        ],
      },
      {
        id: '2-7',
        number: 7,
        code: 'II · 7',
        name: 'Tour du Croissant',
        summary: 'Embuscade mixte sous les îles de cristal flottantes.',
        isBoss: false,
        recommendedPower: 6800,
        rewardGold: 188,
        firstClearBonus: 235,
        rewardShards: 7,
        firstClearShards: 12,
        firstClearGearId: 'a_rift_epic',
        mapPos: CONSTELLATION_10[6],
        waves: [
          {
            enemies: [
              { id: 'reaper', x: 0.62, y: 0.822, hpMult: 1.16, atkMult: 1.08 },
              { id: 'shade', x: 0.71, y: 0.768, hpMult: 1.12, atkMult: 1.06 },
              { id: 'reaper', x: 0.81, y: 0.828, hpMult: 1.18, atkMult: 1.1 },
              { id: 'shade', x: 0.9, y: 0.772, hpMult: 1.12, atkMult: 1.06 },
            ],
          },
        ],
      },
      {
        id: '2-8',
        number: 8,
        code: 'II · 8',
        name: 'Transept des Ombres',
        summary: 'Les faux spectrales frappent de plus en plus fort.',
        isBoss: false,
        recommendedPower: 7150,
        rewardGold: 204,
        firstClearBonus: 255,
        rewardShards: 8,
        firstClearShards: 12,
        firstClearGearId: 'a_noctis_leg',
        mapPos: CONSTELLATION_10[7],
        waves: [
          {
            enemies: [
              { id: 'reaper', x: 0.64, y: 0.775, hpMult: 1.34, atkMult: 1.16 },
              { id: 'reaper', x: 0.77, y: 0.83, hpMult: 1.38, atkMult: 1.2 },
              { id: 'reaper', x: 0.89, y: 0.772, hpMult: 1.32, atkMult: 1.16 },
            ],
          },
        ],
      },
      {
        id: '2-9',
        number: 9,
        code: 'II · 9',
        name: 'Porte de l’Éclipse',
        summary: 'La garde personnelle de Noctis défend l’entrée du chœur.',
        isBoss: false,
        recommendedPower: 7500,
        rewardGold: 224,
        firstClearBonus: 280,
        rewardShards: 9,
        firstClearShards: 14,
        firstClearGearId: 'h_noctis_leg',
        mapPos: CONSTELLATION_10[8],
        waves: [
          {
            enemies: [
              { id: 'reaper', x: 0.62, y: 0.822, hpMult: 1.35, atkMult: 1.2 },
              { id: 'reaper', x: 0.71, y: 0.768, hpMult: 1.38, atkMult: 1.22 },
              { id: 'reaper', x: 0.81, y: 0.828, hpMult: 1.35, atkMult: 1.2 },
              { id: 'shade', x: 0.9, y: 0.772, hpMult: 1.32, atkMult: 1.18 },
            ],
          },
        ],
      },
      {
        id: '2-10',
        number: 10,
        code: 'II · 10',
        name: 'Chœur de l’Archonte',
        summary: 'L’Archonte Noctis lève sa lame stellaire. Enchaîne les Ultimes pour triompher.',
        isBoss: true,
        recommendedPower: 7950,
        rewardGold: 320,
        firstClearBonus: 480,
        rewardShards: 16,
        firstClearShards: 36,
        firstClearGearId: 'w_mythic_splitsun',
        mapPos: CONSTELLATION_10[9],
        introDialogue: [
          {
            speakerName: ENEMY_MAP.boss_noctis.name,
            speakerRole: ENEMY_MAP.boss_noctis.title,
            portrait: ENEMY_MAP.boss_noctis.image,
            objectPosition: ENEMY_MAP.boss_noctis.objectPosition,
            accent: '#b685ff',
            text: 'Tu reviens donc, Vélian… escorté par la lumière qui nous a brisés. Voyons si vos lames tiennent face à l’éclipse.',
          },
          {
            speakerName: HERO_MAP.velian.name,
            speakerRole: HERO_MAP.velian.title,
            portrait: HERO_MAP.velian.image,
            objectPosition: HERO_MAP.velian.objectPosition,
            accent: HERO_MAP.velian.accent,
            text: 'Cette cité n’appartient ni au jour ni à la nuit. Élya, prépare ton aura — on brise sa garde ensemble !',
          },
        ],
        waves: [
          {
            isBoss: true,
            enemies: [{ id: 'boss_noctis', x: 0.77, y: 0.825 }],
          },
        ],
      },
    ],
  },
  {
    id: 'ch3-rift',
    number: 3,
    roman: 'III',
    name: 'Le Cœur de la Brèche',
    subtitle: 'Soleil Fendu',
    realm: 'rift',
    realmLabel: 'Brèche',
    accent: '#7fe6ff',
    arenaImage: getChapterBackground(3),
    requiresStageId: '2-10',
    description:
      'Au croisement exact du jour et de la nuit, les deux armées s’unissent sous les anneaux armillaires. Dix épreuves mènent au trône où veillent ensemble le Colosse d’Albâtre et l’Archonte Noctis.',
    stages: [
      {
        id: '3-1',
        number: 1,
        code: 'III · 1',
        name: 'Arche du Méridien',
        summary: 'Une sentinelle solaire et deux ombres patrouillent de concert sur le pont fendu.',
        isBoss: false,
        recommendedPower: 8600,
        rewardGold: 270,
        firstClearBonus: 340,
        rewardShards: 11,
        firstClearShards: 16,
        firstClearGearId: 'w_colossus_leg',
        mapPos: CONSTELLATION_10[0],
        waves: [
          {
            enemies: [
              { id: 'sentinel', x: 0.65, y: 0.81, hpMult: 1.85, atkMult: 1.5 },
              { id: 'shade', x: 0.77, y: 0.768, hpMult: 1.55, atkMult: 1.38 },
              { id: 'shade', x: 0.88, y: 0.83, hpMult: 1.55, atkMult: 1.38 },
            ],
          },
        ],
      },
      {
        id: '3-2',
        number: 2,
        code: 'III · 2',
        name: 'Passerelle des Reflets',
        summary: 'Hallebardiers dorés et faucheurs d’éclipse synchronisent leurs assauts.',
        isBoss: false,
        recommendedPower: 9200,
        rewardGold: 295,
        firstClearBonus: 370,
        rewardShards: 12,
        firstClearShards: 18,
        firstClearGearId: 'a_alabaster_leg',
        mapPos: CONSTELLATION_10[1],
        waves: [
          {
            enemies: [
              { id: 'halberdier', x: 0.64, y: 0.82, hpMult: 1.75, atkMult: 1.48 },
              { id: 'reaper', x: 0.76, y: 0.77, hpMult: 1.52, atkMult: 1.34 },
              { id: 'sentinel', x: 0.88, y: 0.828, hpMult: 1.9, atkMult: 1.52 },
            ],
          },
        ],
      },
      {
        id: '3-3',
        number: 3,
        code: 'III · 3',
        name: 'Jardin des Éclats',
        summary: 'Des éclats d’astrolabe renforcent quatre gardiens issus des deux royaumes.',
        isBoss: false,
        recommendedPower: 9850,
        rewardGold: 325,
        firstClearBonus: 400,
        rewardShards: 13,
        firstClearShards: 20,
        firstClearGearId: 'r_colossus_seal_leg',
        mapPos: CONSTELLATION_10[2],
        waves: [
          {
            enemies: [
              { id: 'sentinel', x: 0.61, y: 0.822, hpMult: 1.95, atkMult: 1.55 },
              { id: 'halberdier', x: 0.71, y: 0.768, hpMult: 1.82, atkMult: 1.52 },
              { id: 'shade', x: 0.81, y: 0.828, hpMult: 1.62, atkMult: 1.42 },
              { id: 'reaper', x: 0.9, y: 0.775, hpMult: 1.58, atkMult: 1.38 },
            ],
          },
        ],
      },
      {
        id: '3-4',
        number: 4,
        code: 'III · 4',
        name: 'Belvédère du Crépuscule',
        summary: 'Double ligne de faucheurs protégée par deux lances d’or.',
        isBoss: false,
        recommendedPower: 10500,
        rewardGold: 355,
        firstClearBonus: 440,
        rewardShards: 14,
        firstClearShards: 22,
        firstClearGearId: 'a_noctis_leg',
        mapPos: CONSTELLATION_10[3],
        waves: [
          {
            enemies: [
              { id: 'halberdier', x: 0.62, y: 0.82, hpMult: 1.92, atkMult: 1.58 },
              { id: 'halberdier', x: 0.71, y: 0.765, hpMult: 1.92, atkMult: 1.58 },
              { id: 'reaper', x: 0.81, y: 0.83, hpMult: 1.66, atkMult: 1.44 },
              { id: 'reaper', x: 0.9, y: 0.772, hpMult: 1.66, atkMult: 1.44 },
            ],
          },
        ],
      },
      {
        id: '3-5',
        number: 5,
        code: 'III · 5',
        name: 'Élite · Écho d’Albâtre',
        summary: 'Un simulacre astral du Colosse d’Albâtre garde la moitié du pont fendu.',
        isElite: true,
        isBoss: true,
        recommendedPower: 11300,
        rewardGold: 420,
        firstClearBonus: 560,
        rewardShards: 17,
        firstClearShards: 28,
        firstClearGearId: 'h_mythic_splitsun',
        mapPos: CONSTELLATION_10[4],
        waves: [
          {
            isBoss: true,
            enemies: [
              { id: 'boss_alabaster', x: 0.74, y: 0.822, hpMult: 1.95, atkMult: 1.65 },
              { id: 'reaper', x: 0.89, y: 0.775, hpMult: 1.45, atkMult: 1.32 },
            ],
          },
        ],
      },
      {
        id: '3-6',
        number: 6,
        code: 'III · 6',
        name: 'Anneaux de Bronze',
        summary: 'La gravité vacille tandis que la phalange hybride resserre ses rangs.',
        isBoss: false,
        recommendedPower: 12000,
        rewardGold: 440,
        firstClearBonus: 580,
        rewardShards: 18,
        firstClearShards: 26,
        firstClearGearId: 'w_noctis_leg',
        mapPos: CONSTELLATION_10[5],
        waves: [
          {
            enemies: [
              { id: 'halberdier', x: 0.62, y: 0.825, hpMult: 2.15, atkMult: 1.72 },
              { id: 'reaper', x: 0.72, y: 0.768, hpMult: 1.85, atkMult: 1.56 },
              { id: 'reaper', x: 0.82, y: 0.828, hpMult: 1.85, atkMult: 1.56 },
              { id: 'shade', x: 0.9, y: 0.772, hpMult: 1.82, atkMult: 1.54 },
            ],
          },
        ],
      },
      {
        id: '3-7',
        number: 7,
        code: 'III · 7',
        name: 'Prisme du Zénith',
        summary: 'Des champions lumineux canalysent la faille pour frapper plus fort.',
        isBoss: false,
        recommendedPower: 12750,
        rewardGold: 475,
        firstClearBonus: 620,
        rewardShards: 19,
        firstClearShards: 28,
        firstClearGearId: 'r_astral_compass_leg',
        mapPos: CONSTELLATION_10[6],
        waves: [
          {
            enemies: [
              { id: 'sentinel', x: 0.61, y: 0.818, hpMult: 2.35, atkMult: 1.82 },
              { id: 'halberdier', x: 0.71, y: 0.768, hpMult: 2.28, atkMult: 1.8 },
              { id: 'halberdier', x: 0.81, y: 0.828, hpMult: 2.28, atkMult: 1.8 },
              { id: 'reaper', x: 0.9, y: 0.775, hpMult: 1.98, atkMult: 1.64 },
            ],
          },
        ],
      },
      {
        id: '3-8',
        number: 8,
        code: 'III · 8',
        name: 'Vortex Armillaire',
        summary: 'Trois faucheurs d’élite et un hallebardier scellent l’accès au sanctuaire.',
        isBoss: false,
        recommendedPower: 13500,
        rewardGold: 515,
        firstClearBonus: 670,
        rewardShards: 20,
        firstClearShards: 32,
        firstClearGearId: 'h_alabaster_leg',
        mapPos: CONSTELLATION_10[7],
        waves: [
          {
            enemies: [
              { id: 'halberdier', x: 0.62, y: 0.822, hpMult: 2.42, atkMult: 1.88 },
              { id: 'reaper', x: 0.71, y: 0.768, hpMult: 2.12, atkMult: 1.72 },
              { id: 'reaper', x: 0.81, y: 0.828, hpMult: 2.12, atkMult: 1.72 },
              { id: 'reaper', x: 0.9, y: 0.774, hpMult: 2.12, atkMult: 1.72 },
            ],
          },
        ],
      },
      {
        id: '3-9',
        number: 9,
        code: 'III · 9',
        name: 'Parvis du Soleil Fendu',
        summary: 'L’ombre de l’Archonte Noctis teste votre maîtrise de la Résonance.',
        isElite: true,
        isBoss: true,
        recommendedPower: 14350,
        rewardGold: 560,
        firstClearBonus: 740,
        rewardShards: 22,
        firstClearShards: 36,
        firstClearGearId: 'a_mythic_splitsun',
        mapPos: CONSTELLATION_10[8],
        waves: [
          {
            isBoss: true,
            enemies: [
              { id: 'boss_noctis', x: 0.75, y: 0.822, hpMult: 1.48, atkMult: 1.32 },
              { id: 'halberdier', x: 0.62, y: 0.8, hpMult: 2.05, atkMult: 1.65 },
            ],
          },
        ],
      },
      {
        id: '3-10',
        number: 10,
        code: 'III · 10',
        name: 'Trône du Soleil Fendu',
        summary: 'Le Colosse d’Albâtre et l’Archonte Noctis combattent côte à côte. Déclenchez le Cataclysme !',
        isBoss: true,
        recommendedPower: 15400,
        rewardGold: 720,
        firstClearBonus: 1200,
        rewardShards: 32,
        firstClearShards: 68,
        firstClearGearId: 'r_mythic_splitsun',
        mapPos: CONSTELLATION_10[9],
        introDialogue: [
          {
            speakerName: HERO_MAP.elya.name,
            speakerRole: HERO_MAP.elya.title,
            portrait: HERO_MAP.elya.image,
            objectPosition: HERO_MAP.elya.objectPosition,
            accent: HERO_MAP.elya.accent,
            text: 'Les deux astres résonnent enfin au même battement ! Séra, Vélian — unissez vos Ultimes en chaîne pour libérer le Cataclysme du Soleil Fendu !',
          },
          {
            speakerName: ENEMY_MAP.boss_noctis.name,
            speakerRole: 'Écho de la Brèche',
            portrait: ENEMY_MAP.boss_noctis.image,
            objectPosition: ENEMY_MAP.boss_noctis.objectPosition,
            accent: '#b685ff',
            text: 'Lumière et Obscurité réunies… Prouvez que vous méritez de porter la couronne du Soleil Fendu !',
          },
        ],
        waves: [
          {
            isBoss: true,
            enemies: [
              { id: 'boss_alabaster', x: 0.68, y: 0.828, hpMult: 1.75, atkMult: 1.48 },
              { id: 'boss_noctis', x: 0.84, y: 0.785, hpMult: 1.42, atkMult: 1.28 },
            ],
          },
        ],
      },
    ],
  },
  ...EXTRA_CHAPTERS,
] as const;

export function findStageById(
  stageId: string,
): { chapter: ChapterDefinition; stage: StageDefinition } | null {
  for (const chapter of CHAPTERS) {
    const stage = chapter.stages.find((s) => s.id === stageId);
    if (stage) return { chapter, stage };
  }
  return null;
}

export function findChapterAndStage(chapterId: string, stageId: string) {
  const chapter = CHAPTERS.find((c) => c.id === chapterId) ?? CHAPTERS[0];
  const stage = chapter.stages.find((s) => s.id === stageId) ?? chapter.stages[0];
  return { chapter, stage };
}

/** True if the chapter is playable and its prerequisite chapter boss is cleared. */
export function isChapterUnlocked(
  chapterId: string,
  clearedStages: readonly string[],
): boolean {
  const ch = CHAPTERS.find((c) => c.id === chapterId);
  if (!ch || ch.locked) return false;
  if (!ch.requiresStageId) return true;
  return clearedStages.includes(ch.requiresStageId);
}

/** True if the chapter is unlocked AND either it's stage 1 or the previous stage is cleared. */
export function isStageUnlocked(
  chapterId: string,
  stageId: string,
  clearedStages: readonly string[],
): boolean {
  if (!isChapterUnlocked(chapterId, clearedStages)) return false;
  const ch = CHAPTERS.find((c) => c.id === chapterId);
  if (!ch) return false;
  const idx = ch.stages.findIndex((s) => s.id === stageId);
  if (idx < 0) return false;
  if (idx === 0) return true;
  return clearedStages.includes(ch.stages[idx - 1].id);
}

export function getChapterUnlockHint(chapterId: string): string {
  const ch = CHAPTERS.find((c) => c.id === chapterId);
  if (!ch) return 'Chapitre verrouillé.';
  if (ch.locked) return 'Chapitre en préparation — bientôt disponible.';
  if (ch.requiresStageId) {
    const req = findStageById(ch.requiresStageId);
    if (req) {
      return `Terminez le Chapitre ${req.chapter.roman} (${req.stage.code} · ${req.stage.name}) pour débloquer.`;
    }
  }
  return 'Chapitre verrouillé.';
}

export function getStageUnlockHint(chapterId: string, stageId: string): string {
  const ch = CHAPTERS.find((c) => c.id === chapterId);
  if (!ch) return 'Étape verrouillée';
  if (ch.locked) return 'À venir';
  const idx = ch.stages.findIndex((s) => s.id === stageId);
  if (idx > 0) {
    const prev = ch.stages[idx - 1];
    return `Terminez ${prev.code} d’abord`;
  }
  if (ch.requiresStageId) {
    const req = findStageById(ch.requiresStageId);
    if (req) return `Terminez ${req.stage.code} d’abord`;
  }
  return 'Étape verrouillée';
}

export function findChapterUnlockedByStage(stageId: string): ChapterDefinition | null {
  return CHAPTERS.find((c) => !c.locked && c.requiresStageId === stageId) ?? null;
}

export function findNextStage(
  chapterId: string,
  stageId: string,
): { chapterId: string; stageId: string; code: string; isNewChapter: boolean } | null {
  const chIdx = CHAPTERS.findIndex((c) => c.id === chapterId);
  if (chIdx < 0) return null;
  const ch = CHAPTERS[chIdx];
  const stIdx = ch.stages.findIndex((s) => s.id === stageId);
  if (stIdx >= 0 && stIdx + 1 < ch.stages.length) {
    const next = ch.stages[stIdx + 1];
    return { chapterId: ch.id, stageId: next.id, code: next.code, isNewChapter: false };
  }
  const nextCh = CHAPTERS[chIdx + 1];
  if (nextCh && !nextCh.locked && nextCh.stages.length > 0) {
    const next = nextCh.stages[0];
    return { chapterId: nextCh.id, stageId: next.id, code: next.code, isNewChapter: true };
  }
  return null;
}
