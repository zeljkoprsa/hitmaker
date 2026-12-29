import styled from '@emotion/styled';
import React, { useState } from 'react';

import { OptionPanel } from '../features/Metronome/components/Layout/OptionPanel';
import { feedbackMailto, FEEDBACK_EMAIL } from '../utils/feedback';

import { Button, Form, SaveButton } from './libraryStyles';

/** A way to write to us from anywhere in the app, signed in or not. The address
 *  is also there to copy, for computers without a mail app. */

const Text = styled.p`
  margin: 0 8px;
  font-size: ${({ theme }) => theme.typography.fontSizes.md};
  line-height: 1.5;
  color: rgba(255, 255, 255, 0.8);
`;

const Address = styled(Text)`
  color: ${({ theme }) => theme.colors.metronome.primary};
  user-select: all;
  -webkit-user-select: all;
`;

const MailLink = styled(SaveButton.withComponent('a'))`
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  text-decoration: none;
`;

export const FeedbackPanel: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');

  const copyAddress = async () => {
    try {
      await navigator.clipboard.writeText(FEEDBACK_EMAIL);
      setCopyState('copied');
    } catch {
      setCopyState('failed');
    }
  };

  return (
    <OptionPanel title="Send feedback" onClose={onClose}>
      {() => (
        <Form>
          <Text>
            Is something confusing, broken or missing? Tell us in your own words. One line is
            enough.
          </Text>
          <MailLink href={feedbackMailto()}>Write an email</MailLink>
          <Text>No mail app here? Write to this address from anywhere:</Text>
          <Address>{FEEDBACK_EMAIL}</Address>
          <Button onClick={copyAddress} aria-live="polite">
            {copyState === 'copied'
              ? 'Copied'
              : copyState === 'failed'
                ? "Couldn't copy. Select the address above."
                : 'Copy address'}
          </Button>
        </Form>
      )}
    </OptionPanel>
  );
};
