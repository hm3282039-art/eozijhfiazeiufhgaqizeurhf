import type { EquipmentDefinition } from '../../core/types';

export interface AutoFarmSession {
  active: boolean;
  chapterId: string;
  stageId: string;
  stageCode: string;
  stageName: string;
  currentRun: number; // 1..targetRuns
  targetRuns: number;
  wins: number;
  totalGold: number;
  totalShards: number;
  drops: Array<{ def: EquipmentDefinition; isFirstClear: boolean }>;
  stoppedEarly: boolean;
}

class AutoFarmManager {
  private session: AutoFarmSession | null = null;

  public start(
    chapterId: string,
    stageId: string,
    stageCode: string,
    stageName: string,
    targetRuns = 5,
  ): AutoFarmSession {
    this.session = {
      active: true,
      chapterId,
      stageId,
      stageCode,
      stageName,
      currentRun: 1,
      targetRuns,
      wins: 0,
      totalGold: 0,
      totalShards: 0,
      drops: [],
      stoppedEarly: false,
    };
    return this.session;
  }

  public get(chapterId: string, stageId: string): AutoFarmSession | null {
    if (!this.session) return null;
    if (this.session.chapterId !== chapterId || this.session.stageId !== stageId) return null;
    return this.session;
  }

  public recordRun(
    victory: boolean,
    gold: number,
    shards: number,
    drops: Array<{ def: EquipmentDefinition; isFirstClear: boolean }>,
  ): { done: boolean; snapshot: AutoFarmSession | null } {
    if (!this.session || !this.session.active) return { done: true, snapshot: null };
    if (victory) {
      this.session.wins += 1;
      this.session.totalGold += gold;
      this.session.totalShards += shards;
      this.session.drops.push(...drops);
    }
    const done = !victory || this.session.currentRun >= this.session.targetRuns;
    if (done) {
      this.session.active = false;
      const snap = { ...this.session, drops: this.session.drops.slice() };
      return { done: true, snapshot: snap };
    }
    this.session.currentRun += 1;
    return { done: false, snapshot: { ...this.session, drops: this.session.drops.slice() } };
  }

  public stop(): AutoFarmSession | null {
    if (!this.session) return null;
    this.session.active = false;
    this.session.stoppedEarly = true;
    const snap = { ...this.session, drops: this.session.drops.slice() };
    this.session = null;
    return snap;
  }

  public clear(): void {
    this.session = null;
  }
}

export const autoFarmManager = new AutoFarmManager();
