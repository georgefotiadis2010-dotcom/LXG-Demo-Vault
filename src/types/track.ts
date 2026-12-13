export type TrackType = 'Vocal' | 'Beat';

export type VibeTag =
  | 'Melodic Pop-Rap'
  | 'Dark/Aggressive'
  | 'Acoustic/Emotional'
  | 'Hype'
  | 'Beat Only';

export type TrackStatus =
  | 'Raw Idea'
  | 'Needs Verse'
  | 'Needs Mix'
  | 'Release Ready'
  | 'Waterfall Candidate';

export const VIBE_TAGS: readonly VibeTag[] = [
  'Melodic Pop-Rap',
  'Dark/Aggressive',
  'Acoustic/Emotional',
  'Hype',
  'Beat Only',
] as const;

export const TRACK_STATUSES: readonly TrackStatus[] = [
  'Release Ready',
  'Waterfall Candidate',
  'Needs Mix',
  'Needs Verse',
  'Raw Idea',
] as const;

export const MUSICAL_KEYS: readonly string[] = [
  '',
  'C', 'Cm', 'C#', 'C#m',
  'D', 'Dm', 'D#', 'D#m',
  'E', 'Em',
  'F', 'Fm', 'F#', 'F#m',
  'G', 'Gm', 'G#', 'G#m',
  'A', 'Am', 'A#', 'A#m',
  'B', 'Bm',
] as const;

export interface TrackNote {
  id: string;
  text: string;
  timestampSec: number | null;
  createdAt: number;
}

export interface Track {
  id: string;
  title: string;
  duration: number; // seconds
  bpm: number | null;
  musicalKey: string;
  trackType?: TrackType;
  vibeTag: VibeTag;
  status: TrackStatus;
  georgeRating: number | null; // 0.0 - 10.0 in 0.5 increments
  alexiRating: number | null;  // 0.0 - 10.0 in 0.5 increments
  combinedScore: number | null; // auto-calculated
  notes: TrackNote[];
  waveformPeaks: number[]; // 64 normalized bars (0.12 - 1.0)
  fileName?: string;
  fileSize?: number;
  mimeType?: string;
  remoteUrl?: string;
  hasAudio?: boolean;
  createdAt: number;
}

export type SortMode = 'combined' | 'george' | 'alexi' | 'newest';

export type AppTab = 'vault' | 'upload' | 'export';

/**
 * Calculates combinedScore:
 * - Average of George + Alexi if both have rated
 * - Single rating if only one has rated
 * - null if neither has rated
 */
export function computeCombinedScore(
  georgeRating: number | null,
  alexiRating: number | null
): number | null {
  const hasG = typeof georgeRating === 'number' && !Number.isNaN(georgeRating);
  const hasA = typeof alexiRating === 'number' && !Number.isNaN(alexiRating);
  if (hasG && hasA) {
    return Math.round(((georgeRating + alexiRating) / 2) * 100) / 100;
  }
  if (hasG) return georgeRating;
  if (hasA) return alexiRating;
  return null;
}

export function clampRating(value: number): number {
  const clamped = Math.max(0, Math.min(10, value));
  return Math.round(clamped * 2) / 2;
}
