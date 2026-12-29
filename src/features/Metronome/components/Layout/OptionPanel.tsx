import { keyframes } from '@emotion/react';
import styled from '@emotion/styled';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const slideIn = keyframes`
  from { transform: translateY(100%); }
`;

const slideOut = keyframes`
  to { transform: translateY(100%); }
`;

const rise = keyframes`
  from { transform: translateY(24px); opacity: 0; }
`;

const sink = keyframes`
  to { transform: translateY(16px); opacity: 0; }
`;

const dim = keyframes`
  from { background-color: transparent; }
`;

const undim = keyframes`
  to { background-color: transparent; }
`;

const OPEN = '280ms var(--transition-timing-settle)';
const CLOSE = '180ms ease-in forwards';

/* Light enough to keep the beat visible while a setting changes */
const Backdrop = styled.div<{ isClosing: boolean }>`
  position: fixed;
  inset: 0;
  z-index: ${({ theme }) => theme.zIndices.modal + 5};
  background: rgba(0, 0, 0, 0.35);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  overflow: hidden;
  animation: ${({ isClosing }) => (isClosing ? undim : dim)}
    ${({ isClosing }) => (isClosing ? CLOSE : OPEN)};
  /* The controls behind work again as soon as the panel starts to leave */
  pointer-events: ${({ isClosing }) => (isClosing ? 'none' : 'auto')};

  /* Centred on the metronome, beside the desktop rail */
  @media (min-width: 1024px) {
    padding-left: var(--app-rail-width);
  }
`;

const Sheet = styled.div<{ isClosing: boolean }>`
  width: 100%;
  max-height: 72%;
  box-sizing: border-box;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 0 16px calc(24px + env(safe-area-inset-bottom, 0px));
  background: var(--color-neutral-900);
  border-radius: var(--radius-curved) var(--radius-curved) 0 0;
  box-shadow: 0 -8px 32px rgba(0, 0, 0, 0.5);
  color: ${({ theme }) => theme.colors.metronome.primary};
  outline: none;
  animation: ${({ isClosing }) => (isClosing ? slideOut : slideIn)}
    ${({ isClosing }) => (isClosing ? CLOSE : OPEN)};

  /* A sheet on phones, a panel over the lower controls where there is room */
  @media (min-width: 541px) {
    animation-name: ${({ isClosing }) => (isClosing ? sink : rise)};
    width: 560px;
    margin-bottom: 24px;
    padding-bottom: 32px;
    border-radius: var(--radius-curved);
  }

  @media (min-width: 541px) and (max-height: 500px) {
    max-height: calc(100% - 16px);
    margin-bottom: 8px;
  }
`;

const SheetHeader = styled.div`
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  /* Clears the curved corners */
  padding: 16px 16px 8px 24px;
  margin: 0 -8px;
  background: var(--color-neutral-900);
`;

const SheetTitle = styled.h2`
  margin: 0;
  font-size: ${({ theme }) => theme.typography.fontSizes.xl};
  font-weight: ${({ theme }) => theme.typography.fontWeights.semibold};
`;

const DoneButton = styled.button`
  min-width: 72px;
  height: 44px;
  border: none;
  border-radius: var(--radius-full);
  background: ${({ theme }) => theme.colors.metronome.buttonBackground};
  color: inherit;
  font-size: ${({ theme }) => theme.typography.fontSizes.sm};
  font-weight: ${({ theme }) => theme.typography.fontWeights.medium};
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: background-color 120ms ease;

  &:active {
    background: ${({ theme }) => theme.colors.metronome.midBackground};
  }
`;

interface OptionPanelProps {
  title: string;
  onClose: () => void;
  /** Gets the function that closes the panel */
  children: (close: () => void) => React.ReactNode;
}

export const OptionPanel: React.FC<OptionPanelProps> = ({ title, onClose, children }) => {
  const sheetRef = useRef<HTMLDivElement>(null);
  // `onClose` removes the panel, so it waits until the panel has left
  const [isClosing, setIsClosing] = useState(false);
  const close = useCallback(() => setIsClosing(true), []);

  useEffect(() => {
    if (isClosing) return;
    const opener = document.activeElement as HTMLElement | null;
    const root = document.getElementById('root');
    // Scrolling to it would skip the slide
    sheetRef.current?.focus({ preventScroll: true });
    // Keeps focus and screen readers inside the sheet, which sits outside #root
    root?.setAttribute('inert', '');

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      root?.removeAttribute('inert');
      opener?.focus({ preventScroll: true });
    };
  }, [isClosing, close]);

  return createPortal(
    <Backdrop isClosing={isClosing} onClick={close}>
      <Sheet
        ref={sheetRef}
        isClosing={isClosing}
        onAnimationEnd={event => {
          if (isClosing && event.target === event.currentTarget) onClose();
        }}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        onClick={event => event.stopPropagation()}
      >
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          <DoneButton onClick={close}>Done</DoneButton>
        </SheetHeader>
        {children(close)}
      </Sheet>
    </Backdrop>,
    document.body
  );
};
