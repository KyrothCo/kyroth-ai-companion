export const VISEME_NAMES = ["aa", "ih", "ou", "ee", "oh"] as const;

export type SpeechSegment = {
  viseme: string | null;
  start: number;
  end: number;
  charStart: number;
  charEnd: number;
};

export type SpeechTimeline = { segments: SpeechSegment[]; duration: number };

type Unit = { viseme: string | null; len: number; dur: number };

const DIGRAPHS: Record<string, string> = {
  ou: "ou", oo: "ou", ue: "ou", ow: "ou",
  ee: "ee", ea: "ee", ei: "ee", ey: "ee",
  ai: "aa", ay: "aa", au: "aa", aw: "aa",
  oi: "oh", oy: "oh", oa: "oh",
  ie: "ih",
};

const SINGLES: Record<string, [string | null, number]> = {
  a: ["aa", 0.17], e: ["ee", 0.13], i: ["ih", 0.12], o: ["oh", 0.15], u: ["ou", 0.14],
  y: ["ih", 0.11],
  m: [null, 0.11], b: [null, 0.11], p: [null, 0.11],
  " ": [null, 0.09], "\n": [null, 0.09], "\t": [null, 0.09],
  ",": [null, 0.16], ";": [null, 0.16], ":": [null, 0.16],
  ".": [null, 0.28], "!": [null, 0.28], "?": [null, 0.28],
  "0": ["oh", 0.13], "1": ["aa", 0.13], "2": ["ih", 0.13], "3": ["ee", 0.13],
  "4": ["aa", 0.13], "5": ["aa", 0.13], "6": ["ih", 0.13], "7": ["ee", 0.13],
  "8": ["aa", 0.13], "9": ["ih", 0.13],
};

function unitAt(text: string, i: number): Unit {
  const two = text.slice(i, i + 2).toLowerCase();
  if (DIGRAPHS[two]) return { viseme: DIGRAPHS[two], len: 2, dur: 0.16 };
  const ch = text[i].toLowerCase();
  if (ch === "'" || ch === "-" || ch === '"') return { viseme: null, len: 1, dur: 0 };
  if (SINGLES[ch]) return { viseme: SINGLES[ch][0], len: 1, dur: SINGLES[ch][1] };
  return { viseme: null, len: 1, dur: 0.065 };
}

export function buildSpeechTimeline(text: string, { rate = 1 }: { rate?: number } = {}): SpeechTimeline {
  const scale = 1 / Math.max(0.5, Math.min(2, Number(rate) || 1));
  const segments: SpeechSegment[] = [];
  let t = 0;
  let i = 0;
  while (i < text.length) {
    const unit = unitAt(text, i);
    const dur = unit.dur * scale;
    if (dur > 0) {
      const start = t;
      const end = t + dur;
      const last = segments[segments.length - 1];
      if (last && last.viseme === unit.viseme && Math.abs(last.end - start) < 1e-9) {
        last.end = end;
        last.charEnd = i + unit.len;
      } else {
        segments.push({ viseme: unit.viseme, start, end, charStart: i, charEnd: i + unit.len });
      }
      t = end;
    }
    i += unit.len;
  }
  return { segments, duration: t };
}

export function speechVisemeAt(timeline: SpeechTimeline | null, time: number): string | null {
  if (!timeline) return null;
  for (const seg of timeline.segments) {
    if (time >= seg.start && time < seg.end) return seg.viseme;
  }
  return null;
}

export function speechSegmentAtChar(
  timeline: SpeechTimeline | null,
  charIndex: number | null
): SpeechSegment | null {
  if (!timeline || charIndex == null) return null;
  for (const seg of timeline.segments) {
    if (charIndex >= seg.charStart && charIndex < seg.charEnd) return seg;
  }
  for (const seg of timeline.segments) {
    if (seg.charStart > charIndex) return seg;
  }
  return timeline.segments[timeline.segments.length - 1] ?? null;
}
