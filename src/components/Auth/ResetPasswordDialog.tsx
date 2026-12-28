import styled from '@emotion/styled';
import React, { useState } from 'react';

import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { supabase } from '../../lib/supabase';
import { ErrorBox, Form, InputGroup, LinkButton, SubmitButton } from '../Sidebar/SignInView';

const Overlay = styled.div`
  position: fixed;
  inset: 0;
  z-index: ${({ theme }) => theme.zIndices.modal + 10};
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(0, 0, 0, 0.6);
  backdrop-filter: blur(4px);
`;

const Card = styled.div`
  width: min(400px, 100%);
  box-sizing: border-box;
  padding: 24px;
  background: ${({ theme }) => theme.colors.metronome.background};
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: ${({ theme }) => theme.borders.radius.md};
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5);
`;

const Title = styled.h2`
  margin: 0 0 8px;
  font-size: ${({ theme }) => theme.typography.fontSizes.lg};
  font-weight: ${({ theme }) => theme.typography.fontWeights.semibold};
  color: ${({ theme }) => theme.colors.metronome.primary};
`;

const Hint = styled.p`
  margin: 0 0 16px;
  font-size: ${({ theme }) => theme.typography.fontSizes.sm};
  color: rgba(255, 255, 255, 0.6);
`;

interface ResetPasswordDialogProps {
  /** Opens the account panel on its "Reset Password" form. */
  onRequestNewLink: () => void;
}

/** Shown when the app is opened from a password-reset email. */
export const ResetPasswordDialog: React.FC<ResetPasswordDialogProps> = ({ onRequestNewLink }) => {
  const { authLink, clearAuthLink, loading, user } = useAuth();
  const { showToast } = useToast();
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Wait until Supabase has exchanged the link for a session
  if (!authLink || loading) return null;

  // A link can also look fine but be rejected by the server: no session then
  const expired = authLink === 'expired' || !user;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      showToast('Password updated', 'success');
      clearAuthLink();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Overlay>
      <Card role="dialog" aria-modal="true" aria-labelledby="reset-password-title">
        {expired ? (
          <Form
            onSubmit={e => {
              e.preventDefault();
              clearAuthLink();
              onRequestNewLink();
            }}
          >
            <div>
              <Title id="reset-password-title">This link no longer works</Title>
              <Hint>Reset links expire and can only be used once. Request a new one.</Hint>
            </div>
            <SubmitButton type="submit" autoFocus>
              Get a new link
            </SubmitButton>
            <LinkButton type="button" onClick={clearAuthLink}>
              Not now
            </LinkButton>
          </Form>
        ) : (
          <Form onSubmit={handleSubmit}>
            <div>
              <Title id="reset-password-title">Set a new password</Title>
              <Hint>For {user.email}</Hint>
            </div>
            <InputGroup>
              <label htmlFor="new-password">New password</label>
              <input
                id="new-password"
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                minLength={6}
                autoComplete="new-password"
                autoFocus
              />
            </InputGroup>
            {error && <ErrorBox role="alert">{error}</ErrorBox>}
            <SubmitButton type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Update password'}
            </SubmitButton>
            <LinkButton type="button" onClick={clearAuthLink}>
              Not now
            </LinkButton>
          </Form>
        )}
      </Card>
    </Overlay>
  );
};
