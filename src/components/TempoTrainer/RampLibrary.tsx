import styled from '@emotion/styled';
import React, { useState } from 'react';

import { useJournal } from '../../context/JournalContext';
import { useSession } from '../../context/SessionContext';
import { SubdivisionType } from '../../core/types/MetronomeTypes';
import { PracticeSession, TempoRamp } from '../../core/types/SessionTypes';
import {
  formatPracticeDay,
  formatStep,
  generateTrainerSession,
  lastPracticedAt,
  rampTempos,
  WARM_UP,
  WARM_UP_ID,
  WARM_UP_NAME,
} from '../../features/Sessions/tempoTrainer';
import { usePersistentState } from '../../hooks/usePersistentState';
import { PlayIcon, PlusIcon } from '../Sidebar/icons';

import { RampChart } from './RampChart';
import { RampEditor } from './RampEditor';

/** Tempo Trainer: the warm-up and the user's saved ramps, each one tap to run. */

/* The list and the editor take each other's place */
const View = styled.div`
  animation: rise-in 220ms var(--transition-timing-settle);
`;

const List = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: var(--spacing-xs);
`;

const Card = styled.li`
  display: grid;
  grid-template-columns: minmax(0, 1fr) 72px;
  gap: var(--spacing-xs);
  min-height: 92px;
`;

const cell = `
  border: none;
  border-radius: var(--radius-xs);
  background: rgba(255, 255, 255, 0.06);
  color: inherit;
  font-family: inherit;
  transition:
    background-color 140ms ease,
    color 140ms ease;
`;

const Details = styled.div`
  ${cell}
  display: grid;
  grid-template-columns: minmax(0, 1fr) 84px;
  gap: 12px;
  align-items: center;
  padding: 12px;
  text-align: left;
`;

const EditableDetails = styled(Details.withComponent('button'))`
  cursor: pointer;
`;

const Name = styled.span`
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: ${({ theme }) => theme.typography.fontSizes.md};
  font-weight: ${({ theme }) => theme.typography.fontWeights.semibold};
`;

const Meta = styled.span`
  display: block;
  margin-top: 4px;
  font-size: ${({ theme }) => theme.typography.fontSizes.xs};
  color: rgba(255, 255, 255, 0.6);
`;

const ChartBox = styled.span`
  display: block;
  height: 48px;
`;

const PlayCell = styled.button`
  ${cell}
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;

  &:active {
    color: ${({ theme }) => theme.colors.metronome.accent};
  }
`;

const NewButton = styled.button`
  ${cell}
  width: 100%;
  min-height: 56px;
  margin-top: var(--spacing-xs);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: ${({ theme }) => theme.typography.fontSizes.md};
  cursor: pointer;
`;

/** The last new ramp, kept so the fields start where they were left. Stored
 *  under names from before steps were called steps, so saved values survive. */
interface StoredDraft {
  startBpm: number;
  endBpm: number;
  increment: number;
  minutesPerBlock: number;
  subdivision: SubdivisionType;
}

const { minutesPerStep: warmUpStep, ...warmUpRest } = WARM_UP;
const DRAFT_DEFAULTS: StoredDraft = { ...warmUpRest, minutesPerBlock: warmUpStep };

const RampCard: React.FC<{
  id: string;
  name: string;
  ramp: TempoRamp;
  onPlay: () => void;
  onEdit?: () => void;
}> = ({ id, name, ramp, onPlay, onEdit }) => {
  const { entries } = useJournal();
  const practiced = lastPracticedAt(entries, id);
  const content = (
    <>
      <span>
        <Name>{name}</Name>
        <Meta>
          {ramp.startBpm}→{ramp.endBpm} BPM ·{' '}
          {formatStep(rampTempos(ramp).length * ramp.minutesPerStep)}
        </Meta>
        <Meta>
          {practiced ? `Last practiced ${formatPracticeDay(practiced)}` : 'Not practiced yet'}
        </Meta>
      </span>
      <ChartBox>
        <RampChart ramp={ramp} />
      </ChartBox>
    </>
  );
  return (
    <Card>
      {onEdit ? (
        <EditableDetails onClick={onEdit} aria-label={`Edit ${name}`}>
          {content}
        </EditableDetails>
      ) : (
        <Details>{content}</Details>
      )}
      <PlayCell onClick={onPlay} aria-label={`Start ${name}`}>
        <PlayIcon size={22} />
      </PlayCell>
    </Card>
  );
};

type SavedRamp = PracticeSession & { ramp: TempoRamp };

const toSaved = (name: string, ramp: TempoRamp) => {
  const { blocks, rampSummary } = generateTrainerSession(name, ramp);
  return { name, ramp, blocks, rampSummary };
};

export const RampLibrary: React.FC<{ onStart: () => void }> = ({ onStart }) => {
  const { sessions, createSession, updateSession, deleteSession, startSession } = useSession();
  const savedRamps = sessions.filter((s): s is SavedRamp => Boolean(s.ramp));

  const [draft, setDraft] = usePersistentState<StoredDraft>(
    'hitmaker_trainer_form',
    DRAFT_DEFAULTS
  );
  const [view, setView] = useState<'list' | 'new' | SavedRamp>('list');
  const showList = () => setView('list');

  const run = (session: PracticeSession) => {
    startSession(session);
    onStart();
  };

  if (view === 'new') {
    const { minutesPerBlock, ...rest } = draft;
    const ramp: TempoRamp = { ...rest, minutesPerStep: minutesPerBlock };
    return (
      <View key="new">
        <RampEditor
          initialName=""
          ramp={ramp}
          onChange={({ minutesPerStep, ...change }) =>
            setDraft({ ...change, minutesPerBlock: minutesPerStep })
          }
          onStart={name => run(generateTrainerSession(name, ramp))}
          onSave={name => {
            createSession(toSaved(name, ramp));
            showList();
          }}
          onBack={showList}
        />
      </View>
    );
  }

  if (view !== 'list') {
    return (
      <View key={view.id}>
        <RampEditor
          initialName={view.name}
          ramp={view.ramp}
          onChange={ramp => setView({ ...view, ramp })}
          onStart={name => run(generateTrainerSession(name, view.ramp, view.id))}
          onSave={name => {
            updateSession(view.id, toSaved(name, view.ramp));
            showList();
          }}
          onBack={showList}
          onDelete={() => {
            deleteSession(view.id);
            showList();
          }}
        />
      </View>
    );
  }

  return (
    <View key="list">
      <List>
        <RampCard
          id={WARM_UP_ID}
          name={WARM_UP_NAME}
          ramp={WARM_UP}
          onPlay={() => run(generateTrainerSession(WARM_UP_NAME, WARM_UP, WARM_UP_ID))}
        />
        {savedRamps.map(session => (
          <RampCard
            key={session.id}
            id={session.id}
            name={session.name}
            ramp={session.ramp}
            onPlay={() => run(session)}
            onEdit={() => setView(session)}
          />
        ))}
      </List>
      <NewButton onClick={() => setView('new')}>
        <PlusIcon size={16} />
        New ramp
      </NewButton>
    </View>
  );
};
