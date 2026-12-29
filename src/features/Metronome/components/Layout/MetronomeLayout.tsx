import styled from '@emotion/styled';
import React, { useState } from 'react';

import { useHoldRepeat } from '../../../../hooks/useHoldRepeat';
import { useTapTempo } from '../../../../hooks/useTapTempo';
import { useMetronome } from '../../context/MetronomeProvider';
import { PlayPauseIcon } from '../Controls/PlayPauseIcon';
import { TempoDial } from '../Controls/TempoDial';
import {
  clampTempo,
  MAX_TEMPO,
  MIN_TEMPO,
  TempoInput,
  useTempoInput,
} from '../Controls/tempoInput';
import { BeatVisualizer } from '../Displays/BeatVisualizer';
import { PolyrhythmBar } from '../Displays/PolyrhythmBar';

import { OPTION_GROUPS } from './optionGroups';
import { OptionPanel } from './OptionPanel';

/* Phones on their side, and windows about as low */
const SIDEWAYS = '@media (min-width: 541px) and (max-height: 500px)';

/* One layout for every screen: a grid of cells 2px apart.
   It fills the height it is given, up to a comfortable size on big screens. */
const Layout = styled.div`
  width: 100%;
  max-width: 800px;
  height: 100%;
  min-height: 420px;
  max-height: 880px;
  display: grid;
  --dial-row: clamp(176px, 34vh, min(64vw, 290px));
  grid-template-areas: 'beats' 'tempo' 'groups' 'dial';
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: minmax(76px, 1fr) clamp(88px, 28vw, 120px) 64px var(--dial-row);
  gap: var(--spacing-xs);
  color: ${({ theme }) => theme.colors.metronome.primary};

  @supports (height: 100dvh) {
    --dial-row: clamp(176px, 34dvh, min(64vw, 290px));
  }

  ${SIDEWAYS} {
    max-width: 1000px;
    min-height: 180px;
    grid-template-areas: 'beats groups' 'beats dial' 'tempo dial';
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-template-rows: 56px minmax(0, 1fr) clamp(64px, 24vh, 88px);
  }
`;

const Row = styled.div<{ area: string; columns: string }>`
  grid-area: ${({ area }) => area};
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
  grid-area: beats;
  position: relative;
  container-type: size;
  flex-direction: column;
  gap: var(--spacing-xs);
`;

/* The beats fade into the page at the top, which is where the logo sits.
   Beats can still be tapped through it. */
const Brand = styled.div`
  position: absolute;
  inset: 0 0 auto;
  height: min(112px, 60%);
  padding: 16px;
  box-sizing: border-box;
  background: linear-gradient(
    to bottom,
    var(--color-neutral-900) 0,
    rgba(28, 28, 28, 0.8) 36%,
    rgba(28, 28, 28, 0) 100%
  );
  pointer-events: none;

  img {
    display: block;
    height: 24px;
    transition: opacity 160ms ease;
  }

  /* iOS blurs what is just below the status bar of a home-screen app */
  @media (display-mode: standalone) and (orientation: portrait),
    (display-mode: fullscreen) and (orientation: portrait) {
    @supports (-webkit-touch-callout: none) {
      padding-top: 32px;
    }
  }

  /* A practice run on a small phone leaves the beats too little height */
  @container (max-height: 110px) {
    img {
      opacity: 0;
    }
  }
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
  transition:
    background-color 120ms ease,
    color 120ms ease;

  @media (hover: hover) {
    &:hover:not(:disabled) {
      background: ${({ theme }) => theme.colors.metronome.midBackground};
    }
  }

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

  ${SIDEWAYS} {
    font-size: 64px;
  }
`;

const GroupButton = styled(CellButton)`
  container-type: inline-size;
  flex-direction: column;
  gap: 2px;
`;

const GroupValue = styled.span`
  max-width: 100%;
  height: 28px;
  padding: 0 6px;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  font-size: ${({ theme }) => theme.typography.fontSizes.md};
`;

const GroupTitle = styled.span`
  font-size: ${({ theme }) => theme.typography.fontSizes.xs};
  color: rgba(255, 255, 255, 0.6);
`;

const DialCell = styled(Cell)`
  padding: 8px;
  container-type: size;
`;

const PlayButton = styled(CellButton)`
  width: 100%;
  height: 100%;
  border-radius: 50%;
  transition: transform 160ms var(--transition-timing-settle);

  &:active {
    transform: scale(0.95);
    transition-duration: 60ms;
  }
`;

const TapPill = styled.span<{ isActive: boolean }>`
  width: min(118px, 100% - 16px);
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
  /* Lights up on the tap itself, then fades */
  transition: ${({ isActive }) =>
    isActive ? 'none' : 'color 260ms ease, transform 200ms var(--transition-timing-settle)'};
  transform: ${({ isActive }) => (isActive ? 'scale(0.96)' : 'none')};
`;

export const MetronomeLayout: React.FC<{ currentBeat: number }> = ({ currentBeat }) => {
  const {
    tempo,
    setTempo,
    isPlaying,
    togglePlay,
    timeSignature,
    accents,
    toggleAccent,
    polyrhythm,
  } = useMetronome();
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
        {polyrhythm > 0 && <PolyrhythmBar />}
        <Brand>
          <img src="/hitmaker-logo.svg" alt="Hitmaker" draggable={false} />
        </Brand>
      </BeatCell>

      <Row area="tempo" columns="1fr 2fr 1fr">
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

      <Row area="groups" columns={`repeat(${OPTION_GROUPS.length}, minmax(0, 1fr))`}>
        {OPTION_GROUPS.map(({ id, title, Summary }) => (
          <GroupButton key={id} onClick={() => setOpenGroupId(id)} aria-haspopup="dialog">
            <GroupValue>
              <Summary />
            </GroupValue>
            <GroupTitle>{title}</GroupTitle>
          </GroupButton>
        ))}
      </Row>

      <Row area="dial" columns="2fr 1fr">
        <DialCell>
          <TempoDial tempo={tempo} setTempo={setTempo}>
            <PlayButton onClick={togglePlay} aria-label={isPlaying ? 'Stop' : 'Start'}>
              <PlayPauseIcon isPlaying={isPlaying} />
            </PlayButton>
          </TempoDial>
        </DialCell>
        {/* Counts from the moment the finger lands, not when it lifts */}
        <CellButton
          onPointerDown={event => event.button === 0 && onTap()}
          onClick={event => event.detail === 0 && onTap()}
          aria-label="Tap tempo to set beat"
        >
          <TapPill isActive={isActive}>TAP</TapPill>
        </CellButton>
      </Row>

      {openGroup && (
        <OptionPanel key={openGroup.id} title={openGroup.title} onClose={closeGroup}>
          {close => <openGroup.Options onClose={close} />}
        </OptionPanel>
      )}
    </Layout>
  );
};
