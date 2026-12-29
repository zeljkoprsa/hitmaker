import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

import { useMetronome } from '../features/Metronome/context/MetronomeProvider';
import { usePersistentState } from '../hooks/usePersistentState';
import { track } from '../utils/analytics';

import { useSession } from './SessionContext';
import { useToast } from './ToastContext';

export const MAX_TIMER_MINUTES = 120;
const CHECK_INTERVAL = 200; // milliseconds

interface TimerContextType {
  /** 0 when the timer is off */
  minutes: number;
  /** Also starts the timer over, even when the length stays the same */
  setMinutes: (minutes: number) => void;
  isCounting: boolean;
  getMillisecondsLeft: () => number;
}

const TimerContext = createContext<TimerContextType | undefined>(undefined);

const toValid = (minutes: unknown): number =>
  Number.isInteger(minutes) ? Math.min(MAX_TIMER_MINUTES, Math.max(0, minutes as number)) : 0;

/**
 * Stops the click after a set time. Only time spent playing counts, so a pause
 * keeps what is left. Practice runs keep their own time and are left alone.
 */
export const TimerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isPlaying, togglePlay } = useMetronome();
  const { sessionPhase } = useSession();
  const { showToast } = useToast();
  const [stored, setStored] = usePersistentState('hitmaker_timer_minutes', 0);
  const minutes = toValid(stored);

  // Setting the timer opens a new round, which begins with the full time
  const [round, setRound] = useState(0);
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const paused = useRef<{ round: number; left: number } | null>(null);

  const isCounting = minutes > 0 && isPlaying && sessionPhase === 'idle';

  const leftWhenPaused = useCallback(
    () => (paused.current?.round === round ? paused.current.left : minutes * 60_000),
    [round, minutes]
  );

  useEffect(() => {
    if (!isCounting) return;
    const end = Date.now() + leftWhenPaused();
    let isDone = false;
    setEndsAt(end);

    // Checked against the clock, as timers fall behind on a locked phone
    const id = setInterval(() => {
      if (isDone || Date.now() < end) return;
      isDone = true;
      togglePlay();
      track('finished timer', { minutes });
      showToast(`${minutes} min done`, 'success');
    }, CHECK_INTERVAL);

    return () => {
      clearInterval(id);
      paused.current = isDone ? null : { round, left: Math.max(0, end - Date.now()) };
      setEndsAt(null);
    };
  }, [isCounting, minutes, round, leftWhenPaused, togglePlay, showToast]);

  const setMinutes = useCallback(
    (next: number) => {
      setStored(toValid(next));
      setRound(current => current + 1);
    },
    [setStored]
  );

  const getMillisecondsLeft = useCallback(
    () => (endsAt === null ? leftWhenPaused() : Math.max(0, endsAt - Date.now())),
    [endsAt, leftWhenPaused]
  );

  return (
    <TimerContext.Provider value={{ minutes, setMinutes, isCounting, getMillisecondsLeft }}>
      {children}
    </TimerContext.Provider>
  );
};

export const useTimer = (): TimerContextType => {
  const context = useContext(TimerContext);
  if (!context) throw new Error('useTimer must be used within a TimerProvider');
  return context;
};

/** The time left as "9:42", kept up to date while it counts. */
export const useTimeLeft = (): string => {
  const { isCounting, getMillisecondsLeft } = useTimer();
  const [, update] = useState(0);
  useEffect(() => {
    if (!isCounting) return;
    const id = setInterval(() => update(count => count + 1), CHECK_INTERVAL);
    return () => clearInterval(id);
  }, [isCounting]);

  const seconds = Math.ceil(getMillisecondsLeft() / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};
