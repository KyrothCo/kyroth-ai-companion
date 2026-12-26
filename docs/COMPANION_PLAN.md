# Companion next-steps plan (items 2, 3, 4, 6)

> **V2 lane mapping (2026-12-26):** this standalone Sylvia plan is a seed
> for creative/3D/avatar capabilities. In the proposed v2 family, VRM and
> viewer work belongs primarily to `kyroth-design/avatar3d`; voice/chat
> integration belongs to `kyroth-companion/voice` or later overlord routing.

Status: **draft for approval** — no feature code from this plan is implemented yet.
Step 1 (commit + push checkpoint) is done: `6a3797f` on `origin/master`.

Selected: **2** voice picker + rate/pitch · **3** auto-expressions from text ·
**4** head motion while talking · **6** AI chat companion.
Not selected: 5 mic lip-sync, 7 export, 8 shader parity, 9 optimizations.

Current base: standalone Companion view (`?view=companion`), Speech textarea +
browser TTS with viseme lip-sync, custom expressions registered as own
`VRMExpression`s (`smile/laugh/wink/startled/pout/sleepy/shy` in
`viewer/src/expressions.js`), manual `_talkBase` smile while speaking.

---

## Phase 1 — Voice picker + rate/pitch (item 2, small)

Companion tab, Speech card gains:

- **Voice** `<select>`: populated from `speechSynthesis.getVoices()`, refreshed on
  the `voiceschanged` event (Chrome loads voices asynchronously; list may start
  empty). Default entry = system default voice (`voiceURI=""`). No gender guessing.
- **Rate** slider 0.5–2.0 (default 1.0) and **Pitch** slider 0–2 (default 1.0),
  shown in the existing slider-field style.
- Persist `voiceURI`, `rate`, `pitch` in `sylvia.settings.v1` via the existing
  snapshot/apply pattern; restore before first Speak.
- `speakText()` applies the chosen voice/rate/pitch to the utterance and passes
  the same rate to `studio.speak()` so the mouth timeline stays in sync
  (pitch does not affect timing).

Verify: headless enumerate voices (may be empty → UI must degrade to just the
default entry), set rate 1.5, confirm mouth timeline duration scales `1/rate`.

## Phase 2 — Auto-expressions from speech text (item 3, small–medium)

New pure analyzer in `viewer/src/speech.js` (unit-testable without a browser):

```js
analyzeSpeech(text) -> [{ charIndex, expression, weight, durationMs }]
```

Sentence/rule-based triggers (evaluated per sentence):

| Signal | Expression | Treatment |
|---|---|---|
| `haha`, `hehe`, `lol`, 😂 | `laugh` | pulse for the sentence, weight 1 |
| `!` in sentence | `startled` | short pulse (600 ms) at sentence start |
| ends with `?` | `wink` | light pulse (weight 0.8) |
| sorry/sad/miss/lonely/tired… | `shy` | hold for the sentence |
| angry/hate/stupid… | `pout` | hold for the sentence |
| sleepy/tired/good night… | `sleepy` | hold for the sentence |
| love/thank/cute… | `smile` | hold for the sentence |
| (none) | — | existing `_talkBase` gentle smile applies |

Triggering:

- Manual holds always win: auto-triggers are skipped while the user has applied
  an expression via UI/API.
- Scheduling by timeline position: in `main.js`, when a speech starts, map each
  hit's `charIndex` to time via the `buildSpeechTimeline` segments
  (`speechSegmentAtChar`) and `setTimeout` the `triggerExpression` call;
  pulses released by their duration, holds released at sentence end.
  (Boundary-event resync may drift against these timers — accepted for v1;
  the analyzer API allows a later charIndex-driven upgrade.)
- **Auto expression** toggle (default on, persisted) in the Speech card.

Verify: headless speak a scripted multi-sentence text; sample
`studio.getExpression(...)` over time and assert each expected expression peaks
in its sentence window; screenshot one.

## Phase 3 — Head motion while talking (item 4, medium)

In `studio.js`, after `vrm.update` (so neither the mixer nor the lookAt applier
can overwrite it):

- While speaking, apply a small additive offset quaternion to the head bone each
  frame: nod (pitch) from a mouth-envelope phase — sum of two detuned sines
  scaled by current mouth openness (`aa+oh+ou` weights) — plus slow yaw drift
  and slight roll. Amplitudes ~±0.045 rad pitch, ±0.05 yaw, ±0.03 roll, smoothed
  attack/release so it fades in/out with speech.
- Applied fresh after the mixer every frame → no accumulation; idle/VRMA head
  motion underneath is preserved.
- **Head motion** toggle (default on, persisted as a studio option
  `setHeadMotion(bool)`, wired from the Companion tab).

Verify: headless screenshot sequence mid-speech vs paused; confirm visible nod
change and no bone-axis blow-up at extremes; confirm zero offset when not speaking.

## Phase 4 — AI chat companion (item 6, large)

Companion tab gains a **Chat** card:

- Config (stored only in `localStorage` under `sylvia.chat.v1`, never in
  repo/settings exports):
  - Endpoint preset: **Ollama (local)** default
    `http://localhost:11434/v1`, or **OpenAI-compatible** with editable base URL.
  - API key (password field; blank for Ollama), model name (text field).
  - Persona/system prompt (textarea, sensible short default: friendly companion,
    replies of 1–3 short sentences, plain text).
