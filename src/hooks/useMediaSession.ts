import { useEffect, useRef } from 'react';

/** BPM change for each press of back or forward on a lock screen or headset */
const TEMPO_STEP = 5;

interface UseMediaSessionProps {
  isPlaying: boolean;
  tempo: number;
  togglePlay: () => void;
  setTempo?: (bpm: number) => void; // Optional: could bind next/prev track to tempo
}

export const useMediaSession = ({
  isPlaying,
  tempo,
  togglePlay,
  setTempo,
}: UseMediaSessionProps) => {
  // Update Metadata
  useEffect(() => {
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: 'Hitmaker',
        artist: `${tempo} BPM`,
        album: 'Metronome Practice',
        artwork: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      });
    }
  }, [tempo]);

  // Update Playback State
  useEffect(() => {
    if ('mediaSession' in navigator) {
      navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
    }
  }, [isPlaying]);

  // The buttons read the latest values, so the handlers are set only once.
  // Taking them away on each change could lose a press.
  const latest = useRef({ isPlaying, tempo, togglePlay, setTempo });
  useEffect(() => {
    latest.current = { isPlaying, tempo, togglePlay, setTempo };
  });

  useEffect(() => {
    if (!('mediaSession' in navigator)) return;

    const pause = () => {
      if (latest.current.isPlaying) latest.current.togglePlay();
    };
    const changeTempo = (step: number) => () => {
      const { tempo: current, setTempo: set } = latest.current;
      set?.(Math.max(30, Math.min(500, current + step)));
    };
    const handlers: [MediaSessionAction, () => void][] = [
      [
        'play',
        () => {
          if (!latest.current.isPlaying) latest.current.togglePlay();
        },
      ],
      ['pause', pause],
      ['stop', pause],
      ['previoustrack', changeTempo(-TEMPO_STEP)],
      ['nexttrack', changeTempo(TEMPO_STEP)],
    ];

    handlers.forEach(([action, handler]) =>
      navigator.mediaSession.setActionHandler(action, handler)
    );
    return () =>
      handlers.forEach(([action]) => navigator.mediaSession.setActionHandler(action, null));
  }, []);
};
