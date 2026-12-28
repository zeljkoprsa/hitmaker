import { cleanup, renderHook } from '@testing-library/react';

import { useMediaSession } from '../useMediaSession';

describe('useMediaSession', () => {
  const handlers: Record<string, (() => void) | null> = {};
  const setActionHandler = vi.fn((action: string, handler: (() => void) | null) => {
    handlers[action] = handler;
  });
  const togglePlay = vi.fn();
  const setTempo = vi.fn();
  const props = (isPlaying: boolean, tempo: number) => ({ isPlaying, tempo, togglePlay, setTempo });

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('MediaMetadata', class {});
    Object.defineProperty(navigator, 'mediaSession', {
      configurable: true,
      value: { setActionHandler, metadata: null, playbackState: 'none' },
    });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    delete (navigator as any).mediaSession;
  });

  it('changes the tempo from the latest value and stays in range', () => {
    const { rerender } = renderHook(p => useMediaSession(p), { initialProps: props(true, 60) });
    handlers.nexttrack?.();
    expect(setTempo).toHaveBeenLastCalledWith(65);
    rerender(props(true, 65));
    handlers.previoustrack?.();
    expect(setTempo).toHaveBeenLastCalledWith(60);
    rerender(props(true, 32));
    handlers.previoustrack?.();
    expect(setTempo).toHaveBeenLastCalledWith(30);
    expect(setActionHandler).toHaveBeenCalledTimes(5);
  });

  it('ignores a press that would change nothing', () => {
    const { rerender } = renderHook(p => useMediaSession(p), { initialProps: props(true, 60) });
    handlers.play?.();
    expect(togglePlay).not.toHaveBeenCalled();
    handlers.pause?.();
    expect(togglePlay).toHaveBeenCalledTimes(1);
    rerender(props(false, 60));
    handlers.pause?.();
    expect(togglePlay).toHaveBeenCalledTimes(1);
    handlers.play?.();
    expect(togglePlay).toHaveBeenCalledTimes(2);
  });
});
