import { useEffect, useState } from 'react';

import { ITickEvent } from '../../core/interfaces/ITickEvent';

import { MetronomeLayout } from './components/Layout/MetronomeLayout';
import { useMetronome } from './context/MetronomeProvider';

/** The metronome screen. Wake lock, keyboard shortcuts and media-session
 *  controls live in GlobalPlaybackControls (AppInner), so they survive guided
 *  runs, when this component leaves center stage. */
const Metronome: React.FC = () => {
  const { onTick } = useMetronome();
  const [currentBeat, setCurrentBeat] = useState(0);

  useEffect(
    () =>
      onTick((event: ITickEvent) => {
        // Only update on main beats, not subdivisions
        if (Number.isInteger(event.beatNumber)) {
          setCurrentBeat(event.beatNumber - 1); // Convert 1-based to 0-based
        }
      }),
    [onTick]
  );

  return <MetronomeLayout currentBeat={currentBeat} />;
};

export default Metronome;
