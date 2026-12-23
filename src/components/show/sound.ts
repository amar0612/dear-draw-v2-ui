const KEY = "dd.sound.v1";
/** A pentatonic scale, so any run of notes sounds settled. */
const SCALE = [392, 440, 523, 587, 659, 784, 880, 1047];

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

  private at(): AudioContext | null {
    if (!this.ctx && typeof AudioContext !== "undefined") this.ctx = new AudioContext();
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
  /** A soft bell for each lantern as it rises. */
  bells(count: number, gap: number) {
    const ctx = this.at();
    if (!ctx) return;
    for (let i = 0; i < count; i++) this.tone(ctx, SCALE[i % SCALE.length] ?? 440, ctx.currentTime + 0.3 + i * gap, 1.1, 0.07, "sine");
  }
  /** One lantern of the headline number lighting. */
  step(i: number) {
    const ctx = this.at();
    if (!ctx) return;
    this.tone(ctx, SCALE[i % SCALE.length] ?? 440, ctx.currentTime, 1.6, 0.14, "sine");
    this.tone(ctx, (SCALE[i % SCALE.length] ?? 440) * 2, ctx.currentTime, 0.9, 0.04, "sine");
  }
  fanfare() {
    const ctx = this.at();
    if (!ctx) return;
    [262, 392, 523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(ctx, f, ctx.currentTime + i * 0.11, 2.6, 0.09, "sine"));
  }
  close() {
    void this.ctx?.close();
    this.ctx = null;
  }
}
