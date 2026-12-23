import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { useApiRuntime } from "../api/context";
import type { Result } from "../api/types";
import type { Bundle } from "./domain";

/** Published results for every draw in the shop ledger, re-checked every 30 seconds. */
export function useShopResults(bundles: Pick<Bundle, "date">[]): { results: Map<string, Result>; loading: boolean; error: unknown } {
  const { api, mode } = useApiRuntime();
  const from = bundles.length ? bundles.reduce((m, b) => (b.date < m ? b.date : m), bundles[0]?.date ?? "") : null;
  const q = useQuery({
    queryKey: ["results", mode, "shop-ledger", from],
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
