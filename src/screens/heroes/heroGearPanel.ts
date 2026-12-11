import type { HeroId } from '../../core/types';
import type { EquipmentDefinition } from '../../core/types';
export type ChestRevealState = { uid:string; def:EquipmentDefinition };
export function renderHeroGearHtml(_id:HeroId):string{return '<div></div>'}
export function bindHeroGearEvents():()=>void{return ()=>{}}
