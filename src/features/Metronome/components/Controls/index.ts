// src/features/Metronome/components/Controls/index.ts

import { AccentControl } from './AccentControl';
import { StartStopButton } from './StartStopButton';
import { SubdivisionControl } from './SubdivisionControl';
import { TapTempoControl } from './TapTempoControl';
import { TempoDial } from './TempoDial';
import TempoDisplay from './TempoDisplay';
import { TimeSignatureControl } from './TimeSignatureControl';
import { VolumeControl } from './VolumeControl';

// Export components individually
export {
  StartStopButton,
  TempoDial,
  TempoDisplay,
  TimeSignatureControl,
  SubdivisionControl,
  VolumeControl,
  TapTempoControl,
  AccentControl,
};

// Export as namespace object
export const Controls = {
  StartStopButton,
  TempoDial,
  TempoDisplay,
  TimeSignatureControl,
  SubdivisionControl,
  VolumeControl,
  TapTempoControl,
  AccentControl,
};
