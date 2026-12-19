import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { useApiRuntime } from "../api/context";
import type { Result } from "../api/types";
import type { LedgerEntry } from "./domain";

/**
 * Published results for every draw in the ledger, from GET /v1/results,
 * starting at the oldest entry's date (at most 45 days back). Re-checked
 * every 30 seconds so a new result marks wins as soon as it is published.
 */
export function useLedgerResults(entries: LedgerEntry[]): { results: Map<string, Result>; loading: boolean; error: unknown } {
  const { api, mode } = useApiRuntime();
  const from = entries.length ? entries.reduce((m, e) => (e.date < m ? e.date : m), entries[0]?.date ?? "") : null;
  const q = useQuery({
    queryKey: ["results", mode, "ledger", from],
    enabled: from !== null,
    queryFn: async ({ signal }) => {
      const out: Result[] = [];
      let cursor: string | undefined;
      for (let page = 0; page < 5; page++) {
        const res = await api.listResults({ limit: 100, ...(from ? { from } : {}), ...(cursor ? { cursor } : {}) }, signal);
        out.push(...res.data);
        cursor = res.page.next_cursor ?? undefined;
        if (!cursor) break;
      }
      return out;
    },
    refetchInterval: 30_000
  });
  const results = useMemo(() => new Map((q.data ?? []).map((r) => [r.draw_id, r])), [q.data]);
  return { results, loading: q.isPending && q.fetchStatus !== "idle", error: q.error };
}
