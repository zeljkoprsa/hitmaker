/**
 * Metronome engine using Web Audio API
 * Designed for high precision timing with jitter ≤0.5ms
 * Supports tempo range: 30-500 BPM
 */

import { logger } from '../../utils/logger';
import { IOutputSource } from '../interfaces/IOutputSource';
import { ITickEvent } from '../interfaces/ITickEvent';
import { pauseNowPlayingTrack, playNowPlayingTrack } from '../output/nowPlayingTrack';
import { OutputSourceRegistry } from '../output/OutputSourceRegistry';
import { closeSharedAudioContext, getSharedAudioContext } from '../output/sharedAudioContext';
import {
  TimeSignature,
  SubdivisionType,
  MetronomeConfig,
  MetronomeState,
  AccentLevel,
} from '../types/MetronomeTypes';
import { getDefaultAccentPattern } from '../utils/timeSignatureUtils';
export type { MetronomeConfig, MetronomeState };

/** Gap between pressing Start and the first beat. A click asked for "now" is
 *  already late by the time the audio device picks it up. */
const START_DELAY = 0.06; // seconds

/** How far ahead beats are handed to the audio clock. They play even while the
 *  page is frozen or its timers are slowed down, so this is the longest stall
 *  the pulse survives. A settings change plans the beats again. */
const PLAN_AHEAD = 2; // seconds
const PLAN_INTERVAL = 100; // milliseconds

/** Beats due sooner than this are left alone when settings change. */
const REPLAN_MARGIN = 0.02; // seconds

/** A beat missed by more than this is skipped rather than played off the grid. */
const LATE_LIMIT = 0.01; // seconds

/** Checks in a row, one per PLAN_INTERVAL, that find the audio clock standing
 *  still before the context is asked to resume, and before it is replaced. */
const STALL_CHECKS = 7;
const REPLACE_CHECKS = 25;

/** How long to wait for a context to resume when starting, in milliseconds */
const RESUME_TIMEOUT = 1500;
const RETRY_TIMEOUT = 3000;

/** A state change reaches the screen about one frame after it is made. */
const DISPLAY_LEAD = 0.016; // seconds

/** Largest believable gap between the two ways of working out what is heard */
const TIMESTAMP_TOLERANCE = 0.03; // seconds

export type SystemPlaybackCommand = 'pause' | 'play';

const GESTURES = ['touchend', 'click', 'keydown'];

export class Metronome {
  private audioContext: AudioContext | null = null;
  private nextNoteTime: number = 0;
  private timerID: number | null = null;
  private currentBeat: number = 0;
  private currentMeasure: number = 1;
  private playing: boolean = false;
  /** Beats handed over but not due yet, oldest first */
  private plannedBeats: { time: number; beat: number; measure: number }[] = [];
  private lastTickTime: number = 0;

  private starting: boolean = false;
  private lastClockTime: number = -1;
  private stalledChecks: number = 0;
  /** The context may have gone silent, so the next start uses a new one */
  private clockSuspect: boolean = false;

  private systemPlaybackCallbacks: Set<(command: SystemPlaybackCommand) => void> = new Set();
  private pausedBySystem: boolean = false;
  private resumeRequested: boolean = false;

  // Audio output source registry
  private outputRegistry: OutputSourceRegistry;
  private audioSource: IOutputSource | null = null;

  private config: Required<MetronomeConfig> = {
    tempo: 120,
    timeSignature: { beats: 4, noteValue: 4 },
    subdivision: 'quarter',
    accents: [AccentLevel.Accent, AccentLevel.Normal, AccentLevel.Normal, AccentLevel.Normal],
    volume: 1.0,
    muted: false,
  };

  private tickCallbacks: Set<(event: ITickEvent) => void> = new Set();
  private beatHeardCallbacks: Set<(event: ITickEvent) => void> = new Set();
  /** Beats scheduled but not heard yet, oldest first */
  private unheardBeats: ITickEvent[] = [];
  private frameID: number | null = null;
  private errorHandlers: Set<(error: Error) => void> = new Set();
  private subscribers: Set<() => void> = new Set();

