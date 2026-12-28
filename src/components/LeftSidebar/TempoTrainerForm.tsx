import styled from '@emotion/styled';
import React from 'react';

import { useSession } from '../../context/SessionContext';
import { SubdivisionType } from '../../core/types/MetronomeTypes';
import {
  describeRamp,
  generateTrainerSession,
  TempoRamp,
  WARM_UP,
} from '../../features/Sessions/tempoTrainer';
import { usePersistentState } from '../../hooks/usePersistentState';
import { NumberField } from '../NumberField';
import { PlayIcon } from '../Sidebar/icons';
import { SectionHeader } from '../Sidebar/styles';

interface TempoTrainerFormProps {
  onStart: () => void;
  onCancel: () => void;
}

// --- Styled components ---

const PresetCard = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.07);
  border-radius: ${({ theme }) => theme.borders.radius.sm};
  padding: 10px 12px;
  gap: 10px;
  margin-bottom: 16px;
`;

const PresetInfo = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
`;

const PresetName = styled.span`
  font-size: ${({ theme }) => theme.typography.fontSizes.sm};
  font-weight: ${({ theme }) => theme.typography.fontWeights.semibold};
  color: ${({ theme }) => theme.colors.metronome.primary};
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const PresetMeta = styled.span`
  font-size: 10px;
  color: rgba(255, 255, 255, 0.35);
  font-family: ${({ theme }) => theme.typography.fontFamily.mono};
`;

const PresetStartBtn = styled.button`
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: transparent;
  border: 1px solid rgba(255, 255, 255, 0.15);
  color: rgba(255, 255, 255, 0.7);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition:
    background-color 150ms ease,
    border-color 150ms ease,
    color 150ms ease;

  &:hover {
    background: ${({ theme }) => theme.colors.metronome.accent};
    border-color: ${({ theme }) => theme.colors.metronome.accent};
    color: white;
  }

  @media (hover: none) and (pointer: coarse) {
    &:hover {
      background: transparent;
      border-color: rgba(255, 255, 255, 0.15);
      color: rgba(255, 255, 255, 0.7);
    }

    &:active {
      background: ${({ theme }) => theme.colors.metronome.accent};
      border-color: ${({ theme }) => theme.colors.metronome.accent};
      color: white;
    }
  }
`;

const FieldGrid = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-bottom: 14px;
`;

const FieldLabel = styled.label`
  font-size: 10px;
  color: rgba(255, 255, 255, 0.3);
  font-weight: ${({ theme }) => theme.typography.fontWeights.medium};
  text-transform: uppercase;
  letter-spacing: 0.05em;
  display: block;
  margin-bottom: 4px;
`;

const NumberInput = styled(NumberField)`
  width: 100%;
  box-sizing: border-box;
  background: rgba(0, 0, 0, 0.25);
  border: 1px solid rgba(255, 255, 255, 0.07);
  border-radius: ${({ theme }) => theme.borders.radius.sm};
  padding: 6px 8px;
  color: ${({ theme }) => theme.colors.metronome.primary};
  font-size: ${({ theme }) => theme.typography.fontSizes.xs};
  font-family: ${({ theme }) => theme.typography.fontFamily.mono};
  outline: none;
  min-height: 34px;

  &:focus {
    border-color: rgba(255, 255, 255, 0.2);
  }
`;

const SubdivisionRow = styled.div`
  display: flex;
  gap: 6px;
  margin-bottom: 16px;
`;

const SubBtn = styled.button<{ active: boolean }>`
  flex: 1;
  background: ${({ active }) => (active ? 'rgba(246, 65, 5, 0.15)' : 'rgba(255, 255, 255, 0.03)')};
  border: 1px solid
    ${({ active }) => (active ? 'rgba(246, 65, 5, 0.5)' : 'rgba(255, 255, 255, 0.08)')};
  border-radius: ${({ theme }) => theme.borders.radius.sm};
  color: ${({ active, theme }) =>
    active ? theme.colors.metronome.accent : 'rgba(255, 255, 255, 0.4)'};
  font-size: ${({ theme }) => theme.typography.fontSizes.xs};
  font-weight: ${({ theme }) => theme.typography.fontWeights.medium};
  cursor: pointer;
  padding: 7px 4px;
  min-height: 34px;
  transition:
    background 150ms ease,
    border-color 150ms ease,
    color 150ms ease;

  &:hover {
    color: ${({ theme }) => theme.colors.metronome.primary};
    border-color: rgba(255, 255, 255, 0.2);
  }
`;

const PreviewLine = styled.p`
  font-size: ${({ theme }) => theme.typography.fontSizes.xs};
  color: rgba(255, 255, 255, 0.35);
  margin: 0 0 12px;
  font-family: ${({ theme }) => theme.typography.fontFamily.mono};
`;

const ErrorMsg = styled.p`
  color: var(--color-error, #ff4d4f);
  font-size: ${({ theme }) => theme.typography.fontSizes.xs};
  margin: 0 0 10px;
`;

const Footer = styled.div`
  display: flex;
  gap: 8px;
  padding-top: 12px;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  margin-top: 4px;
`;

const StartBtn = styled.button`
  flex: 1;
  background: linear-gradient(
    135deg,
    ${({ theme }) => theme.colors.metronome.accent} 0%,
    #d63a04 100%
  );
  border: none;
  border-radius: ${({ theme }) => theme.borders.radius.md};
  color: white;
  font-size: ${({ theme }) => theme.typography.fontSizes.sm};
  font-weight: ${({ theme }) => theme.typography.fontWeights.semibold};
  cursor: pointer;
  padding: 10px;
  min-height: 44px;
  transition: opacity 150ms ease;

  &:hover:not(:disabled) {
    opacity: 0.9;
  }

  &:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
`;

