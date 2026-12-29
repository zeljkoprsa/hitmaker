import React from 'react';

import { useTapTempo } from '../../../../hooks/useTapTempo';

import { TapTempoButton } from './styles';

export const TapTempoControl: React.FC = () => {
  const { onTap, isActive } = useTapTempo();

  return (
    <TapTempoButton onClick={onTap} isActive={isActive} aria-label="Tap tempo to set beat">
      {'TAP'.split('').map((char, index, array) => (
        <span key={index} style={{ marginRight: index === array.length - 1 ? 0 : '0.2em' }}>
          {char}
        </span>
      ))}
    </TapTempoButton>
  );
};

export default TapTempoControl;
