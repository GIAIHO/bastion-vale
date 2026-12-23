import type { GameEventType } from '../types/game';

/**
 * Lightweight procedural Web Audio sound synthesizer.
 * Zero external audio assets needed — works offline in browsers and Capacitor WebViews.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private lastShotAt = 0;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public play(event: GameEventType): void {
    if (this.muted) return;
    this.unlock();
    const ctx = this.ctx;
    if (!ctx) return;

    const now = ctx.currentTime;

    // Rate-limit rapid shooting SFX so waves sound crisp instead of harsh
    if (event.startsWith('shoot_')) {
      if (now - this.lastShotAt < 0.055) return;
      this.lastShotAt = now;
    }

    switch (event) {
      case 'build':
        this.tone(ctx, 220, 340, 0.09, 'triangle', 0.14, now);
        this.tone(ctx, 340, 440, 0.08, 'sine', 0.1, now + 0.06);
        break;
      case 'upgrade':
        this.tone(ctx, 330, 495, 0.1, 'triangle', 0.14, now);
        this.tone(ctx, 495, 660, 0.13, 'triangle', 0.14, now + 0.08);
        break;
      case 'sell':
        this.tone(ctx, 560, 740, 0.07, 'sine', 0.11, now);
        this.tone(ctx, 740, 920, 0.09, 'sine', 0.09, now + 0.05);
        break;
      case 'shoot_arrow':
        this.tone(ctx, 640, 290, 0.055, 'triangle', 0.06, now);
        break;
      case 'shoot_mortar':
        this.tone(ctx, 165, 68, 0.14, 'sawtooth', 0.1, now);
        break;
      case 'shoot_frost':
        this.tone(ctx, 880, 1180, 0.08, 'sine', 0.06, now);
        break;
      case 'shoot_storm':
        this.tone(ctx, 520, 180, 0.09, 'square', 0.055, now);
        break;
      case 'mortar_hit':
        this.tone(ctx, 120, 42, 0.18, 'triangle', 0.15, now);
        break;
      case 'enemy_kill':
        this.tone(ctx, 720, 980, 0.05, 'sine', 0.045, now);
        break;
      case 'enemy_leak':
        this.tone(ctx, 210, 110, 0.22, 'sawtooth', 0.14, now);
        break;
      case 'wave_start':
        this.tone(ctx, 293.6, 293.6, 0.12, 'triangle', 0.12, now);
        this.tone(ctx, 440, 440, 0.22, 'triangle', 0.14, now + 0.11);
        break;
      case 'wave_clear':
        this.tone(ctx, 440, 440, 0.09, 'triangle', 0.12, now);
        this.tone(ctx, 554, 554, 0.09, 'triangle', 0.12, now + 0.09);
        this.tone(ctx, 659, 659, 0.18, 'triangle', 0.14, now + 0.18);
        break;
      case 'meteor_cast':
        this.tone(ctx, 420, 160, 0.3, 'sawtooth', 0.1, now);
        break;
      case 'meteor_hit':
        this.tone(ctx, 98, 34, 0.34, 'sawtooth', 0.18, now);
        break;
      case 'victory':
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
          this.tone(ctx, freq, freq, 0.2, 'triangle', 0.14, now + i * 0.1);
        });
        break;
      case 'defeat':
        [349.2, 311.1, 261.6].forEach((freq, i) => {
          this.tone(ctx, freq, freq * 0.96, 0.24, 'sawtooth', 0.1, now + i * 0.15);
        });
        break;
    }
  }

  private tone(
    ctx: AudioContext,
    startFreq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    startTime: number,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);

    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);
  }
}
