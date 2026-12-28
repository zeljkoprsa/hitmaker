/**
 * Timing guard. Runs the real engine and sample source against a simulated
 * audio clock and checks when each click would be heard. Part of the build, so
 * a change that breaks the pulse cannot be released.
 */

import { OutputSourceRegistry } from '../../output/OutputSourceRegistry';
import { SampleAudioSource } from '../../output/SampleAudioSource';
import { AccentLevel, SubdivisionType } from '../../types/MetronomeTypes';
import { Metronome } from '../Metronome';

interface Click {
  time: number;
  cancelled: boolean;
}

let clicks: Click[] = [];

class FakeAudioContext {
  private origin = Date.now();
  destination = {};
  state = 'running';
  sampleRate = 44100;
  onstatechange = null;

  get currentTime() {
    return (Date.now() - this.origin) / 1000;
  }
  createGain() {
    return { connect: vi.fn(), disconnect: vi.fn(), gain: { value: 1 } };
  }
  createBuffer(_channels: number, length: number) {
    return { duration: 0.1, getChannelData: () => new Float32Array(length) };
  }
  decodeAudioData() {
    return Promise.resolve({ duration: 0.17 });
  }
  createBufferSource() {
    const click: Click = { time: -1, cancelled: false };
    return {
      buffer: null,
      onended: null,
      connect: vi.fn(),
      stop: vi.fn(),
      start: (time: number) => {
        click.time = time;
        clicks.push(click);
      },
      disconnect: () => {
        click.cancelled = true;
      },
    };
  }
  resume() {
    return Promise.resolve();
  }
  close() {
    this.state = 'closed';
    return Promise.resolve();
  }
}

const SAMPLE = { id: 'sample', type: 'sample' as const, enabled: true, options: {} };

describe('timing', () => {
  let metronome: Metronome;
  const registry = OutputSourceRegistry.getInstance();

  const now = () => (metronome as any).audioContext.currentTime as number;
  const heard = () => clicks.filter(click => !click.cancelled && click.time <= now());
  const gaps = (times: number[]) => times.slice(1).map((time, i) => time - times[i]);
  const play = (seconds: number) => vi.advanceTimersByTimeAsync(seconds * 1000);
  /** Time passes for the audio clock while the page runs nothing. */
  const freeze = (seconds: number) => vi.setSystemTime(Date.now() + seconds * 1000);

  const start = async (tempo: number, subdivision: SubdivisionType = 'quarter') => {
    await metronome.initialize({
      tempo,
      timeSignature: { beats: 4, noteValue: 4 },
      subdivision,
      accents: [AccentLevel.Accent, AccentLevel.Normal, AccentLevel.Normal, AccentLevel.Normal],
    });
    const source = new SampleAudioSource(SAMPLE);
    await source.initialize(SAMPLE);
    await registry.createSource('sample', source);
    registry.setActiveSource('sample');
    await metronome.start();
  };

  /** Worst distance in seconds between a click and the grid set by the first one. */
  const worstError = (spacing: number) => {
    const first = heard()[0].time;
    return heard().reduce((worst, { time }) => {
      const steps = Math.round((time - first) / spacing);
      return Math.max(worst, Math.abs(time - first - steps * spacing));
    }, 0);
  };

  beforeEach(() => {
    vi.useFakeTimers();
    clicks = [];
    (global as any).AudioContext = FakeAudioContext;
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)),
    } as Response);
    metronome = new Metronome();
  });

  afterEach(async () => {
    await metronome.dispose();
    await registry.removeSource('sample');
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('stays on the grid for an hour', async () => {
    await start(137);
    await play(3600);
    expect(heard()).toHaveLength(Math.floor((3600 - 0.06) / (60 / 137)) + 1);
    expect(worstError(60 / 137)).toBeLessThan(0.000001);
  });

  it('spaces sixteenths evenly at the fastest tempo', async () => {
    await start(500, 'sixteenth');
    await play(20);
    expect(worstError(60 / 500 / 4)).toBeLessThan(0.000001);
    expect(Math.max(...gaps(heard().map(click => click.time)))).toBeLessThan(0.0301);
  });

  it('plays every click through repeated 1.5 second freezes', async () => {
    await start(120);
    for (let i = 0; i < 10; i++) {
      await play(0.7);
      freeze(1.5);
    }
    await play(0.2);
    gaps(heard().map(click => click.time)).forEach(gap => expect(gap).toBeCloseTo(0.5, 6));
  });

  it('rejoins the same grid after a freeze it cannot cover', async () => {
    await start(120);
    await play(3);
    freeze(7.3);
    await play(3);
    expect(worstError(0.5)).toBeLessThan(0.000001);
    const times = heard().map(click => click.time);
    expect(new Set(times).size).toBe(times.length);
  });

  it('applies a tempo change from the next beat', async () => {
    await start(60);
    await play(2.5); // beats at 0.06, 1.06 and 2.06
    metronome.setTempo(120);
    await play(2);
    const times = heard().map(click => click.time);
    [0.06, 1.06, 2.06, 3.06, 3.56, 4.06].forEach((time, i) =>
      expect(times[i]).toBeCloseTo(time, 6)
    );
  });

  it('starts a new bar on the next beat when the time signature changes', async () => {
    const beats: number[] = [];
    await start(120);
    metronome.onTick(event => beats.push(event.beatNumber));
    await play(0.8); // beats 1 and 2 have sounded
    beats.length = 0;
    metronome.setTimeSignature({ beats: 3, noteValue: 4 });
    expect(beats.slice(0, 4)).toEqual([1, 2, 3, 1]);
    await play(3);
    expect(worstError(0.5)).toBeLessThan(0.000001);
  });

  it('goes quiet as soon as it is stopped', async () => {
    await start(60, 'sixteenth');
    await play(2.1);
    const before = heard().length;
    await metronome.stop();
    await play(3);
    expect(heard()).toHaveLength(before);
  });
});
