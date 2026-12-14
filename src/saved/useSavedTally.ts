import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { useApiRuntime } from "../api/context";
import { useDefinitions } from "../api/queries";
import type { DrawDefinition, Result } from "../api/types";
import { isRelease1Draw } from "../app/release";
import { tally, windowDraws, type SavedNumber, type TallyRow } from "../domain/saved";
import { todayIn } from "../domain/time";
import { useNow } from "../hooks/useNow";
import { useSavedNumbers } from "./store";

export interface SavedTally {
  items: SavedNumber[];
  defs: DrawDefinition[];
  results: Map<string, Result>;
  rows: Map<string, TallyRow[]>;
  now: Date;
  loading: boolean;
  error: unknown;
}

/**
 * Tallies saved numbers against published results from GET /v1/results,
 * starting at the oldest saved number's day. Checks every minute while a
 * draw in a window is due without a result, and on realtime pushes.
 */
export function useSavedTally(): SavedTally {
  const items = useSavedNumbers();
  const now = useNow(30_000);
  const { api, mode } = useApiRuntime();
  const defsQ = useDefinitions();
  const defs = useMemo(() => (defsQ.data?.data ?? []).filter((d) => isRelease1Draw(d.id)), [defsQ.data]);
  const tz = defs[0]?.time_zone ?? "Asia/Kolkata";
  const from = items.length ? todayIn(tz, new Date(Math.min(...items.map((i) => Date.parse(i.savedAt))))) : null;
  const anyDue = items.some((i) => windowDraws(i, defs).some((d) => Date.parse(d.at) <= now.getTime()));

  const q = useQuery({
    queryKey: ["results", mode, "saved", from],
    enabled: from !== null && anyDue,
    queryFn: async ({ signal }) => {
      const out: Result[] = [];
      let cursor: string | undefined;
      for (let page = 0; page < 3; page++) {
        const res = await api.listResults({ limit: 100, ...(from ? { from } : {}), ...(cursor ? { cursor } : {}) }, signal);
        out.push(...res.data);
        cursor = res.page.next_cursor ?? undefined;
        if (!cursor) break;
      }
      return out;
    },
    refetchInterval: 60_000
  });

  const results = useMemo(() => new Map((q.data ?? []).map((r) => [r.draw_id, r])), [q.data]);
  const rows = useMemo(() => new Map(items.map((i) => [i.id, tally(i, defs, results, now)])), [items, defs, results, now]);
  return { items, defs, results, rows, now, loading: defsQ.isPending || (q.isPending && q.fetchStatus !== "idle"), error: q.error ?? defsQ.error };
}
