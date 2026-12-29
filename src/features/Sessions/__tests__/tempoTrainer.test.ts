import { buildJournalEntry } from '../../../core/utils/journalEntry';
import { blockAutoAdvances } from '../../../core/utils/sessionBlocks';
import {
  describeRamp,
  formatPracticeDay,
  generateTrainerSession,
  lastPracticedAt,
  rampTempos,
  WARM_UP,
  WARM_UP_ID,
} from '../tempoTrainer';

describe('tempo trainer', () => {
  it('ramps the warm-up from 40 to 140 in steps of 4, by itself', () => {
    const { blocks } = generateTrainerSession('Warm-Up', WARM_UP);
    expect(blocks).toHaveLength(26);
    expect(blocks.slice(0, 3).map(b => b.tempo)).toEqual([40, 44, 48]);
    expect(blocks[25].tempo).toBe(140);
    expect(blocks.every(b => blockAutoAdvances(b) && b.durationMinutes === 0.5)).toBe(true);
  });

  it('always finishes on the end tempo', () => {
    expect(rampTempos({ startBpm: 100, endBpm: 125, increment: 10 })).toEqual([100, 110, 120, 125]);
    expect(rampTempos({ startBpm: 100, endBpm: 120, increment: 50 })).toEqual([100, 120]);
    expect(rampTempos({ startBpm: 100, endBpm: 100, increment: 5 })).toEqual([100]);
  });

  it('describes the ramp in plain terms', () => {
    expect(describeRamp(WARM_UP)).toBe('40→140 BPM · +4 every 30 sec · 13 min');
    expect(describeRamp({ ...WARM_UP, minutesPerStep: 1.5 })).toBe(
      '40→140 BPM · +4 every 1.5 min · 39 min'
    );
  });

  it('is logged in the journal as one exercise', () => {
    const session = generateTrainerSession('Warm-Up', WARM_UP);
    const { components } = buildJournalEntry({
      session,
      startedAt: '2026-01-01T10:00:00Z',
      endedAt: '2026-01-01T10:13:00Z',
      status: 'completed',
      ranBlocks: session.blocks,
    });
    expect(components).toHaveLength(1);
    expect(components[0].tempos).toHaveLength(26);
  });

  it('finds the latest run of an exercise in the journal, finished or not', () => {
    const entry = (id: string, endedAt: string, status: 'completed' | 'abandoned') => {
      const session = generateTrainerSession('Ramp', WARM_UP, id);
      return buildJournalEntry({
        session,
        startedAt: endedAt,
        endedAt,
        status,
        ranBlocks: session.blocks,
      });
    };
    const entries = [
      entry(WARM_UP_ID, '2026-01-02T10:00:00Z', 'completed'),
      entry(WARM_UP_ID, '2026-01-05T10:00:00Z', 'abandoned'),
      entry('other', '2026-01-09T10:00:00Z', 'completed'),
    ];
    expect(lastPracticedAt(entries, WARM_UP_ID)).toBe('2026-01-05T10:00:00Z');
    expect(lastPracticedAt(entries, 'never')).toBeNull();
  });

  it('names the practice day by the calendar, not by hours passed', () => {
    const now = new Date(2026, 0, 5, 0, 30);
    expect(formatPracticeDay(new Date(2026, 0, 5, 0, 5).toISOString(), now)).toBe('today');
    expect(formatPracticeDay(new Date(2026, 0, 4, 23, 50).toISOString(), now)).toBe('yesterday');
    expect(formatPracticeDay(new Date(2025, 11, 17).toISOString(), now)).toContain('2025');
  });
});
