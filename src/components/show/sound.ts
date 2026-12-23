const KEY = "dd.sound.v1";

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
  /** One rising note for each ball as it lands. */
  pops(count: number, gap: number) {
    const ctx = this.at();
    if (!ctx) return;
    for (let i = 0; i < count; i++) this.tone(ctx, 330 * 2 ** ((i % 12) / 12), ctx.currentTime + 0.35 + i * gap, 0.18, 0.12, "triangle");
  }
  /** One step of the headline number opening. */
  step(i: number) {
    const ctx = this.at();
    if (!ctx) return;
    this.tone(ctx, 70, ctx.currentTime, 0.3, 0.35, "sine");
    this.tone(ctx, 392 * 2 ** (i / 12), ctx.currentTime, 0.25, 0.12, "triangle");
  }
  fanfare() {
    const ctx = this.at();
    if (!ctx) return;
    [523, 659, 784, 1047].forEach((f, i) => this.tone(ctx, f, ctx.currentTime + i * 0.13, i === 3 ? 1.2 : 0.3, 0.14, "sawtooth"));
    [523, 659, 784].forEach((f) => this.tone(ctx, f, ctx.currentTime + 0.4, 1.3, 0.07, "triangle"));
  }
  close() {
    void this.ctx?.close();
    this.ctx = null;
  }
}
