/**
 * Timing guard. Runs the real engine and sample source against a simulated
 * audio clock and checks when each click would be heard. Part of the build, so
 * a change that breaks the pulse cannot be released.
 */

import { OutputSourceRegistry } from '../../output/OutputSourceRegistry';
import { SampleAudioSource } from '../../output/SampleAudioSource';
import { AccentLevel, SubdivisionType } from '../../types/MetronomeTypes';
import { Metronome } from '../Metronome';

/** The test sample is silent up to here, as real ones can be slow to start */
const ATTACK = 0.005;

interface Click {
  /** When its attack is heard, not when the sample starts */
  time: number;
  cancelled: boolean;
  /** Belongs to the second pulse of a polyrhythm */
  second: boolean;
  /** When a later click cuts it off */
  cutAt: number;
}

let clicks: Click[] = [];
let contexts: FakeAudioContext[] = [];

class FakeAudioContext {
  private origin = Date.now();
  /** Set while the clock stands still, as iOS leaves it after an interruption */
  private stoppedAt: number | null = null;
  resumeWorks = true;
  outputLatency = 0.02;
  /** How far the hardware's own count is from the context's clock */
  timestampOffset = 0;
  destination = {};
  state = 'running';
  sampleRate = 48000;
  onstatechange: (() => void) | null = null;

  constructor() {
    contexts.push(this);
  }

  interrupt(state: string, resumeWorks: boolean) {
    this.stoppedAt = this.currentTime;
    this.resumeWorks = resumeWorks;
    this.state = state;
    this.onstatechange?.();
  }

