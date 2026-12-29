import styled from '@emotion/styled';
import React, { useCallback, useEffect, useRef } from 'react';

import {
  DEGREES_PER_BPM,
  Point,
  releaseSpeed,
  spinStep,
  turnBetween,
  TurnSample,
} from '../../../../utils/dialMath';

import { clampTempo, MAX_TEMPO, MIN_TEMPO } from './tempoInput';

const STOP_SPEED = 0.02; // deg/ms; slower than this the dial settles on a notch
const SETTLE_TIME = 90; // ms

const Dial = styled.div`
  position: relative;
  height: 100%;
  aspect-ratio: 1;

  /* Round in a cell of any shape. The cell is a size container. */
  @supports (height: 1cqh) {
    height: min(100cqw, 100cqh);
  }
`;

const Ring = styled.div`
  position: absolute;
  inset: 0;
  border-radius: 50%;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  -webkit-tap-highlight-color: transparent;
  cursor: grab;

  &:active {
    cursor: grabbing;
  }

  /* Held */
  &:active circle:first-of-type {
    fill: ${({ theme }) => theme.colors.metronome.buttonBackground};
  }

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.metronome.accent};
  }

  > svg {
    display: block;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }
`;

const Face = styled.circle`
  fill: ${({ theme }) => theme.colors.metronome.midBackground};
  transition: fill 200ms ease;
`;

const Hub = styled.circle`
  fill: ${({ theme }) => theme.colors.metronome.background};
`;

const Notch = styled.line`
  stroke: ${({ theme }) => theme.colors.metronome.primary};
`;

const Index = styled.line`
  stroke: ${({ theme }) => theme.colors.metronome.accent};
  stroke-width: 2;
`;

const Sign = styled.path`
  stroke: ${({ theme }) => theme.colors.metronome.primary};
  stroke-width: 1.6;
  stroke-linecap: round;
  fill: none;
`;

const Center = styled.div`
  position: absolute;
  inset: 29%;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
`;

/** 60 notches, one per BPM. The long ones are the tens. */
const NOTCHES = Array.from({ length: 60 }, (_, index) => {
  const isTen = index % 10 === 0;
  return (
    <Notch
      key={index}
      x1={100}
      x2={100}
      y1={5}
      y2={isTen ? 24 : 16}
      strokeWidth={isTen ? 1.6 : 1}
      opacity={isTen ? 0.8 : 0.3}
      transform={`rotate(${index * DEGREES_PER_BPM} 100 100)`}
    />
  );
});

interface TempoDialProps {
  tempo: number;
  setTempo: (newTempo: number) => void;
  /** Shown in the middle. Pressing it does not turn the dial. */
  children?: React.ReactNode;
}

