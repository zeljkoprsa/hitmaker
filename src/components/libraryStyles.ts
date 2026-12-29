import styled from '@emotion/styled';

/** The lists of saved things in the panels, and the forms that edit them. */

export const Form = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  outline: none;
`;

export const Label = styled.label`
  display: block;
  margin: 0 0 6px 8px;
  font-size: ${({ theme }) => theme.typography.fontSizes.xs};
  color: rgba(255, 255, 255, 0.6);
`;

/* 16px text: iPhones zoom the page when a focused field is smaller */
export const fieldStyle = `
  width: 100%;
  height: 48px;
  box-sizing: border-box;
  padding: 0 12px;
  background: rgba(0, 0, 0, 0.25);
  border: 1px solid transparent;
  border-radius: var(--radius-xs);
  color: inherit;
  font-size: 16px;
  outline: none;

  &:focus {
    border-color: var(--color-accent);
  }
`;

export const TextInput = styled.input`
  ${fieldStyle}
`;

export const Row = styled.div`
  display: flex;
  gap: var(--spacing-xs);
`;

export const Button = styled.button`
  flex: 1;
  min-height: 48px;
  border: none;
  border-radius: var(--radius-xs);
  background: ${({ theme }) => theme.colors.metronome.buttonBackground};
  color: inherit;
  font-size: ${({ theme }) => theme.typography.fontSizes.md};
  font-weight: ${({ theme }) => theme.typography.fontWeights.medium};
  cursor: pointer;

  &:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
`;

export const SaveButton = styled(Button)`
  color: ${({ theme }) => theme.colors.metronome.accent};
`;

export const TextButton = styled(Button)`
  background: none;
  font-size: ${({ theme }) => theme.typography.fontSizes.sm};
  color: rgba(255, 255, 255, 0.6);
`;

/* The list and the editor take each other's place */
export const View = styled.div`
  animation: rise-in 220ms var(--transition-timing-settle);
`;

export const List = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: var(--spacing-xs);
`;

export const Card = styled.li`
  display: grid;
  grid-template-columns: minmax(0, 1fr) 72px;
  gap: var(--spacing-xs);
  min-height: 92px;
`;

export const cell = `
  border: none;
  border-radius: var(--radius-xs);
  background: rgba(255, 255, 255, 0.06);
  color: inherit;
  font-family: inherit;
  transition:
    background-color 140ms ease,
    color 140ms ease;
`;

export const Name = styled.span`
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: ${({ theme }) => theme.typography.fontSizes.md};
  font-weight: ${({ theme }) => theme.typography.fontWeights.semibold};
`;

export const Meta = styled.span`
  display: block;
  margin-top: 4px;
  font-size: ${({ theme }) => theme.typography.fontSizes.xs};
  color: rgba(255, 255, 255, 0.6);
`;

export const SideCell = styled.button`
  ${cell}
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;

  &:active {
    color: ${({ theme }) => theme.colors.metronome.accent};
  }
`;

export const NewButton = styled.button`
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
