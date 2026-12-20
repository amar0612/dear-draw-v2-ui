import type { Result } from "../api/types";
import { PRIZES, prizesFor, type TicketWin } from "../ledger/domain";

/**
 * "Check my ticket": one typed ticket against a list of published results,
 * using the same prize rules as the ledger. A 5-digit number is required,
 * because the 1st and 2nd prizes compare all five digits.
 */

export const CHECK_RE = /^(?:([0-9]{1,3}[A-Z]) ?)?(\d{5})$/;

export interface CheckHit {
  result: Result;
  wins: TicketWin[];
  /** Typed without a series and the number is the 1st-prize number: the series decides. */
  seriesDecides: boolean;
}

export function parseTicket(raw: string): { series: string | null; number: string } | null {
  const m = CHECK_RE.exec(raw.toUpperCase().replace(/\s+/g, " ").trim());
  return m && m[2] ? { series: m[1] ?? null, number: m[2] } : null;
}

export function checkTicket(raw: string, results: Result[]): CheckHit[] | null {
  const t = parseTicket(raw);
  if (!t) return null;
  const hits: CheckHit[] = [];
  for (const result of results) {
    const wins = prizesFor({ series: t.series ?? "", number: t.number, count: 1 }, result);
    if (!wins.length) continue;
    hits.push({ result, wins, seriesDecides: !t.series && wins[0]?.tierId === "consolation" });
  }
  return hits;
}

export const prizeAmount = (id: (typeof PRIZES)[number]["id"]) => PRIZES.find((p) => p.id === id)?.amount ?? 0;
