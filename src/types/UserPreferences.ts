// import { Database } from './supabase';
import { MetronomeConfig, AccentLevel, TimeSignature } from '../core/types/MetronomeTypes';
import { formatNotes, parseNotes } from '../core/utils/notePattern';

export const MAX_POLYRHYTHM = 16;

/** Reads a stored polyrhythm. Anything that can't be played counts as off. */
export const toPolyrhythm = (value: unknown): number =>
  Number.isInteger(value) && (value as number) >= 2 && (value as number) <= MAX_POLYRHYTHM
    ? (value as number)
    : 0;

export interface UserPreferences {
  id?: string;
  user_id?: string;
  tempo: number;
  /** JSON column, so the polyrhythm goes along without a new column */
  time_signature: TimeSignature & { polyrhythm?: number };
  subdivision: string;
  accents: number[]; // stored as JSONB array of numbers/AccentLevel
  volume: number;
  muted: boolean;
  sound_id: string;
  created_at?: string;
  updated_at?: string;
}

export interface LocalPreferences {
  guest_preferences: UserPreferences;
  migration_completed: boolean;
  last_synced?: number;
}

/**
 * Type guard to check if an object is a valid UserPreferences
 */
export const isUserPreferences = (data: unknown): data is UserPreferences => {
  if (!data || typeof data !== 'object') return false;
  const potentialPrefs = data as Partial<UserPreferences>; // Cast for property access
  return (
    'user_id' in potentialPrefs &&
    typeof potentialPrefs.tempo === 'number' &&
    typeof potentialPrefs.time_signature === 'object' &&
    potentialPrefs.time_signature !== null &&
    'beats' in potentialPrefs.time_signature &&
    'noteValue' in potentialPrefs.time_signature
  );
};

/**
 * Converts internal MetronomeConfig to UserPreferences format
 */
export const configToPreferences = (
  config: MetronomeConfig,
  soundId: string = 'metronome-quartz',
  existingPrefs?: Partial<UserPreferences>
): UserPreferences => {
  return {
    ...existingPrefs,
    tempo: config.tempo,
    time_signature: { ...config.timeSignature, polyrhythm: config.polyrhythm ?? 0 },
    subdivision: config.subdivision || 'quarter',
    accents: config.accents || [],
    volume: config.volume ?? 1.0,
    muted: config.muted ?? false,
    sound_id: soundId,
  };
};

/**
 * Converts UserPreferences to internal MetronomeConfig
 */
export const preferencesToConfig = (prefs: UserPreferences): MetronomeConfig => {
  const { beats, noteValue, polyrhythm } = prefs.time_signature;
  return {
    tempo: prefs.tempo,
    timeSignature: { beats, noteValue },
    polyrhythm: toPolyrhythm(polyrhythm),
    subdivision: formatNotes(parseNotes(prefs.subdivision)),
    accents: prefs.accents as AccentLevel[],
    volume: prefs.volume,
    muted: prefs.muted,
  };
};
