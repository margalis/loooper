// synth.ts
// A small chord synthesizer. Two things live here:
//   1. Music theory: which chords belong to a key and scale.
//   2. The sound: one "recipe" (a warm, slightly detuned saw-like tone) used both for playing
//      live (Web Audio oscillators) and for building a recorded layer (plain maths), so a
//      recorded chord sounds just like the one you played.

export type ScaleName = "major" | "minor" | "dorian" | "mixolydian";

export const SCALES: Record<ScaleName, number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
};

export const SCALE_LABELS: Record<ScaleName, string> = {
  major: "Major",
  minor: "Minor",
  dorian: "Dorian",
  mixolydian: "Mixolydian",
};

export const KEY_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

export interface ChordSettings {
  /** 0 = C ... 11 = B */
  key: number;
  scale: ScaleName;
  /** Add the seventh to every chord. */
  sevenths: boolean;
}

/** A note of the scale, counted from the key's root. Index 7 is the root one octave up, and so on. */
function scaleSemitone(scale: ScaleName, index: number): number {
  const steps = SCALES[scale];
  return steps[index % 7] + 12 * Math.floor(index / 7);
}

/** MIDI note numbers of a chord built on scale degree 0..6 (a bass note one octave down is included). */
export function chordMidi(settings: ChordSettings, degree: number): number[] {
  const root = 48 + settings.key; // C3 and up
  const stack = [degree, degree + 2, degree + 4];
  if (settings.sevenths) stack.push(degree + 6);
  const notes = stack.map((i) => root + scaleSemitone(settings.scale, i));
  return [notes[0] - 12, ...notes];
}

export function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function chordFreqs(settings: ChordSettings, degree: number): number[] {
  return chordMidi(settings, degree).map(midiToHz);
}

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"];

/** Chord name like "Cm", "D°", "Fmaj7", and a roman numeral in the right case ("i", "II", "vii°"). */
export function chordLabel(settings: ChordSettings, degree: number): { name: string; roman: string } {
  const notes = chordMidi(settings, degree).slice(1); // without the bass note
  const rootNote = notes[0];
  const interval = (n: number) => (((n - rootNote) % 12) + 12) % 12;
  const third = interval(notes[1]);
  const fifth = interval(notes[2]);
  const seventh = notes[3] !== undefined ? interval(notes[3]) : null;

  let quality: "maj" | "min" | "dim" | "aug";
  if (third === 4 && fifth === 8) quality = "aug";
  else if (third === 4) quality = "maj";
  else if (fifth === 6) quality = "dim";
  else quality = "min";

  let suffix = quality === "min" ? "m" : quality === "dim" ? "°" : quality === "aug" ? "+" : "";
  if (seventh !== null) {
    if (quality === "maj") suffix = seventh === 11 ? "maj7" : "7";
    else if (quality === "min") suffix = seventh === 11 ? "m(maj7)" : "m7";
    else if (quality === "dim") suffix = seventh === 9 ? "°7" : "ø7";
    else suffix = "+7";
  }
  const rootName = KEY_NAMES[((rootNote % 12) + 12) % 12];
  const numeral = ROMAN[degree] + (quality === "dim" ? "°" : "");
  const roman = quality === "min" || quality === "dim" ? numeral.toLowerCase() : numeral;
  return { name: rootName + suffix, roman };
}

// ---------------------------------------------------------------------------
// The sound
// ---------------------------------------------------------------------------

/** Per-oscillator loudness. A chord has about ten of them, so each is kept quiet. */
const OSC_AMP = 0.09;
const DETUNE_CENTS = [-7, 7];
const ATTACK_SEC = 0.015;
const RELEASE_TAU_SEC = 0.06;
/** How long the release tail is rendered after a note ends. */
export const RELEASE_TAIL_SEC = 0.35;
const HARMONICS = 10;

/** The harmonic recipe: a saw-like tone whose upper harmonics fade away. */
function harmonicAmps(): number[] {
  return Array.from({ length: HARMONICS }, (_, i) => 1 / Math.pow(i + 1, 1.2));
}

const TABLE_SIZE = 2048;
let table: Float32Array | null = null;