const CancelBtn = styled.button`
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: ${({ theme }) => theme.borders.radius.md};
  color: rgba(255, 255, 255, 0.4);
  font-size: ${({ theme }) => theme.typography.fontSizes.sm};
  cursor: pointer;
  padding: 10px 16px;
  min-height: 44px;
  transition: background-color 150ms ease;

  &:hover {
    background: rgba(255, 255, 255, 0.07);
  }
`;

const SubLabel = styled.label`
  font-size: 10px;
  color: rgba(255, 255, 255, 0.3);
  font-weight: ${({ theme }) => theme.typography.fontWeights.medium};
  text-transform: uppercase;
  letter-spacing: 0.05em;
  display: block;
  margin-bottom: 6px;
`;

// --- Constants ---

const SUB_OPTIONS: { value: SubdivisionType; label: string }[] = [
  { value: 'quarter', label: 'Quarter' },
  { value: 'eighth', label: 'Eighth' },
  { value: 'sixteenth', label: '16th' },
];

// --- Component ---

/** Persisted under names from before steps were called steps; keep them so
 *  saved values survive. */
interface TrainerFormValues {
  startBpm: number;
  endBpm: number;
  increment: number;
  minutesPerBlock: number;
  subdivision: SubdivisionType;
}

const TRAINER_FORM_DEFAULTS: TrainerFormValues = {
  startBpm: WARM_UP.startBpm,
  endBpm: WARM_UP.endBpm,
  increment: WARM_UP.increment,
  minutesPerBlock: WARM_UP.minutesPerStep,
  subdivision: WARM_UP.subdivision,
};

const TempoTrainerForm: React.FC<TempoTrainerFormProps> = ({ onStart, onCancel }) => {
  const { startSession } = useSession();

  // The form unmounts every time the dialog closes; last-used values are the
  // right defaults for a daily tool (JAK-48)
  const [form, setForm] = usePersistentState<TrainerFormValues>(
    'hitmaker_trainer_form',
    TRAINER_FORM_DEFAULTS
  );
  const { startBpm, endBpm, increment, minutesPerBlock, subdivision } = form;
  const setStartBpm = (v: number) => setForm(prev => ({ ...prev, startBpm: v }));
  const setEndBpm = (v: number) => setForm(prev => ({ ...prev, endBpm: v }));
  const setIncrement = (v: number) => setForm(prev => ({ ...prev, increment: v }));
  const setMinutesPerBlock = (v: number) => setForm(prev => ({ ...prev, minutesPerBlock: v }));
  const setSubdivision = (v: SubdivisionType) => setForm(prev => ({ ...prev, subdivision: v }));

  const custom: TempoRamp = {
    startBpm,
    endBpm,
    increment,
    minutesPerStep: minutesPerBlock,
    subdivision,
  };
  const error = endBpm < startBpm ? 'End BPM must be ≥ Start BPM.' : null;

  const start = (name: string, ramp: TempoRamp) => {
    startSession(generateTrainerSession(name, ramp));
    onStart();
  };

  return (
    <>
      <PresetCard>
        <PresetInfo>
          <PresetName>Warm-Up</PresetName>
          <PresetMeta>{describeRamp(WARM_UP)}</PresetMeta>
        </PresetInfo>
        <PresetStartBtn onClick={() => start('Warm-Up', WARM_UP)} aria-label="Start Warm-Up">
          <PlayIcon size={13} />
        </PresetStartBtn>
      </PresetCard>

      <SectionHeader style={{ marginTop: 4 }}>Custom</SectionHeader>

      <FieldGrid>
        <div>
          <FieldLabel htmlFor="tt-start">Start BPM</FieldLabel>
          <NumberInput id="tt-start" min={30} max={300} value={startBpm} onCommit={setStartBpm} />
        </div>
        <div>
          <FieldLabel htmlFor="tt-end">End BPM</FieldLabel>
          <NumberInput id="tt-end" min={30} max={300} value={endBpm} onCommit={setEndBpm} />
        </div>
        <div>
          <FieldLabel htmlFor="tt-inc">Increment (BPM)</FieldLabel>
          <NumberInput id="tt-inc" min={1} max={50} value={increment} onCommit={setIncrement} />
        </div>
        <div>
          <FieldLabel htmlFor="tt-dur">Minutes per step</FieldLabel>
          <NumberInput
            id="tt-dur"
            min={0.5}
            max={60}
            step={0.5}
            allowDecimal
            value={minutesPerBlock}
            onCommit={setMinutesPerBlock}
          />
        </div>
      </FieldGrid>

      <SubLabel>Subdivision</SubLabel>
      <SubdivisionRow>
        {SUB_OPTIONS.map(opt => (
          <SubBtn
            key={opt.value}
            active={subdivision === opt.value}
            onClick={() => setSubdivision(opt.value)}
          >
            {opt.label}
          </SubBtn>
        ))}
      </SubdivisionRow>

      {error ? <ErrorMsg>{error}</ErrorMsg> : <PreviewLine>{describeRamp(custom)}</PreviewLine>}

      <Footer>
        <CancelBtn onClick={onCancel}>Cancel</CancelBtn>
        <StartBtn onClick={() => start(`${startBpm}→${endBpm} BPM`, custom)} disabled={!!error}>
          Start
        </StartBtn>
      </Footer>
    </>
  );
};

export default TempoTrainerForm;
