/**
 * The app's single audio clock.
 *
 * Every AudioContext has its own currentTime, and two contexts never start at
 * the same moment. The engine schedules beats and the sources play them, so
 * both must read the same context or clicks land early, late or bunched up.
 */
let sharedContext: AudioContext | null = null;

/**
 * Asks iOS to treat the clicks as playback, like a music app. By default web
 * audio obeys the silent switch and stops when the screen locks.
 */
const claimPlaybackSession = (): void => {
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  if (session) session.type = 'playback';
};

/** Returns the shared context, creating it if there is none or it was closed. */
export const getSharedAudioContext = (): AudioContext => {
  if (!sharedContext || sharedContext.state === 'closed') {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) throw new Error('Browser does not support Web Audio API');
    claimPlaybackSession();
    sharedContext = new AudioContextClass();
  }
  return sharedContext;
};

export const closeSharedAudioContext = async (): Promise<void> => {
  const context = sharedContext;
  sharedContext = null;
  if (context && context.state !== 'closed') await context.close();
};
