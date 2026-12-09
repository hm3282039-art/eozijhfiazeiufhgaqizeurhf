import type { EquipmentSetId, EquipmentStatBlock } from '../core/types';

export interface EquipmentSetBonusSpec {
  label: string;
  flat?: EquipmentStatBlock;
  hpPct?: number; // e.g. 0.10 = +10% base+gear HP
  atkPct?: number;
  defPct?: number;
}

export interface EquipmentSetDefinition {
  id: EquipmentSetId;
  name: string;
  accent: string;
  bonus2: EquipmentSetBonusSpec;
  bonus4: EquipmentSetBonusSpec;
}

/**
 * 6 collectible equipment sets granting real combat bonuses at 2/4 and 4/4 pieces equipped.
 */
export const EQUIPMENT_SETS: Record<EquipmentSetId, EquipmentSetDefinition> = {
  solar_guard: {
    id: 'solar_guard',
    name: 'Garde Solaire',
    accent: '#f5c762',
    bonus2: {
      label: 'PV +10%',
      hpPct: 0.1,
    },
    bonus4: {
      label: 'DÉF +18% · PV +180',
      defPct: 0.18,
      flat: { hp: 180 },
    },
  },
  eclipse_blade: {
    id: 'eclipse_blade',
    name: 'Lame d’Éclipse',
    accent: '#78d2ff',
    bonus2: {
      label: 'CRIT +6%',
      flat: { critPct: 6 },
    },
    bonus4: {
      label: 'ATK +15% · VIT +8',
      atkPct: 0.15,
      flat: { speed: 8 },
    },
  },
  rift_oracle: {
    id: 'rift_oracle',
    name: 'Oracle de Brèche',
    accent: '#c4a4ff',
    bonus2: {
      label: 'VIT +7 · PV +80',
      flat: { speed: 7, hp: 80 },
    },
    bonus4: {
      label: 'PV +12% · ATK +12%',
      hpPct: 0.12,
      atkPct: 0.12,
    },
  },
  alabaster: {
    id: 'alabaster',
    name: 'Colosse d’Albâtre',
    accent: '#ffae42',
    bonus2: {
      label: 'PV +14% · DÉF +18',
      hpPct: 0.14,
      flat: { def: 18 },
    },
    bonus4: {
      label: 'ATK +18% · DÉF +22%',
      atkPct: 0.18,
      defPct: 0.22,
    },
  },
  noctis: {
    id: 'noctis',
    name: 'Archonte Noctis',
    accent: '#c988ff',
    bonus2: {
      label: 'ATK +12% · CRIT +8%',
      atkPct: 0.12,
      flat: { critPct: 8 },
    },
    bonus4: {
      label: 'ATK +22% · VIT +12',
      atkPct: 0.22,
      flat: { speed: 12 },
    },
  },
  split_sun: {
    id: 'split_sun',
    name: 'Soleil Fendu',
    accent: '#ff7b9c',
    bonus2: {
      label: 'PV +16% · ATK +16%',
      hpPct: 0.16,
      atkPct: 0.16,
    },
    bonus4: {
      label: 'ATK +26% · CRIT +14% · VIT +14',
      atkPct: 0.26,
      flat: { critPct: 14, speed: 14 },
    },
  },
  meridian_hunt: {
    id: 'meridian_hunt',
    name: 'Chasse du Méridien',
    accent: '#7df2c8',
    bonus2: {
      label: 'CRIT +9% · VIT +9',
      flat: { critPct: 9, speed: 9 },
    },
    bonus4: {
      label: 'ATK +24% · CRIT +12%',
      atkPct: 0.24,
      flat: { critPct: 12 },
    },
  },
  eclipse_halo: {
    id: 'eclipse_halo',
    name: 'Halo d’Éclipse',
    accent: '#ff8fb0',
    bonus2: {
      label: 'PV +18% · DÉF +22',
      hpPct: 0.18,
      flat: { def: 22 },
    },
    bonus4: {
      label: 'PV +20% · ATK +18% · VIT +10',
      hpPct: 0.2,
      atkPct: 0.18,
      flat: { speed: 10 },
    },
  },
};
