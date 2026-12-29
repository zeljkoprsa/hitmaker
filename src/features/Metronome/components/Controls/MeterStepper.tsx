import styled from '@emotion/styled';
import React from 'react';

import { TimeSignature } from '../../../../core/types/MetronomeTypes';
import { MAX_BEATS, NOTE_VALUES, timeSignatureOptions } from '../Layout/rhythmOptions';

import { Stepper } from './Stepper';
import { Tiles } from './tiles';

const Steppers = styled(Tiles)`
  margin-top: var(--spacing-xs);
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
  const setBeats = (next: number) => () => onChange({ beats: next, noteValue });
  const setNote = (index: number) => () => onChange({ beats, noteValue: NOTE_VALUES[index] });

  return (
    <Steppers columns={2}>
      <Stepper
        name="Beats in the bar"
        value={beats}
        unit="Beats"
        isHighlighted={isCustom}
        lessLabel="Fewer beats"
        moreLabel="More beats"
        onLess={beats > 1 ? setBeats(beats - 1) : undefined}
        onMore={beats < MAX_BEATS ? setBeats(beats + 1) : undefined}
      />
      <Stepper
        name="Note that gets the beat"
        value={`/${noteValue}`}
        unit="Note"
        isHighlighted={isCustom}
        lessLabel="Longer note"
        moreLabel="Shorter note"
        onLess={note > 0 ? setNote(note - 1) : undefined}
        onMore={note < NOTE_VALUES.length - 1 ? setNote(note + 1) : undefined}
      />
    </Steppers>
  );
};
