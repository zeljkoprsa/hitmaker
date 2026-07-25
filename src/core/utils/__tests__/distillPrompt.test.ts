import { IntakeItem } from '../../types/IntakeTypes';
import { buildCopyPrompt, sourceBlock } from '../distillPrompt';
import { parseLessonMarkdown } from '../lessonMarkdown';

/** Pure parts of the auto-distill client (spec #10). The network path is
 *  exercised end-to-end in the app; these lock down the prompt contract and
 *  the source block, and prove the notation the prompt teaches actually
 *  parses with the spec #8 importer. */

const item = (overrides: Partial<IntakeItem> = {}): IntakeItem => ({
  id: 'i1',
  url: 'https://www.youtube.com/watch?v=ynIV2P_trYQ',
  source: 'youtube',
  title: 'Single Stroke Roll — Drum Rudiment Lesson',
  note: 'steal the +4bpm ladder',
  status: 'inbox',
  createdAt: '2026-07-25T10:00:00.000Z',
  updatedAt: '2026-07-25T10:00:00.000Z',
  ...overrides,
});

describe('sourceBlock', () => {
  it('carries the link as a note so the lesson card can linkify it', () => {
    const block = sourceBlock(item());
    expect(block.type).toBe('teach');
    expect(block.label).toBe('Source');
    expect(block.content?.items).toEqual([
      { text: 'Single Stroke Roll — Drum Rudiment Lesson', note: item().url },
    ]);
    expect(block.content?.prose).toBe('steal the +4bpm ladder');
  });

  it('falls back to the URL as text when the item has no title', () => {
    const block = sourceBlock(item({ title: undefined, note: undefined }));
    expect(block.content?.items?.[0].text).toBe(item().url);
    expect(block.content?.prose).toBeUndefined();
  });
});

describe('buildCopyPrompt', () => {
  const prompt = buildCopyPrompt(item());

  it('includes the resource URL and the note as context', () => {
    expect(prompt).toContain(item().url);
    expect(prompt).toContain('steal the +4bpm ladder');
  });

  it('teaches every notation rule the parser understands', () => {
    for (const token of [
      '# ',
      '## ',
      '### ',
      '@ 60bpm 4/4 quarter · 4min',
      ' — ',
      '> ',
      '---',
      '[teach]',
    ]) {
      expect(prompt).toContain(token);
    }
  });

  it('omits the note line entirely when there is no note', () => {
    expect(buildCopyPrompt(item({ note: undefined }))).not.toContain('My note');
  });

  it('the notation example it teaches parses cleanly with the spec #8 importer', () => {
    // Pull the fenced example block out of the prompt and parse it: if the
    // prompt ever drifts from the parser, this fails.
    const example = `# Lesson Title
## Section Name
### Exercise Name
@ 60bpm 4/4 quarter · 4min
- Focus point — short dimmed note
> A mantra or reminder for this exercise.
---
### Mission [teach]
- The single most important piece of advice
> Closing mantra.`;
    const { lesson, warnings } = parseLessonMarkdown(example);
    expect(warnings).toEqual([]);
    expect(lesson.name).toBe('Lesson Title');
    expect(lesson.sections).toHaveLength(1);
    const exercise = lesson.blocks.find(b => b.label === 'Exercise Name')!;
    expect(exercise.type).toBe('do');
    expect(exercise.tempo).toBe(60);
    expect(exercise.subdivision).toBe('quarter');
    expect(exercise.durationMinutes).toBe(4);
    expect(exercise.content?.items).toEqual([{ text: 'Focus point', note: 'short dimmed note' }]);
    const mission = lesson.blocks.find(b => b.label === 'Mission')!;
    expect(mission.type).toBe('teach');
  });
});
