import { AccentLevel } from '../../types/MetronomeTypes';
import { getDefaultAccentPattern, getPresetsForTimeSignature } from '../timeSignatureUtils';

const names = (beats: number, noteValue: number) =>
  getPresetsForTimeSignature(beats, noteValue).map(preset => preset.name);

describe('accents for any meter', () => {
  it.each([
    [11, 8, ['3+3+3+2', '2+2+2+2+3']],
    [10, 8, ['3+3+2+2', '2+2+2+2+2']],
    [8, 8, ['3+3+2', '2+2+2+2']],
    [13, 16, ['3+3+3+2+2', '4+4+3+2']],
    [15, 16, ['3+3+3+3+3', '4+4+4+3']],
  ])('groups %s/%s', (beats, noteValue, groups) => {
    expect(names(beats, noteValue)).toEqual([...groups, 'Downbeat', 'All Beats']);
  });

  it('keeps the named presets of the common meters', () => {
    expect(names(7, 8)[0]).toBe('2+2+3 Balkan');
  });

  it('fits every pattern to its bar, starting with an accent by default', () => {
    for (const noteValue of [2, 4, 8, 16]) {
      for (let beats = 1; beats <= 24; beats++) {
        const presets = getPresetsForTimeSignature(beats, noteValue);
        presets.forEach(({ pattern }) => expect(pattern).toHaveLength(beats));
        expect(new Set(presets.map(preset => preset.name)).size).toBe(presets.length);
        const accents = getDefaultAccentPattern(beats, noteValue);
        expect(accents).toHaveLength(beats);
        expect(accents[0]).toBe(AccentLevel.Accent);
      }
    }
  });
});
