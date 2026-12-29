import styled from '@emotion/styled';
import React from 'react';

import { NoteValue, SubdivisionType } from '../../../../core/types/MetronomeTypes';
import { parseNotes, toggleStep } from '../../../../core/utils/notePattern';

import { NoteGlyph } from './NoteGlyph';
import { Tile, Tiles } from './tiles';

const NOTES: { value: NoteValue; name: string; counts: string[] }[] = [
  { value: 'quarter', name: 'Quarter notes', counts: ['1'] },
  { value: 'eighth', name: 'Eighth notes', counts: ['1', '&'] },
  { value: 'triplet', name: 'Triplets', counts: ['1', 'trip', 'let'] },
  { value: 'sixteenth', name: '16th notes', counts: ['1', 'e', '&', 'a'] },
];

const Steps = styled(Tiles)`
  margin-top: var(--spacing-xs);
  animation: rise-in 220ms var(--transition-timing-settle);
`;

/* Looks like a beat on the main screen: filled when it sounds, dashed when not */
const Step = styled(Tile)`
  min-height: 48px;
  border: 1px solid transparent;

  &[aria-pressed='false'] {
    background: none;
    border: 1px dashed rgba(255, 255, 255, 0.2);
    color: rgba(255, 255, 255, 0.6);
  }
`;

const Hint = styled.p`
  margin: 8px 0 0 8px;
  font-size: ${({ theme }) => theme.typography.fontSizes.xs};
  color: rgba(255, 255, 255, 0.6);
`;

interface NotePickerProps {
  value: SubdivisionType;
  onChange: (value: SubdivisionType) => void;
}

/** Picks a note value, then lets any part of the beat rest. */
export const NotePicker: React.FC<NotePickerProps> = ({ value, onChange }) => {
  const { note, steps } = parseNotes(value);
  const counts = NOTES.find(option => option.value === note)?.counts ?? [];

  return (
    <div role="group" aria-label="Notes">
      <Tiles columns={NOTES.length}>
        {NOTES.map(option => (
          <Tile
            key={option.value}
            aria-pressed={note === option.value}
            aria-label={option.name}
            onClick={() => onChange(option.value)}
          >
            <NoteGlyph value={note === option.value ? value : option.value} height={42} />
          </Tile>
        ))}
      </Tiles>
      {steps.length > 1 && (
        <React.Fragment key={note}>
          <Steps columns={steps.length} role="group" aria-label="Steps of the beat">
            {steps.map((sounds, index) => (
              <Step
                key={index}
                aria-pressed={sounds}
                onClick={() => onChange(toggleStep(value, index))}
              >
                {counts[index]}
              </Step>
            ))}
          </Steps>
          <Hint>Tap a step to rest on it</Hint>
        </React.Fragment>
      )}
    </div>
  );
};
