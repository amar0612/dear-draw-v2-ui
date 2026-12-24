import { useEffect, useMemo } from "react";
import { useResultsHistory } from "../api/queries";
import { RESULTS_ONLY } from "../app/features";
import { indexPages, type HitIndex } from "../domain/warmth";

/** Contract maximum page size, and the most pages walked for number history. The app
 * reads files kept on the phone, so it takes larger pages: fewer redraws, and years more history. */
export const HIT_SCAN_PAGE = RESULTS_ONLY ? 400 : 100;
export const HIT_SCAN_MAX_PAGES = 20;

export interface HitIndexState {
  index: HitIndex | null;
  scanned: number;
  oldest: string | null;
  /** Still walking pages. */
  loading: boolean;
  /** Older results exist beyond the cap. */
  capped: boolean;
}

/**
 * Published results walked with opaque cursors (GET /v1/results, no filters),
 * indexed by the last four digits of every entry. Shares its cache with the
 * number history page.
 */
export function useHitIndex(enabled = true): HitIndexState {
  const q = useResultsHistory({}, HIT_SCAN_PAGE, enabled);
  const pages = q.data?.pages.length ?? 0;
  useEffect(() => {
    if (q.hasNextPage && !q.isFetchingNextPage && !q.isFetchNextPageError && pages < HIT_SCAN_MAX_PAGES) void q.fetchNextPage();
  }, [q, pages]);
  const data = q.data;
  const results = useMemo(() => data?.pages.flatMap((p) => p.data) ?? [], [data]);
  const index = useMemo(() => (data ? indexPages(data.pages.map((p) => p.data)) : null), [data]);
  return {
    index,
    scanned: results.length,
    oldest: results[results.length - 1]?.draw_date ?? null,
    loading: q.isPending || (q.hasNextPage === true && pages < HIT_SCAN_MAX_PAGES && !q.isFetchNextPageError),
    capped: q.hasNextPage === true && pages >= HIT_SCAN_MAX_PAGES
  };
}
