import styled from '@emotion/styled';
import React from 'react';

import { MAX_TIMER_MINUTES, useTimeLeft, useTimer } from '../../../../context/TimerContext';

import { Stepper } from './Stepper';
import { Tile, Tiles } from './tiles';

const PRESETS = [0, 5, 10, 20, 30];

const StepperRow = styled.div`
  margin-top: var(--spacing-xs);
`;

/** Sets how long the click plays before it stops by itself. */
export const TimerPicker: React.FC = () => {
  const { minutes, setMinutes, isCounting, getMillisecondsLeft } = useTimer();
  const timeLeft = useTimeLeft();
  const hasStarted = isCounting || getMillisecondsLeft() < minutes * 60_000;

  return (
    <div role="group" aria-label="Timer">
      <Tiles columns={PRESETS.length}>
        {PRESETS.map(preset => (
          <Tile
            key={preset}
            mono={preset > 0}
            aria-label={preset > 0 ? `${preset} minutes` : 'Timer off'}
            aria-pressed={minutes === preset}
            onClick={() => setMinutes(preset)}
          >
            {preset || 'Off'}
          </Tile>
        ))}
      </Tiles>
      <StepperRow>
        <Stepper
          name="Minutes"
          value={minutes || '–'}
          unit={hasStarted ? `${timeLeft} left` : 'Minutes'}
          isHighlighted={!PRESETS.includes(minutes)}
          lessLabel="One minute less"
          moreLabel="One minute more"
          onLess={minutes > 0 ? () => setMinutes(minutes - 1) : undefined}
          onMore={minutes < MAX_TIMER_MINUTES ? () => setMinutes(minutes + 1) : undefined}
        />
      </StepperRow>
    </div>
  );
};
