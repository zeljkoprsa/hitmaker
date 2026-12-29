import styled from '@emotion/styled';
import React from 'react';

import { TimeSignature } from '../../../../core/types/MetronomeTypes';
import { MAX_BEATS, NOTE_VALUES, timeSignatureOptions } from '../Layout/rhythmOptions';

import { Tile, Tiles } from './tiles';

const Steppers = styled(Tiles)`
  margin-top: var(--spacing-xs);
`;

const Stepper = styled.div`
  display: grid;
  grid-template-columns: 48px minmax(0, 1fr) 48px;
  align-items: center;
  border-radius: var(--radius-xs);
  background: ${({ theme }) => theme.colors.metronome.midBackground};
  text-align: center;
`;

const Button = styled(Tile)`
  min-height: 52px;
  background: none;
  font-size: ${({ theme }) => theme.typography.fontSizes.xl};

  &:disabled {
    opacity: 0.3;
    cursor: default;
  }
`;

const Value = styled.output<{ isCustom: boolean }>`
  font-family: ${({ theme }) => theme.typography.fontFamily.mono};
  font-size: ${({ theme }) => theme.typography.fontSizes.lg};
  color: ${({ isCustom, theme }) => (isCustom ? theme.colors.metronome.accent : 'inherit')};

  small {
    display: block;
    font-family: ${({ theme }) => theme.typography.fontFamily.base};
    font-size: ${({ theme }) => theme.typography.fontSizes.xs};
    color: rgba(255, 255, 255, 0.6);
  }
`;

interface MeterStepperProps {
  value: TimeSignature;
  onChange: (value: TimeSignature) => void;
}

/** Sets any meter, for the ones without a tile of their own. */
export const MeterStepper: React.FC<MeterStepperProps> = ({ value, onChange }) => {
  const { beats, noteValue } = value;
  const isCustom = !timeSignatureOptions.some(
    option => option.beats === beats && option.noteValue === noteValue
  );
  const note = NOTE_VALUES.indexOf(noteValue);

  return (
    <Steppers columns={2}>
      <Stepper role="group" aria-label="Beats in the bar">
        <Button
          aria-label="Fewer beats"
          disabled={beats <= 1}
          onClick={() => onChange({ beats: beats - 1, noteValue })}
        >
          −
        </Button>
        <Value isCustom={isCustom}>
          {beats}
          <small>Beats</small>
        </Value>
        <Button
          aria-label="More beats"
          disabled={beats >= MAX_BEATS}
          onClick={() => onChange({ beats: beats + 1, noteValue })}
        >
          +
        </Button>
      </Stepper>
      <Stepper role="group" aria-label="Note that gets the beat">
        <Button
          aria-label="Longer note"
          disabled={note <= 0}
          onClick={() => onChange({ beats, noteValue: NOTE_VALUES[note - 1] })}
        >
          −
        </Button>
        <Value isCustom={isCustom}>
          /{noteValue}
          <small>Note</small>
        </Value>
        <Button
          aria-label="Shorter note"
          disabled={note >= NOTE_VALUES.length - 1}
          onClick={() => onChange({ beats, noteValue: NOTE_VALUES[note + 1] })}
        >
          +
        </Button>
      </Stepper>
    </Steppers>
  );
};
