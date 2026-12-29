import styled from '@emotion/styled';
import React, { useEffect, useRef, useState } from 'react';

import { SubdivisionType } from '../../core/types/MetronomeTypes';
import { TempoRamp } from '../../core/types/SessionTypes';
import { defaultRampName, describeRamp } from '../../features/Sessions/tempoTrainer';
import { NumberField } from '../NumberField';

import { RampChart } from './RampChart';

const Form = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  outline: none;
`;

const Fields = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px var(--spacing-xs);
`;

const Label = styled.label`
  display: block;
  margin: 0 0 6px 8px;
  font-size: ${({ theme }) => theme.typography.fontSizes.xs};
  color: rgba(255, 255, 255, 0.6);
`;

/* 16px text: iPhones zoom the page when a focused field is smaller */
const fieldStyle = `
  width: 100%;
  height: 48px;
  box-sizing: border-box;
  padding: 0 12px;
  background: rgba(0, 0, 0, 0.25);
  border: 1px solid transparent;
  border-radius: var(--radius-xs);
  color: inherit;
  font-size: 16px;
  outline: none;

  &:focus {
    border-color: var(--color-accent);
  }
`;

const TextInput = styled.input`
  ${fieldStyle}
`;

const NumberInput = styled(NumberField)`
  ${fieldStyle}
  font-family: ${({ theme }) => theme.typography.fontFamily.mono};
`;

const Row = styled.div`
  display: flex;
  gap: var(--spacing-xs);
`;

const Button = styled.button`
  flex: 1;
  min-height: 48px;
  border: none;
  border-radius: var(--radius-xs);
  background: ${({ theme }) => theme.colors.metronome.buttonBackground};
  color: inherit;
  font-size: ${({ theme }) => theme.typography.fontSizes.md};
  font-weight: ${({ theme }) => theme.typography.fontWeights.medium};
  cursor: pointer;

  &[aria-pressed='true'] {
    background: rgba(246, 65, 5, 0.15);
    color: ${({ theme }) => theme.colors.metronome.accent};
  }

  &:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
`;

const SaveButton = styled(Button)`
  color: ${({ theme }) => theme.colors.metronome.accent};
`;

const TextButton = styled(Button)`
  background: none;
  font-size: ${({ theme }) => theme.typography.fontSizes.sm};
  color: rgba(255, 255, 255, 0.6);
`;

const Preview = styled.div`
  height: 56px;
  padding: 0 8px;
`;

const Summary = styled.p<{ isError?: boolean }>`
  margin: 0 8px;
  font-size: ${({ theme }) => theme.typography.fontSizes.xs};
  font-family: ${({ theme }) => theme.typography.fontFamily.mono};
  color: ${({ isError }) => (isError ? 'var(--color-error)' : 'rgba(255, 255, 255, 0.6)')};
`;

const SUBDIVISIONS: { value: SubdivisionType; label: string }[] = [
  { value: 'quarter', label: 'Quarter' },
  { value: 'eighth', label: 'Eighth' },
  { value: 'sixteenth', label: '16th' },
];

interface RampEditorProps {
  initialName: string;
  ramp: TempoRamp;
  onChange: (ramp: TempoRamp) => void;
  onStart: (name: string) => void;
  onSave: (name: string) => void;
  onBack: () => void;
  /** Only for ramps that are already saved */
  onDelete?: () => void;
}

export const RampEditor: React.FC<RampEditorProps> = ({
  initialName,
  ramp,
  onChange,
  onStart,
  onSave,
  onBack,
  onDelete,
}) => {
  const [name, setName] = useState(initialName);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);
  useEffect(() => formRef.current?.focus(), []);

  const set = (change: Partial<TempoRamp>) => onChange({ ...ramp, ...change });
  const isInvalid = ramp.endBpm < ramp.startBpm;
  const finalName = name.trim() || defaultRampName(ramp);

  return (
    <Form ref={formRef} tabIndex={-1}>
      <div>
        <Label htmlFor="ramp-name">Name</Label>
        <TextInput
          id="ramp-name"
          value={name}
          maxLength={60}
          placeholder={defaultRampName(ramp)}
          autoComplete="off"
          onChange={event => setName(event.target.value)}
        />
      </div>

      <Fields>
        <div>
          <Label htmlFor="ramp-start">Start BPM</Label>
          <NumberInput
            id="ramp-start"
            min={30}
            max={300}
            value={ramp.startBpm}
            onCommit={startBpm => set({ startBpm })}
          />
        </div>
        <div>
          <Label htmlFor="ramp-end">End BPM</Label>
          <NumberInput
            id="ramp-end"
            min={30}
            max={300}
            value={ramp.endBpm}
            onCommit={endBpm => set({ endBpm })}
          />
        </div>
        <div>
          <Label htmlFor="ramp-increment">Go up by (BPM)</Label>
          <NumberInput
            id="ramp-increment"
            min={1}
            max={50}
            value={ramp.increment}
            onCommit={increment => set({ increment })}
          />
        </div>
        <div>
          <Label htmlFor="ramp-minutes">Minutes per step</Label>
          <NumberInput
            id="ramp-minutes"
            min={0.5}
            max={60}
            step={0.5}
            allowDecimal
            value={ramp.minutesPerStep}
            onCommit={minutesPerStep => set({ minutesPerStep })}
          />
        </div>
      </Fields>

      <Row role="group" aria-label="Notes">
        {SUBDIVISIONS.map(({ value, label }) => (
          <Button
            key={value}
            aria-pressed={ramp.subdivision === value}
            onClick={() => set({ subdivision: value })}
          >
            {label}
          </Button>
        ))}
      </Row>

      {isInvalid ? (
        <Summary isError role="alert">
          The end tempo must be at least the start tempo.
        </Summary>
      ) : (
        <>
          <Preview>
            <RampChart ramp={ramp} />
          </Preview>
          <Summary>{describeRamp(ramp)}</Summary>
        </>
      )}

      <Row>
        <Button disabled={isInvalid} onClick={() => onStart(finalName)}>
          Start
        </Button>
        <SaveButton disabled={isInvalid} onClick={() => onSave(finalName)}>
          Save
        </SaveButton>
      </Row>
      <Row>
        <TextButton onClick={onBack}>Back</TextButton>
        {onDelete && (
          <TextButton onClick={() => (confirmingDelete ? onDelete() : setConfirmingDelete(true))}>
            {confirmingDelete ? 'Tap again to delete' : 'Delete'}
          </TextButton>
        )}
      </Row>
    </Form>
  );
};
