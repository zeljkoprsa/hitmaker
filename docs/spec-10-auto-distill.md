# Spec #10: Auto-Distill — Gemini in the Intake Chain

> Reusable Spec Template. Follows the lesson-pipeline trio (#7 lessons-as-data → #8 markdown import → #9 intake inbox, all shipped). This spec automates the first draft of distillation; the human review gate stays.

---

## 0. Reconnaissance FIRST — before writing any code

- **Feasibility already established (2026-07-20 research):** consumer NotebookLM has **no official API** (the Sept-2025 API is Enterprise/GCP-only; community clients are cookie-auth and ToS-gray — rejected). The **Gemini API ingests public YouTube URLs natively** via `fileUri` (audio + visual frames), which is the same class of machinery NotebookLM uses. Decision: talk to **Gemini directly**, not to NotebookLM.
- **Edge function surface:** first Supabase edge function in the project. Recon: deploy workflow (`supabase functions deploy` / MCP), secrets management for `GEMINI_API_KEY`, CORS from the app origin, and auth — the function must require a signed-in Supabase user (JWT), not be an open relay.
- **Prompt engineering against real videos:** validate the fixed prompt on 2–3 real drum-lesson videos of different shapes (talky lesson, exercise-list lesson, play-along). The prompt embeds the spec #8 notation rules; output quality is judged by parsing the result with `parseLessonMarkdown` and eyeballing the draft.
- **Model choice:** current Gemini model tier for video understanding vs cost (recon picks; flash-class expected to be plenty).
- **Free-tier / quota reality:** confirm current YouTube-processing limits on the chosen tier fit "a few videos a week."

**Deliverable of this step:** working edge function called from curl with a real video → markdown that parses clean, plus the prompt text, for confirmation before UI work.

---

## 1. Context

The intake inbox (#9) captures resources; distilling is deliberately manual cherry-picking. That's right for judgment, wrong for transcription drudgery: watching a 20-minute video while hand-typing sections, tempos, and focus points is exactly what an LLM should draft. Jake already does this manually today by feeding videos to NotebookLM and reading its study guide — the loop just isn't connected to Hitmaker.

**The spec #8 notation is the interchange format.** An LLM writes the notation; the existing deterministic parser, warnings, and draft-review flow do everything else. The #8/#9 invariant is untouched: **nothing auto-saves — every distill lands as a draft Jake reviews.**

## 2. Goal (one sentence)

An intake item can be auto-distilled — Gemini watches the YouTube video server-side and returns a draft lesson in the #8 notation, opened in the editor for review — with a zero-backend copy-prompt fallback for webpages and manual runs.

## 3. Current State → Target State

| Current | Target |
|---|---|
| Distill opens a near-empty draft (source block only); content is hand-typed | **Auto-distill** pre-fills the draft with sections/blocks/tempos derived from the video |
| Jake runs NotebookLM by hand, off to the side, result disconnected | The distillation happens **inside the intake flow**; NotebookLM no longer needed for this job |
| No LLM anywhere in Hitmaker | One **edge function** (`distill`) holding the Gemini key server-side; the client never sees the key |
| Webpage items: manual only | **Copy distill prompt** puts URL + notation instructions on the clipboard for any external LLM; result pastes into the existing Import .md screen |

## 4. Behavior Spec

**Auto-distill (YouTube items)**
- Inbox items with `source: 'youtube'` gain an **Auto-distill** action beside Distill.
- Flow: click → spinner on the item ("Distilling…") → edge function → Gemini (video URL + fixed notation prompt) → response parsed by `parseLessonMarkdown` → draft opens in the LessonEditor exactly like an .md import, **including the parse-warning summary**, plus the #9 source block (link + note) prepended.
- Saving behaves exactly like #9 distill: item → `distilled`, linked to the lesson. Cancelling leaves the item in inbox.
- Failure (quota, private video, timeout, unparseable garbage): a toast with the reason; the item is untouched; manual Distill always remains available. **No retries, no queues — this is a button, not a job system.**
- Signed-out or offline: the action is hidden (the function requires an authed session).

**Edge function `distill`**
- Input: `{ url }` (validated YouTube URL). Auth: Supabase JWT required; rejects anonymous calls. Key from function secrets, never in the client bundle.
- Calls Gemini with `fileUri: url` + the fixed prompt; returns the raw markdown string. Stateless, no storage.
- The prompt states the seven notation rules with a short example, demands markdown only, and instructs: real tempos/durations when the video states them, conservative defaults when it doesn't, ranges as `@ 50–90bpm`.

**Copy distill prompt (all items)**
- Every inbox item gains **Copy prompt** (in the edit/actions area): clipboard gets the notation instructions + the item URL + Jake's note as context.
- Companion path: run it in NotebookLM/Gemini/Claude by hand, paste the markdown back via the existing **Import .md** screen. No new import surface needed.

## 5. Explicitly Out of Scope

- Talking to NotebookLM itself (no consumer API; cookie-based clients rejected). If the Enterprise API ever reaches consumer accounts, revisit.
- Webpage auto-distill (Gemini URL-context on articles) — v2 candidate once the YouTube path proves out.
- Audio overviews, podcasts, chat-with-source — Hitmaker distills to *practice lessons*, not media.
- Batch/automatic distillation of the whole inbox; each run is an explicit click.
- Storing Gemini transcripts/outputs anywhere except the draft the user reviews.

## 6. Acceptance Criteria

- [ ] Auto-distill on a real drum-lesson video produces a draft with sensible sections, blocks, tempos, durations — reviewed in the editor with warnings visible, then saved like any lesson.
- [ ] The resulting lesson carries the #9 source block (clickable link + note).
- [ ] Item status/linkback behavior identical to manual distill; cancel leaves the item in inbox.
- [ ] Failures surface as a toast and change nothing; manual Distill unaffected.
- [ ] `GEMINI_API_KEY` exists only in edge-function secrets; the function rejects unauthenticated calls.
- [ ] Copy prompt → external LLM → paste into Import .md round-trips to a clean draft.
- [ ] Signed-out: Auto-distill hidden, everything else in the inbox works as today.
- [ ] No metronome timing/audio regression.

## 7. Open Questions / Decisions Needed From Jake

- **Prerequisite, Jake-only:** create a Gemini API key (aistudio.google.com) and hand it over for function secrets — blocks the build.
- **Prompt taste (during §0):** how opinionated should the draft be — faithful transcription of the video's structure vs reshaping into Hitmaker's warm-up/technique arc? Recon shows both on a real video; Jake picks.

## 8. Deliverable

§0: curl-tested edge function + prompt on real videos, output parsing clean, for confirmation. Then branch + preview link verified against acceptance criteria — the hands-on test is Jake auto-distilling a video he actually wants in the curriculum and comparing the draft to what NotebookLM gives him today.