/** A knob for the tempo: clockwise is faster, one notch is 1 BPM. */
export const TempoDial: React.FC<TempoDialProps> = ({ tempo, setTempo, children }) => {
  const ringRef = useRef<HTMLDivElement>(null);
  const notchesRef = useRef<SVGGElement>(null);

  /** The dial's exact position in BPM, between whole notches while it moves */
  const value = useRef(tempo);
  const sent = useRef(tempo);
  const latest = useRef({ tempo, setTempo });
  const frame = useRef<number>();
  const isSpinning = useRef(false);
  const drag = useRef<{ id: number; center: Point; radius: number; at: Point } | null>(null);
  const samples = useRef<TurnSample[]>([]);

  const show = useCallback((next: number) => {
    value.current = next;
    notchesRef.current?.setAttribute('transform', `rotate(${next * DEGREES_PER_BPM} 100 100)`);
  }, []);

  /** Turns the dial, and sends the tempo on each time it passes a notch. */
  const turn = useCallback(
    (degrees: number) => {
      show(clampTempo(value.current + degrees / DEGREES_PER_BPM));
      const next = Math.round(value.current);
      if (next !== sent.current) {
        sent.current = next;
        latest.current.setTempo(next);
      }
    },
    [show]
  );

  const stop = useCallback(() => {
    if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    frame.current = undefined;
    isSpinning.current = false;
  }, []);

  /** Eases the dial to the current tempo's notch. */
  const settle = useCallback(() => {
    stop();
    let last = performance.now();
    const step = (now: number) => {
      const target = latest.current.tempo;
      const rest = (target - value.current) * Math.exp(-Math.max(now - last, 0) / SETTLE_TIME);
      last = now;
      if (Math.abs(rest) < 0.02) {
        show(target);
        frame.current = undefined;
        return;
      }
      show(target - rest);
      frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  }, [show, stop]);

  const spin = useCallback(
    (startSpeed: number) => {
      stop();
      isSpinning.current = true;
      let speed = startSpeed;
      let last = performance.now();
      const step = (now: number) => {
        const moved = spinStep(speed, Math.max(now - last, 0));
        last = now;
        speed = moved.speed;
        turn(moved.turned);
        const atEnd = value.current === (speed > 0 ? MAX_TEMPO : MIN_TEMPO);
        if (atEnd || Math.abs(speed) < STOP_SPEED) {
          settle();
          return;
        }
        frame.current = requestAnimationFrame(step);
      };
      frame.current = requestAnimationFrame(step);
    },
    [settle, stop, turn]
  );

  // Follow tempo changes made elsewhere: buttons, typing, tapping, a run
  useEffect(() => {
    latest.current = { tempo, setTempo };
    if (drag.current || isSpinning.current) return;
    sent.current = tempo;
    if (value.current !== tempo) settle();
  }, [tempo, setTempo, settle]);

  // Any press or key while the dial spins on takes over from it
  useEffect(() => {
    const takeOver = () => {
      if (isSpinning.current) settle();
    };
    window.addEventListener('pointerdown', takeOver, true);
    window.addEventListener('keydown', takeOver, true);
    return () => {
      window.removeEventListener('pointerdown', takeOver, true);
      window.removeEventListener('keydown', takeOver, true);
      stop();
    };
  }, [settle, stop]);

  // Keeps iOS from reading a turn as a page swipe. React's own touch listeners
  // are passive, so they can't.
  useEffect(() => {
    const ring = ringRef.current;
    const onTouchStart = (event: TouchEvent) => {
      if (event.cancelable) event.preventDefault();
    };
    ring?.addEventListener('touchstart', onTouchStart, { passive: false });
    return () => ring?.removeEventListener('touchstart', onTouchStart);
  }, []);

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (drag.current || event.button !== 0) return;
    // With touch the browser no longer moves focus itself, so close an open field
    if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
    stop();
    event.currentTarget.setPointerCapture(event.pointerId);
    const box = event.currentTarget.getBoundingClientRect();
    const center = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    drag.current = {
      id: event.pointerId,
      center,
      radius: box.width / 2,
      at: { x: event.clientX - center.x, y: event.clientY - center.y },
    };
    samples.current = [{ time: event.timeStamp, turned: 0 }];
  };

  const onPointerMove = (event: React.PointerEvent) => {
    const current = drag.current;
    if (!current || event.pointerId !== current.id) return;
    const at = { x: event.clientX - current.center.x, y: event.clientY - current.center.y };
    const degrees = turnBetween(current.at, at, current.radius * 0.5);
    current.at = at;
    turn(degrees);

    const previous = samples.current[samples.current.length - 1];
    samples.current.push({ time: event.timeStamp, turned: previous.turned + degrees });
    if (samples.current.length > 20) samples.current.shift();
  };

  const onPointerEnd = (event: React.PointerEvent) => {
    if (event.pointerId !== drag.current?.id) return;
    drag.current = null;
    const speed = event.type === 'pointerup' ? releaseSpeed(samples.current, event.timeStamp) : 0;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (speed !== 0 && !reduceMotion) spin(speed);
    else settle();
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    const steps: Record<string, number> = {
      ArrowRight: 1,
      ArrowUp: 1,
      ArrowLeft: -1,
      ArrowDown: -1,
      PageUp: 10,
      PageDown: -10,
    };
    const change = steps[event.key];
    if (!change) return;
    event.preventDefault();
    event.stopPropagation(); // The app's own arrow shortcuts would add to it
    setTempo(clampTempo(tempo + change));
  };

  return (
    <Dial>
      <Ring
        ref={ringRef}
        role="slider"
        tabIndex={0}
        aria-label="Tempo dial"
        aria-valuemin={MIN_TEMPO}
        aria-valuemax={MAX_TEMPO}
        aria-valuenow={tempo}
        aria-valuetext={`${tempo} BPM`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onLostPointerCapture={onPointerEnd}
        onKeyDown={onKeyDown}
      >
        <svg viewBox="0 0 200 200" aria-hidden="true">
          <Face cx={100} cy={100} r={99} />
          <g ref={notchesRef} transform={`rotate(${value.current * DEGREES_PER_BPM} 100 100)`}>
            {NOTCHES}
          </g>
          <Hub cx={100} cy={100} r={48} />
          <Index x1={100} x2={100} y1={1} y2={32} />
          {/* Which way is slower and which is faster */}
          <Sign d="M66 40h8" />
          <Sign d="M126 40h8M130 36v8" />
        </svg>
      </Ring>
      <Center>{children}</Center>
    </Dial>
  );
};
