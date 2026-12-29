import { keyframes } from '@emotion/react';
import styled from '@emotion/styled';
import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

const rise = keyframes`
  from { transform: translateY(24px); opacity: 0; }
  to { transform: translateY(0); opacity: 1; }
`;

/* Light enough to keep the beat visible while a setting changes */
const Backdrop = styled.div`
  position: fixed;
  inset: 0;
  z-index: ${({ theme }) => theme.zIndices.modal + 5};
  background: rgba(0, 0, 0, 0.35);
  display: flex;
  align-items: flex-end;
  justify-content: center;

  /* Centred on the metronome, beside the desktop rail */
  @media (min-width: 1024px) {
    padding-left: var(--app-rail-width);
  }
`;

const Sheet = styled.div`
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
  animation: ${rise} 160ms ease-out;

  /* A sheet on phones, a panel over the lower controls where there is room */
  @media (min-width: 541px) {
    width: 560px;
    margin-bottom: 24px;
    padding-bottom: 32px;
    border-radius: var(--radius-curved);
  }

  @media (min-width: 541px) and (max-height: 500px) {
    max-height: calc(100% - 16px);
    margin-bottom: 8px;
  }

  @media (prefers-reduced-motion: reduce) {
    animation: none;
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
`;

interface OptionPanelProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

export const OptionPanel: React.FC<OptionPanelProps> = ({ title, onClose, children }) => {
  const sheetRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const root = document.getElementById('root');
    sheetRef.current?.focus();
    // Keeps focus and screen readers inside the sheet, which sits outside #root
    root?.setAttribute('inert', '');

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      root?.removeAttribute('inert');
      opener?.focus({ preventScroll: true });
    };
  }, []);

  return createPortal(
    <Backdrop onClick={onClose}>
      <Sheet
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        onClick={event => event.stopPropagation()}
      >
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          <DoneButton onClick={onClose}>Done</DoneButton>
        </SheetHeader>
        {children}
      </Sheet>
    </Backdrop>,
    document.body
  );
};
