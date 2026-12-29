import styled from '@emotion/styled';
import React from 'react';

import { SetupLibrary } from '../../../../components/SetupLibrary';
import { BoltIcon, BookmarkIcon } from '../../../../components/Sidebar/icons';
import { RampLibrary } from '../../../../components/TempoTrainer/RampLibrary';
import { useTimeLeft, useTimer } from '../../../../context/TimerContext';
import { getSoundById, SOUNDS } from '../../../../core/types/SoundTypes';
import { getPresetsForTimeSignature } from '../../../../core/utils/timeSignatureUtils';
import { useMetronome } from '../../context/MetronomeProvider';
import { useSetups } from '../../useSetups';
import { MeterStepper } from '../Controls/MeterStepper';
import { NoteGlyph } from '../Controls/NoteGlyph';
import { NotePicker } from '../Controls/NotePicker';
import { PolyrhythmPicker } from '../Controls/PolyrhythmPicker';
import { Tile, Tiles } from '../Controls/tiles';
import { TimerPicker } from '../Controls/TimerPicker';

import { findActivePreset, timeSignatureOptions } from './rhythmOptions';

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

const RhythmValue = styled(Value)<{ isLong: boolean }>`
  display: flex;
  align-items: center;
  font-family: ${({ theme }) => theme.typography.fontFamily.mono};

  /* 12/8 and longer, on the narrow buttons of small phones */
  @container (max-width: 100px) {
    font-size: ${({ isLong }) => isLong && '12px'};
    gap: ${({ isLong }) => isLong && '2px'};

    svg {
      height: ${({ isLong }) => isLong && '20px'};
      width: ${({ isLong }) => isLong && 'auto'};
    }
  }
`;

const TimeLeft = styled(Value)`
  font-family: ${({ theme }) => theme.typography.fontFamily.mono};
`;

const RhythmSummary: React.FC = () => {
  const { timeSignature, subdivision } = useMetronome();
  return (
    <RhythmValue
      key={`${timeSignature.beats}/${timeSignature.noteValue} ${subdivision}`}
      isLong={timeSignature.beats > 9}
    >
      {timeSignature.beats}/{timeSignature.noteValue}
      <NoteGlyph value={subdivision} height={28} />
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
        <MeterStepper value={timeSignature} onChange={setTimeSignature} />
      </Section>
      <Section>
        <SectionLabel>Notes</SectionLabel>
        <NotePicker value={subdivision} onChange={setSubdivision} />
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
      <Section>
        <SectionLabel>Polyrhythm</SectionLabel>
        <PolyrhythmPicker />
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

const PracticeSummary: React.FC = () => {
  const { minutes } = useTimer();
  const timeLeft = useTimeLeft();
  if (minutes === 0) return <BoltIcon size={20} />;
  return <TimeLeft key={minutes}>{timeLeft}</TimeLeft>;
};

const PracticeOptions: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <>
    <Section>
      <SectionLabel>Timer</SectionLabel>
      <TimerPicker />
    </Section>
    <Section>
      <SectionLabel>Tempo Trainer</SectionLabel>
      <RampLibrary onStart={onClose} />
    </Section>
  </>
);

const SetupName = styled(Value)`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

/* The name shows for as long as the metronome matches the setup */
const SetupsSummary: React.FC = () => {
  const { active } = useSetups();
  if (!active) return <BookmarkIcon size={20} />;
  return <SetupName key={active.id}>{active.name}</SetupName>;
};

const SetupsOptions: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <Section>
    <SetupLibrary onOpen={onClose} />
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
    Summary: PracticeSummary,
    Options: PracticeOptions,
  },
  { id: 'setups', title: 'Setups', Summary: SetupsSummary, Options: SetupsOptions },
];
