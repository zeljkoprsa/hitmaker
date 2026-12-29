import { formatNotes, parseNotes, toggleStep } from '../notePattern';

describe('note patterns', () => {
  it('reads plain note values as every step sounding', () => {
    expect(parseNotes('triplet')).toEqual({ note: 'triplet', steps: [true, true, true] });
    expect(parseNotes('quarter').steps).toEqual([true]);
  });

  it('reads rests, and writes them back the same', () => {
    expect(parseNotes('sixteenth:1011').steps).toEqual([true, false, true, true]);
    expect(formatNotes(parseNotes('sixteenth:1011'))).toBe('sixteenth:1011');
    expect(formatNotes(parseNotes('eighth:11'))).toBe('eighth');
  });

  it.each([undefined, null, 5, '', 'constructor', 'fifth:101'])('reads %s as quarters', value => {
    expect(formatNotes(parseNotes(value))).toBe('quarter');
  });

  it.each(['triplet:1', 'triplet:000', 'triplet:1x1', 'triplet:'])(
    'drops the broken pattern in %s',
    value => {
      expect(formatNotes(parseNotes(value))).toBe('triplet');
    }
  );

  it('turns steps on and off, but never the last one', () => {
    expect(toggleStep('eighth', 0)).toBe('eighth:01');
    expect(toggleStep('eighth:01', 0)).toBe('eighth');
    expect(toggleStep('eighth:01', 1)).toBe('eighth:01');
    expect(toggleStep('quarter', 0)).toBe('quarter');
  });
});
