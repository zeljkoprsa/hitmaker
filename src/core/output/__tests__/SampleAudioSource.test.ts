/**
 * SampleAudioSource.test.ts
 * Tests for the sample-based audio output source
 */

import { OutputSourceConfig } from '../../interfaces/IOutputSource';
import { ITickEvent } from '../../interfaces/ITickEvent';
import { AccentLevel } from '../../types/MetronomeTypes';
import { SampleAudioSource } from '../SampleAudioSource';
import { closeSharedAudioContext, getSharedAudioContext } from '../sharedAudioContext';

// Mock getSoundById function
// OutputSourceRegistry mock removed to use real implementation

// Mock Web Audio API
class MockAudioContext {
  currentTime = 0;
  destination = {};
  baseLatency = 0.005;
  state = 'running';

  createGain() {
    return {
      connect: vi.fn(),
      gain: { value: 1 },
    };
  }

  createBufferSource() {
    return {
      connect: vi.fn(),
      disconnect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
      buffer: null,
      onended: null,
      playbackRate: { value: 1 },
    };
  }

  decodeAudioData() {
    return Promise.resolve({
      duration: 0.2,
      length: 4,
      numberOfChannels: 2,
      sampleRate: 1000,
      // Two channels of a sample that reaches half its peak after 2 ms
      getChannelData: () => new Float32Array([0, 0.1, -0.3, 0.5]),
    });
  }

  resume() {
    this.state = 'running';
    return Promise.resolve();
  }

  suspend() {
    this.state = 'suspended';
    return Promise.resolve();
  }

  close() {
    return Promise.resolve();
  }

  // Simulate time passing
  advanceTime(seconds: number) {
    this.currentTime += seconds;
  }
}

