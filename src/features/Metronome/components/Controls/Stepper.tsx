import styled from '@emotion/styled';
import React from 'react';

import { Tile } from './tiles';

const Container = styled.div`
  display: grid;
  grid-template-columns: 48px minmax(0, 1fr) 48px;
  align-items: center;
  border-radius: var(--radius-xs);
  background: ${({ theme }) => theme.colors.metronome.midBackground};
  text-align: center;
`;

const Button = styled(Tile)`
  min-height: 52px;
  background: none;
  font-size: ${({ theme }) => theme.typography.fontSizes.xl};

  &:disabled {
    opacity: 0.3;
    cursor: default;
  }
`;

const Value = styled.output<{ isHighlighted: boolean }>`
  font-family: ${({ theme }) => theme.typography.fontFamily.mono};
  font-size: ${({ theme }) => theme.typography.fontSizes.lg};
  color: ${({ isHighlighted, theme }) =>
    isHighlighted ? theme.colors.metronome.accent : 'inherit'};

  small {
    display: block;
    font-family: ${({ theme }) => theme.typography.fontFamily.base};
    font-size: ${({ theme }) => theme.typography.fontSizes.xs};
    color: rgba(255, 255, 255, 0.6);
  }
`;

interface StepperProps {
  name: string;
  value: React.ReactNode;
  unit: string;
  /** For a value that has no tile of its own to light up */
  isHighlighted: boolean;
  lessLabel: string;
  moreLabel: string;
  /** Left out at the end of the range */
  onLess?: () => void;
  onMore?: () => void;
}

export const Stepper: React.FC<StepperProps> = ({
  name,
  value,
  unit,
  isHighlighted,
  lessLabel,
  moreLabel,
  onLess,
  onMore,
}) => (
  <Container role="group" aria-label={name}>
    <Button aria-label={lessLabel} disabled={!onLess} onClick={onLess}>
      −
    </Button>
    <Value isHighlighted={isHighlighted}>
      {value}
      <small>{unit}</small>
    </Value>
    <Button aria-label={moreLabel} disabled={!onMore} onClick={onMore}>
      +
    </Button>
  </Container>
);
