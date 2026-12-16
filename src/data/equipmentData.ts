import type { ActiveSetBonus, EquipmentDefinition, EquipmentRarity, EquipmentSetId, EquipmentSlot, EquipmentStatBlock, HeroId, OwnedEquipment, Realm } from '../core/types';
import { EQUIPMENT_CATALOG } from './equipmentCatalog';
import { EQUIPMENT_SETS } from './equipmentSets';
export { EQUIPMENT_CATALOG } from './equipmentCatalog';
export { EQUIPMENT_SETS } from './equipmentSets';
export const MAX_GEAR_LEVEL = 10;
export const AFFINITY_BONUS_MULT = 1;
export const GOLD_CHEST_COST = 70;
export const ASTRAL_CHEST_COST = 12;
export const RARITY_ORDER: readonly EquipmentRarity[] = ['common','uncommon','rare','epic','legendary','mythic'];
export const EQUIPMENT_SLOTS: ReadonlyArray<{slot: EquipmentSlot; label:string; short:string}> = [
  {slot:'weapon',label:'Arme',short:'ARME'},{slot:'helm',label:'Heaume',short:'HEAUME'},{slot:'armor',label:'Armure',short:'ARMURE'},{slot:'relic',label:'Relique',short:'RELIQUE'},
];
export const RARITY_META: Record<EquipmentRarity, any> = {
  common:{label:'COMMUN',short:'COM',color:'#b8c4d9',glow:'',bg:'',rank:1,forgeBaseCost:20,sellBaseGold:15},
  uncommon:{label:'INHABITUEL',short:'INH',color:'#58e39a',glow:'',bg:'',rank:2,forgeBaseCost:28,sellBaseGold:28},
  rare:{label:'RARE',short:'RAR',color:'#5ec6ff',glow:'',bg:'',rank:3,forgeBaseCost:38,sellBaseGold:48},
  epic:{label:'ÉPIQUE',short:'ÉPI',color:'#c984ff',glow:'',bg:'',rank:4,forgeBaseCost:54,sellBaseGold:85},
  legendary:{label:'LÉGENDAIRE',short:'LÉG',color:'#ffc447',glow:'',bg:'',rank:5,forgeBaseCost:78,sellBaseGold:165},
  mythic:{label:'MYTHIQUE',short:'MYT',color:'#ff7098',glow:'',bg:'',rank:6,forgeBaseCost:115,sellBaseGold:320},
};
export const EQUIPMENT_MAP: Record<string, EquipmentDefinition> = {};
export const STARTER_GEAR_BY_HERO: Record<HeroId, Record<EquipmentSlot,string>> = {
  sera:{weapon:'',helm:'',armor:'',relic:''},velian:{weapon:'',helm:'',armor:'',relic:''},elya:{weapon:'',helm:'',armor:'',relic:''},
  kael:{weapon:'',helm:'',armor:'',relic:''},solenne:{weapon:'',helm:'',armor:'',relic:''},nael:{weapon:'',helm:'',armor:'',relic:''},thera:{weapon:'',helm:'',armor:'',relic:''},lyra:{weapon:'',helm:'',armor:'',relic:''},kaizer:{weapon:'',helm:'',armor:'',relic:''},novaria:{weapon:'',helm:'',armor:'',relic:''},argus:{weapon:'',helm:'',armor:'',relic:''},nolan:{weapon:'',helm:'',armor:'',relic:''},sinbad:{weapon:'',helm:'',armor:'',relic:''},guts:{weapon:'',helm:'',armor:'',relic:''},
};
export const STARTER_BONUS_IDS: readonly string[] = [];
export function clampGearLevel(n:number):number{return 0;}
export function getGearUpgradeCost(_r:EquipmentRarity,_l:number):number{return 0;}
export function getGearSellValue(_it:OwnedEquipment):number{return 0;}
export function computeGearStats(_it:OwnedEquipment,_hr?:Realm,_lv?:number){return {hp:0,atk:0,def:0,critPct:0,speed:0,affinityActive:false,score:0};}
export function computeActiveSetBonuses(_eq:readonly OwnedEquipment[],_b:any){return {activeSets:[] as ActiveSetBonus[],bonusHp:0,bonusAtk:0,bonusDef:0,bonusCritPct:0,bonusSpeed:0};}
export type ChestKind='gold'|'astral';
export const CHEST_RATES: Record<ChestKind, ReadonlyArray<[EquipmentRarity,number]>>={gold:[['uncommon',45]],astral:[['rare',38]]};
export function rollChestEquipment(_k:ChestKind):EquipmentDefinition{return null as any;}
export function getStageDropChancePct(_b:boolean,_e?:boolean):number{return 0;}
export function rollStageBonusDrop(_c:number,_b:boolean,_e?:boolean):EquipmentDefinition|null{return null;}
export function buildStarterInventory():{inventory:OwnedEquipment[]; equipped:Record<HeroId,Record<EquipmentSlot,string|null>>}{return {inventory:[],equipped:{sera:{weapon:null,helm:null,armor:null,relic:null},velian:{weapon:null,helm:null,armor:null,relic:null},elya:{weapon:null,helm:null,armor:null,relic:null},kael:{weapon:null,helm:null,armor:null,relic:null},solenne:{weapon:null,helm:null,armor:null,relic:null},nael:{weapon:null,helm:null,armor:null,relic:null},thera:{weapon:null,helm:null,armor:null,relic:null},lyra:{weapon:null,helm:null,armor:null,relic:null},kaizer:{weapon:null,helm:null,armor:null,relic:null},novaria:{weapon:null,helm:null,armor:null,relic:null},argus:{weapon:null,helm:null,armor:null,relic:null},nolan:{weapon:null,helm:null,armor:null,relic:null},sinbad:{weapon:null,helm:null,armor:null,relic:null},guts:{weapon:null,helm:null,armor:null,relic:null}} as any};}
export function formatRealmLabel(r?:Realm):string{return r==='light'?'Lumière':r==='dark'?'Obscurité':r==='rift'?'Brèche':'Universel';}
