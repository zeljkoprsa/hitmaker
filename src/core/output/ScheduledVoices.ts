/** Clicks handed to the audio clock ahead of time, kept so Stop can silence
 *  the ones that have not sounded yet. */
export class ScheduledVoices {
  private voices: Map<AudioBufferSourceNode, number> = new Map();

  add(voice: AudioBufferSourceNode, startTime: number): void {
    this.voices.set(voice, startTime);
  }

  remove(voice: AudioBufferSourceNode): void {
    this.voices.delete(voice);
  }

  /** Drops every click due after `now`. One already sounding rings out. */
  cancelAfter(now: number): void {
    this.voices.forEach((startTime, voice) => {
      if (startTime <= now) return;
      voice.stop();
      voice.disconnect();
      this.voices.delete(voice);
    });
  }

  clear(): void {
    this.voices.clear();
  }
}
