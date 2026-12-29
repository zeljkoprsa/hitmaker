import { logger } from '../../utils/logger';
import { OutputSourceConfig } from '../interfaces/IOutputSource';
import { ITickEvent } from '../interfaces/ITickEvent';
import { MetronomeConfig, AccentLevel } from '../types/MetronomeTypes';
import { getSecondPulseSample, getSoundById } from '../types/SoundTypes';

import { BaseOutputSource } from './BaseOutputSource';
import { ScheduledVoices } from './ScheduledVoices';
import { getSharedAudioContext } from './sharedAudioContext';

/** Waits before each new attempt at loading a sample, in milliseconds */
const LOAD_RETRY_DELAYS = [250, 1000];

interface SampleAudioConfig {
  volume?: number;
  muted?: boolean;
  soundId?: string;
}

/** Brings the second pulse level with the main click */
const SECOND_PULSE_GAIN = 0.6;

/**
 * Audio output source implementation for playing pre-recorded samples.
 * Handles loading, caching, and playing audio samples with precise timing.
 */
export class SampleAudioSource extends BaseOutputSource {
  private audioContext: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private voices = new ScheduledVoices();
  /** The second pulse of a polyrhythm. Kept apart, as each new click cuts off
   *  the one before it in the same voice, and both pulses start on beat 1. */
  private secondVoices = new ScheduledVoices();
  private secondGain: GainNode | null = null;
  private sampleBuffers: Map<string, AudioBuffer> = new Map();
  private currentSoundId: string = 'metronome-quartz';
  private isLoading: boolean = false;
  private audioConfig: SampleAudioConfig;
  private isMobile: boolean = false;
  /** The most recently scheduled click voice. A metronome is monophonic, so
   *  the previous click is cut at the next one's onset — overlapping sample
   *  tails can't sum through the shared gain node into a louder transient
   *  (JAK-58). Cleared when a voice ends naturally. */
  private lastSource: AudioBufferSourceNode | null = null;

  constructor(config: OutputSourceConfig) {
    super({ ...config, type: 'sample' });
    this.audioConfig = {
      volume: 1.0,
      muted: false,
      soundId: 'metronome-quartz',
      ...(config.options as SampleAudioConfig),
    };

    // Detect mobile device for optimization
    this.isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
  }

  protected async initializeImpl(_config: OutputSourceConfig): Promise<void> {
    try {
      this.ensureOutput();

      // Set initial sound
      if (this.audioConfig.soundId) {
        await this.setSound(this.audioConfig.soundId);
      }

      // Log latency information
      const baseLatency = this.audioContext?.baseLatency || 0;
      const outputLatency = this.audioContext?.outputLatency || 0;
      const totalLatency = baseLatency + outputLatency;

      logger.info(
        `Sample Audio latency: ${totalLatency * 1000}ms (base: ${baseLatency * 1000}ms, output: ${outputLatency * 1000}ms)`
      );

      if (totalLatency > 0.02) {
        // 20ms threshold
        logger.warn(`High audio latency detected: ${totalLatency * 1000}ms`);
      }
    } catch (error) {
      logger.error('Error initializing SampleAudioSource:', error);
      throw error;
    }
  }

  /**
   * Set the current sound to use for playback
   * @param soundId ID of the sound to use
   */
  async setSound(soundId: string): Promise<void> {
    try {
      this.isLoading = true;

      const sound = getSoundById(soundId);
      if (!sound || sound.type !== 'sample') {
        throw new Error(`Invalid sample sound ID: ${soundId}`);
      }

      if (!sound.highSample || !sound.lowSample) {
        throw new Error(`Sample sound ${soundId} is missing sample paths`);
      }

      this.ensureOutput();

      // Load the samples if they're not already cached
      if (!this.sampleBuffers.has(sound.highSample)) {
        const highBuffer = await this.loadSample(sound.highSample);
        this.sampleBuffers.set(sound.highSample, highBuffer);
      }

      if (!this.sampleBuffers.has(sound.lowSample)) {
        const lowBuffer = await this.loadSample(sound.lowSample);
        this.sampleBuffers.set(sound.lowSample, lowBuffer);
      }

      this.currentSoundId = soundId;
      this.audioConfig.soundId = soundId;
      this.loadSecondPulse(soundId).catch(error =>
        logger.warn('Could not load the second pulse:', error)
      );
      logger.info(`Successfully set sound to ${soundId}`);
    } catch (error) {
      logger.error('Error setting sound:', error);
      throw error;
    } finally {
      this.isLoading = false;
    }
  }

  /** Not waited for, so it can never hold up or break the main click. */
  private async loadSecondPulse(soundId: string): Promise<void> {
    const url = getSecondPulseSample(soundId);
    if (!this.sampleBuffers.has(url)) this.sampleBuffers.set(url, await this.loadSample(url));
  }