// Mock fetch moved to beforeEach
describe('SampleAudioSource', () => {
  let sampleSource: SampleAudioSource;
  let mockAudioContext: MockAudioContext;

  beforeEach(() => {
    // Reset mocks
    vi.clearAllMocks();

    // Create mock audio context
    mockAudioContext = new MockAudioContext();
    (global as any).AudioContext = vi.fn(function () {
      return mockAudioContext;
    });

    // Mock fetch for loading audio samples
    vi.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      arrayBuffer: () => Promise.resolve(new ArrayBuffer(1000)),
    } as Response);

    // Create a new SampleAudioSource instance
    const config: OutputSourceConfig = {
      id: 'sample',
      type: 'sample',
      enabled: true,
      options: {
        volume: 1.0,
        muted: false,
        soundId: 'metronome-quartz',
      },
    };

    sampleSource = new SampleAudioSource(config);
  });

  afterEach(async () => {
    if (sampleSource) {
      await sampleSource.dispose();
    }
    await closeSharedAudioContext();
  });

  describe('initialization', () => {
    it('should initialize successfully', async () => {
      const config: OutputSourceConfig = {
        id: 'sample',
        type: 'sample',
        enabled: true,
        options: {
          volume: 1.0,
          muted: false,
          soundId: 'metronome-quartz',
        },
      };

      await expect(sampleSource.initialize(config)).resolves.not.toThrow();
    });

    it('should handle initialization errors', async () => {
      // Make AudioContext throw an error
      (global as any).AudioContext = vi.fn(function () {
        throw new Error('AudioContext initialization failed');
      });

      const config: OutputSourceConfig = {
        id: 'sample',
        type: 'sample',
        enabled: true,
        options: {
          volume: 1.0,
          muted: false,
          soundId: 'metronome-quartz',
        },
      };

      const errorSource = new SampleAudioSource(config);
      await expect(errorSource.initialize(config)).rejects.toThrow();
    });
  });

  describe('sound management', () => {
    beforeEach(async () => {
      const config: OutputSourceConfig = {
        id: 'sample',
        type: 'sample',
        enabled: true,
        options: {
          volume: 1.0,
          muted: false,
          soundId: 'metronome-quartz',
        },
      };

      await sampleSource.initialize(config);
    });

    it('should set sound successfully', async () => {
      await expect(sampleSource.setSound('electronic-click')).resolves.not.toThrow();
      expect(sampleSource.getCurrentSoundId()).toBe('electronic-click');
    });

    it('retries a sample that fails to load instead of going silent', async () => {
      vi.mocked(global.fetch).mockRejectedValueOnce(new Error('Network error'));
      await sampleSource.setSound('electronic-click');
      const played = Array.from((sampleSource as any).sampleBuffers.values());
      expect(played.every((buffer: any) => buffer.duration === 0.2)).toBe(true);
    });

    it('keeps the previous sound when a sample cannot be loaded', async () => {
      vi.useFakeTimers();
      vi.mocked(global.fetch).mockRejectedValue(new Error('Offline'));
      const change = expect(sampleSource.setSound('electronic-click')).rejects.toThrow('Offline');
      await vi.runAllTimersAsync();
      await change;
      vi.useRealTimers();
      expect(sampleSource.getCurrentSoundId()).toBe('metronome-quartz');
    });

    it('should handle invalid sound IDs', async () => {
      await expect(sampleSource.setSound('invalid-sound')).rejects.toThrow();
      // Sound ID should remain unchanged
      expect(sampleSource.getCurrentSoundId()).toBe('metronome-quartz');
    });
  });

  describe('tick processing', () => {
    beforeEach(async () => {
      const config: OutputSourceConfig = {
        id: 'sample',
        type: 'sample',
        enabled: true,
        options: {
          volume: 1.0,
          muted: false,
          soundId: 'metronome-quartz',
        },
      };

      await sampleSource.initialize(config);

      // Mock the sampleBuffers Map
      (sampleSource as any).sampleBuffers.set('/assets/sounds/metronome-quartz_hi.wav', {});
      (sampleSource as any).sampleBuffers.set('/assets/sounds/metronome-quartz_lo.wav', {});
    });

    it('should process regular beat ticks', async () => {
      const tickEvent: ITickEvent = {
        type: 'beat',
        timestamp: mockAudioContext.currentTime,
        beatNumber: 1,
        measureNumber: 1,
        tempo: 120,
        timeSignature: { beats: 4, noteValue: 4 },
        subdivision: 'quarter',
        accentLevel: AccentLevel.Normal,
        beatDuration: 500,
        nextTickTime: mockAudioContext.currentTime + 0.5,
      };

      // Spy on the playClick method
      const playClickSpy = vi.spyOn(sampleSource as any, 'playClick');

      await sampleSource.processTick(tickEvent);

      expect(playClickSpy).toHaveBeenCalledWith(tickEvent.timestamp, false);
    });

    it('should process accented beat ticks', async () => {
      const tickEvent: ITickEvent = {
        type: 'beat',
        timestamp: mockAudioContext.currentTime,
        beatNumber: 1,
        measureNumber: 1,
        tempo: 120,
        timeSignature: { beats: 4, noteValue: 4 },
        subdivision: 'quarter',
        accentLevel: AccentLevel.Accent,
        beatDuration: 500,
        nextTickTime: mockAudioContext.currentTime + 0.5,
      };

      // Spy on the playClick method
      const playClickSpy = vi.spyOn(sampleSource as any, 'playClick');

      await sampleSource.processTick(tickEvent);

      expect(playClickSpy).toHaveBeenCalledWith(
        tickEvent.timestamp,
        true // Should use accented (high) sample
      );
    });

    it('should process subdivision ticks', async () => {
      const tickEvent: ITickEvent = {
        type: 'beat',
        timestamp: mockAudioContext.currentTime,
        beatNumber: 1.5, // Fractional beat number indicates subdivision
        measureNumber: 1,
        tempo: 120,
        timeSignature: { beats: 4, noteValue: 4 },
        subdivision: 'eighth',
        accentLevel: AccentLevel.Normal, // Subdivisions are never accented
        beatDuration: 500,
        nextTickTime: mockAudioContext.currentTime + 0.5,
      };

      // Spy on the playClick method
      const playClickSpy = vi.spyOn(sampleSource as any, 'playClick');

      await sampleSource.processTick(tickEvent);

      expect(playClickSpy).toHaveBeenCalledWith(
        tickEvent.timestamp,
        false // Should use regular (low) sample for subdivision
      );
    });

    it('should handle suspended audio context', async () => {
      // Set audio context to suspended state
      mockAudioContext.state = 'suspended';

      const tickEvent: ITickEvent = {
        type: 'beat',
        timestamp: mockAudioContext.currentTime,
        beatNumber: 1,
        measureNumber: 1,
        tempo: 120,
        timeSignature: { beats: 4, noteValue: 4 },
        subdivision: 'quarter',
        accentLevel: AccentLevel.Normal,
        beatDuration: 500,
        nextTickTime: mockAudioContext.currentTime + 0.5,
      };

      // Spy on the resume method
      const resumeSpy = vi.spyOn(mockAudioContext, 'resume');

      await sampleSource.processTick(tickEvent);

      expect(resumeSpy).toHaveBeenCalled();
    });
  });

  describe('cancelling scheduled clicks', () => {
    const tickAt = (timestamp: number): ITickEvent => ({
      type: 'beat',
      timestamp,
      beatNumber: 1,
      measureNumber: 1,
      tempo: 120,
      timeSignature: { beats: 4, noteValue: 4 },
      subdivision: 'quarter',
      accentLevel: AccentLevel.Normal,
      beatDuration: 500,
      nextTickTime: timestamp + 0.5,
    });

    it('silences clicks still to come and lets the sounding one ring out', async () => {
      await sampleSource.initialize({ id: 'sample', type: 'sample', enabled: true });
      const createSpy = vi.spyOn(mockAudioContext, 'createBufferSource');

      await sampleSource.processTick(tickAt(0));
      await sampleSource.processTick(tickAt(0.5));
      await sampleSource.processTick(tickAt(1));
      mockAudioContext.advanceTime(0.1);

      sampleSource.cancelPending();

      const [sounding, next, last] = createSpy.mock.results.map(result => result.value);
      expect(sounding.disconnect).not.toHaveBeenCalled();
      expect(next.disconnect).toHaveBeenCalledTimes(1);
      expect(last.disconnect).toHaveBeenCalledTimes(1);
    });

    it('lands the attack on the beat, for the second pulse an octave lower too', async () => {
      await sampleSource.initialize({ id: 'sample', type: 'sample', enabled: true });
      const createSpy = vi.spyOn(mockAudioContext, 'createBufferSource');

      await sampleSource.processTick(tickAt(1));
      await sampleSource.processTick({ ...tickAt(1), polyrhythmBeat: 1 });

      const [main, second] = createSpy.mock.results.map(result => result.value);
      expect(main.start.mock.calls[0][0]).toBeCloseTo(0.998, 6);
      expect(second.playbackRate.value).toBe(0.5);
      expect(second.start.mock.calls[0][0]).toBeCloseTo(0.996, 6);
      expect(main.stop).not.toHaveBeenCalled();
    });

    it('plays on the shared clock and leaves it open when disposed', async () => {
      await sampleSource.initialize({ id: 'sample', type: 'sample', enabled: true });
      const closeSpy = vi.spyOn(mockAudioContext, 'close');

      expect((sampleSource as any).audioContext).toBe(getSharedAudioContext());
      await sampleSource.dispose();

      expect(closeSpy).not.toHaveBeenCalled();
    });
  });

  describe('volume and mute control', () => {
    beforeEach(async () => {
      const config: OutputSourceConfig = {
        id: 'sample',
        type: 'sample',
        enabled: true,
        options: {
          volume: 1.0,
          muted: false,
          soundId: 'metronome-quartz',
        },
      };

      await sampleSource.initialize(config);
    });

    it('should set volume correctly', () => {
      // Set volume to 0.5
      (sampleSource as any).setVolume(0.5);
      expect(sampleSource.getVolume()).toBe(0.5);

      // Test volume clamping (below 0)
      (sampleSource as any).setVolume(-0.5);
      expect(sampleSource.getVolume()).toBe(0);

      // Test volume clamping (above 1)
      (sampleSource as any).setVolume(1.5);
      expect(sampleSource.getVolume()).toBe(1);
    });

    it('should set muted state correctly', () => {
      // Set muted to true
      (sampleSource as any).setMuted(true);
      expect(sampleSource.isMuted()).toBe(true);

      // Set muted to false
      (sampleSource as any).setMuted(false);
      expect(sampleSource.isMuted()).toBe(false);
    });

    it('should update gain value based on volume and mute state', () => {
      const gainNode = (sampleSource as any).gainNode;

      // Set volume to 0.7 (not muted)
      (sampleSource as any).setVolume(0.7);
      expect(gainNode.gain.value).toBe(0.7);

      // Set muted to true
      (sampleSource as any).setMuted(true);
      expect(gainNode.gain.value).toBe(0);

      // Set muted to false (should restore volume)
      (sampleSource as any).setMuted(false);
      expect(gainNode.gain.value).toBe(0.7);
    });
  });
});
