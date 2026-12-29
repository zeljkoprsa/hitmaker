import { configToPreferences, preferencesToConfig, toPolyrhythm } from '../UserPreferences';

const config = {
  tempo: 120,
  timeSignature: { beats: 4, noteValue: 4 },
  subdivision: 'triplet:101' as const,
  accents: [1, 0, 0, 0],
  volume: 1,
  muted: false,
  polyrhythm: 3,
};

describe('saved preferences', () => {
  it('brings a polyrhythm and note pattern back unchanged', () => {
    expect(preferencesToConfig(configToPreferences(config))).toEqual(config);
  });

  it('reads settings saved before polyrhythms as off', () => {
    const old = { ...configToPreferences(config), time_signature: { beats: 7, noteValue: 8 } };
    expect(preferencesToConfig(old)).toMatchObject({
      timeSignature: { beats: 7, noteValue: 8 },
      polyrhythm: 0,
    });
  });

  it.each([undefined, null, '3', 1, 2.5, 17, -4, NaN])('treats %s as off', value => {
    expect(toPolyrhythm(value)).toBe(0);
  });
});