/** One cycle of the tone, normalised to a peak of 1 (the same shape a PeriodicWave makes). */
function waveTable(): Float32Array {
  if (table) return table;
  const amps = harmonicAmps();
  const t = new Float32Array(TABLE_SIZE);
  let max = 0;
  for (let i = 0; i < TABLE_SIZE; i++) {
    let v = 0;
    for (let h = 0; h < amps.length; h++) v += amps[h] * Math.sin((2 * Math.PI * (h + 1) * i) / TABLE_SIZE);
    t[i] = v;
    max = Math.max(max, Math.abs(v));
  }
  for (let i = 0; i < TABLE_SIZE; i++) t[i] /= max;
  table = t;
  return t;
}

export interface SynthNote {
  freqs: number[];
  /** Frames since the loop origin (already snapped). */
  startRel: number;
  endRel: number;
}

/** Builds one loop-length list of samples from the notes. A release tail past the loop end wraps to the start. */
export function renderSynth(notes: SynthNote[], loopFrames: number, sr: number) {
  const out = new Float32Array(loopFrames);
  const tbl = waveTable();
  const attack = Math.max(1, Math.round(ATTACK_SEC * sr));
  const tau = RELEASE_TAU_SEC * sr;
  const tail = Math.round(RELEASE_TAIL_SEC * sr);

  for (const note of notes) {
    const length = Math.max(1, Math.round(note.endRel - note.startRel));
    const start = ((Math.round(note.startRel) % loopFrames) + loopFrames) % loopFrames;
    const oscs: { inc: number; phase: number }[] = [];
    for (const f of note.freqs) {
      for (const cents of DETUNE_CENTS) oscs.push({ inc: (f * Math.pow(2, cents / 1200)) / sr, phase: 0 });
    }
    const total = length + tail;
    for (let i = 0; i < total; i++) {
      let env = Math.min(1, (i + 1) / attack);
      if (i >= length) env = Math.min(1, length / attack) * Math.exp(-(i - length) / tau);
      let sample = 0;
      for (const o of oscs) {
        const pos = (o.phase % 1) * TABLE_SIZE;
        const idx = Math.floor(pos);
        const frac = pos - idx;
        sample += tbl[idx] + (tbl[(idx + 1) % TABLE_SIZE] - tbl[idx]) * frac;
        o.phase += o.inc;
      }
      out[(start + i) % loopFrames] += sample * OSC_AMP * env;
    }
  }

  let peak = 0;
  for (let i = 0; i < out.length; i++) peak = Math.max(peak, Math.abs(out[i]));
  if (peak > 0.98) {
    const scale = 0.98 / peak;
    for (let i = 0; i < out.length; i++) out[i] *= scale;
  }
  return out;
}

/** Plays chords live through Web Audio, with the same recipe as renderSynth. */
export class LiveSynth {
  private wave: PeriodicWave;
  private current: { gain: GainNode; oscs: OscillatorNode[] } | null = null;

  constructor(
    private ctx: AudioContext,
    private destination: AudioNode,
  ) {
    const amps = harmonicAmps();
    const real = new Float32Array(amps.length + 1);
    const imag = new Float32Array(amps.length + 1);
    for (let i = 0; i < amps.length; i++) imag[i + 1] = amps[i];
    this.wave = ctx.createPeriodicWave(real, imag);
  }

  get playing(): boolean {
    return this.current !== null;
  }

  /** Starts a chord (a chord already sounding fades out first). */
  play(freqs: number[]): void {
    this.stop();
    const t = this.ctx.currentTime;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(1, t + ATTACK_SEC);
    gain.connect(this.destination);
    const oscs: OscillatorNode[] = [];
    for (const f of freqs) {
      for (const cents of DETUNE_CENTS) {
        const osc = this.ctx.createOscillator();
        osc.setPeriodicWave(this.wave);
        osc.frequency.value = f;
        osc.detune.value = cents;
        const amp = this.ctx.createGain();
        amp.gain.value = OSC_AMP;
        osc.connect(amp);
        amp.connect(gain);
        osc.start(t);
        oscs.push(osc);
      }
    }
    this.current = { gain, oscs };
  }

  /** Lets the sounding chord die away smoothly. */
  stop(): void {
    const cur = this.current;
    if (!cur) return;
    this.current = null;
    const t = this.ctx.currentTime;
    cur.gain.gain.cancelScheduledValues(t);
    cur.gain.gain.setValueAtTime(cur.gain.gain.value, t);
    cur.gain.gain.setTargetAtTime(0, t, RELEASE_TAU_SEC);
    for (const osc of cur.oscs) osc.stop(t + RELEASE_TAIL_SEC);
    cur.oscs[0].onended = () => cur.gain.disconnect();
  }
}
