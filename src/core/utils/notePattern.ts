import { NoteValue, SubdivisionType } from '../types/MetronomeTypes';

/** How many even steps each note value splits a beat into */
const STEPS: Record<NoteValue, number> = { quarter: 1, eighth: 2, triplet: 3, sixteenth: 4 };

export interface NotePattern {
  note: NoteValue;
  /** One per step of the beat. False is a rest. */
  steps: boolean[];
}

/**
 * Reads a note value, optionally with rests: 'triplet', or 'triplet:101' to
 * leave out the middle one. It is one string so that a pattern is stored
 * wherever a plain note value already was. Anything unknown reads as quarters.
 */
export const parseNotes = (value: unknown): NotePattern => {
  const [note, pattern] = typeof value === 'string' ? value.split(':') : [];
  if (!Object.hasOwn(STEPS, note ?? '')) return { note: 'quarter', steps: [true] };

  const count = STEPS[note as NoteValue];
  const isValid = pattern?.length === count && /^[01]*1[01]*$/.test(pattern);
  return {
    note: note as NoteValue,
    steps: Array.from({ length: count }, (_, i) => !isValid || pattern[i] === '1'),
  };
};

/** The stored form, or the plain note value when nothing rests. */
export const formatNotes = ({ note, steps }: NotePattern): SubdivisionType =>
  steps.every(Boolean) ? note : `${note}:${steps.map(Number).join('')}`;

/** Turns one step on or off. The last one sounding stays, or there is no click. */
export const toggleStep = (value: SubdivisionType, index: number): SubdivisionType => {
  const { note, steps } = parseNotes(value);
  const next = steps.map((sounds, i) => (i === index ? !sounds : sounds));
  return next.some(Boolean) ? formatNotes({ note, steps: next }) : value;
};
