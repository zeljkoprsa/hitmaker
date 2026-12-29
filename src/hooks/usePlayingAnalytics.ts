import { useEffect, useRef } from 'react';

import { useSession } from '../context/SessionContext';
import { useTimer } from '../context/TimerContext';
import { useMetronome } from '../features/Metronome/context/MetronomeProvider';
import { setupProperties, track } from '../utils/analytics';

/** Reports when the click starts and stops, for how long and with what settings. */
export const usePlayingAnalytics = (): void => {
  const metronome = useMetronome();
  const { activeSession } = useSession();
  const { minutes } = useTimer();
  const { isPlaying } = metronome;

  const properties = {
    ...setupProperties(metronome),
    in_ramp: Boolean(activeSession?.ramp),
    timer_minutes: minutes,
  };
  // While playing, holds the latest settings. The render that stops the click
  // may already have ended the ramp, so that one is left out.
  const latest = useRef(properties);
  useEffect(() => {
    if (isPlaying) latest.current = properties;
  });

  useEffect(() => {
    if (!isPlaying) return;
    const startedAt = Date.now();
    let isReported = false;
    track('started playing', latest.current);

    const stop = (isLeaving: boolean) => {
      if (isReported) return;
      isReported = true;
      const seconds = Math.round((Date.now() - startedAt) / 1000);
      track('stopped playing', { ...latest.current, seconds }, isLeaving);
    };
    const onLeave = () => stop(true);
    window.addEventListener('pagehide', onLeave);
    return () => {
      window.removeEventListener('pagehide', onLeave);
      stop(false);
    };
  }, [isPlaying]);
};
