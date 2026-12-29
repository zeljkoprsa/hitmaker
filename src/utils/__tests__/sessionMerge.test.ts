import { PracticeSession } from '../../core/types/SessionTypes';
import { mergeSessionSets } from '../sessionMerge';

const session = (change: Partial<PracticeSession>): PracticeSession => ({
  id: 'a',
  name: 'Singles',
  blocks: [],
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  ...change,
});

describe('mergeSessionSets', () => {
  it('keeps a session deleted when another device still holds it', () => {
    const deleted = session({
      deletedAt: '2026-01-02T00:00:00Z',
      updatedAt: '2026-01-02T00:00:00Z',
    });
    expect(mergeSessionSets([deleted], [session({})])).toEqual([deleted]);
    expect(mergeSessionSets([session({})], [deleted])).toEqual([deleted]);
  });
});
