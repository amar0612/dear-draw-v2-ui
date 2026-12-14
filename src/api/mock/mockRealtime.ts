import type { DrawDefinition } from "../types";
import type { RealtimeSource } from "../realtime";
import { nextScheduled, previousScheduled } from "../../domain/schedule";

/**
 * Pushes a DrawChanged event when the mock publishes a draw, i.e. at
 * scheduled time + publishDelayMs on the mock clock.
 */
export function createMockRealtime(opts: { definitions: DrawDefinition[]; clock: () => Date; publishDelayMs: number }): RealtimeSource {
  const { definitions, clock, publishDelayMs } = opts;

  function nextPublication(now: Date): { drawId: string; at: number } | null {
    let best: { drawId: string; at: number } | null = null;
    for (const d of definitions) {
      for (const s of [previousScheduled(d, now), nextScheduled(d, now)]) {
        if (!s) continue;
        const at = Date.parse(s.at) + publishDelayMs;
        if (at > now.getTime() && (!best || at < best.at)) best = { drawId: s.drawId, at };
      }
    }
    return best;
  }

  return {
    subscribe(listener) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      let stopped = false;
      const arm = () => {
        if (stopped) return;
        const now = clock();
        const next = nextPublication(now);
        if (!next) return;
        const wait = Math.min(next.at - now.getTime() + 300, 2 ** 31 - 1);
        timer = setTimeout(() => {
          listener({ draw_id: next.drawId });
          arm();
        }, wait);
      };
      arm();
      return () => {
        stopped = true;
        clearTimeout(timer);
      };
    }
  };
}
