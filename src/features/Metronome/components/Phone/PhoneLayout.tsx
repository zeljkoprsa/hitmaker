import styled from '@emotion/styled';
import React, { useState } from 'react';

import { useHoldRepeat } from '../../../../hooks/useHoldRepeat';
import { useTapTempo } from '../../../../hooks/useTapTempo';
import { useMetronome } from '../../context/MetronomeProvider';
import { TempoControl } from '../Controls/TempoControl';
import {
  clampTempo,
  MAX_TEMPO,
  MIN_TEMPO,
  TempoInput,
  useTempoInput,
} from '../Controls/TempoDisplay';
import { BeatVisualizer } from '../Displays/BeatVisualizer';

import { BottomSheet } from './BottomSheet';
import { OPTION_GROUPS } from './optionGroups';

/** Upright phones. Width only: an open keyboard changes the height, and that
 *  must not swap the layout while someone types a tempo. App.css uses it too. */
export const PHONE_LAYOUT_QUERY = '(max-width: 540px)';

/* Same silhouette as the wide layout: cells 2px apart, curved outer corners */
const Layout = styled.div`
  width: 100%;
  height: 100%;
  display: grid;
  grid-template-rows: minmax(88px, 1fr) clamp(88px, 28vw, 120px) 64px 64px 104px;
  gap: var(--spacing-xs);
  color: ${({ theme }) => theme.colors.metronome.primary};
`;

const Row = styled.div<{ columns: string }>`
  display: grid;
  grid-template-columns: ${({ columns }) => columns};
  gap: var(--spacing-xs);
  min-height: 0;
`;

const Cell = styled.div`
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  background: ${({ theme }) => theme.colors.metronome.background};
  border-radius: var(--radius-xs);
`;

const BeatCell = styled(Cell)`
  border-radius: var(--radius-curved) var(--radius-curved) var(--radius-xs) var(--radius-xs);
`;

const CellButton = styled(Cell.withComponent('button'))`
  padding: 0;
  border: none;
  color: inherit;
  cursor: pointer;
  font-family: ${({ theme }) => theme.typography.fontFamily.base};
  touch-action: manipulation;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  -webkit-tap-highlight-color: transparent;

  &:active {
    background: ${({ theme }) => theme.colors.metronome.midBackground};
  }

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.metronome.accent};
    outline-offset: -2px;
  }
`;

const StepButton = styled(CellButton)`
  font-size: ${({ theme }) => theme.typography.fontSizes.xxxl};
  font-weight: ${({ theme }) => theme.typography.fontWeights.medium};

  &:active {
    color: ${({ theme }) => theme.colors.metronome.accent};
  }

  &:disabled {
    opacity: 0.5;
  }
`;

const BigTempoInput = styled(TempoInput)`
  width: 100%;
  height: 100%;
  font-size: clamp(64px, 23vw, 104px);
  letter-spacing: -0.04em;
  line-height: 1;
`;

const GroupButton = styled(CellButton)`
  flex-direction: column;
  gap: 2px;
`;

const GroupValue = styled.span`
  height: 28px;
  display: flex;
  align-items: center;
  font-size: ${({ theme }) => theme.typography.fontSizes.md};
`;

const GroupTitle = styled.span`
  font-size: ${({ theme }) => theme.typography.fontSizes.xs};
  color: rgba(255, 255, 255, 0.6);
`;

const PlayButton = styled(CellButton)`
  border-bottom-left-radius: var(--radius-curved);

  img {
    width: 82px;
    height: 82px;
  }
`;

const TapButton = styled(CellButton)`
  border-bottom-right-radius: var(--radius-curved);
`;

const TapPill = styled.span<{ isActive: boolean }>`
  width: 118px;
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-full);
  background: ${({ theme }) => theme.colors.metronome.buttonBackground};
  color: ${({ theme, isActive }) =>
    isActive ? theme.colors.metronome.accent : theme.colors.metronome.primary};
  font-size: ${({ theme }) => theme.typography.fontSizes.md};
  letter-spacing: 0.2em;
  text-indent: 0.2em;
`;

export const PhoneLayout: React.FC<{ currentBeat: number }> = ({ currentBeat }) => {
  const { tempo, setTempo, isPlaying, togglePlay, timeSignature, accents, toggleAccent } =
    useMetronome();
  const tempoInput = useTempoInput();
  const { onTap, isActive } = useTapTempo();
  const [openGroupId, setOpenGroupId] = useState<string | null>(null);
  const openGroup = OPTION_GROUPS.find(group => group.id === openGroupId);

  const slower = useHoldRepeat(() => setTempo(clampTempo(tempo - 1)));
  const faster = useHoldRepeat(() => setTempo(clampTempo(tempo + 1)));

  const closeGroup = () => setOpenGroupId(null);

  return (
    <Layout>
      <BeatCell>
        <BeatVisualizer
          timeSignature={timeSignature}
          currentBeat={currentBeat}
          accents={accents}
          onToggleAccent={toggleAccent}
        />
      </BeatCell>

      <Row columns="1fr 2fr 1fr">
        <StepButton {...slower} disabled={tempo <= MIN_TEMPO} aria-label="Slower by 1 BPM">
          −
        </StepButton>
        <Cell>
          <BigTempoInput {...tempoInput} />
        </Cell>
        <StepButton {...faster} disabled={tempo >= MAX_TEMPO} aria-label="Faster by 1 BPM">
          +
        </StepButton>
      </Row>

      <Cell>
        <TempoControl tempo={tempo} setTempo={setTempo} />
      </Cell>

      <Row columns={`repeat(${OPTION_GROUPS.length}, minmax(0, 1fr))`}>
        {OPTION_GROUPS.map(({ id, title, Summary }) => (
          <GroupButton key={id} onClick={() => setOpenGroupId(id)} aria-haspopup="dialog">
            <GroupValue>
              <Summary />
            </GroupValue>
            <GroupTitle>{title}</GroupTitle>
          </GroupButton>
        ))}
      </Row>

      <Row columns="1fr 1fr">
        <PlayButton onClick={togglePlay} aria-label={isPlaying ? 'Stop' : 'Start'}>
          <img
            src={`/assets/images/${isPlaying ? 'pause' : 'play'}-button_metronome.svg`}
            alt=""
            draggable={false}
          />
        </PlayButton>
        {/* Counts from the moment the finger lands, not when it lifts */}
        <TapButton
          onPointerDown={onTap}
          onClick={event => event.detail === 0 && onTap()}
          aria-label="Tap tempo to set beat"
        >
          <TapPill isActive={isActive}>TAP</TapPill>
        </TapButton>
      </Row>

      {openGroup && (
        <BottomSheet title={openGroup.title} onClose={closeGroup}>
          <openGroup.Options onClose={closeGroup} />
        </BottomSheet>
      )}
    </Layout>
  );
};
