import styled from '@emotion/styled';
import React from 'react';

import { TempoRamp } from '../../core/types/SessionTypes';
import { rampTempos } from '../../features/Sessions/tempoTrainer';

const MAX_BARS = 20;

const Bars = styled.div`
  display: flex;
  align-items: flex-end;
  gap: var(--spacing-xs);
  height: 100%;
`;

/* Built like the beat light: grey bars, with orange for the one to reach */
const Bar = styled.div`
  flex: 1;
  min-width: 0;
  background: rgba(255, 255, 255, 0.18);
  border-radius: 1px 1px 0 0;
  transition: height 220ms var(--transition-timing-settle);

  &:last-of-type {
    background: ${({ theme }) => theme.colors.metronome.accent};
  }
`;

/** The climb from the start tempo to the end tempo. */
export const RampChart: React.FC<{ ramp: TempoRamp }> = ({ ramp }) => {
  const tempos = rampTempos(ramp);
  const count = Math.min(tempos.length, MAX_BARS);
  // Long ramps show evenly spaced steps, always including the first and last
  const shown = Array.from({ length: count }, (_, i) =>
    count === 1 ? tempos[0] : tempos[Math.round((i * (tempos.length - 1)) / (count - 1))]
  );
  return (
    <Bars aria-hidden="true">
      {shown.map((tempo, i) => (
        <Bar key={i} style={{ height: `${(tempo / ramp.endBpm) * 100}%` }} />
      ))}
    </Bars>
  );
};
