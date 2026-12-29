import styled from '@emotion/styled';
import React from 'react';

import { MAX_POLYRHYTHM } from '../../../../types/UserPreferences';
import { useMetronome } from '../../context/MetronomeProvider';

import { Stepper } from './Stepper';
import { Tile, Tiles } from './tiles';

const PRESETS = [0, 2, 3, 4, 5];

const StepperRow = styled.div`
  margin-top: var(--spacing-xs);
`;

/** Sets how many even pulses play against the beats of the bar. */
export const PolyrhythmPicker: React.FC = () => {
  const { polyrhythm, setPolyrhythm, timeSignature } = useMetronome();
  const { beats } = timeSignature;

  return (
    <div role="group" aria-label="Polyrhythm">
      <Tiles columns={PRESETS.length}>
        {PRESETS.map(preset => (
          <Tile
            key={preset}
            mono={preset > 0}
            aria-label={preset > 0 ? `${preset} against ${beats}` : 'Polyrhythm off'}
            aria-pressed={polyrhythm === preset}
            onClick={() => setPolyrhythm(preset)}
          >
            {preset || 'Off'}
          </Tile>
        ))}
      </Tiles>
      <StepperRow>
        <Stepper
          name="Pulses"
          value={polyrhythm ? `${polyrhythm}:${beats}` : '–'}
          unit={polyrhythm ? `${polyrhythm} against ${beats}` : `Against ${beats}`}
          isHighlighted={!PRESETS.includes(polyrhythm)}
          lessLabel="One pulse less"
          moreLabel="One pulse more"
          onLess={
            polyrhythm > 0 ? () => setPolyrhythm(polyrhythm > 2 ? polyrhythm - 1 : 0) : undefined
          }
          onMore={
            polyrhythm < MAX_POLYRHYTHM
              ? () => setPolyrhythm(Math.max(2, polyrhythm + 1))
              : undefined
          }
        />
      </StepperRow>
    </div>
  );
};
