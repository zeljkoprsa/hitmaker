import { AccentLevel, SubdivisionType } from '../../../../core/types/MetronomeTypes';
import { getPresetsForTimeSignature } from '../../../../core/utils/timeSignatureUtils';

export const subdivisionOptions: { value: SubdivisionType; display: string; image: string }[] = [
  { value: 'quarter', display: 'Quarter', image: '/assets/images/quarter-note-subdivision.svg' },
  { value: 'eighth', display: 'Eighth', image: '/assets/images/eighth-note-subdivision.svg' },
  { value: 'sixteenth', display: '16th', image: '/assets/images/sixteenth-note-subdivision.svg' },
];

export const timeSignatureOptions: { beats: number; noteValue: number; display: string }[] = [
  { beats: 4, noteValue: 4, display: '4/4' },
  { beats: 3, noteValue: 4, display: '3/4' },
  { beats: 2, noteValue: 4, display: '2/4' },
  { beats: 1, noteValue: 4, display: '1/4' },
  { beats: 2, noteValue: 2, display: '2/2' },
  { beats: 6, noteValue: 8, display: '6/8' },
  { beats: 9, noteValue: 8, display: '9/8' },
  { beats: 12, noteValue: 8, display: '12/8' },
  { beats: 5, noteValue: 4, display: '5/4' },
  { beats: 7, noteValue: 8, display: '7/8' },
];

/** Name of the preset the current accents match, or 'Custom'. */
export const findActivePreset = (
  presets: ReturnType<typeof getPresetsForTimeSignature>,
  accents: AccentLevel[]
): string =>
  presets.find(
    preset =>
      preset.pattern.length === accents.length &&
      preset.pattern.every((level, index) => level === accents[index])
  )?.name ?? 'Custom';
