/**
 * Type definitions for metronome-related entities
 */

export type NoteValue = 'quarter' | 'eighth' | 'triplet' | 'sixteenth';

/** A note value, optionally with rests, such as 'triplet:101'. See notePattern.ts */
export type SubdivisionType = NoteValue | `${NoteValue}:${string}`;

export interface TimeSignature {
  beats: number;
  noteValue: number;
}

export type MetronomeEventType =
  | 'beat'
  | 'measure'
  | 'tempoChange'
  | 'subdivisionChange'
  | 'timeSignatureChange'
  | 'accentChange';

export interface MetronomeEvent {
  beatNumber?: number;
  measureNumber?: number;
  tempo?: number;
  timeSignature?: TimeSignature;
  subdivision?: SubdivisionType;
  accents?: boolean[];
}

export enum AccentLevel {
  Normal = 0, // Low sample
  Accent = 1, // High sample
  Mute = 2, // Silent
}

export interface MetronomeConfig {
  tempo: number;
  timeSignature: TimeSignature;
  subdivision?: SubdivisionType;
  accents?: AccentLevel[]; // Dynamic accent levels
  volume?: number;
  muted?: boolean;
  /** Even pulses across the bar, played against the beats. 0 is off. */
  polyrhythm?: number;
}

export interface MetronomeState extends Required<MetronomeConfig> {
  isPlaying: boolean;
}
