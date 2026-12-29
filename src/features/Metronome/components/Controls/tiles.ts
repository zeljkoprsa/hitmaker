import styled from '@emotion/styled';

export const Tiles = styled.div<{ columns: number }>`
  display: grid;
  grid-template-columns: repeat(${({ columns }) => columns}, minmax(0, 1fr));
  gap: var(--spacing-xs);
`;

export const Tile = styled.button<{ mono?: boolean }>`
  min-height: 60px;
  padding: 0 4px;
  border: none;
  border-radius: var(--radius-xs);
  background: ${({ theme }) => theme.colors.metronome.midBackground};
  color: inherit;
  font-family: ${({ theme, mono }) =>
    mono ? theme.typography.fontFamily.mono : theme.typography.fontFamily.base};
  font-size: ${({ theme, mono }) => theme.typography.fontSizes[mono ? 'lg' : 'md']};
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  -webkit-tap-highlight-color: transparent;
  transition:
    background-color 140ms ease,
    color 140ms ease,
    transform 140ms ease;

  &[aria-pressed='true'] {
    color: ${({ theme }) => theme.colors.metronome.accent};
    background: rgba(246, 65, 5, 0.15);
  }

  @media (hover: hover) {
    &:hover:not([aria-pressed='true']) {
      background: ${({ theme }) => theme.colors.metronome.buttonBackground};
    }
  }

  @media (hover: none) and (pointer: coarse) {
    &:active {
      transform: scale(0.98);
    }
  }
`;
