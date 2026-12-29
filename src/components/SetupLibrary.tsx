import styled from '@emotion/styled';
import React, { useEffect, useRef, useState } from 'react';

import { SavedSetup } from '../context/SessionContext';
import { MetronomeSetup } from '../core/types/SessionTypes';
import { getSoundById } from '../core/types/SoundTypes';
import { NoteGlyph } from '../features/Metronome/components/Controls/NoteGlyph';
import { defaultSetupName, isSameSetup, useSetups } from '../features/Metronome/useSetups';

import {
  Button,
  Card,
  cell,
  Form,
  Label,
  List,
  Meta,
  Name,
  NewButton,
  Row,
  SaveButton,
  SideCell,
  TextButton,
  TextInput,
  View,
} from './libraryStyles';
import { PencilIcon, PlusIcon } from './Sidebar/icons';

/** Setups: the metronome settings the user has saved, each one tap to open. */

const SetupCard = styled(Card)`
  min-height: 72px;
`;

const OpenButton = styled.button`
  ${cell}
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 12px;
  align-items: center;
  padding: 12px;
  text-align: left;
  cursor: pointer;

  &[aria-pressed='true'] {
    color: ${({ theme }) => theme.colors.metronome.accent};
    background: rgba(246, 65, 5, 0.15);
  }
`;

const Tempo = styled.span`
  font-family: ${({ theme }) => theme.typography.fontFamily.mono};
  font-size: ${({ theme }) => theme.typography.fontSizes.xl};
`;

const Hint = styled.p`
  margin: 0 8px 12px;
  font-size: ${({ theme }) => theme.typography.fontSizes.sm};
  color: rgba(255, 255, 255, 0.6);
`;

const Settings = styled.div`
  ${cell}
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 12px;
`;

const describe = ({ timeSignature, polyrhythm, soundId }: MetronomeSetup): string =>
  [
    `${timeSignature.beats}/${timeSignature.noteValue}`,
    polyrhythm > 0 && `${polyrhythm}:${timeSignature.beats}`,
    getSoundById(soundId)?.name,
  ]
    .filter(Boolean)
    .join(' · ');

interface SetupEditorProps {
  initialName: string;
  setup: MetronomeSetup;
  /** The metronome's settings now, offered when they differ from a saved setup */
  current: MetronomeSetup;
  onSave: (name: string, setup: MetronomeSetup) => void;
  onBack: () => void;
  onDelete?: () => void;
}

const SetupEditor: React.FC<SetupEditorProps> = ({
  initialName,
  setup: savedSetup,
  current,
  onSave,
  onBack,
  onDelete,
}) => {
  const [name, setName] = useState(initialName);
  const [setup, setSetup] = useState(savedSetup);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);
  useEffect(() => formRef.current?.focus(), []);

  return (
    <Form ref={formRef} tabIndex={-1}>
      <div>
        <Label htmlFor="setup-name">Name</Label>
        <TextInput
          id="setup-name"
          value={name}
          maxLength={60}
          placeholder={defaultSetupName(setup)}
          autoComplete="off"
          onChange={event => setName(event.target.value)}
        />
      </div>
      <Settings>
        <Tempo>{setup.tempo}</Tempo>
        <NoteGlyph value={setup.subdivision} height={28} />
        <Meta>{describe(setup)}</Meta>
      </Settings>
      {!isSameSetup(setup, current) && (
        <Button onClick={() => setSetup(current)}>Use the current settings</Button>
      )}
      <Row>
        <SaveButton onClick={() => onSave(name.trim() || defaultSetupName(setup), setup)}>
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

export const SetupLibrary: React.FC<{ onOpen: () => void }> = ({ onOpen }) => {
  const { setups, current, active, open, add, update, remove } = useSetups();
  const [view, setView] = useState<'list' | 'new' | SavedSetup>('list');
  const showList = () => setView('list');

  if (view === 'new') {
    return (
      <View key="new">
        <SetupEditor
          initialName=""
          setup={current}
          current={current}
          onSave={name => {
            add(name);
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
        <SetupEditor
          initialName={view.name}
          setup={view.setup}
          current={current}
          onSave={(name, setup) => {
            update(view.id, name, setup);
            showList();
          }}
          onBack={showList}
          onDelete={() => {
            remove(view.id);
            showList();
          }}
        />
      </View>
    );
  }

  return (
    <View key="list">
      {setups.length === 0 && (
        <Hint>
          Save the tempo, rhythm and sound you have now, and open them again with one tap.
        </Hint>
      )}
      <List>
        {setups.map(saved => (
          <SetupCard key={saved.id}>
            <OpenButton
              aria-label={`Open ${saved.name}`}
              aria-pressed={saved.id === active?.id}
              onClick={() => {
                open(saved);
                onOpen();
              }}
            >
              <span>
                <Name>{saved.name}</Name>
                <Meta>{describe(saved.setup)}</Meta>
              </span>
              <Tempo>{saved.setup.tempo}</Tempo>
            </OpenButton>
            <SideCell onClick={() => setView(saved)} aria-label={`Edit ${saved.name}`}>
              <PencilIcon size={18} />
            </SideCell>
          </SetupCard>
        ))}
      </List>
      <NewButton onClick={() => setView('new')}>
        <PlusIcon size={16} />
        Save current settings
      </NewButton>
    </View>
  );
};
