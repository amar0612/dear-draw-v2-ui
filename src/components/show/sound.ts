import type { StageTone } from "../stage/StageArt";

const KEY = "dd.sound.v1";
/** Each draw has its own voice: plucked strings at noon, temple-like bells at dusk, soft chimes at night. Pentatonic, so any run sounds settled. */
const VOICES: Record<StageTone, { scale: number[]; type: OscillatorType; ring: number; partial: number; air: number }> = {
  sun: { scale: [523, 587, 659, 784, 880, 1047, 1175, 1319], type: "triangle", ring: 0.45, partial: 2, air: 1400 },
  dusk: { scale: [196, 220, 262, 294, 330, 392, 440, 523], type: "sine", ring: 2.6, partial: 2.76, air: 420 },
  night: { scale: [392, 440, 523, 587, 659, 784, 880, 1047], type: "sine", ring: 1.3, partial: 2, air: 650 }
};

/** Sound is off until the viewer turns it on; the choice is remembered. */
export function soundOn(): boolean {
  try { return localStorage.getItem(KEY) === "on"; } catch { return false; }
}
export function setSoundOn(on: boolean) {
  try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* storage blocked: lasts for this show only */ }
}

/** Small synthesised effects for the reveal; no audio files. Silent where Web Audio is missing. */
export class ShowSound {
  private ctx: AudioContext | null = null;
  private readonly voice: (typeof VOICES)[StageTone];
  /** `air`: the wind under the whole show. Single notes elsewhere go without it. */
  constructor(tone: StageTone, private readonly air = true) { this.voice = VOICES[tone]; }

  private at(): AudioContext | null {
    if (!this.ctx && typeof AudioContext !== "undefined") { this.ctx = new AudioContext(); if (this.air) this.breeze(this.ctx); }
    void this.ctx?.resume();
    return this.ctx;
  }
  private tone(ctx: AudioContext, freq: number, when: number, length: number, volume: number, type: OscillatorType) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, when);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(volume, when + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, when + length);
    o.connect(g).connect(ctx.destination);
    o.start(when);
    o.stop(when + length + 0.05);
  }
  /** Wind or water under the whole show: filtered noise that swells slowly. */
  private breeze(ctx: AudioContext) {
    const noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const low = ctx.createBiquadFilter();
    low.type = "lowpass";
    low.frequency.value = this.voice.air;
    const g = ctx.createGain();
    g.gain.value = 0.018;
    const swell = ctx.createOscillator();
    const depth = ctx.createGain();
    swell.frequency.value = 0.13;
    depth.gain.value = 0.01;
    swell.connect(depth).connect(g.gain);
    src.connect(low).connect(g).connect(ctx.destination);
    src.start();
    swell.start();
  }
  private note(ctx: AudioContext, freq: number, when: number, volume: number) {
    const { type, ring, partial } = this.voice;
    this.tone(ctx, freq, when, ring, volume, type);
    this.tone(ctx, freq * partial, when, ring * 0.5, volume * 0.3, "sine");
  }
  /** A soft note for each number as it arrives. */
  bells(count: number, gap: number) {
    const ctx = this.at();
    if (!ctx) return;
    for (let i = 0; i < count; i++) this.note(ctx, this.voice.scale[i % 8] ?? 440, ctx.currentTime + 0.3 + i * gap, 0.06);
  }
  /** One character of the headline number opening. */
  step(i: number) {
    const ctx = this.at();
    if (!ctx) return;
    this.note(ctx, this.voice.scale[i % 8] ?? 440, ctx.currentTime, 0.14);
  }
  fanfare() {
    const ctx = this.at();
    if (!ctx) return;
    [0, 2, 4, 5, 7].forEach((n, i) => { const f = this.voice.scale[n] ?? 440; this.tone(ctx, f / 2, ctx.currentTime + i * 0.13, 2.8, 0.07, "sine"); this.note(ctx, f, ctx.currentTime + i * 0.13, 0.09); });
  }
  close() {
    void this.ctx?.close();
    this.ctx = null;
  }
}
