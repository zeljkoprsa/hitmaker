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
 *
 * API surface: /v1beta/interactions with typed input items. The older
 * `:generateContent` + `contents/parts/file_data` shape no longer ingests
 * YouTube links — it fetches them as generic files and rejects the HTML
 * ("Unsupported MIME type: text/html"). Video must be passed as
 * {type:'video', uri}.
 */

import { createClient } from 'npm:@supabase/supabase-js@2';

const INTERACTIONS_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';

/** Tried in order; a 404 (retired model / "no longer available to new
 *  users", which 2.5-flash returned for a fresh API key) falls through to
 *  the next. Any other error stops the chain so a quota or permission
 *  failure is never retried. */
const GEMINI_MODELS = ['gemini-3.6-flash', 'gemini-3.5-flash'];

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

/** Video id from the URL shapes the intake inbox accepts
 *  (mirrors intakeStore.parseYouTubeUrl). */
const youTubeVideoId = (raw: string): string | null => {
  try {
    const u = new URL(raw);
    const host = u.hostname.replace(/^www\.|^m\./, '');
    if (host === 'youtu.be') return u.pathname.slice(1).split('/')[0] || null;
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      if (u.pathname === '/watch') return u.searchParams.get('v');
      const path = u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)/);
      if (path) return path[1];
    }
    return null;
  } catch {
    return null;
  }
};

/** Gemini only recognises the bare `youtube.com/watch?v=ID` form. Share
 *  links (`youtu.be/ID?si=…`) and playlist URLs (`&list=…&index=…`) fall
 *  through to its generic HTTPS fetcher, which downloads the YouTube *page*
 *  and fails with "Unsupported MIME type: text/html". Captured URLs are
 *  usually one of those, so canonicalise before sending. */
const canonicalYouTubeUrl = (videoId: string): string =>
  `https://www.youtube.com/watch?v=${videoId}`;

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

/** Collect typed text blocks from an interactions response. The raw JSON
 *  path isn't publicly documented (the SDKs expose `output_text`), and
 *  reasoning models interleave thought blocks, so: gather every text block,
 *  then prefer the last one that actually looks like the requested markdown.
 *  Falls back to the legacy candidates/parts shape. */
const extractText = (data: unknown): string => {
  const direct = (data as { output_text?: unknown })?.output_text;
  if (typeof direct === 'string' && direct.trim()) return direct.trim();

  const blocks: string[] = [];
  const visit = (node: unknown, depth: number): void => {
    if (node == null || depth > 10) return;
    if (Array.isArray(node)) {
      for (const child of node) visit(child, depth + 1);
      return;
    }
    if (typeof node !== 'object') return;
    const obj = node as Record<string, unknown>;
    if (typeof obj.text === 'string' && obj.text.trim()) blocks.push(obj.text.trim());
    for (const value of Object.values(obj)) visit(value, depth + 1);
  };
  visit(data, 0);

  if (blocks.length === 0) return '';
  const markdownish = blocks.filter(b => /^#{1,3} /m.test(b));
  return (markdownish.length > 0 ? markdownish[markdownish.length - 1] : blocks.join('\n')).trim();
};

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
  const videoId = youTubeVideoId(body.url?.trim() ?? '');
  if (!videoId) {
    return json({ error: 'Auto-distill needs a public YouTube URL.' }, 400);
  }
  const url = canonicalYouTubeUrl(videoId);

  const apiKey = Deno.env.get('GEMINI_API_KEY');
  if (!apiKey) {
    return json({ error: 'GEMINI_API_KEY is not configured.' }, 500);
  }

  const prompt = NOTATION_CORE + (body.style === 'reshaped' ? STYLE_RESHAPED : STYLE_FAITHFUL);

  /** Current API: typed input items on /v1beta/interactions. */
  const callInteractions = (model: string): Promise<Response> =>
    fetch(INTERACTIONS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        model,
        input: [
          { type: 'text', text: prompt },
          { type: 'video', uri: url },
        ],
      }),
    });

  /** Legacy API: contents/parts with file_data, still documented for
   *  YouTube. Kept as a hedge — the two surfaces are in flux and this
   *  costs one extra request only when the first shape is rejected. */
  const callGenerateContent = (model: string): Promise<Response> =>
    fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }, { file_data: { file_uri: url } }] }],
        }),
      }
    );

  let geminiRes!: Response;
  let usedModel = '';
  outer: for (const shape of [callInteractions, callGenerateContent]) {
    for (const model of GEMINI_MODELS) {
      usedModel = model;
      geminiRes = await shape(model);
      if (geminiRes.ok) {
        console.log('Gemini ok:', model, shape === callInteractions ? 'interactions' : 'legacy');
        break outer;
      }
      // 404 = retired model: try the next model on the same shape.
      // 400 = shape rejected: stop the model loop and try the other shape.
      if (geminiRes.status === 400) break;
      if (geminiRes.status !== 404) break outer;
      console.warn('Gemini model unavailable:', model);
    }
  }

  if (!geminiRes.ok) {
    // Surface what Google actually said — a generic guess ("private or
    // region-locked") sent us chasing the wrong cause once already. The key
    // is redacted in case it appears in an echoed request URL.
    const raw = (await geminiRes.text()).replaceAll(apiKey, '***');
    let reason = raw.slice(0, 300);
    try {
      reason = JSON.parse(raw)?.error?.message ?? reason;
    } catch {
      // non-JSON error body — keep the raw prefix
    }
    console.error('Gemini error', geminiRes.status, usedModel, reason);
    const friendly =
      geminiRes.status === 429
        ? `Gemini quota exhausted — try again later. (${reason})`
        : `Gemini ${geminiRes.status}: ${reason}`;
    return json({ error: friendly }, 502);
  }

  const data = await geminiRes.json();
  const markdown = extractText(data);

  if (!markdown) {
    // Report the actual response shape rather than a dead end, so an
    // unexpected schema is diagnosable from the toast in one go.
    const shape = JSON.stringify(data).slice(0, 300);
    console.error('Gemini: no text found in response', shape);
    return json({ error: `Gemini returned no readable text. Response shape: ${shape}` }, 502);
  }

  // Models fence markdown despite instructions; strip one outer fence.
  const unfenced = markdown.replace(/^```(?:markdown|md)?\s*\n([\s\S]*?)\n```\s*$/m, '$1');

  return json({ markdown: unfenced });
});

const json = (payload: unknown, status = 200): Response =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
