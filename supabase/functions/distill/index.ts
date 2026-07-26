/**
 * Auto-distill edge function (spec #10, JAK-67).
 *
 * Takes a public YouTube URL, has Gemini watch the video, and returns a
 * practice lesson written in the spec #8 markdown notation. The client
 * parses the result with the existing deterministic importer and opens it
 * as a DRAFT — this function never stores anything and never auto-saves.
 *
 * Auth: the platform verifies the JWT signature; we additionally require a
 * real signed-in user (anonymous/anon-key calls are rejected) so the
 * GEMINI_API_KEY quota can't be burned through the public anon key.
 */

import { createClient } from 'npm:@supabase/supabase-js@2';

/** Tried in order; a 404 ("no longer available to new users" / unknown
 *  model) falls through to the next. Google retires model ids faster than
 *  this app ships, and 2.5-flash was already blocked for new API keys on
 *  first use — the chain means that class of breakage degrades to one extra
 *  request instead of a dead feature. Any non-404 error stops the chain so
 *  we never retry a quota or permission failure. */
const GEMINI_MODELS = ['gemini-3.6-flash', 'gemini-3.5-flash', 'gemini-2.5-flash'];

const geminiUrl = (model: string): string =>
  `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

/** Same URL shapes the intake inbox accepts (intakeStore.parseYouTubeUrl). */
const isYouTubeUrl = (raw: string): boolean => {
  try {
    const u = new URL(raw);
    const host = u.hostname.replace(/^www\.|^m\./, '');
    if (host === 'youtu.be') return u.pathname.length > 1;
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      return (
        (u.pathname === '/watch' && !!u.searchParams.get('v')) ||
        /^\/(shorts|embed|live)\/[\w-]+/.test(u.pathname)
      );
    }
    return false;
  } catch {
    return false;
  }
};

/** The spec #8 notation, taught to the model. Kept in sync with
 *  docs/lesson-markdown-notation.md — the client parses the output with
 *  parseLessonMarkdown, and anything off-notation degrades to visible
 *  prose there, so imperfect output is reviewable, never fatal. */
const NOTATION_CORE = `You are converting a drum lesson video into a practice lesson file for a metronome app.
Watch the video, then respond with ONLY a markdown document in exactly this notation — no preamble, no code fences, no commentary:

# Lesson Title
## Section Name        <- a named group of exercises; 2-5 sections total
### Exercise Name      <- one exercise (block) inside the section; 1-3 per section
@ 60bpm 4/4 quarter · 4min
- Focus point — short dimmed note
> A mantra or reminder sentence for this exercise.
---
### Mission [teach]
- The video's single most important piece of advice
> Closing mantra.

Notation rules:
- The "@" directive sets the metronome for that exercise: tempo in bpm (or a range like "@ 50-90bpm" — write ranges whenever the instructor works across tempos), time signature, subdivision (quarter | eighth | triplet | sixteenth), and duration in min. Any subset is allowed. Omit the tempo entirely for untimed content (stretching, listening, free play).
- Use tempos, time signatures and durations the instructor actually states or demonstrates. When unstated, use conservative defaults: 60bpm, 4/4, quarter, 3-4min.
- List items are actionable focus points a drummer reads mid-practice, not transcript. " — " (spaced dash) separates an optional short note.
- "[teach]" marks a content-only block (no exercise). "---" is a rest/divider; the Mission block after the final "---" holds the video's core advice.
- Keep the whole document tight: it is a practice card, not an article.`;

const STYLE_FAITHFUL = `
Structure: preserve the video's own organization and order — your sections should mirror how the instructor structures the lesson.`;

const STYLE_RESHAPED = `
Structure: reshape the material into a practice arc regardless of the video's own order — warm-up first, then technique exercises in increasing difficulty, then a short application/groove section.`;

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }
  if (req.method !== 'POST') {
    return json({ error: 'POST only' }, 405);
  }

  // Require a real signed-in user — the anon key alone must not be enough.
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } }
  );
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return json({ error: 'Sign in to auto-distill.' }, 401);
  }

  let body: { url?: string; style?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400);
  }
  const url = body.url?.trim() ?? '';
  if (!isYouTubeUrl(url)) {
    return json({ error: 'Auto-distill needs a public YouTube URL.' }, 400);
  }

  const apiKey = Deno.env.get('GEMINI_API_KEY');
  if (!apiKey) {
    return json({ error: 'GEMINI_API_KEY is not configured.' }, 500);
  }

  const prompt =
    NOTATION_CORE + (body.style === 'reshaped' ? STYLE_RESHAPED : STYLE_FAITHFUL);

  const payload = JSON.stringify({
    contents: [
      {
        parts: [{ file_data: { file_uri: url } }, { text: prompt }],
      },
    ],
  });

  let geminiRes!: Response;
  for (const model of GEMINI_MODELS) {
    geminiRes = await fetch(`${geminiUrl(model)}?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
    });
    if (geminiRes.ok) {
      console.log('Gemini model used:', model);
      break;
    }
    // Only a missing/retired model is worth retrying; anything else (quota,
    // permission, bad video) would fail identically on the next model.
    if (geminiRes.status !== 404) break;
    console.warn('Gemini model unavailable, falling through:', model);
  }

  if (!geminiRes.ok) {
    // Surface what Google actually said — a generic guess ("private or
    // region-locked") sent us chasing the wrong cause once already. The key
    // is redacted in case it appears in an echoed request URL.
    const raw = (await geminiRes.text()).replaceAll(apiKey, '***');
    let reason = raw.slice(0, 300);
    try {
      const parsed = JSON.parse(raw);
      reason = parsed?.error?.message ?? reason;
    } catch {
      // non-JSON error body — keep the raw prefix
    }
    console.error('Gemini error', geminiRes.status, reason);
    const friendly =
      geminiRes.status === 429
        ? `Gemini quota exhausted — try again later. (${reason})`
        : `Gemini ${geminiRes.status}: ${reason}`;
    return json({ error: friendly }, 502);
  }

  const data = await geminiRes.json();
  const markdown: string | undefined =
    data?.candidates?.[0]?.content?.parts
      ?.map((p: { text?: string }) => p.text ?? '')
      .join('')
      .trim() || undefined;

  if (!markdown) {
    console.error('Gemini empty response', JSON.stringify(data).slice(0, 500));
    return json({ error: 'Gemini returned no usable text for this video.' }, 502);
  }

  // Models love fencing markdown despite instructions; strip one outer fence.
  const unfenced = markdown.replace(/^```(?:markdown|md)?\s*\n([\s\S]*?)\n```\s*$/m, '$1');

  return json({ markdown: unfenced });
});

const json = (payload: unknown, status = 200): Response =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