  constructor() {
    // Initialize properties only
    this.outputRegistry = OutputSourceRegistry.getInstance();
    logger.info('[Metronome] Constructor called');

    // Create audio context immediately if possible, but don't fail if we can't (browser policy)
    try {
      this.ensureAudioContext();
    } catch (e) {
      logger.warn('Could not create AudioContext in constructor:', e);
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleVisibilityChange);
      GESTURES.forEach(type => document.addEventListener(type, this.handleUserGesture, true));
    }
  }

  /** Points the engine at the shared clock, replacing a context that was closed. */
  private ensureAudioContext(): void {
    const context = getSharedAudioContext();
    if (this.audioContext === context) return;
    this.audioContext = context;
    this.setupAudioContextListeners();
  }

  private setupAudioContextListeners() {
    if (!this.audioContext) return;
    const context = this.audioContext;
    let previous = context.state as string;
    this.pausedBySystem = false;
    this.resumeRequested = false;

    context.onstatechange = () => {
      const state = context.state as string;
      const from = previous;
      previous = state;
      logger.info(`[Metronome] AudioContext state changed from ${from} to ${state}`);

      if (state === 'interrupted') this.clockSuspect = true;

      // Nothing here ever suspends the context, so going straight from running
      // to suspended means someone pressed pause outside the page.
      if (from === 'running' && state === 'suspended' && this.systemPlaybackCallbacks.size > 0) {
        this.pausedBySystem = true;
        this.notifySystemPlayback('pause');
        return;
      }

      if (state === 'running') {
        const pressedPlay = this.pausedBySystem && !this.resumeRequested;
        this.pausedBySystem = false;
        this.resumeRequested = false;
        if (pressedPlay && !this.playing && !this.starting) this.notifySystemPlayback('play');
        return;
      }

      if (this.playing && this.isInterrupted()) this.requestResume();
    };
  }

  private notifySystemPlayback(command: SystemPlaybackCommand): void {
    this.systemPlaybackCallbacks.forEach(callback => callback(command));
  }

  /**
   * Registers a callback for pause and play pressed outside the page, such as on
   * the iPhone lock screen. iOS applies those to the audio context directly and
   * never calls the page's Media Session handlers for web audio.
   */
  onSystemPlayback(callback: (command: SystemPlaybackCommand) => void): () => void {
    this.systemPlaybackCallbacks.add(callback);
    return () => {
      this.systemPlaybackCallbacks.delete(callback);
    };
  }

  /** iOS reports 'interrupted' after a call, a lock or a change of headphones. */
  private isInterrupted(): boolean {
    const state = this.audioContext?.state as string | undefined;
    return state === 'suspended' || state === 'interrupted';
  }

  private requestResume(): void {
    this.resumeRequested = true;
    this.audioContext?.resume().catch(e => logger.error('Could not resume audio context:', e));
  }

  private handleVisibilityChange = (): void => {
    if (document.visibilityState === 'visible') {
      this.stalledChecks = 0;
      if (this.playing && this.isInterrupted()) this.requestResume();
    } else if (navigator.maxTouchPoints > 0) {
      // A phone may take the audio away without saying so
      this.clockSuspect = true;
    }
  };

  /** Phones only give sound back during a touch, so use the next one. */
  private handleUserGesture = (): void => {
    if (this.playing && this.stalledChecks >= STALL_CHECKS) this.replaceAudioContext();
  };

  /**
   * Notices an audio clock that has stopped while playing. The context can
   * claim to be running and still be silent, so the clock itself is watched.
   */
  private checkClock(): void {
    if (!this.audioContext || document.visibilityState === 'hidden') return;

    const { currentTime } = this.audioContext;
    if (currentTime !== this.lastClockTime) {
      this.lastClockTime = currentTime;
      this.stalledChecks = 0;
      return;
    }

    this.stalledChecks++;
    if (this.stalledChecks === REPLACE_CHECKS) {
      this.replaceAudioContext();
      // Keep counting, so a touch can try again if this one stays silent too
      this.stalledChecks = REPLACE_CHECKS;
    } else if (this.stalledChecks % STALL_CHECKS === 0) {
      this.requestResume();
    }
  }

  /** Swaps a dead audio context for a new one. Playback goes on from beat 1. */
  private replaceAudioContext(): void {
    logger.warn('[Metronome] Replacing an audio context that went silent');
    this.cancelPending();
    if (this.audioContext) this.audioContext.onstatechange = null;
    closeSharedAudioContext().catch(e => logger.warn('Could not close audio context:', e));

    this.ensureAudioContext();
    this.requestResume();
    this.resetToFirstBeat();
    this.clockSuspect = false;
    this.planBeats();
  }

  private resetToFirstBeat(): void {
    this.currentBeat = 0;
    this.currentMeasure = 1;
    this.plannedBeats = [];
    this.unheardBeats = [];
    this.stalledChecks = 0;
    this.lastClockTime = this.audioContext?.currentTime ?? 0;
    this.nextNoteTime = this.lastClockTime + START_DELAY;
  }

  /** Resumes the context, giving up after a while: on iOS it may never answer. */
  private async resumeWithin(milliseconds: number): Promise<boolean> {
    const context = this.audioContext;
    if (!context) return false;
    this.resumeRequested = true;
    let timer = 0;
    const timeout = new Promise<boolean>(resolve => {
      timer = window.setTimeout(() => resolve(false), milliseconds);
    });
    try {
      return await Promise.race([context.resume().then(() => true), timeout]);
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Initializes the metronome with the provided configuration
   * @throws Error if initialization fails
   */
  async initialize(config: MetronomeConfig): Promise<void> {
    try {
      // Update configuration with defaults for missing values
      this.config = {
        tempo: config.tempo,
        timeSignature: config.timeSignature,
        subdivision: config.subdivision || 'quarter',
        accents: config.accents || [
          AccentLevel.Accent,
          AccentLevel.Normal,
          AccentLevel.Normal,
          AccentLevel.Normal,
        ],
        volume: config.volume ?? 1.0,
        muted: config.muted ?? false,
      };

      // Create audio context for timing purposes
      try {
        this.ensureAudioContext();
      } catch (e) {
        logger.error('Failed to create AudioContext during initialization:', e);
      }

      // Initialize the WebAudioSource through the registry
      this.audioSource = await this.outputRegistry.createSource({
        id: 'primary-audio',
        type: 'webAudio',
        enabled: true, // Explicitly enable the audio source
        options: {
          volume: this.config.volume,
          muted: this.config.muted,
        },
      });

      // Register error handler
      this.audioSource.onError(error => this.notifyError(error));

      // Make sure the audio source is enabled
      this.audioSource.setEnabled(true);

      // Update configuration on the audio source
      await this.outputRegistry.updateConfig(this.config);

      // Log audio context information
      if (this.audioContext) {
        const baseLatency = this.audioContext.baseLatency || 0;
        const outputLatency =
          (this.audioContext as AudioContext & { outputLatency?: number }).outputLatency || 0;
        const totalLatency = baseLatency + outputLatency;

        const totalLatencyMs = totalLatency * 1000;
        const baseLatencyMs = baseLatency * 1000;
        const outputLatencyMs = outputLatency * 1000;

        logger.info(
          `Audio latency: ${totalLatencyMs}ms (base: ${baseLatencyMs}ms, output: ${outputLatencyMs}ms)`
        );

        if (totalLatency > 0.02) {
          // 20ms threshold
          logger.warn(`High audio latency detected: ${totalLatency * 1000}ms`);
        }
      }
      this.notifyChange();
    } catch (error) {
      logger.error('Error initializing Metronome:', error);
      this.notifyError(error as Error);
      throw error;
    }
  }

  /**
   * Keeps the audio clock supplied with beats while playing
   */
  private scheduler(): void {
    if (!this.playing || !this.audioContext) return;

    this.checkClock();
    this.planBeats();
    this.timerID = window.setTimeout(() => this.scheduler(), PLAN_INTERVAL);
  }

  /** Hands over every beat due within PLAN_AHEAD. */
  private planBeats(): void {
    if (!this.playing || !this.audioContext) return;
    const now = this.audioContext.currentTime;

    while (this.plannedBeats.length > 0 && this.plannedBeats[0].time < now) {
      this.plannedBeats.shift();
    }

    while (this.nextNoteTime < now + PLAN_AHEAD) {
      // After a longer stall, rejoin the original grid instead of catching up
      if (this.nextNoteTime >= now - LATE_LIMIT) {
        this.plannedBeats.push({
          time: this.nextNoteTime,
          beat: this.currentBeat,
          measure: this.currentMeasure,
        });
        this.scheduleTick(this.nextNoteTime);
      }
      this.advanceNote();
    }
  }

  /** Takes back the beats still to come, so they can be planned again. */
  private rewindToNextBeat(): void {
    if (!this.playing || !this.audioContext) return;

    const earliest = this.audioContext.currentTime + REPLAN_MARGIN;
    const index = this.plannedBeats.findIndex(planned => planned.time >= earliest);
    if (index === -1) return;

    const { time, beat, measure } = this.plannedBeats[index];
    this.plannedBeats.length = index;
    this.cancelPending(time - 0.001);
    this.unheardBeats = this.unheardBeats.filter(event => event.timestamp < time);
    this.nextNoteTime = time;
    this.currentBeat = beat;
    this.currentMeasure = measure;
  }

  private cancelPending(from?: number): void {
    this.outputRegistry.getActiveSource()?.cancelPending?.(from);
    this.audioSource?.cancelPending?.(from);
  }

  /** Applies a changed sound or setting from the next beat on. */
  refresh(): void {
    this.rewindToNextBeat();
    this.planBeats();
  }

  /**
   * Schedules a tick at the specified time
   */
  private scheduleTick(time: number): void {
    if (!this.audioContext) return;

    // Determine accent level for this beat
    const accentLevel = this.config.accents[this.currentBeat] ?? AccentLevel.Normal;

    // Calculate beat duration in milliseconds
    const beatDuration = this.getBeatDuration();

    // Create tick event
    const tickEvent: ITickEvent = {
      type: 'beat',
      timestamp: time,
      beatNumber: this.currentBeat + 1, // 1-indexed for user display
      measureNumber: this.currentMeasure,
      tempo: this.config.tempo,
      timeSignature: { ...this.config.timeSignature },
      subdivision: this.config.subdivision,
      accentLevel,
      beatDuration,
      nextTickTime: time + 60 / this.config.tempo,
    };

    // Get the active audio source from the registry
    const activeSource = this.outputRegistry.getActiveSource();

    // Process tick on the active audio source
    if (activeSource) {
      logger.debug(
        `Processing tick with ACTIVE audio source type: ${activeSource.type}, ID: ${activeSource.id}, enabled: ${activeSource.isEnabled}`
      );
      activeSource.processTick(tickEvent).catch(error => {
        console.error('Error processing tick:', error);
        this.notifyError(error);
      });
    } else if (this.audioSource) {
      // Fall back to the original audio source if no active source is set
      logger.debug(
        `No active source found, falling back to original source type: ${this.audioSource.type}, ID: ${this.audioSource.id}, enabled: ${this.audioSource.isEnabled}`
      );
      this.audioSource.processTick(tickEvent).catch(error => {
        console.error('Error processing tick:', error);
        this.notifyError(error);
      });
    } else {
      logger.warn('No audio source available for tick');
    }

    // Notify listeners
    this.tickCallbacks.forEach(callback => {
      try {
        callback(tickEvent);
      } catch (error) {
        logger.error('Error in tick callback:', error);
      }
    });

    this.queueUnheardBeat(tickEvent);

    // Save last tick time
    this.lastTickTime = time;

    // Schedule subdivision ticks for eighth and sixteenth notes
    if (this.config.subdivision === 'eighth' || this.config.subdivision === 'sixteenth') {
      const beatDurationSec = this.getBeatDuration() / 1000;
      const offsets = this.config.subdivision === 'sixteenth' ? [0.25, 0.5, 0.75] : [0.5];
      const activeSourceForSubdivision = this.outputRegistry.getActiveSource();

      for (const fraction of offsets) {
        const subTime = time + beatDurationSec * fraction;

        const subdivisionEvent: ITickEvent = {
          type: 'beat',
          timestamp: subTime,
          beatNumber: this.currentBeat + 1.5, // Fractional beat number for subdivision
          measureNumber: this.currentMeasure,
          tempo: this.config.tempo,
          timeSignature: { ...this.config.timeSignature },
          subdivision: this.config.subdivision,
          accentLevel: AccentLevel.Normal,
          beatDuration,
          nextTickTime: time + 60 / this.config.tempo,
        };

        if (activeSourceForSubdivision) {
          logger.debug(
            `Processing subdivision tick with ACTIVE audio source type: ${activeSourceForSubdivision.type}, ID: ${activeSourceForSubdivision.id}, enabled: ${activeSourceForSubdivision.isEnabled}`
          );
          activeSourceForSubdivision.processTick(subdivisionEvent).catch(error => {
            console.error('Error processing subdivision tick:', error);
            this.notifyError(error);
          });
        } else if (this.audioSource) {
          logger.debug(
            `No active source found for subdivision, falling back to original source type: ${this.audioSource.type}, ID: ${this.audioSource.id}, enabled: ${this.audioSource.isEnabled}`
          );
          this.audioSource.processTick(subdivisionEvent).catch(error => {
            console.error('Error processing subdivision tick:', error);
            this.notifyError(error);
          });
        } else {
          logger.warn('No audio source available for subdivision tick');
        }

        this.tickCallbacks.forEach(callback => {
          try {
            callback(subdivisionEvent);
          } catch (error) {
            logger.error('Error in subdivision tick callback:', error);
          }
        });
      }
    }
  }

  /**
   * Advances the beat counter for the next note
   */
  private advanceNote(): void {
    // Calculate beat duration in seconds
    const secondsPerBeat = 60.0 / this.config.tempo;

    // Advance time by one beat
    this.nextNoteTime += secondsPerBeat;

    // Advance beat counter
    this.currentBeat = (this.currentBeat + 1) % this.config.timeSignature.beats;

    // Increment measure when we wrap around
    if (this.currentBeat === 0) {
      this.currentMeasure++;
    }
  }

  /**
   * Starts the metronome
   */
  async start(): Promise<void> {
    if (this.playing || this.starting) return;
    this.starting = true;
    playNowPlayingTrack();

    try {
      // Create the AudioContext lazily if needed (e.g. inside user gesture)
      try {
        this.ensureAudioContext();
      } catch (e) {
        logger.warn('Failed to lazy-initialize AudioContext:', e);
      }

      if (!this.audioContext) {
        throw new Error('Metronome not initialized');
      }

      // Do this before anything is awaited, while the browser still counts the tap
      // A hidden page has no tap, and may not be allowed to open a new context.
      if (this.clockSuspect && document.visibilityState !== 'hidden') this.replaceAudioContext();

      if (this.isInterrupted() && !(await this.resumeWithin(RESUME_TIMEOUT))) {
        this.replaceAudioContext();
        if (!(await this.resumeWithin(RETRY_TIMEOUT))) {
          throw new Error('The browser did not start the audio');
        }
      }

      this.resetToFirstBeat();

      // Set playing to true before starting the scheduler
      this.playing = true;

      // Start the scheduler
      this.scheduler();

      this.notifyChange();
      logger.info('Metronome started');
    } catch (error) {
      logger.error('Error starting metronome:', error);
      this.notifyError(error as Error);
      this.playing = false; // Ensure playing is false if start fails
      pauseNowPlayingTrack();
      throw error;
    } finally {
      this.starting = false;
    }
  }

  /**
   * Stops the metronome
   */
  async stop(): Promise<void> {
    if (!this.playing) return;

    try {
      // Set playing to false first to prevent new scheduler calls
      this.playing = false;
      pauseNowPlayingTrack();

      // Stop the scheduler
      if (this.timerID !== null) {
        clearTimeout(this.timerID);
        this.timerID = null;
      }

      // Clicks are handed over ahead of time, so take back the ones still to come
      this.cancelPending();
      this.plannedBeats = [];
      this.unheardBeats = [];
      if (this.frameID !== null) {
        cancelAnimationFrame(this.frameID);
        this.frameID = null;
      }

      // Reset the beat counter for next start
      this.currentBeat = 0;
      this.currentMeasure = 1;

      this.notifyChange();
      logger.info('Metronome stopped');
    } catch (error) {
      logger.error('Error stopping metronome:', error);
      this.notifyError(error as Error);
      throw error;
    }
  }

  /**
   * Sets the tempo in beats per minute
   */
  setTempo(bpm: number): void {
    // Clamp tempo to valid range
    const clampedBpm = Math.max(30, Math.min(500, bpm));
    // Skip update if value hasn't changed
    if (this.config.tempo === clampedBpm) return;
    this.config.tempo = clampedBpm;
    this.refresh();
    this.notifyChange();
  }

  /**
   * Sets the time signature
   */
  setTimeSignature(timeSignature: { beats: number; noteValue: number }): void {
    // Skip update if value hasn't changed
    if (
      this.config.timeSignature.beats === timeSignature.beats &&
      this.config.timeSignature.noteValue === timeSignature.noteValue
    ) {
      return;
    }

    this.rewindToNextBeat();
    this.config.timeSignature = timeSignature;
    this.currentBeat = 0; // Reset beat counter on time signature change

    // Use centralized default accent pattern logic
    this.config.accents = getDefaultAccentPattern(timeSignature.beats, timeSignature.noteValue);
    this.planBeats();

    this.notifyChange();
  }

  setSubdivision(subdivision: SubdivisionType): void {
    // Skip update if value hasn't changed
    if (this.config.subdivision === subdivision) return;
    this.config.subdivision = subdivision;
    this.refresh();
    this.notifyChange();
  }

  /**
   * Sets the accent pattern
   */
  setAccents(accents: AccentLevel[]): void {
    // Skip update if array hasn't changed (deep equality check)
    if (
      this.config.accents.length === accents.length &&
      this.config.accents.every((level, index) => level === accents[index])
    ) {
      return;
    }
    this.config.accents = accents;
    this.refresh();
    this.notifyChange();
  }

  /**
   * Sets the volume level (0.0 to 1.0)
   */
  setVolume(volume: number): void {
    // Clamp volume to valid range
    const clampedVolume = Math.max(0, Math.min(1, volume));
    // Skip update if value hasn't changed
    if (this.config.volume === clampedVolume) return;
    this.config.volume = clampedVolume;

    // Update config on audio sources
    this.outputRegistry.updateConfig(this.config).catch(error => {
      logger.error('Error updating volume:', error);
      this.notifyError(error);
    });
    this.notifyChange();
  }

  /**
   * Sets the muted state
   */
  setMuted(muted: boolean): void {
    // Skip update if value hasn't changed
    if (this.config.muted === muted) return;
    this.config.muted = muted;

    // Update config on audio sources
    this.outputRegistry.updateConfig(this.config).catch(error => {
      logger.error('Error updating mute state:', error);
      this.notifyError(error);
    });
    this.notifyChange();
  }

  /** Holds a beat back until it is heard, for anything that shows it on screen. */
  private queueUnheardBeat(event: ITickEvent): void {
    if (!this.playing || this.beatHeardCallbacks.size === 0) return;

    // Frames stop while the page is hidden, so drop beats that have long passed
    const cutoff = event.timestamp - 5;
    while (this.unheardBeats.length > 0 && this.unheardBeats[0].timestamp < cutoff) {
      this.unheardBeats.shift();
    }

    this.unheardBeats.push(event);
    if (this.frameID === null) {
      this.frameID = requestAnimationFrame(this.reportHeardBeats);
    }
  }

  private reportHeardBeats = (): void => {
    this.frameID = null;

    const heardUntil = this.getHeardTime() + DISPLAY_LEAD;
    let latest: ITickEvent | undefined;
    while (this.unheardBeats.length > 0 && this.unheardBeats[0].timestamp <= heardUntil) {
      latest = this.unheardBeats.shift();
    }

    if (latest) {
      const event = latest;
      this.beatHeardCallbacks.forEach(callback => {
        try {
          callback(event);
        } catch (error) {
          logger.error('Error in beat heard callback:', error);
        }
      });
    }

    if (this.playing && this.unheardBeats.length > 0) {
      this.frameID = requestAnimationFrame(this.reportHeardBeats);
    }
  };

  /** The point on the audio clock that is leaving the speakers right now. */
  private getHeardTime(): number {
    const context = this.audioContext;
    if (!context) return 0;

    const estimate = context.currentTime - (context.outputLatency || context.baseLatency || 0);
    const output = context.getOutputTimestamp?.();
    if (!output?.performanceTime || output.contextTime === undefined) return estimate;

    const heard = output.contextTime + (performance.now() - output.performanceTime) / 1000;
    // Safari counts this from when the audio hardware started, not from when the
    // context did, so it can be off by any amount. Only use it to refine.
    return Math.abs(heard - estimate) < TIMESTAMP_TOLERANCE ? heard : estimate;
  }

  /**
   * Registers a callback for main beats, called as each one is heard rather
   * than when it is scheduled. Use this for anything the player sees.
   */
  onBeatHeard(callback: (event: ITickEvent) => void): () => void {
    this.beatHeardCallbacks.add(callback);
    return () => {
      this.beatHeardCallbacks.delete(callback);
    };
  }

  /**
   * Registers a callback for tick events, called when they are scheduled,
   * which is ahead of when they are heard. A beat is reported again if a
   * settings change plans it a second time.
   */
  onTick(callback: (event: ITickEvent) => void): () => void {
    this.tickCallbacks.add(callback);
    return () => {
      this.tickCallbacks.delete(callback);
    };
  }

  /**
   * Registers a callback for error events
   */
  onError(handler: (error: Error) => void): () => void {
    this.errorHandlers.add(handler);
    return () => {
      this.errorHandlers.delete(handler);
    };
  }

  /**
   * Notifies all error handlers of an error
   */
  private notifyError(error: Error): void {
    this.errorHandlers.forEach(handler => handler(error));
  }

  /**
   * Gets the current metronome configuration
   */
  getCurrentState(): MetronomeConfig {
    return { ...this.config };
  }

  /**
   * Gets the duration of one beat at the current tempo
   */
  getBeatDuration(): number {
    return (60 / this.config.tempo) * 1000; // Convert to milliseconds
  }

  /**
   * Checks if the metronome is currently playing
   */
  isPlaying(): boolean {
    return this.playing;
  }

  /**
   * Cleans up resources
   */
  async dispose(): Promise<void> {
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
      GESTURES.forEach(type => document.removeEventListener(type, this.handleUserGesture, true));
    }

    await this.stop();

    // Dispose of audio sources
    if (this.audioSource) {
      await this.outputRegistry.removeSource('primary-audio');
    }

    // Close audio context
    if (this.audioContext) {
      this.audioContext.onstatechange = null;
      this.audioContext = null;
      await closeSharedAudioContext();
    }

    // Do not clear subscribers or callbacks manually here.
    // Consumers (hooks/components) are responsible for unsubscribing.
    // Clearing them here causes race conditions with React StrictMode where
    // the new subscription is wiped out by the previous cleanup's dispose call.
  }

  /**
   * Subscribes to state changes
   */
  /**
   * Subscribes to state changes
   */
  subscribe = (callback: () => void): (() => void) => {
    console.log('[Metronome] Subscribed. Total:', this.subscribers.size + 1);
    this.subscribers.add(callback);
    return () => {
      console.log('[Metronome] Unsubscribed. Total:', this.subscribers.size - 1);
      this.subscribers.delete(callback);
    };
  };

  /**
   * Cached snapshot to ensure reference stability for useSyncExternalStore
   */
  private currentSnapshot: MetronomeState | null = null;

  /**
   * Gets the current state snapshot
   * Returns a stable reference if state hasn't changed
   */
  getSnapshot = (): MetronomeState => {
    if (!this.currentSnapshot) {
      this.currentSnapshot = {
        ...this.config,
        isPlaying: this.playing,
      };
    }
    // logger.info('[Metronome] getSnapshot called', this.currentSnapshot);
    return this.currentSnapshot;
  };

  /**
   * Notifies subscribers of state changes
   * Updates the cached snapshot before notifying
   */
  private notifyChange(): void {
    // Update snapshot
    this.currentSnapshot = {
      ...this.config,
      isPlaying: this.playing,
    };
    console.log(`[Metronome] notifyChange. Subscribers: ${this.subscribers.size}`);
    // Notify subscribers
    this.subscribers.forEach(callback => callback());
  }
}
