import styled from '@emotion/styled';
import React from 'react';

import { useJournal } from '../../../context/JournalContext';
import { SectionHeader } from '../styles';

const Row = styled.button`
  width: 100%;
  min-height: 44px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 12px;
  border: none;
  border-radius: var(--radius-xs);
  background: rgba(255, 255, 255, 0.03);
  color: ${({ theme }) => theme.colors.metronome.primary};
  font-family: ${({ theme }) => theme.typography.fontFamily.base};
  font-size: ${({ theme }) => theme.typography.fontSizes.sm};
  text-align: left;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
`;

const Hint = styled.span`
  display: block;
  margin-top: 2px;
  color: rgba(255, 255, 255, 0.6);
  font-size: ${({ theme }) => theme.typography.fontSizes.xs};
`;

const Track = styled.span<{ $on: boolean }>`
  flex-shrink: 0;
  width: 40px;
  height: 24px;
  padding: 2px;
  box-sizing: border-box;
  border-radius: var(--radius-full);
  background: ${({ $on, theme }) =>
    $on ? theme.colors.metronome.accent : 'rgba(255, 255, 255, 0.16)'};
  transition: background-color 140ms ease;

  &::before {
    content: '';
    display: block;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: #fff;
    transform: translateX(${({ $on }) => ($on ? '16px' : '0')});
    transition: transform 140ms ease;
  }
`;

const PracticeSection: React.FC = () => {
  const { asksForNote, setAsksForNote } = useJournal();

  return (
    <>
      <SectionHeader>Practice</SectionHeader>
      <Row
        type="button"
        role="switch"
        aria-checked={asksForNote}
        onClick={() => setAsksForNote(!asksForNote)}
      >
        <span>
          Ask how it went
          <Hint>Offers a quick note after each practice run</Hint>
        </span>
        <Track $on={asksForNote} />
      </Row>
    </>
  );
};

export default PracticeSection;