  get currentTime(): number {
    if (this.stoppedAt !== null) return this.stoppedAt;
    return (Date.now() - this.origin) / 1000;
  }
  getOutputTimestamp() {
    return {
      contextTime: this.currentTime - this.outputLatency + this.timestampOffset,
      performanceTime: performance.now(),
    };
  }
  createGain() {
    return { connect: vi.fn(), disconnect: vi.fn(), gain: { value: 1 } };
  }
  createBuffer(_channels: number, length: number) {
    return { duration: 0.1, getChannelData: () => new Float32Array(length) };
  }
  decodeAudioData() {
    const data = new Float32Array(this.sampleRate * 0.17).fill(0.2, this.sampleRate * ATTACK);
    return Promise.resolve({
      duration: 0.17,
      length: data.length,
      numberOfChannels: 1,
      sampleRate: this.sampleRate,
      getChannelData: () => data,
    });
  }
  createBufferSource() {
    const click: Click = { time: -1, cancelled: false, second: false, cutAt: Infinity };
    const playbackRate = { value: 1 };
    return {
      buffer: null,
      onended: null,
      playbackRate,
      connect: vi.fn(),
      stop: (time = 0) => {
        click.cutAt = time;
      },
      start: (time: number) => {
        click.time = time + ATTACK / playbackRate.value;
        click.second = playbackRate.value === 0.5;
        clicks.push(click);
      },
      disconnect: () => {
        click.cancelled = true;
      },
    };
  }
  resume(): Promise<void> {
    if (!this.resumeWorks) return new Promise(() => {});
    if (this.stoppedAt !== null) this.origin = Date.now() - this.stoppedAt * 1000;
    this.stoppedAt = null;
    this.state = 'running';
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
    contexts = [];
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

  it.each<[SubdivisionType, number[]]>([
    ['triplet', [0, 1 / 3, 2 / 3]],
    ['triplet:101', [0, 2 / 3]],
    ['triplet:011', [1 / 3, 2 / 3]],
    ['eighth:01', [1 / 2]],
    ['sixteenth:1011', [0, 1 / 2, 3 / 4]],
    ['sixteenth:0101', [1 / 4, 3 / 4]],
  ])('plays %s exactly on its steps for ten minutes', async (subdivision, steps) => {
    const beat = 60 / 137;
    await start(137, subdivision);
    await play(600);
    const times = heard().map(click => click.time - 0.06);
    expect(times.length).toBeGreaterThan(1300 * steps.length);
    const worst = times.reduce((max, time, i) => {
      const expected = (Math.floor(i / steps.length) + steps[i % steps.length]) * beat;
      return Math.max(max, Math.abs(time - expected));
    }, 0);
    expect(worst).toBeLessThan(0.000001);
  });

  it.each([
    [3, 4],
    [4, 3],
    [5, 4],
    [2, 1],
    [7, 11],
    [16, 24],
  ])('plays %s against %s exactly for ten minutes', async (pulses, beats) => {
    const beat = 60 / 137;
    await start(137);
    await metronome.stop();
    clicks = [];
    metronome.setTimeSignature({ beats, noteValue: 4 });
    metronome.setPolyrhythm(pulses);
    await metronome.start();
    const first = now() + 0.06;
    await play(600);

    const second = heard().filter(click => click.second);
    const main = heard().filter(click => !click.second);
    expect(main).toHaveLength(Math.floor((600 - 0.06) / beat) + 1);
    const worst = (list: Click[], spacing: number) =>
      list.reduce((max, { time }, i) => Math.max(max, Math.abs(time - first - i * spacing)), 0);
    expect(worst(main, beat)).toBeLessThan(0.000001);
    expect(worst(second, (beat * beats) / pulses)).toBeLessThan(0.000001);
    expect(second.length).toBeGreaterThan((main.length * pulses) / beats - 1);
    // On beat 1 both sound: neither silences the other
    main.forEach(click => expect(click.cutAt).toBeGreaterThan(click.time));
    second.forEach(click => expect(click.cutAt).toBeGreaterThan(click.time));
  });

  it('keeps a polyrhythm together when the tempo changes mid-bar', async () => {
    await start(60);
    metronome.setPolyrhythm(3); // from the next beat
    await play(5.5); // beats 1 to 4 and 1 to 2 have sounded, at 0 to 5
    metronome.setTempo(120); // from beat 3, at 6
    await play(3);
    const second = heard()
      .filter(click => click.second)
      .map(click => click.time - 0.06);
    // One bar at 60, then a pulse on beats 1 and 2.33, one on 3.67, and the next bar
    [0, 4 / 3, 8 / 3, 4, 4 + 4 / 3, 6 + 2 / 3 / 2, 7].forEach((time, i) =>
      expect(second[i]).toBeCloseTo(time, 6)
    );
  });

  it('starts a saved setup on the next beat, exactly in time', async () => {
    const beats: number[] = [];
    await start(60);
    metronome.onBeatHeard(event => beats.push(event.beatNumber));
    await play(2.5); // beats 1 to 3 have sounded, at 0 to 2
    // The same calls, in the same order, as opening a setup makes
    metronome.setTempo(120);
    metronome.setTimeSignature({ beats: 7, noteValue: 8 });
    metronome.setAccents([1, 0, 0, 1, 0, 1, 0]);
    metronome.setSubdivision('eighth');
    metronome.setPolyrhythm(2);
    await play(6);

    const main = heard()
      .filter(click => !click.second)
      .map(click => click.time - 0.06);
    main.slice(0, 3).forEach((time, i) => expect(time).toBeCloseTo(i, 6));
    main.slice(3).forEach((time, i) => expect(time).toBeCloseTo(3 + i / 4, 6));
    const second = heard()
      .filter(click => click.second)
      .map(click => click.time - 0.06);
    second.forEach((time, i) => expect(time).toBeCloseTo(3 + i * 1.75, 6));
    expect(second.length).toBeGreaterThanOrEqual(3);
    // Shown from beat 3, the first one planned after the listener was added
    expect(beats.slice(0, 9)).toEqual([3, 1, 2, 3, 4, 5, 6, 7, 1]);
  });

  it('shows both pulses as they are heard, and goes quiet when turned off', async () => {
    const beats: number[] = [];
    const pulses: number[] = [];
    await start(120);
    metronome.onBeatHeard(event => beats.push(event.beatNumber));
    metronome.onPolyrhythmHeard(event => pulses.push(event.polyrhythmBeat ?? 0));
    metronome.setPolyrhythm(3);
    await play(3.9); // two bars
    expect(beats).toEqual([1, 2, 3, 4, 1, 2, 3, 4]);
    expect(pulses).toEqual([1, 2, 3, 1, 2, 3]);
    metronome.setPolyrhythm(0);
    await play(0.2);
    clicks = clicks.filter(click => click.time > now());
    await play(4);
    expect(heard().some(click => click.second)).toBe(false);
  });

  it('changes pattern on the next beat, without a gap or a doubled click', async () => {
    await start(60, 'triplet');
    await play(1.5); // beats at 0.06 and 1.06
    metronome.setSubdivision('sixteenth:0111');
    await play(1.5);
    const times = heard().map(click => click.time - 0.06);
    [0, 1 / 3, 2 / 3, 1, 4 / 3, 5 / 3, 2.25, 2.5, 2.75].forEach((time, i) =>
      expect(times[i]).toBeCloseTo(time, 6)
    );
  });

  it('still shows a beat that rests', async () => {
    const shown: number[] = [];
    await start(120, 'eighth:01');
    metronome.onBeatHeard(event => shown.push(event.beatNumber));
    await play(6);
    expect(shown.slice(0, 6)).toEqual([1, 2, 3, 4, 1, 2]);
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

  it('keeps the grid and counts whole bars in a long odd meter', async () => {
    const beats: number[] = [];
    await start(137, 'triplet:101');
    metronome.setTimeSignature({ beats: 23, noteValue: 16 });
    metronome.onBeatHeard(event => beats.push(event.beatNumber));
    await play(600);
    expect(worstError(60 / 137 / 3)).toBeLessThan(0.000001);
    expect(Math.max(...beats)).toBe(23);
    beats.slice(1).forEach((beat, i) => expect(beat).toBe(beats[i] === 23 ? 1 : beats[i] + 1));
  });

  it.each([0, -0.4, -0.2, 0.2])(
    'shows each beat as it is heard when the hardware clock is %s seconds off',
    async offset => {
      const lags: number[] = [];
      await start(120);
      contexts[0].timestampOffset = offset;
      metronome.onBeatHeard(event =>
        lags.push(contexts[0].currentTime - contexts[0].outputLatency - event.timestamp)
      );
      await play(6);
      expect(lags.length).toBeGreaterThan(5);
      lags.slice(1).forEach(lag => expect(Math.abs(lag)).toBeLessThan(0.035));
    }
  );

  it('plays on when an interrupted context resumes', async () => {
    await start(120);
    await play(2);
    contexts[contexts.length - 1].interrupt('interrupted', true);
    await play(3);
    expect(contexts).toHaveLength(1);
    expect(worstError(0.5)).toBeLessThan(0.000001);
    expect(heard().length).toBeGreaterThan(8);
  });

  it.each(['interrupted', 'suspended', 'running'])(
    'replaces a context that is stuck while %s',
    async state => {
      await start(120);
      await play(2);
      contexts[0].interrupt(state, false);
      clicks = [];
      await play(2.7);
      expect(contexts).toHaveLength(2);
      await play(4);
      expect(heard().length).toBeGreaterThanOrEqual(8);
      expect(worstError(0.5)).toBeLessThan(0.000001);
    }
  );

  it('uses the next touch when the replacement is refused too', async () => {
    await start(120);
    await play(1);
    contexts[0].interrupt('interrupted', false);
    await play(2.6);
    contexts[1].interrupt('suspended', false);
    await play(1);
    clicks = [];
    document.dispatchEvent(new Event('touchend'));
    expect(contexts).toHaveLength(3);
    await play(2.2);
    expect(heard().length).toBeGreaterThanOrEqual(4);
  });

  it('starts on a new context after an interruption, even if resume never answers', async () => {
    await start(120);
    await metronome.stop();
    contexts[0].interrupt('interrupted', false);
    clicks = [];
    await metronome.start();
    expect(contexts).toHaveLength(2);
    await play(2);
    expect(heard()).toHaveLength(4);
  });

  describe('pause and play from outside the page', () => {
    const commands: string[] = [];
    beforeEach(() => {
      commands.length = 0;
      // As the app does: follow the command
      metronome.onSystemPlayback(command => {
        commands.push(command);
        if (command === 'pause') metronome.stop();
        else metronome.start();
      });
    });
    /** The lock screen acts on the context itself, not through the page. */
    const pressPause = () => contexts[0].interrupt('suspended', true);
    const pressPlay = async () => {
      await contexts[0].resume();
      contexts[0].onstatechange?.();
      await play(0);
    };

    it('stays paused, then starts again on beat 1', async () => {
      await start(120);
      await play(2.2);
      pressPause();
      const before = heard().length;
      await play(5);
      expect(metronome.isPlaying()).toBe(false);
      expect(heard()).toHaveLength(before);

      const beats: number[] = [];
      metronome.onTick(event => beats.push(event.beatNumber));
      await pressPlay();
      expect(metronome.isPlaying()).toBe(true);
      expect(beats[0]).toBe(1);
      await play(2);
      expect(heard()).toHaveLength(before + 4);
      expect(contexts).toHaveLength(1);
      expect(commands).toEqual(['pause', 'play']);
    });

    it('still resumes by itself after an interruption', async () => {
      await start(120);
      await play(2);
      contexts[0].interrupt('interrupted', true);
      await play(2);
      expect(metronome.isPlaying()).toBe(true);
      expect(commands).toEqual([]);
    });

    it('does not start twice when Start is pressed in the app after a lock screen pause', async () => {
      await start(120);
      await play(1);
      pressPause();
      await metronome.start();
      contexts[0].onstatechange?.();
      expect(commands).toEqual(['pause']);
      expect(metronome.isPlaying()).toBe(true);
    });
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
