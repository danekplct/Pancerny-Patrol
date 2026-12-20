import type { PlaneKind, PowerUpKind } from './types';

const HIGH_SCORE_STORAGE_KEY = 'pancerny_patrol_high_score_v1';

export function readStoredHighScore(storage?: Pick<Storage, 'getItem'>): number {
  try {
    const raw = (storage ?? localStorage).getItem(HIGH_SCORE_STORAGE_KEY);
    const parsed = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function writeStoredHighScore(score: number, storage?: Pick<Storage, 'setItem'>): void {
  try {
    (storage ?? localStorage).setItem(HIGH_SCORE_STORAGE_KEY, String(score));
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

export function formatPowerUpLabel(kind: PowerUpKind | null): string {
  if (kind === 'rapid') return 'Szybki ogień';
  if (kind === 'triple') return 'Potrójne działo';
  if (kind === 'repair') return 'Naprawa';
  return '';
}

export function calculateAccuracy(shotsHit: number, shotsFired: number): number {
  return shotsFired > 0
    ? Math.min(100, Math.round((shotsHit / shotsFired) * 100))
    : 0;
}

export function selectPlaneKind(wave: number, roll: number): PlaneKind {
  if (wave >= 3 && roll > 0.72) return 'bomber';
  if (wave >= 2 && roll > 0.45) return 'jet';
  return 'scout';
}
