import { LessonDraft } from '../context/LessonsContext';
import { IntakeItem } from '../core/types/IntakeTypes';
import { sourceBlock } from '../core/utils/distillPrompt';
import { parseLessonMarkdown } from '../core/utils/lessonMarkdown';
import { supabase } from '../lib/supabase';

/**
 * Auto-distill network call (spec #10): asks the `distill` edge function to
 * have Gemini watch a YouTube intake item and write a lesson in the spec #8
 * notation, then parses it with the existing deterministic importer. The
 * result is a DRAFT for the LessonEditor — nothing here saves anything.
 * Pure helpers (source block, copy prompt) live in core/utils/distillPrompt.
 */

export type DistillStyle = 'faithful' | 'reshaped';

/** Pinned default; `reshaped` reorders the material into a warm-up →
 *  technique → application arc instead of following the video. */
export const AUTO_DISTILL_STYLE: DistillStyle = 'faithful';

export interface AutoDistillResult {
  draft: LessonDraft;
  warnings: string[];
}

export const autoDistill = async (
  item: IntakeItem,
  style: DistillStyle = AUTO_DISTILL_STYLE
): Promise<AutoDistillResult> => {
  const { data, error } = await supabase.functions.invoke('distill', {
    body: { url: item.url, style },
  });

  if (error) {
    let message = 'Auto-distill failed — try again, or distill manually.';
    const context = (error as { context?: Response }).context;
    if (context) {
      try {
        const payload = await context.json();
        if (typeof payload?.error === 'string') message = payload.error;
      } catch {
        // keep the generic message
      }
    }
    throw new Error(message);
  }

  const markdown: unknown = (data as { markdown?: unknown })?.markdown;
  if (typeof markdown !== 'string' || !markdown.trim()) {
    throw new Error('Auto-distill returned nothing usable — distill manually.');
  }

  const { lesson, warnings } = parseLessonMarkdown(markdown);
  return {
    draft: {
      name: lesson.name === 'Imported Lesson' ? (item.title ?? '') : lesson.name,
      sections: lesson.sections,
      blocks: [sourceBlock(item), ...lesson.blocks],
    },
    warnings,
  };
};
