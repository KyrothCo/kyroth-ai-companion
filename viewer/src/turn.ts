import { buildSpeechTimeline, type SpeechTimeline, VISEME_NAMES } from "./speech.ts";

/**
 * Turn contract between the backend/client and the Sylvia renderer.
 *
 * One turn carries the spoken text, an optional audio asset, viseme cues
 * (timestamps in ms relative to turn start), a body animation and expression
 * cues. The renderer schedules all of it against the audio playback clock.
 */
export type TurnVisemeCue = {
  /** Cue time in milliseconds from turn start. */
  t: number;
  /** One of VISEME_NAMES, or null for a closed mouth. */
  name: string | null;
  weight?: number;
};

export type TurnAudioCue = {
  url: string;
  mime?: string;
  durationMs?: number;
  visemes?: TurnVisemeCue[];
};

export type TurnBodyCue = {
  clip: string;
  loop?: boolean;
  fadeMs?: number;
};

export type TurnExpressionCue = {
  name: string;
  weight?: number;
  startMs?: number;
  /** 0 or omitted holds the expression until the turn ends. */
  holdMs?: number;
};

export type CompanionTurn = {
  v?: number;
  turnId?: string;
  seq?: number;
  text: string;
  audio?: TurnAudioCue | null;
  body?: TurnBodyCue | null;
  expression?: TurnExpressionCue | TurnExpressionCue[] | null;
};

export type NormalizedVisemeCue = {
  t: number;
  name: string | null;
  weight: number;
};

export type NormalizedExpressionCue = {
  name: string;
  weight: number;
  startMs: number;
  holdMs: number;
};

export type NormalizedTurn = {
  v: number;
  turnId: string;
  seq: number;
  text: string;
  audio: {
    url: string;
    mime: string;
    durationMs: number;
    visemes: NormalizedVisemeCue[];
  } | null;
  body: { clip: string; loop: boolean; fadeMs: number } | null;
  expression: NormalizedExpressionCue[];
};

export type TurnEndReason = "ended" | "stopped" | "replaced" | "error";

export type TurnPlaybackOptions = {
  /** Audio output volume, 0..1. */
  volume?: number;
  /** Optional pre-created audio element owned by the caller. */
  audio?: HTMLAudioElement | null;
};

const VALID_VISEMES = new Set<string>(VISEME_NAMES);

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function finiteNumber(value: unknown, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function normalizeVisemeName(value: unknown): string | null {
  if (value == null) return null;
  const name = String(value).trim().toLowerCase();
  if (!name || name === "silence" || name === "none") return null;
  return VALID_VISEMES.has(name) ? name : null;
}

export function normalizeTurn(input: CompanionTurn): NormalizedTurn {
  const raw = (input ?? {}) as Partial<CompanionTurn>;
  const text = typeof raw.text === "string" ? raw.text : "";

  let audio: NormalizedTurn["audio"] = null;
  const rawAudio = raw.audio;
  if (rawAudio && typeof rawAudio === "object") {
    const visemes: NormalizedVisemeCue[] = [];
    const rawVisemes = Array.isArray(rawAudio.visemes) ? rawAudio.visemes : [];
    for (const cue of rawVisemes) {
      if (!cue || typeof cue !== "object") continue;
      const t = finiteNumber(cue.t, NaN);
      if (!Number.isFinite(t) || t < 0) continue;
      const name = normalizeVisemeName(cue.name);
      const weight =
        name === null ? 0 : clamp(finiteNumber(cue.weight, 1), 0, 1);
      visemes.push({ t, name, weight });
    }
    visemes.sort((a, b) => a.t - b.t);
    const url = typeof rawAudio.url === "string" ? rawAudio.url.trim() : "";
    const durationMs = Math.max(0, finiteNumber(rawAudio.durationMs, 0));
    // An audio-less fallback still carries viseme/duration timing so the
    // renderer can keep lip-sync when the WAV fetch fails.
    if (url || durationMs > 0 || visemes.length > 0) {
      audio = {
        url,
        mime:
          typeof rawAudio.mime === "string" && rawAudio.mime.trim()
            ? rawAudio.mime.trim()
            : "audio/wav",
        durationMs,
        visemes
      };
    }
  }

  let body: NormalizedTurn["body"] = null;
  if (raw.body && typeof raw.body.clip === "string" && raw.body.clip.trim()) {
    body = {
      clip: raw.body.clip.trim(),
      loop: Boolean(raw.body.loop),
      fadeMs: Math.max(0, finiteNumber(raw.body.fadeMs, 350))
    };
  }

  const rawExpressions = Array.isArray(raw.expression)
    ? raw.expression
    : raw.expression
      ? [raw.expression]
      : [];
  const expression: NormalizedExpressionCue[] = [];
  for (const cue of rawExpressions) {
    if (!cue || typeof cue !== "object") continue;
    const name = typeof cue.name === "string" ? cue.name.trim() : "";
    if (!name) continue;
    expression.push({
      name,
      weight: clamp(finiteNumber(cue.weight, 1), 0, 1),
      startMs: Math.max(0, finiteNumber(cue.startMs, 0)),
      holdMs: Math.max(0, finiteNumber(cue.holdMs, 0))
    });
  }
  expression.sort((a, b) => a.startMs - b.startMs);

  return {
    v: Math.max(1, Math.trunc(finiteNumber(raw.v, 1))),
    turnId: typeof raw.turnId === "string" ? raw.turnId : "",
    seq: Math.trunc(finiteNumber(raw.seq, 0)),
    text,
    audio,
    body,
    expression
  };
}

/** Latest viseme cue at `tMs`; null when before the first cue or silent. */
export function turnVisemeAt(
  visemes: NormalizedVisemeCue[],
  tMs: number
): { name: string; weight: number } | null {
  let current: NormalizedVisemeCue | null = null;
  for (const cue of visemes) {
    if (cue.t > tMs) break;
    current = cue;
  }
  if (!current || !current.name) return null;
  return { name: current.name, weight: current.weight };
}

function scaleTimeline(timeline: SpeechTimeline, duration: number): SpeechTimeline {
  if (!(duration > 0) || !(timeline.duration > 0)) return timeline;
  const factor = duration / timeline.duration;
  return {
    duration,
    segments: timeline.segments.map((seg) => ({
      ...seg,
      start: seg.start * factor,
      end: seg.end * factor
    }))
  };
}

/** Text-derived fallback mouth timeline, scaled to the audio duration when known. */
export function buildTurnTimeline(
  turn: NormalizedTurn,
  durationMs?: number
): SpeechTimeline | null {
  if (!turn.text.trim()) return null;
  const timeline = buildSpeechTimeline(turn.text);
  if (!timeline.duration) return null;
  const knownMs = durationMs ?? turn.audio?.durationMs ?? 0;
  return knownMs > 0 ? scaleTimeline(timeline, knownMs / 1000) : timeline;
}

/** Longest cue that the renderer needs to keep the turn alive. */
export function turnDurationMs(
  turn: NormalizedTurn,
  timeline: SpeechTimeline | null
): number {
  let duration = Math.max(
    turn.audio?.durationMs ?? 0,
    timeline ? timeline.duration * 1000 : 0
  );
  for (const cue of turn.expression) {
    if (cue.holdMs > 0) duration = Math.max(duration, cue.startMs + cue.holdMs);
  }
  return duration;
}
