import type { HubActionId, HubStateSnapshot } from './hubTypes';

type Listener = (snapshot: HubStateSnapshot) => void;

export class HubState {
  private state: HubStateSnapshot = {
    hoveredAction: null,
    selectedAction: null,
    pointerX: 0,
    pointerY: 0,
    pointerActive: false,
    ready: false,
  };

  private listeners = new Set<Listener>();

  public get snapshot(): HubStateSnapshot {
    return this.state;
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public setHovered(action: HubActionId | null): void {
    if (this.state.hoveredAction === action) return;
    this.state = { ...this.state, hoveredAction: action };
    this.emit();
  }

  public toggleSelected(action: HubActionId): HubActionId | null {
    const next = this.state.selectedAction === action ? null : action;
    this.state = { ...this.state, selectedAction: next };
    this.emit();
    return next;
  }

  public clearSelected(): void {
    if (this.state.selectedAction === null) return;
    this.state = { ...this.state, selectedAction: null };
    this.emit();
  }

  public setPointer(nx: number, ny: number, active = true): void {
    const clampedX = Math.max(-1, Math.min(1, nx));
    const clampedY = Math.max(-1, Math.min(1, ny));
    this.state.pointerX = clampedX;
    this.state.pointerY = clampedY;
    this.state.pointerActive = active;
  }

  public releasePointer(): void {
    this.state.pointerActive = false;
  }

  public setReady(ready: boolean): void {
    if (this.state.ready === ready) return;
    this.state = { ...this.state, ready };
    this.emit();
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }
}
