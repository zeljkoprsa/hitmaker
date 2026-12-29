import styled from '@emotion/styled';
import React from 'react';

import { BarButton, BarMainButton, RunnerBar } from './SessionRunner/styles';
import { XIcon } from './Sidebar/icons';

const Message = styled.span`
  flex: 1;
  min-width: 0;
  padding-left: 8px;
  color: ${({ theme }) => theme.colors.metronome.primary};
  font-size: ${({ theme }) => theme.typography.fontSizes.md};
`;

/** Offers a new version of the app, in the place the run bar uses. */
export const UpdateBar: React.FC<{ onUpdate: () => void; onPutAway: () => void }> = ({
  onUpdate,
  onPutAway,
}) => (
  <RunnerBar role="status">
    <Message>New version ready</Message>
    <BarMainButton type="button" onClick={onUpdate}>
      Update
    </BarMainButton>
    <BarButton type="button" onClick={onPutAway} aria-label="Not now">
      <XIcon size={16} />
    </BarButton>
  </RunnerBar>
);
