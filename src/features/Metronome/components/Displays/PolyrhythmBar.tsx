import styled from '@emotion/styled';
import React, { useEffect, useState } from 'react';

import { useMetronome } from '../../context/MetronomeProvider';

const Bar = styled.div`
  flex: 0 0 clamp(12px, 16%, 32px);
  width: 100%;
  display: flex;
  gap: var(--spacing-xs);
  animation: fade-in 220ms ease-out;
`;

/* Light rather than orange, which belongs to the beat */
const Pulse = styled.div<{ isActive: boolean }>`
  flex: 1;
  background: ${({ theme, isActive }) =>
    isActive ? theme.colors.metronome.primary : theme.colors.metronome.midBackground};
  /* Lights up on the pulse, fades out after it */
  transition: background-color ${({ isActive }) => (isActive ? '0s' : '150ms ease')};
`;

/** The second pulse of a polyrhythm, spread over the same width as the bar. */
export const PolyrhythmBar: React.FC = () => {
  const { polyrhythm, timeSignature, onPolyrhythm } = useMetronome();
  const [active, setActive] = useState(0);
  useEffect(
    () => onPolyrhythm(event => setActive((event.polyrhythmBeat ?? 1) - 1)),
    [onPolyrhythm]
  );

  return (
    <Bar role="img" aria-label={`${polyrhythm} against ${timeSignature.beats}`}>
      {Array.from({ length: polyrhythm }, (_, index) => (
        <Pulse key={index} isActive={index === active} />
      ))}
    </Bar>
  );
};
