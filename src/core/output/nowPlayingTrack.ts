import { logger } from '../../utils/logger';

/**
 * A silent track that plays alongside the clicks on iPhone and iPad.
 *
 * iOS only passes the lock screen's back and forward buttons to a page whose
 * audio comes from a media element. For web audio alone it handles pause and
 * play itself and drops the rest. The clicks never go through this track, so it
 * has no part in the timing.
 */
const SAMPLE_RATE = 8000;
const SECONDS = 10;

let track: HTMLAudioElement | null = null;

/** Only Safari's engine has audioSession, and only touch devices need this. */
const isNeeded = (): boolean =>
  typeof navigator !== 'undefined' && 'audioSession' in navigator && navigator.maxTouchPoints > 0;

const createSilence = (): Blob => {
  const length = SAMPLE_RATE * SECONDS;
  const view = new DataView(new ArrayBuffer(44 + length));
  const text = (offset: number, value: string) =>
    Array.from(value).forEach((char, i) => view.setUint8(offset + i, char.charCodeAt(0)));

  text(0, 'RIFF');
  view.setUint32(4, 36 + length, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true); // bits per sample
  text(36, 'data');
  view.setUint32(40, length, true);
  for (let i = 0; i < length; i++) view.setUint8(44 + i, 128); // 8-bit silence
  return new Blob([view.buffer], { type: 'audio/wav' });
};

/** Call this directly from a tap: iOS refuses the first play otherwise. */
export const playNowPlayingTrack = (): void => {
  if (!isNeeded()) return;
  if (!track) {
    track = new Audio(URL.createObjectURL(createSilence()));
    track.loop = true;
  }
  // Without it the lock screen still has pause and play
  track.play().catch(e => logger.warn('Lock screen track did not play:', e));
};

export const pauseNowPlayingTrack = (): void => {
  track?.pause();
};
