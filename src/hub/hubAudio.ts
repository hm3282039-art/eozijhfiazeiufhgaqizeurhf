import type { HubRealm } from './hubTypes';
import { playerStore } from '../core/store';

/**
 * Tactile harmonic Web Audio chimes for Light (CAMPAGNE — warm solar harp)
 * and Dark (HÉROS — crystalline nocturnal bell), plus gentle sky-ripple water chime (#056, #065).
 */
class HubAudio {
  private ctx: AudioContext | null = null;
  private unlocked = false;
  private lastHoverAt = 0;

  private ensure(allowCreate: boolean): AudioContext | null {
    if (playerStore.snapshot.muted) return null;
    if (!allowCreate && !this.unlocked) return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      try {
        this.ctx = new AC();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      if (!allowCreate) return null;
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx.state === 'running') {
      this.unlocked = true;
    }
    return this.ctx.state === 'running' ? this.ctx : null;
  }

  public unlock(): void {
    this.ensure(true);
  }

  private bellNote(
    ctx: AudioContext,
    freq: number,
    gainPeak: number,
    duration: number,
    delay: number,
    type: OscillatorType = 'sine',
  ): void {
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(gainPeak, start + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.04);
  }

  /** #056 Soft hover reaction: solar harp arpeggio (CAMPAGNE) or nocturnal crystal chime (HÉROS). */
  public playHover(realm: HubRealm): void {
    const now = performance.now();
    if (now - this.lastHoverAt < 110) return;
    this.lastHoverAt = now;

    const ctx = this.ensure(false);
    if (!ctx) return;
    if (realm === 'light') {
      // Delicate sunlit harp pluck (D5 -> F#5 -> A5)
      this.bellNote(ctx, 587.33, 0.024, 0.42, 0, 'triangle');
      this.bellNote(ctx, 739.99, 0.014, 0.38, 0.032, 'sine');
      this.bellNote(ctx, 880.0, 0.011, 0.46, 0.064, 'sine');
    } else {
      // Ethereal nocturnal sapphire-crystal chime (C#5 -> F#5 -> B5)
      this.bellNote(ctx, 554.37, 0.02, 0.48, 0, 'sine');
      this.bellNote(ctx, 739.99, 0.015, 0.44, 0.036, 'sine');
      this.bellNote(ctx, 1108.73, 0.007, 0.52, 0.072, 'sine');
    }
  }

  /** #065 Relaxing golden water/light ripple chime when clicking the Hub sky. */
  public playSkyRipple(realm: HubRealm): void {
    const ctx = this.ensure(true);
    if (!ctx) return;
    const pool = realm === 'light' ? [587.33, 659.25, 739.99, 880.0] : [493.88, 554.37, 659.25, 739.99];
    const base = pool[Math.floor(Math.random() * pool.length)];
    this.bellNote(ctx, base, 0.018, 0.65, 0, 'sine');
    this.bellNote(ctx, base * 1.5, 0.008, 0.55, 0.05, 'sine');
  }

  public playSelect(realm: HubRealm, selected: boolean): void {
    const ctx = this.ensure(true);
    if (!ctx) return;
    if (!selected) {
      this.bellNote(ctx, realm === 'light' ? 440 : 392, 0.018, 0.22, 0, 'sine');
      return;
    }
    if (realm === 'light') {
      // Heroic warm golden open-fifth arpeggio (D4 - A4 - D5 - F#5)
      const notes = [293.66, 440.0, 587.33, 739.99];
      notes.forEach((f, i) => {
        this.bellNote(
          ctx,
          f,
          i === 0 ? 0.036 : 0.024,
          0.72 - i * 0.05,
          i * 0.045,
          i === 0 ? 'triangle' : 'sine',
        );
      });
    } else {
      // Mystical sapphire-violet nocturnal chord (B3 - F#4 - C#5 - D5)
      const notes = [246.94, 369.99, 554.37, 587.33];
      notes.forEach((f, i) => {
        this.bellNote(ctx, f, i === 0 ? 0.034 : 0.022, 0.8 - i * 0.05, i * 0.055, 'sine');
      });
    }
  }
}

export const hubAudio = new HubAudio();
