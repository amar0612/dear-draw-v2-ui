import { createContext, useContext } from "react";
import { useSearchParams } from "react-router";
import { formatDrawDate } from "../../domain/time";
import { periodRange, type Period } from "../../ledger/domain";
import { addDays } from "../../premium/draws";
import { SELLER_KEEP_DAYS } from "../domain";
import type { Draft } from "../edits";

/** Shows a correction and asks twice before it changes the record. */
export const GuardContext = createContext<(d: Draft, done?: () => void) => void>((d, done) => { d.apply(); done?.(); });
export const useGuard = () => useContext(GuardContext);

export type Span = Period | "all";
export const SPANS: [Span, string][] = [["day", "Day"], ["week", "Week"], ["month", "Month"], ["all", "90 days"]];

/** What the page is showing, kept in its address so the phone's Back button works. */
export function useView(today: string) {
  const [params, setParams] = useSearchParams();
  const p = params.get("p");
  const span: Span = SPANS.some(([x]) => x === p) ? (p as Span) : "week";
  const d = params.get("d") ?? "";
  const date = /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)) ? d : today;
  const [first, last] = span === "all" ? [addDays(today, 1 - SELLER_KEEP_DAYS), addDays(today, 30)] as const : periodRange(span, date);
  const set = (next: Record<string, string | null>, push = false) => {
    const q = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) if (v === null) q.delete(k); else q.set(k, v);
    setParams(q, { replace: !push, preventScrollReset: !push });
  };
  const keep = new URLSearchParams([...params].filter(([k]) => k === "p" || k === "d")).toString();
  const when = span === "all" ? "Last 90 days" : first === last ? formatDrawDate(first) : `${formatDrawDate(first, "short")} – ${formatDrawDate(last, "short")}`;
  return { span, date, first, last, when, tab: params.get("tab"), who: params.get("who"), part: params.get("part"), set, keep: keep ? `?${keep}` : "" };
}
export type View = ReturnType<typeof useView>;

export const toneOf = (n: number) => (n > 0 ? "sl-pos" : n < 0 ? "sl-neg" : "");
