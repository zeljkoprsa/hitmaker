import { IntakeItem } from '../types/IntakeTypes';
import { SessionBlock } from '../types/SessionTypes';

/**
 * Pure helpers for auto-distill (spec #10): the source block a distilled
 * lesson carries, and the copy-prompt for running the distillation in an
 * external LLM by hand. Free of network/React so they unit-test — the
 * Supabase call lives in src/utils/autoDistill.ts.
 */

/** The #9 source block: carries the link + Jake's note into the lesson.
 *  The link sits in `note` because the lesson card linkifies bare-URL
 *  notes (spec #9). */
export const sourceBlock = (item: IntakeItem): SessionBlock => ({
  id: crypto.randomUUID(),
  label: 'Source',
  type: 'teach',
  durationMinutes: 1,
  content: {
    eyebrow: 'source',
    items: [{ text: item.title ?? item.url, note: item.url }],
    ...(item.note ? { prose: item.note } : {}),
  },
});

/** The zero-backend fallback: a prompt for any external LLM (NotebookLM,
 *  Gemini, Claude). The answer pastes back via the Import .md screen.
 *  Kept in sync with the edge function's prompt and with
 *  docs/lesson-markdown-notation.md. */
export const buildCopyPrompt = (item: IntakeItem): string =>
  `Watch/read this drum resource and write a practice lesson as a markdown document in EXACTLY this notation — respond with only the markdown, no commentary:

# Lesson Title
## Section Name        <- named group of exercises; 2-5 sections
### Exercise Name      <- one exercise per block; 1-3 per section
@ 60bpm 4/4 quarter · 4min   <- metronome directive: tempo (or range 50-90bpm), time signature, subdivision (quarter|eighth|triplet|sixteenth), duration; any subset; omit tempo for untimed content
- Focus point — short dimmed note
> A mantra or reminder for this exercise.
---
### Mission [teach]
- The single most important piece of advice
> Closing mantra.

Use tempos/durations the source actually states; defaults otherwise (60bpm, 4/4, quarter, 3-4min). List items are actionable focus points, not transcript.

Resource: ${item.url}${item.note ? `\nMy note on why I saved it: ${item.note}` : ''}`;
