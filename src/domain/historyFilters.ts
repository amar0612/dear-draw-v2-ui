import type { HistoryFilters } from "../api/queries";
import { DEFINITION_ID_RE } from "./drawId";
import { isCalendarDate } from "./time";

export interface FilterErrors {
  from?: string;
  to?: string;
}

/** Validates filters before any request, mirroring the contract's parameter rules. */
export function validateFilters(f: HistoryFilters): FilterErrors {
  const e: FilterErrors = {};
  if (f.from && !isCalendarDate(f.from)) e.from = "Enter a real date.";
  if (f.to && !isCalendarDate(f.to)) e.to = "Enter a real date.";
  if (!e.from && !e.to && f.from && f.to && f.from > f.to) e.to = "End date must be on or after the start date.";
  return e;
}

/** Reads filters from the URL, dropping anything malformed. */
export function filtersFromSearch(sp: URLSearchParams): HistoryFilters {
  const f: HistoryFilters = {};
  const def = sp.get("definition");
  const from = sp.get("from");
  const to = sp.get("to");
  if (def && DEFINITION_ID_RE.test(def)) f.definition = def;
  if (from) f.from = from;
  if (to) f.to = to;
  return f;
}

export function filtersToSearch(f: HistoryFilters): URLSearchParams {
  const sp = new URLSearchParams();
  if (f.definition) sp.set("definition", f.definition);
  if (f.from) sp.set("from", f.from);
  if (f.to) sp.set("to", f.to);
  return sp;
}