  /**
   * Load an audio sample from a URL, retrying if it fails.
   * Throws when it cannot be loaded: a silent stand-in would drop beats, while
   * an error keeps the previous sound or the built-in click playing.
   */
  private async loadSample(url: string): Promise<AudioBuffer> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.fetchSample(url);
      } catch (error) {
        if (attempt >= LOAD_RETRY_DELAYS.length) throw error;
        logger.warn(`Retrying sample ${url}:`, error);
        await new Promise(resolve => setTimeout(resolve, LOAD_RETRY_DELAYS[attempt]));
      }
    }
  }

  private async fetchSample(url: string): Promise<AudioBuffer> {
    if (!this.audioContext) {
      throw new Error('AudioContext not initialized');
    }

    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to load sample: ${url}`);
    }

    const audioBuffer = await this.audioContext.decodeAudioData(await response.arrayBuffer());
    // Apply mobile optimization if needed
    return this.isMobile ? this.optimizeBufferForMobile(audioBuffer) : audioBuffer;
  }

  /**
   * Optimize an audio buffer for mobile devices by reducing its size
   * @param buffer Original audio buffer
   * @returns Optimized audio buffer
   */
  private optimizeBufferForMobile(buffer: AudioBuffer): AudioBuffer {
    if (!this.audioContext) {
      return buffer;
    }

    // For mobile, we can use a lower sample rate or shorter duration if needed
    // This is a simple implementation that just returns the original buffer
    // In a more advanced implementation, we could downsample or trim the buffer

    return buffer;
  }

  /**
   * Get the loading status of the audio samples
   * @returns True if samples are currently being loaded
   */
  getLoadingStatus(): boolean {
    return this.isLoading;
  }

  /**
   * Preload all samples for the current sound
   */
  async preloadSamples(): Promise<void> {
    const sound = getSoundById(this.currentSoundId);
    if (!sound || sound.type !== 'sample') {
      return;
    }

    try {
      this.isLoading = true;

      if (sound.highSample && !this.sampleBuffers.has(sound.highSample)) {
        const highBuffer = await this.loadSample(sound.highSample);
        this.sampleBuffers.set(sound.highSample, highBuffer);
      }

      if (sound.lowSample && !this.sampleBuffers.has(sound.lowSample)) {
        const lowBuffer = await this.loadSample(sound.lowSample);
        this.sampleBuffers.set(sound.lowSample, lowBuffer);
      }
    } finally {
      this.isLoading = false;
    }
  }

  protected async disposeImpl(): Promise<void> {
    // The context is shared, so the engine closes it
    this.cancelPending();
    this.gainNode?.disconnect?.();
    this.audioContext = null;
    this.gainNode = null;
    this.secondGain = null;
    this.sampleBuffers.clear();
  }

  /** Connects this source to the shared clock, again if that context was replaced. */
  private ensureOutput(): void {
    const context = getSharedAudioContext();
    if (this.audioContext === context && this.gainNode) return;

    this.audioContext = context;
    this.gainNode = context.createGain();
    this.gainNode.connect(context.destination);
    this.secondGain = context.createGain();
    this.secondGain.gain.value = SECOND_PULSE_GAIN;
    this.secondGain.connect(this.gainNode);
    this.voices.clear();
    this.secondVoices.clear();
    this.lastSource = null;
    this.setVolume(this.audioConfig.volume ?? 1.0);
    this.setMuted(this.audioConfig.muted || false);
  }

  cancelPending(from?: number): void {
    if (this.audioContext) {
      const time = from ?? this.audioContext.currentTime;
      this.voices.cancelAfter(time);
      this.secondVoices.cancelAfter(time);
    }
    this.lastSource = this.voices.latest();
  }

  protected async processTickImpl(event: ITickEvent): Promise<void> {
    this.ensureOutput();
    if (!this.audioContext || !this.gainNode || !this._isEnabled) {
      logger.debug('Skipping tick - audioContext, gainNode, or enabled state issue');
      return;
    }

    // Resume audio context if it's suspended
    // Not awaited: a click held back here could play on a later context
    if (this.audioContext.state === 'suspended') {
      logger.debug('Resuming suspended audio context');
      this.audioContext.resume().catch(e => logger.warn('Could not resume audio context:', e));
    }

    if (event.polyrhythmBeat) {
      this.playSecondPulse(event.timestamp);
      return;
    }

    // Handle AccentLevel Logic
    if (event.accentLevel === AccentLevel.Mute) {
      // logger.debug(`Skipping muted beat`);
      return;
    }

    const isAccented = event.accentLevel === AccentLevel.Accent;

    logger.debug(
      `Processing tick with sound ID: ${this.currentSoundId}, isAccented: ${isAccented}`
    );

    // Play the click
    this.playClick(event.timestamp, isAccented);
  }

  private playSecondPulse(time: number): void {
    const highSample = getSoundById(this.currentSoundId)?.highSample ?? '';
    const buffer =
      this.sampleBuffers.get(getSecondPulseSample(this.currentSoundId)) ??
      this.sampleBuffers.get(highSample);
    if (!this.audioContext || !this.secondGain || !buffer) return;

    const source = this.audioContext.createBufferSource();
    source.buffer = buffer;
    source.connect(this.secondGain);
    const startTime = Math.max(this.audioContext.currentTime, time);
    source.start(startTime);
    this.secondVoices.add(source, startTime);
    source.onended = () => this.secondVoices.remove(source);
  }

  /**
   * Plays a sample at the specified time
   * @param time Time to play the sample
   * @param isAccented Whether to play the accented (high) sample
   */
  private playClick(time: number, isAccented: boolean): void {
    logger.debug(
      `playClick called with time=${time}, isAccented=${isAccented}, enabled=${this._isEnabled}`
    );

    if (!this.audioContext || !this.gainNode) {
      logger.warn('Cannot play click - audioContext or gainNode is null');
      return;
    }

    // Muting is left to the gain node, so unmuting is heard at once
    const sound = getSoundById(this.currentSoundId);
    if (!sound) {
      logger.warn(`Cannot play click - sound ID ${this.currentSoundId} not found`);
      return;
    }

    if (sound.type !== 'sample') {
      logger.warn(`Cannot play click - sound type is not 'sample'`);
      return;
    }

    // Determine which sample to play
    const samplePath = isAccented ? sound.highSample : sound.lowSample;
    if (!samplePath) {
      logger.warn('Cannot play click - sample path is missing');
      return;
    }

    // Get the buffer from cache
    const buffer = this.sampleBuffers.get(samplePath);
    if (!buffer) {
      logger.warn(`Cannot play click - buffer not found for path: ${samplePath}`);
      return;
    }

    logger.debug(
      `Playing ${isAccented ? 'accented' : 'regular'} click with sound: ${this.currentSoundId}, path: ${samplePath}, buffer duration: ${buffer.duration}s`
    );

    try {
      // Create buffer source
      const source = this.audioContext.createBufferSource();
      source.buffer = buffer;
      source.connect(this.gainNode);

      // Schedule the click
      const currentTime = this.audioContext.currentTime;
      const scheduledTime = Math.max(currentTime, time);

      logger.debug(
        `Scheduling click at time=${scheduledTime} (current=${currentTime}, requested=${time})`
      );

      // Monophonic click (JAK-58): cut the previous voice exactly at this
      // one's onset. This truncates only when the previous click is still
      // ringing at the new onset (e.g. the crowded beats at a tempo-change
      // boundary); at normal spacing the previous voice has already ended
      // and its natural decay is untouched.
      if (this.lastSource) {
        try {
          this.lastSource.stop(scheduledTime);
        } catch {
          // Already stopped/ended — nothing to cut
        }
      }

      source.start(scheduledTime);
      this.lastSource = source;
      this.voices.add(source, scheduledTime);

      source.onended = () => {
        this.voices.remove(source);
        if (this.lastSource === source) this.lastSource = null;
      };
    } catch (error) {
      logger.error('Error playing click:', error);
    }
  }

  protected async updateConfigImpl(config: MetronomeConfig): Promise<void> {
    // Update volume if provided
    if (typeof config.volume === 'number') {
      this.setVolume(config.volume);
    }

    // Update mute state if provided
    if (typeof config.muted === 'boolean') {
      this.setMuted(config.muted);
    }
  }

  /**
   * Set the volume level (0.0 to 1.0)
   */
  private setVolume(volume: number): void {
    if (!this.gainNode) return;

    // Clamp volume to valid range
    const clampedVolume = Math.max(0, Math.min(1, volume));
    this.audioConfig.volume = clampedVolume;

    // Only update gain if not muted
    if (!this.audioConfig.muted) {
      this.gainNode.gain.value = clampedVolume;
    }
  }

  /**
   * Set the muted state
   */
  private setMuted(muted: boolean): void {
    if (!this.gainNode) return;

    this.audioConfig.muted = muted;

    // Set gain to 0 if muted, otherwise to current volume
    this.gainNode.gain.value = muted ? 0 : this.audioConfig.volume || 0;
  }

  /**
   * Get the current volume level (0.0 to 1.0)
   */
  getVolume(): number {
    return this.audioConfig.volume || 0;
  }

  /**
   * Get the current muted state
   */
  isMuted(): boolean {
    return this.audioConfig.muted || false;
  }

  /**
   * Get the current sound ID
   */
  getCurrentSoundId(): string {
    return this.currentSoundId;
  }
}
