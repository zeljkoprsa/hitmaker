/** Clicks handed to the audio clock ahead of time, kept so the ones that
 *  have not sounded yet can be taken back. */
export class ScheduledVoices {
  private voices: Map<AudioBufferSourceNode, number> = new Map();

  add(voice: AudioBufferSourceNode, startTime: number): void {
    this.voices.set(voice, startTime);
  }

  remove(voice: AudioBufferSourceNode): void {
    this.voices.delete(voice);
  }

  /** The click due last, or null when none is left. */
  latest(): AudioBufferSourceNode | null {
    return Array.from(this.voices.keys()).pop() ?? null;
  }

  /** Drops every click due after `time`. One already sounding rings out. */
  cancelAfter(time: number): void {
    this.voices.forEach((startTime, voice) => {
      if (startTime <= time) return;
      voice.stop();
      voice.disconnect();
      this.voices.delete(voice);
    });
  }

  clear(): void {
    this.voices.clear();
  }
}
