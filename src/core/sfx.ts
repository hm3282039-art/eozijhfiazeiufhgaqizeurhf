import type { Realm } from './types';
import { playerStore } from './store';

/**
 * Unified harmonic Web Audio engine for UI chimes, hero upgrades & battle SFX.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private unlocked = false;

  private ensure(allowCreate = true): AudioContext | null {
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
    if (this.ctx.state === 'running') this.unlocked = true;
    return this.ctx.state === 'running' ? this.ctx : null;
  }

  public unlock(): void {
    this.ensure(true);
  }

  private tone(
    ctx: AudioContext,
    type: OscillatorType,
    f0: number,
    f1: number,
    peak: number,
    dur: number,
    delay = 0,
  ): void {
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t0);
    if (f1 !== f0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, f1), t0 + dur);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  private noise(ctx: AudioContext, dur: number, peak: number, freq: number, delay = 0): void {
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(peak, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(ctx.destination);
    src.start(t0);
  }

  public playHover(realm: Realm = 'light'): void {
    const ctx = this.ensure(false);
    if (!ctx) return;
    if (realm === 'light') {
      this.tone(ctx, 'sine', 587.3, 587.3, 0.018, 0.24);
      this.tone(ctx, 'triangle', 880, 880, 0.01, 0.2, 0.02);
    } else if (realm === 'dark') {
      this.tone(ctx, 'sine', 554.4, 554.4, 0.018, 0.28);
      this.tone(ctx, 'sine', 740, 740, 0.01, 0.24, 0.025);
    } else {
      this.tone(ctx, 'sine', 659.3, 659.3, 0.018, 0.26);
      this.tone(ctx, 'sine', 987.8, 987.8, 0.01, 0.22, 0.02);
    }
  }

  public playClick(): void {
    const ctx = this.ensure(true);
    if (!ctx) return;
    this.tone(ctx, 'triangle', 520, 680, 0.022, 0.12);
  }

  public playBack(): void {
    const ctx = this.ensure(true);
    if (!ctx) return;
    this.tone(ctx, 'sine', 490, 340, 0.022, 0.18);
  }

  public playLocked(): void {
    const ctx = this.ensure(true);
    if (!ctx) return;
    this.tone(ctx, 'triangle', 175, 130, 0.032, 0.12);
    this.tone(ctx, 'triangle', 145, 110, 0.026, 0.14, 0.08);
  }

  public playForge(): void {
    const ctx = this.ensure(true);
    if (!ctx) return;
    this.noise(ctx, 0.09, 0.04, 2400);
    this.tone(ctx, 'triangle', 520, 1040, 0.032, 0.16);
    this.tone(ctx, 'sine', 1174.7, 1568, 0.024, 0.28, 0.06);
  }

  public playEquip(): void {
    const ctx = this.ensure(true);
    if (!ctx) return;
    this.tone(ctx, 'triangle', 440, 660, 0.025, 0.11);
    this.tone(ctx, 'sine', 880, 990, 0.018, 0.16, 0.04);
  }

  public playUltiUpgrade(): void {
    const ctx = this.ensure(true);
    if (!ctx) return;
    const notes = [440, 554.4, 659.3, 880, 1108.7, 1318.5];
    notes.forEach((f, i) => {
      this.tone(ctx, 'sine', f, f * 1.012, 0.03, 0.56, i * 0.05);
    });
    this.noise(ctx, 0.22, 0.025, 3200, 0.1);
  }

  public playLevelUp(realm: Realm): void {
    const ctx = this.ensure(true);
    if (!ctx) return;
    const notes =
      realm === 'light'
        ? [392, 493.9, 587.3, 784, 987.8]
        : realm === 'dark'
          ? [329.6, 440, 554.4, 659.3, 880]
          : [349.2, 440, 587.3, 698.5, 1046.5];
    notes.forEach((n, i) => {
      this.tone(ctx, i % 2 === 0 ? 'triangle' : 'sine', n, n * 1.005, 0.032, 0.45, i * 0.055);
    });
  }

  public playSlash(): void {
    const ctx = this.ensure(false);
    if (!ctx) return;
    this.noise(ctx, 0.11, 0.04, 1500);
    this.tone(ctx, 'triangle', 340, 120, 0.035, 0.09);
  }

  public playMagic(): void {
    const ctx = this.ensure(false);
    if (!ctx) return;
    this.tone(ctx, 'sine', 580, 920, 0.026, 0.12);
    this.tone(ctx, 'sine', 870, 1180, 0.016, 0.1, 0.025);
  }

  public playHit(crit: boolean): void {
    const ctx = this.ensure(false);
    if (!ctx) return;
    if (crit) {
      this.tone(ctx, 'triangle', 170, 52, 0.065, 0.16);
      this.tone(ctx, 'sine', 740, 1120, 0.028, 0.14);
      this.noise(ctx, 0.1, 0.045, 950);
    } else {
      this.tone(ctx, 'triangle', 190, 78, 0.032, 0.08);
    }
  }

  public playUltiCutIn(realm: Realm): void {
    const ctx = this.ensure(true);
    if (!ctx) return;
    this.tone(ctx, 'sawtooth', 140, 420, 0.03, 0.32);
    const chord = realm === 'light' ? [440, 659.3, 880] : realm === 'dark' ? [369.9, 554.4, 740] : [392, 587.3, 987.8];
    chord.forEach((f, i) => this.tone(ctx, 'sine', f, f * 1.01, 0.036, 0.65, 0.05 + i * 0.045));
  }

  public playUltiShield(): void {
    const ctx = this.ensure(true);
    if (!ctx) return;
    this.tone(ctx, 'triangle', 140, 48, 0.08, 0.38);
    this.noise(ctx, 0.24, 0.055, 420);
    [523.3, 659.3, 784, 1046.5].forEach((f, i) => this.tone(ctx, 'sine', f, f, 0.032, 0.6, i * 0.04));
  }

  public playUltiRiftSlash(delay = 0): void {
    const ctx = this.ensure(true);
    if (!ctx) return;
    this.noise(ctx, 0.14, 0.05, 2200, delay);
    this.tone(ctx, 'sawtooth', 620, 140, 0.032, 0.14, delay);
  }

  public playUltiHeal(): void {
    const ctx = this.ensure(true);
    if (!ctx) return;
    [523.3, 659.3, 784, 987.8, 1318.5].forEach((f, i) =>
      this.tone(ctx, 'sine', f, f * 1.01, 0.03, 0.55, i * 0.06),
    );
  }

  public playInterrupt(): void {
    const ctx = this.ensure(true);
    if (!ctx) return;
    this.tone(ctx, 'triangle', 660, 1320, 0.05, 0.16);
    this.tone(ctx, 'sine', 990, 1480, 0.04, 0.28, 0.06);
  }

  public playBossWarn(): void {
    const ctx = this.ensure(false);
    if (!ctx) return;
    this.tone(ctx, 'sawtooth', 165, 118, 0.036, 0.34);
    this.tone(ctx, 'triangle', 124, 92, 0.045, 0.42, 0.18);
  }

  public playBossImpact(): void {
    const ctx = this.ensure(false);
    if (!ctx) return;
    this.tone(ctx, 'sawtooth', 105, 28, 0.085, 0.45);
    this.noise(ctx, 0.35, 0.075, 280);
  }

  public playVictory(): void {
    const ctx = this.ensure(true);
    if (!ctx) return;
    [392, 493.9, 587.3, 784, 987.8, 1174.7].forEach((f, i) =>
      this.tone(ctx, i === 5 ? 'triangle' : 'sine', f, f, 0.032, 0.7, i * 0.085),
    );
  }

  public playDefeat(): void {
    const ctx = this.ensure(true);
    if (!ctx) return;
    [349.2, 311.1, 277.2, 220].forEach((f, i) =>
      this.tone(ctx, 'sine', f, f * 0.98, 0.03, 0.65, i * 0.14),
    );
  }

  public playFocus(): void {
    const ctx = this.ensure(true);
    if (!ctx) return;
    this.tone(ctx, 'triangle', 740, 1110, 0.024, 0.09);
  }

  public playSecondarySkill(realm: Realm): void {
    const ctx = this.ensure(false);
    if (!ctx) return;
    const base = realm === 'light' ? 587 : realm === 'dark' ? 494 : 659;
    this.tone(ctx, 'triangle', base, base * 1.38, 0.03, 0.18);
    this.tone(ctx, 'sine', base * 1.5, base * 2, 0.018, 0.22, 0.04);
  }

  public playOverchargeEx(): void {
    const ctx = this.ensure(true);
    if (!ctx) return;
    [523.3, 659.3, 784, 1046.5, 1318.5, 1568].forEach((f, i) =>
      this.tone(ctx, i % 2 === 0 ? 'triangle' : 'sine', f, f * 1.03, 0.04, 0.55, i * 0.04),
    );
    this.noise(ctx, 0.28, 0.04, 2800, 0.05);
  }

  public playBossBarBreak(): void {
    const ctx = this.ensure(false);
    if (!ctx) return;
    this.noise(ctx, 0.14, 0.05, 1800);
    this.tone(ctx, 'sawtooth', 420, 180, 0.032, 0.22);
    this.tone(ctx, 'triangle', 880, 1320, 0.025, 0.18, 0.04);
  }

  public playBossKoSlowMo(): void {
    const ctx = this.ensure(true);
    if (!ctx) return;
    this.tone(ctx, 'sawtooth', 160, 32, 0.09, 0.95);
    this.noise(ctx, 0.45, 0.075, 900);
    this.tone(ctx, 'sine', 880, 1760, 0.036, 0.8, 0.08);
  }

  public playBlitz(): void {
    const ctx = this.ensure(true);
    if (!ctx) return;
    [523.3, 784, 1046.5, 1318.5].forEach((f, i) =>
      this.tone(ctx, 'triangle', f, f * 1.08, 0.032, 0.24, i * 0.045),
    );
  }
}

export const sfx = new SoundEngine();
