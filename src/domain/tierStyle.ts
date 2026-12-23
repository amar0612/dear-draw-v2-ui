import type { Result } from "../api/types";

export type Metal = "gold" | "silver" | "bronze" | "jade" | "sapphire" | "echo";
const ORDER: Metal[] = ["silver", "bronze", "jade", "sapphire"];
const digits = (e: string) => /(\d+)$/.exec(e)?.[1] ?? "";

/**
 * How each tier is dressed, in contract order. The first tier is gold. A tier
 * that only repeats the first tier's digits (a consolation prize) is an
 * "echo": the reveal must hold it back, or it gives the ending away.
 */
export function tierMetals(result: Pick<Result, "tiers">): Metal[] {
  const top = new Set((result.tiers[0]?.entries ?? []).map(digits));
  let place = 0;
  return result.tiers.map((t, i) => {
    if (i === 0) return "gold";
    if (t.entries.length > 0 && t.entries.every((e) => digits(e) !== "" && top.has(digits(e)))) return "echo";
    return ORDER[Math.min(place++, ORDER.length - 1)] ?? "sapphire";
  });
}
