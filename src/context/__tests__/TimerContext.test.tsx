import { act, renderHook } from '@testing-library/react';
import React from 'react';

import { TimerProvider, useTimeLeft, useTimer } from '../TimerContext';

const app = { isPlaying: false, togglePlay: vi.fn(), sessionPhase: 'idle', showToast: vi.fn() };

vi.mock('../../features/Metronome/context/MetronomeProvider', () => ({ useMetronome: () => app }));
vi.mock('../SessionContext', () => ({ useSession: () => app }));
vi.mock('../ToastContext', () => ({ useToast: () => app }));

describe('practice timer', () => {
  const open = () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <TimerProvider>{children}</TimerProvider>
    );
    const { result, rerender } = renderHook(() => ({ ...useTimer(), left: useTimeLeft() }), {
      wrapper,
    });
    return {
      left: () => result.current.left,
      set: (minutes: number) => act(() => result.current.setMinutes(minutes)),
      change: (next: Partial<typeof app>) => {
        Object.assign(app, next);
        rerender();
      },
      wait: (seconds: number) => act(() => vi.advanceTimersByTime(seconds * 1000)),
    };
  };

  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    Object.assign(app, { isPlaying: false, sessionPhase: 'idle' });
    app.togglePlay.mockReset();
    app.showToast.mockReset();
  });
  afterEach(() => vi.useRealTimers());

  it('stops the click once when the time is up, and is ready to go again', () => {
    const timer = open();
    timer.set(5);
    timer.wait(60); // nothing counts before playing
    expect(timer.left()).toBe('5:00');
    timer.change({ isPlaying: true });
    timer.wait(299);
    expect(app.togglePlay).not.toHaveBeenCalled();
    expect(timer.left()).toBe('0:01');
    timer.wait(2);
    expect(app.togglePlay).toHaveBeenCalledTimes(1);
    timer.change({ isPlaying: false });
    expect(timer.left()).toBe('5:00');
    expect(app.showToast).toHaveBeenCalledWith('5 min done', 'success');
  });

  it('keeps what is left over a pause', () => {
    const timer = open();
    timer.set(5);
    timer.change({ isPlaying: true });
    timer.wait(60);
    timer.change({ isPlaying: false });
    timer.wait(600);
    expect(timer.left()).toBe('4:00');
    timer.change({ isPlaying: true });
    timer.wait(239);
    expect(app.togglePlay).not.toHaveBeenCalled();
    timer.wait(2);
    expect(app.togglePlay).toHaveBeenCalledTimes(1);
  });

  it('starts over when it is set, also to the same length and while playing', () => {
    const timer = open();
    timer.set(5);
    timer.change({ isPlaying: true });
    timer.wait(100);
    timer.set(5);
    expect(timer.left()).toBe('5:00');
    timer.wait(100);
    timer.set(1);
    timer.wait(59);
    expect(app.togglePlay).not.toHaveBeenCalled();
    timer.wait(2);
    expect(app.togglePlay).toHaveBeenCalledTimes(1);
  });

  it('never stops a practice run, and does not count during one', () => {
    const timer = open();
    timer.set(1);
    timer.change({ isPlaying: true, sessionPhase: 'running' });
    timer.wait(600);
    expect(app.togglePlay).not.toHaveBeenCalled();
    expect(timer.left()).toBe('1:00');
  });

  it('stops as soon as the page wakes up late', () => {
    const timer = open();
    timer.set(5);
    timer.change({ isPlaying: true });
    timer.wait(10);
    vi.setSystemTime(Date.now() + 400_000);
    timer.wait(0.2);
    expect(app.togglePlay).toHaveBeenCalledTimes(1);
  });

  it('does nothing when off or when the saved value is broken', () => {
    localStorage.setItem('hitmaker_timer_minutes', '"soon"');
    const timer = open();
    timer.change({ isPlaying: true });
    timer.wait(10_000);
    expect(app.togglePlay).not.toHaveBeenCalled();
  });
});
