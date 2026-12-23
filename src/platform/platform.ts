import type { StageProgress } from '../types/game';

const STORAGE_KEY = 'bastion_vale_progress_v1';

/**
 * Platform abstraction layer so web builds work immediately in browsers
 * while future Capacitor iOS/Android builds can swap in native Haptics/Preferences.
 */
export const platform = {
  isNativeMobile(): boolean {
    return typeof window !== 'undefined' && Boolean((window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.());
  },

  haptic(style: 'light' | 'medium' | 'heavy' = 'light'): void {
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    const ms = style === 'heavy' ? 28 : style === 'medium' ? 16 : 8;
    try {
      navigator.vibrate(ms);
    } catch {
      // Ignore vibrate permission restrictions in desktop browsers
    }
  },

  loadProgress(): Record<string, StageProgress> {
    if (typeof window === 'undefined') return {};
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return {};
      return JSON.parse(raw) as Record<string, StageProgress>;
    } catch {
      return {};
    }
  },

  saveStageResult(mapId: string, stars: number, waveReached: number, cleared: boolean): Record<string, StageProgress> {
    const all = this.loadProgress();
    const prev = all[mapId] ?? { bestStars: 0, bestWave: 0, cleared: false };
    all[mapId] = {
      bestStars: Math.max(prev.bestStars, stars),
      bestWave: Math.max(prev.bestWave, waveReached),
      cleared: prev.cleared || cleared,
    };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
    } catch {
      // Ignore quota / privacy mode failures
    }
    return all;
  },
};
