// Procedural Web Audio API ambient lo-fi synth & window rain soundscape.
// Zero external audio files required; created lazily on first user interaction.

export interface AmbientAudioController {
  setLofiEnabled(on: boolean): void;
  setLofiVolume(vol: number): void;
  setRainEnabled(on: boolean): void;
  setRainVolume(vol: number): void;
  dispose(): void;
}

// Warm lo-fi jazz chord progression (Hz): Fmaj7 -> Em7 -> Dm7 -> Cmaj7
const CHORDS: number[][] = [
  [174.61, 220.0, 261.63, 329.63], // Fmaj7
  [164.81, 196.0, 246.94, 293.66], // Em7
  [146.83, 174.61, 220.0, 261.63], // Dm7
  [130.81, 164.81, 196.0, 246.94], // Cmaj7
];

export function createAmbientAudio(): AmbientAudioController {
  let ctx: AudioContext | null = null;
  let lofiMaster: GainNode | null = null;
  let rainMaster: GainNode | null = null;
  let chordFilter: BiquadFilterNode | null = null;
  let chordTimer: number | null = null;
  let chordIdx = 0;

  let lofiOn = false;
  let rainOn = false;
  let lofiVol = 0.45;
  let rainVol = 0.55;
  let disposed = false;

  function ensureContext(): AudioContext | null {
    if (disposed) return null;
    if (ctx) {
      if (ctx.state === "suspended") void ctx.resume();
      return ctx;
    }
    const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return null;
    ctx = new AudioCtor();

    // --- Rain channel (dual-filtered pink noise + subtle crackle texture) ---
    rainMaster = ctx.createGain();
    rainMaster.gain.value = 0;
    rainMaster.connect(ctx.destination);

    const bufLen = ctx.sampleRate * 3;
    const rainBuf = ctx.createBuffer(2, bufLen, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = rainBuf.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < bufLen; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.969 * b2 + white * 0.153852;
        b3 = 0.8665 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.065;
        b6 = white * 0.115926;
      }
    }
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = rainBuf;
    rainSrc.loop = true;

    const rainLp = ctx.createBiquadFilter();
    rainLp.type = "lowpass";
    rainLp.frequency.value = 1850;
    const rainHp = ctx.createBiquadFilter();
    rainHp.type = "highpass";
    rainHp.frequency.value = 220;

    rainSrc.connect(rainHp);
    rainHp.connect(rainLp);
    rainLp.connect(rainMaster);
    rainSrc.start();

    // --- Lo-fi warm pad synth + vinyl hiss channel ---
    lofiMaster = ctx.createGain();
    lofiMaster.gain.value = 0;
    lofiMaster.connect(ctx.destination);

    chordFilter = ctx.createBiquadFilter();
    chordFilter.type = "lowpass";
    chordFilter.frequency.value = 680;
    chordFilter.Q.value = 1.1;
    chordFilter.connect(lofiMaster);

    // Subtle slow filter breathing LFO
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = "sine";
    lfo.frequency.value = 0.12;
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain);
    lfoGain.connect(chordFilter.frequency);
    lfo.start();

    // Soft vinyl dust crackle loop
    const vinylBuf = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const vd = vinylBuf.getChannelData(0);
    for (let i = 0; i < vd.length; i++) {
      const r = Math.random();
      vd[i] = r > 0.9985 ? (Math.random() * 2 - 1) * 0.24 : (Math.random() * 2 - 1) * 0.004;
    }
    const vinylSrc = ctx.createBufferSource();
    vinylSrc.buffer = vinylBuf;
    vinylSrc.loop = true;
    const vinylGain = ctx.createGain();
    vinylGain.gain.value = 0.28;
    vinylSrc.connect(vinylGain);
    vinylGain.connect(lofiMaster);
    vinylSrc.start();

    scheduleChord();
    return ctx;
  }

  function scheduleChord() {
    if (disposed || !ctx || !chordFilter) return;
    const now = ctx.currentTime;
    const chord = CHORDS[chordIdx % CHORDS.length];
    chordIdx++;
    const dur = 4.6;

    // Gentle Rhodes-like electric piano chord pad + subtle bass root
    chord.forEach((freq, idx) => {
      if (!ctx || !chordFilter) return;
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? "sine" : "triangle";
      osc.frequency.value = idx === 0 ? freq * 0.5 : freq;
      osc.detune.value = (Math.random() - 0.5) * 9;

      const noteGain = ctx.createGain();
      const peak = idx === 0 ? 0.14 : 0.055;
      noteGain.gain.setValueAtTime(0.0001, now);
      noteGain.gain.linearRampToValueAtTime(peak, now + 0.55 + idx * 0.06);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, now + dur + 0.4);

      osc.connect(noteGain);
      noteGain.connect(chordFilter);
      osc.start(now);
      osc.stop(now + dur + 0.6);
    });

    chordTimer = window.setTimeout(scheduleChord, dur * 1000 * 0.92);
  }

  function syncGains() {
    if (!ctx) return;
    const now = ctx.currentTime;
    if (lofiMaster) {
      lofiMaster.gain.cancelScheduledValues(now);
      lofiMaster.gain.setTargetAtTime(lofiOn ? lofiVol * 0.72 : 0, now, 0.35);
    }
    if (rainMaster) {
      rainMaster.gain.cancelScheduledValues(now);
      rainMaster.gain.setTargetAtTime(rainOn ? rainVol * 0.55 : 0, now, 0.25);
    }
  }

  return {
    setLofiEnabled(on: boolean) {
      lofiOn = on;
      if (on) ensureContext();
      syncGains();
    },
    setLofiVolume(vol: number) {
      lofiVol = Math.max(0, Math.min(1, vol));
      syncGains();
    },
    setRainEnabled(on: boolean) {
      rainOn = on;
      if (on) ensureContext();
      syncGains();
    },
    setRainVolume(vol: number) {
      rainVol = Math.max(0, Math.min(1, vol));
      syncGains();
    },
    dispose() {
      disposed = true;
      if (chordTimer !== null) {
        clearTimeout(chordTimer);
        chordTimer = null;
      }
      if (ctx) {
        void ctx.close();
        ctx = null;
      }
    },
  };
}
