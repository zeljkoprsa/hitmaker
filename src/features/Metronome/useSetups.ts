import { useCallback, useMemo } from 'react';

import { SavedSetup, useSession } from '../../context/SessionContext';
import { MetronomeSetup } from '../../core/types/SessionTypes';
import { setupProperties, track } from '../../utils/analytics';

import { useMetronome } from './context/MetronomeProvider';

export const isSameSetup = (a: MetronomeSetup, b: MetronomeSetup): boolean =>
  a.tempo === b.tempo &&
  a.timeSignature.beats === b.timeSignature.beats &&
  a.timeSignature.noteValue === b.timeSignature.noteValue &&
  a.subdivision === b.subdivision &&
  a.polyrhythm === b.polyrhythm &&
  a.soundId === b.soundId &&
  a.accents.join() === b.accents.join();

export const defaultSetupName = ({ timeSignature, tempo }: MetronomeSetup): string =>
  `${timeSignature.beats}/${timeSignature.noteValue} at ${tempo}`;

/** The saved setups, and what connects them to the metronome. */
export const useSetups = () => {
  const { setups, createSession, updateSession, deleteSession } = useSession();
  const metronome = useMetronome();
  const { tempo, timeSignature, subdivision, accents, polyrhythm, soundId } = metronome;
  const { setTempo, setTimeSignature, setSubdivision, setAccents, setPolyrhythm, setSound } =
    metronome;

  /** What the metronome is set to now */
  const current = useMemo<MetronomeSetup>(
    () => ({ tempo, timeSignature, subdivision, accents, polyrhythm, soundId }),
    [tempo, timeSignature, subdivision, accents, polyrhythm, soundId]
  );
  const active = setups.find(({ setup }) => isSameSetup(setup, current));

  /** Sets the metronome to a setup. One that is playing carries on with it. */
  const open = useCallback(
    ({ setup }: SavedSetup) => {
      track('opened setup', setupProperties(setup));
      setTempo(setup.tempo);
      setTimeSignature(setup.timeSignature);
      // After the meter, which brings its own accents
      setAccents(setup.accents);
      setSubdivision(setup.subdivision);
      setPolyrhythm(setup.polyrhythm);
      if (setup.soundId !== soundId) setSound(setup.soundId);
    },
    [setTempo, setTimeSignature, setAccents, setSubdivision, setPolyrhythm, setSound, soundId]
  );

  const add = (name: string) => {
    track('saved setup', setupProperties(current));
    createSession({ name, blocks: [], setup: current });
  };
  const update = (id: string, name: string, setup: MetronomeSetup) =>
    updateSession(id, { name, blocks: [], setup });

  return { setups, current, active, open, add, update, remove: deleteSession };
};
