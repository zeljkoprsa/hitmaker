import React, { useCallback, useEffect, useRef } from 'react';

const HOLD_DELAY = 400; // Before a held button starts repeating
const REPEAT_INTERVAL = 90;

/** Button handlers that run `action` on press, then repeatedly while held. */
export const useHoldRepeat = (action: () => void) => {
  const actionRef = useRef(action);
  useEffect(() => {
    actionRef.current = action;
  });
  const timer = useRef<ReturnType<typeof setTimeout>>();

  const stop = useCallback(() => clearTimeout(timer.current), []);
  useEffect(() => stop, [stop]);

  const onPointerDown = useCallback(
    (event: React.PointerEvent) => {
      if (event.button !== 0) return;
      stop();
      actionRef.current();
      const repeat = () => {
        actionRef.current();
        timer.current = setTimeout(repeat, REPEAT_INTERVAL);
      };
      timer.current = setTimeout(repeat, HOLD_DELAY);
    },
    [stop]
  );

  return {
    onPointerDown,
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
    // Keyboards and screen readers click without a pointer press
    onClick: useCallback((event: React.MouseEvent) => {
      if (event.detail === 0) actionRef.current();
    }, []),
    // A long press must not open the browser's menu
    onContextMenu: useCallback((event: React.MouseEvent) => event.preventDefault(), []),
  };
};
