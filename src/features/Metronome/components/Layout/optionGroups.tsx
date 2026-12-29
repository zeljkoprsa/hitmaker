import styled from '@emotion/styled';
import React from 'react';

import { BoltIcon } from '../../../../components/Sidebar/icons';
import { RampLibrary } from '../../../../components/TempoTrainer/RampLibrary';
import { getSoundById, SOUNDS } from '../../../../core/types/SoundTypes';
import { getPresetsForTimeSignature } from '../../../../core/utils/timeSignatureUtils';
import { useMetronome } from '../../context/MetronomeProvider';

import { findActivePreset, subdivisionOptions, timeSignatureOptions } from './rhythmOptions';

/**
 * The metronome screen keeps playing controls on screen and everything else in
 * these groups. A new option goes in the group it belongs to; the screen itself
 * does not change.
 */

const Section = styled.section`
  margin-top: 12px;
`;

const SectionLabel = styled.h3`
  margin: 0 0 8px;
  padding-left: 8px;
  font-size: ${({ theme }) => theme.typography.fontSizes.sm};
  font-weight: ${({ theme }) => theme.typography.fontWeights.medium};
  color: rgba(255, 255, 255, 0.6);
`;

const Tiles = styled.div<{ columns: number }>`
  display: grid;
  grid-template-columns: repeat(${({ columns }) => columns}, minmax(0, 1fr));
  gap: var(--spacing-xs);
`;

const Tile = styled.button<{ mono?: boolean }>`
  min-height: 60px;
  padding: 0 4px;
  border: none;
  border-radius: var(--radius-xs);
  background: ${({ theme }) => theme.colors.metronome.midBackground};
  color: inherit;
  font-family: ${({ theme, mono }) =>
    mono ? theme.typography.fontFamily.mono : theme.typography.fontFamily.base};
  font-size: ${({ theme, mono }) => theme.typography.fontSizes[mono ? 'lg' : 'md']};
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  -webkit-tap-highlight-color: transparent;
  transition:
    background-color 140ms ease,
    color 140ms ease,
    transform 140ms ease;

  &[aria-pressed='true'] {
    color: ${({ theme }) => theme.colors.metronome.accent};
    background: rgba(246, 65, 5, 0.15);
  }

  @media (hover: hover) {
    &:hover:not([aria-pressed='true']) {
      background: ${({ theme }) => theme.colors.metronome.buttonBackground};
    }
  }

  @media (hover: none) and (pointer: coarse) {
    &:active {
      transform: scale(0.98);
    }
  }
`;

const VolumeRow = styled.div`
  display: grid;
  grid-template-columns: 88px 1fr;
  gap: var(--spacing-xs);
`;

const SliderCell = styled.div`
  display: flex;
  align-items: center;
  padding: 0 16px;
  background: ${({ theme }) => theme.colors.metronome.midBackground};
  border-radius: var(--radius-xs);

  input {
    width: 100%;
    height: 44px;
    margin: 0;
    accent-color: ${({ theme }) => theme.colors.metronome.accent};
  }
`;

/* Keyed by its value, so a new value fades in on the button */
const Value = styled.span`
  animation: rise-in 220ms var(--transition-timing-settle);
`;

const RhythmValue = styled(Value)`
  display: flex;
  align-items: center;
  font-family: ${({ theme }) => theme.typography.fontFamily.mono};
`;

const RhythmSummary: React.FC = () => {
  const { timeSignature, subdivision } = useMetronome();
  const note = subdivisionOptions.find(option => option.value === subdivision);
  return (
    <RhythmValue key={`${timeSignature.beats}/${timeSignature.noteValue} ${subdivision}`}>
      {timeSignature.beats}/{timeSignature.noteValue}
      {note && <img src={note.image} alt={`${note.display} notes`} width="28" height="28" />}
    </RhythmValue>
  );
};

const RhythmOptions: React.FC = () => {
  const {
    timeSignature,
    setTimeSignature,
    subdivision,
    setSubdivision,
    accents = [],
    setAccents,
  } = useMetronome();
  const presets = getPresetsForTimeSignature(timeSignature.beats, timeSignature.noteValue);
  const activePreset = findActivePreset(presets, accents);

  return (
    <>
      <Section>
        <SectionLabel>Meter</SectionLabel>
        <Tiles columns={5}>
          {timeSignatureOptions.map(({ beats, noteValue, display }) => (
            <Tile
              key={display}
              mono
              aria-pressed={timeSignature.beats === beats && timeSignature.noteValue === noteValue}
              onClick={() => setTimeSignature({ beats, noteValue })}
            >
              {display}
            </Tile>
          ))}
        </Tiles>
      </Section>
      <Section>
        <SectionLabel>Notes</SectionLabel>
        <Tiles columns={3}>
          {subdivisionOptions.map(option => (
            <Tile
              key={option.value}
              aria-pressed={subdivision === option.value}
              aria-label={`${option.display} notes`}
              onClick={() => setSubdivision(option.value)}
            >
              <img src={option.image} alt="" width="42" height="42" />
            </Tile>
          ))}
        </Tiles>
      </Section>
      <Section>
        <SectionLabel>Accents</SectionLabel>
        <Tiles columns={2}>
          {presets.map(preset => (
            <Tile
              key={preset.name}
              aria-pressed={activePreset === preset.name}
              onClick={() => setAccents(preset.pattern)}
            >
              {preset.name}
            </Tile>
          ))}
        </Tiles>
      </Section>
    </>
  );
};

const SoundSummary: React.FC = () => {
  const { soundId, muted } = useMetronome();
  const value = muted ? 'Muted' : (getSoundById(soundId)?.name ?? 'Sound');
  return <Value key={value}>{value}</Value>;
};

const SoundOptions: React.FC = () => {
  const { soundId, setSound, volume, setVolume, muted, setMuted } = useMetronome();
  return (
    <>
      <Section>
        <SectionLabel>Volume</SectionLabel>
        <VolumeRow>
          <Tile aria-pressed={muted} onClick={() => setMuted(!muted)}>
            Mute
          </Tile>
          <SliderCell>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(volume * 100)}
              disabled={muted}
              onChange={event => setVolume(Number(event.target.value) / 100)}
              aria-label="Volume"
            />
          </SliderCell>
        </VolumeRow>
      </Section>
      <Section>
        <SectionLabel>Click sound</SectionLabel>
        <Tiles columns={4}>
          {SOUNDS.map(sound => (
            <Tile
              key={sound.id}
              aria-pressed={soundId === sound.id}
              onClick={() => setSound(sound.id)}
            >
              {sound.name}
            </Tile>
          ))}
        </Tiles>
      </Section>
    </>
  );
};

const PracticeOptions: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <Section>
    <SectionLabel>Tempo Trainer</SectionLabel>
    <RampLibrary onStart={onClose} />
  </Section>
);

export interface OptionGroup {
  id: string;
  title: string;
  /** What the group is set to now, shown on its button */
  Summary: React.FC;
  Options: React.FC<{ onClose: () => void }>;
}

export const OPTION_GROUPS: OptionGroup[] = [
  { id: 'rhythm', title: 'Rhythm', Summary: RhythmSummary, Options: RhythmOptions },
  { id: 'sound', title: 'Sound', Summary: SoundSummary, Options: SoundOptions },
  {
    id: 'practice',
    title: 'Practice',
    Summary: () => <BoltIcon size={20} />,
    Options: PracticeOptions,
  },
];
