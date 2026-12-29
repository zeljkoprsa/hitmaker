import styled from '@emotion/styled';
import React, { useEffect, useRef, useState } from 'react';

import { TempoRamp } from '../../core/types/SessionTypes';
import { NotePicker } from '../../features/Metronome/components/Controls/NotePicker';
import { defaultRampName, describeRamp } from '../../features/Sessions/tempoTrainer';
import {
  Button,
  fieldStyle,
  Form,
  Label,
  Row,
  SaveButton,
  TextButton,
  TextInput,
} from '../libraryStyles';
import { NumberField } from '../NumberField';

import { RampChart } from './RampChart';

const Fields = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px var(--spacing-xs);
`;

const NumberInput = styled(NumberField)`
  ${fieldStyle}
  font-family: ${({ theme }) => theme.typography.fontFamily.mono};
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

      <NotePicker value={ramp.subdivision} onChange={subdivision => set({ subdivision })} />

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
