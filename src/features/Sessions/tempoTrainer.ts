import { JournalEntry } from '../../core/types/JournalTypes';
import { PracticeSession, SessionBlock, TempoRamp } from '../../core/types/SessionTypes';

export const WARM_UP: TempoRamp = {
  startBpm: 40,
  endBpm: 140,
  increment: 4,
  minutesPerStep: 0.5,
  subdivision: 'quarter',
};

/** Fixed, so the journal can tell when the warm-up was last practiced. */
export const WARM_UP_ID = 'b7f1c5de-3a52-4c0e-9d57-6a1f0e2c4b10';
export const WARM_UP_NAME = 'Warm-Up';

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

export const defaultRampName = (ramp: TempoRamp): string => `${ramp.startBpm}→${ramp.endBpm} BPM`;

/** Pass an id to log runs under the same exercise every time. */
export const generateTrainerSession = (
  name: string,
  ramp: TempoRamp,
  id: string = crypto.randomUUID()
): PracticeSession => {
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
    id,
    name,
    blocks,
    ramp,
    rampSummary: describeRamp(ramp),
    createdAt: now,
    updatedAt: now,
  };
};

/** When the exercise was last run, finished or not. Null if it never was. */
export const lastPracticedAt = (entries: JournalEntry[], id: string): string | null =>
  entries.reduce<string | null>(
    (latest, entry) =>
      entry.sourceId === id && (latest === null || Date.parse(entry.endedAt) > Date.parse(latest))
        ? entry.endedAt
        : latest,
    null
  );

/** "today", "yesterday", "17 Dec", or "17 Dec 2025" outside the current year */
export const formatPracticeDay = (iso: string, now: Date = new Date()): string => {
  const date = new Date(iso);
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const daysAgo = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);
  if (daysAgo === 0) return 'today';
  if (daysAgo === 1) return 'yesterday';
  return date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  });
};