- Conversation: last ~10 turns kept in memory + sent as context. Input + Send;
  while waiting, status line shows “thinking…”.
- Request shape (both providers): `POST {baseUrl}/chat/completions`,
  `stream: true`, OpenAI-style SSE deltas.
- **Sentence queue**: streamed text is buffered and cut into sentences; each
  completed sentence is queued through the existing speak pipeline
  (visemes + Phase-2 auto-expressions + Phase-3 head motion). Requires a small
  refactor of `speakText()` into a queue (`speakQueue`, next on finish) —
  manual Speech box feeds the same queue with one item.
- Errors (network/CORS/bad key): shown as a system line in the chat log; no
  fake fallback reply. Note for LAN use: from a phone, `localhost` is the
  phone — use the PC's LAN IP (`http://192.168.1.137:11434/v1`) and start
  Ollama with `OLLAMA_ORIGINS=*` for browser CORS.

Decisions needed before Phase 4:

1. Default endpoint: Ollama local (free/private, needs Ollama installed) —
   recommended — or OpenAI-compatible only?
2. Persona wording/tone (can adjust later in the UI; default in plan is
   friendly-companion, short replies).

Verify: local stub SSE server in the test harness (no real LLM needed) —
assert streamed reply is cut into sentences, queued to speech, expressions
trigger, and chat log renders; plus one manual smoke test against real Ollama
if available.

## Order, dependencies, risks

1. Phase 1 → 2 → 3 → 4, each independently shippable/committable.
2. Phase 2's scheduler is reused by Phase 4's sentence queue.
3. Risks: browser voice availability varies by device (Phase 1 degrades
   gracefully); TTS boundary events are inconsistent (already mitigated by the
   estimated timeline); Ollama CORS on LAN (documented above); head-bone axis
   assumptions in Phase 3 (verified visually before shipping).

Out of scope here: mic lip-sync (5), export (7), shader parity (8),
optimizations (9) — unchanged backlog.

## Appendix — refinements from exploring `_ref/N.E.K.O`

Reference: Project-N-E-K-O/N.E.K.O (Python servers + vanilla-JS VRM frontend in
`_ref/N.E.K.O/static/vrm/`). Steal patterns, not the plugin ecosystem.

- **Phase 4 sentence queue** adopts their `_infra.py` pattern: a small
  `SentenceBuffer` (split on `[。！？；….\!?\;]+`, min length, flush/clear),
  generation-tagged sentences so interrupts drop stale audio, and a 1 s
  soft-flush of held tails. Streamed text is cleaned before speech
  (strip markdown/stage directions/`*action*`/tags) — cheap and prevents
  TTS reading markup aloud.
- **Persona craft contract** (`config/prompts/prompts_persona_v2.py`): 1–2 short
  spoken sentences, zero stage directions, reply in the user's language,
  vary openings. Adopt verbatim-ish in the Phase 4 system prompt — TTS-clean
  text by construction.
- **Phase 2 emotion policy**: N.E.K.O. classifies *after* the turn with an LLM
  (5 labels, neutral-baseline τ=0.7) — too late/expensive as our v1. Keep
  keyword rules, but add their *persistent-pulse* policy (evidence window +
  debounce + lengthening pulses instead of flicker) and their classifier
  prompt rules (speaker's own emotion only; cute phrasing ≠ happy) if a cheap
  model classifier is added later. Alternatively let the chat LLM emit a
  structured `{expression, intensity}` sidecar — simpler than their pipeline.
- **Phase 3 head motion**: N.E.K.O. has no talking head-bob (clip-based motion
  only), so ours stays procedural. Borrow their cursor-follow discipline
  (`static/vrm/vrm-cursor-follow.js`): One-Euro smoothing, eye-fast/head-slow
  split, additive quaternions on the post-animation pose, clamps, and gating
  (no head motion when no body animation is playing; suppress casual motion
  for shy/sleepy/sad expressions, cooldown between gestures).
- **Optional Phase 2.5 — real-audio lip-sync**: N.E.K.O. never uses
  `speechSynthesis`; all audio is WebAudio PCM, analysed by a formant
  five-vowel lip-sync (`static/vrm/vrm-lipsync-formant.js`: F1/F2 peaks,
  top-2 vowel mix, 160 ms idle-hold, asymmetric smoothing). If we ever switch
  TTS to a buffer-returning provider (e.g. OpenAI-compatible TTS → AudioBuffer),
  port that analyzer instead of the estimated viseme timeline. Until then our
  text-estimated mouth is exactly their muted-mode fallback design.
- **Phase 4 memory lite** (later, localStorage only): recent window with an
  LLM summary memo on overflow, pinned facts with 3/14/90/365-day TTLs,
  evidence-scored persona lines. Skip their BM25/ONNX/reflection stack.
- **Voice (Phase 1)**: N.E.K.O. has no rate/pitch UI (hard-coded 1.0) — our
  browser sliders are simpler; keep only their lesson that a voice is a
  `(provider, ref)` pair plus an inline preview button if remote voices arrive.
- **UI**: hide/disable the composer while speaking, “thinking” indicator while
  streaming — both cheap additions to the Phase 4 chat card.
