/**
 * The app's single audio clock.
 *
 * Every AudioContext has its own currentTime, and two contexts never start at
 * the same moment. The engine schedules beats and the sources play them, so
 * both must read the same context or clicks land early, late or bunched up.
 */
let sharedContext: AudioContext | null = null;

/** Returns the shared context, creating it if there is none or it was closed. */
export const getSharedAudioContext = (): AudioContext => {
  if (!sharedContext || sharedContext.state === 'closed') {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) throw new Error('Browser does not support Web Audio API');
    sharedContext = new AudioContextClass();
  }
  return sharedContext;
};

export const closeSharedAudioContext = async (): Promise<void> => {
  const context = sharedContext;
  sharedContext = null;
  if (context && context.state !== 'closed') await context.close();
};
