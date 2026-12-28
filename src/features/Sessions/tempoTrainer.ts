import { SubdivisionType } from '../../core/types/MetronomeTypes';
import { PracticeSession, SessionBlock } from '../../core/types/SessionTypes';

/** One guided ramp: start here, go up by this much each step, end there. */
export interface TempoRamp {
  startBpm: number;
  endBpm: number;
  increment: number;
  minutesPerStep: number;
  subdivision: SubdivisionType;
}

export const WARM_UP: TempoRamp = {
  startBpm: 40,
  endBpm: 140,
  increment: 4,
  minutesPerStep: 0.5,
  subdivision: 'quarter',
};

/** Every tempo the ramp plays. It always finishes on the end tempo, so the
 *  last increase is smaller when the increment doesn't divide the range evenly. */
export const rampTempos = ({
  startBpm,
  endBpm,
  increment,
}: Pick<TempoRamp, 'startBpm' | 'endBpm' | 'increment'>): number[] => {
  const tempos: number[] = [];
  for (let tempo = startBpm; tempo < endBpm; tempo += increment) tempos.push(tempo);
  return [...tempos, endBpm];
};

/** "30 sec", "1 min", "1.5 min" */
export const formatStep = (minutes: number): string =>
  minutes < 1 ? `${Math.round(minutes * 60)} sec` : `${Math.round(minutes * 100) / 100} min`;

/** "40→140 BPM · +4 every 30 sec · 13 min" */
export const describeRamp = (ramp: TempoRamp): string => {
  const total = rampTempos(ramp).length * ramp.minutesPerStep;
  return `${ramp.startBpm}→${ramp.endBpm} BPM · +${ramp.increment} every ${formatStep(
    ramp.minutesPerStep
  )} · ${formatStep(total)}`;
};

export const generateTrainerSession = (name: string, ramp: TempoRamp): PracticeSession => {
  // One shared component, so the journal logs the ramp as a single exercise
  const componentId = crypto.randomUUID();
  const blocks: SessionBlock[] = rampTempos(ramp).map(tempo => ({
    id: crypto.randomUUID(),
    // Auto-advances when its clock runs out, so the tempo ramps by itself
    type: 'do',
    tempo,
    timeSignature: { beats: 4, noteValue: 4 },
    subdivision: ramp.subdivision,
    durationMinutes: ramp.minutesPerStep,
    componentId,
    componentLabel: 'Tempo ramp',
  }));
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    name,
    blocks,
    rampSummary: describeRamp(ramp),
    createdAt: now,
    updatedAt: now,
  };
};
