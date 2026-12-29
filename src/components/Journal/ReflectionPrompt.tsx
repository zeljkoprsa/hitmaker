import { css, keyframes } from '@emotion/react';
import styled from '@emotion/styled';
import React, { useEffect, useRef, useState } from 'react';

import { useJournal } from '../../context/JournalContext';
import { useSession } from '../../context/SessionContext';
import { JournalEntry } from '../../core/types/JournalTypes';
import { RunnerBar } from '../SessionRunner/styles';
import { XIcon } from '../Sidebar/icons';

/**
 * Optional note after a run (spec #6). It takes the run bar's place, so nothing
 * on screen moves or is covered, and never opens the keyboard by itself. Any
 * way of moving on dismisses it: the X, a swipe down, Escape, or using
 * something else. The run is already in the Journal, where a note can still be
 * added later.
 */

const SWIPE_DISTANCE = 24; // px down that dismisses the bar

const slideDown = keyframes`
  to { transform: translateY(100%); opacity: 0; }
`;

const NoteBar = styled(RunnerBar.withComponent('form'), {
  shouldForwardProp: prop => prop !== 'isClosing',
})<{ isClosing: boolean }>`
  touch-action: none;
  ${({ isClosing }) =>
    isClosing &&
    css`
      animation: ${slideDown} 180ms ease-in forwards;
      pointer-events: none;
    `}
`;

const NoteInput = styled.input`
  flex: 1;
  min-width: 0;
  height: 44px;
  box-sizing: border-box;
  padding: 0 12px;
  border: none;
  border-radius: var(--radius-xs);
  background: rgba(255, 255, 255, 0.06);
  color: ${({ theme }) => theme.colors.metronome.primary};
  font-family: ${({ theme }) => theme.typography.fontFamily.base};
  /* iPhones zoom the page into a field with smaller text */
  font-size: 16px;
  text-overflow: ellipsis;
  outline: none;

  &::placeholder {
    color: rgba(255, 255, 255, 0.6);
  }

  &:focus {
    box-shadow: inset 0 0 0 1px ${({ theme }) => theme.colors.metronome.accent};
  }
`;

const BarButton = styled.button`
  min-width: 44px;
  height: 44px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: var(--radius-xs);
  background: none;
  color: rgba(255, 255, 255, 0.6);
  font-family: inherit;
  font-size: ${({ theme }) => theme.typography.fontSizes.sm};
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;

  &:hover,
  &:active {
    color: ${({ theme }) => theme.colors.metronome.primary};
  }
`;

const SaveButton = styled(BarButton)`
  padding: 0 16px;
  color: ${({ theme }) => theme.colors.metronome.accent};
  background: rgba(246, 65, 5, 0.15);
  animation: fade-in 140ms ease-out;

  &:hover,
  &:active {
    color: ${({ theme }) => theme.colors.metronome.accent};
  }
`;

const NotePrompt: React.FC<{ entry: JournalEntry }> = ({ entry }) => {
  const { updateReflection, dismissReflection } = useJournal();
  const [text, setText] = useState('');
  const [isClosing, setIsClosing] = useState(false);
  const barRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const swipeStart = useRef<number | null>(null);
  const note = text.trim();

  const close = () => {
    inputRef.current?.blur();
    setIsClosing(true);
  };

  // Using anything else dismisses it, without swallowing that press. A note
  // that has been started stays, so a stray tap can't lose it.
  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (barRef.current?.contains(event.target as Node)) return;
      if (note) inputRef.current?.blur();
      else setIsClosing(true);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsClosing(true);
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [note]);

  return (
    <NoteBar
      ref={barRef}
      role="dialog"
      aria-label="Add a note"
      isClosing={isClosing}
      onSubmit={(event: React.FormEvent) => {
        event.preventDefault();
        if (note) updateReflection(entry.id, note);
        close();
      }}
      onAnimationEnd={(event: React.AnimationEvent) => {
        if (isClosing && event.target === event.currentTarget) dismissReflection();
      }}
      onPointerDown={(event: React.PointerEvent) => {
        swipeStart.current = event.clientY;
      }}
      onPointerMove={(event: React.PointerEvent) => {
        if (swipeStart.current === null || event.buttons === 0) return;
        if (event.clientY - swipeStart.current > SWIPE_DISTANCE) {
          swipeStart.current = null;
          close();
        }
      }}
    >
      <NoteInput
        ref={inputRef}
        value={text}
        onChange={event => setText(event.target.value)}
        placeholder={`How did ${entry.name} go?`}
        aria-label={`How did ${entry.name} go? Optional note`}
        enterKeyHint="done"
        autoComplete="off"
      />
      {note && <SaveButton type="submit">Save</SaveButton>}
      <BarButton type="button" onClick={close} aria-label="Dismiss">
        <XIcon size={16} />
      </BarButton>
    </NoteBar>
  );
};

export const ReflectionPrompt: React.FC = () => {
  const { pendingReflection } = useJournal();
  const { sessionPhase } = useSession();
  // The next run needs the same place
  if (!pendingReflection || sessionPhase !== 'idle') return null;
  return <NotePrompt key={pendingReflection.id} entry={pendingReflection} />;
};

export default ReflectionPrompt;
