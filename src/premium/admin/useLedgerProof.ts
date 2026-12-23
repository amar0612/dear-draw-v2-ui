import { useMemo } from "react";
import { formatRupees } from "../../ledger/domain";
import { bundleOutcome, drawIdOfBundle, pad5, type Bundle } from "../../seller/domain";
import { bundleLabel, draftOf, type Op } from "../../seller/edits";
import { salePrices } from "../../seller/sales";
import { useShopLedger } from "../../seller/store";
import { useShopResults } from "../../seller/useShopResults";
import type { StockBatch } from "../receipt";
import { usePremium } from "../store";
import type { Fact } from "./proof";

const NONE: Bundle[] = [];
/** The numbers a change is about. Null: all of them. */
const numbersOf = (op: Op | undefined): string[] | null =>
  op?.kind === "counts" ? op.set.map((x) => x.num) : op?.kind === "sale" ? op.nums.map(pad5) : op?.kind === "winner" ? [op.num] : op?.kind === "cash" ? [op.key.slice(0, 5)] : op?.kind === "collect" ? op.items.map((i) => i.key.slice(0, 5)) : null;

/** What the shop's own book and the published result say about a change to a locked day. */
export function useLedgerProof(id: string): Fact[] {
  const { bundles, credit, history, requests } = useShopLedger();
  const { batches } = usePremium().seller;
  const r = requests.find((x) => x.id === id);
  const op = r?.op;
  const ids = useMemo(() => new Set([...(op && "bundle" in op && op.bundle ? [op.bundle] : []), ...(op?.kind === "collect" ? op.items.map((i) => i.bundle) : []), ...(r?.edits.map((e) => e.item) ?? [])]), [r, op]);
  const mine = useMemo(() => (ids.size ? bundles.filter((b) => ids.has(b.id)) : NONE), [bundles, ids]);
  const { results, loading } = useShopResults(mine);

  return useMemo(() => {
    if (!r) return [];
    const facts: Fact[] = [];
    const nums = numbersOf(op);
    const changes = op ? draftOf(op)?.changes() ?? [] : [];
    const swap = <T extends { id: string }>(list: T[], kind: string) => list.map((x) => (changes.find((c) => c.kind === kind && c.id === x.id)?.body as unknown as T | null | undefined) ?? x);
    const nextBundles = swap(bundles, "bundle"), nextBatches: StockBatch[] = swap(batches, "batch");
    for (const b of mine) {
      const result = results.get(drawIdOfBundle(b));
      const was = bundleOutcome(b, result, salePrices(batches, bundles).get(b.id));
      const next = bundleOutcome(nextBundles.find((x) => x.id === b.id) ?? b, result, salePrices(nextBatches, nextBundles).get(b.id));
      facts.push({ text: bundleLabel(b), value: `${was.tickets} tickets from ${b.supplier || "an unnamed agency"}` });
      facts.push({ text: "Sold, returned, kept", value: `${was.sold}, ${was.returned}, ${was.unsold}` });
      if (loading) facts.push({ text: "Winning tickets", value: "Reading the result…" });
      else if (!result) facts.push({ text: "Winning tickets", value: "This draw has no result yet", ok: false });
      else {
        const wins = was.wins.filter((w) => !nums || nums.includes(w.number));
        if (wins.length) for (const w of wins.slice(0, 5)) facts.push({ text: `${w.number} is a winning number`, value: `${w.tierLabel}, ${formatRupees(w.each)} a ticket`, ok: false });
        else facts.push({ text: "Winning tickets", value: nums ? "None of these numbers won" : "None in these tickets", ok: true });
        if (wins.length > 5) facts.push({ text: "More winning numbers", value: String(wins.length - 5), ok: false });
      }
      facts.push({ text: "Shop's profit on them", value: was.profit === next.profit ? `${formatRupees(was.profit)}, stays the same` : `${formatRupees(was.profit)} → ${formatRupees(next.profit)}`, ok: was.profit === next.profit });
      const sales = batches.find((x) => x.id === b.deskId)?.sales?.filter((s) => nums?.includes(pad5(s.n))) ?? [];
      for (const who of [...new Set(sales.map((s) => s.who || "Unknown customer"))].slice(0, 3)) facts.push({ text: "Sold to, in the book now", value: `${who}${sales.some((s) => (s.who || "Unknown customer") === who && s.credit) ? ", on credit" : ""}` });
    }
    const owed = op?.kind === "party" ? credit.find((e) => e.id === op.credit) : undefined;
    if (owed) facts.push({ text: "On credit", value: `${owed.party}, ${formatRupees(owed.amount)}` });
    const earlier = history.filter((e) => ids.has(e.item)).length;
    facts.push({ text: "Changed before", value: earlier ? `${earlier} ${earlier === 1 ? "time" : "times"}` : "Never", ok: earlier < 3 });
    const month = requests.filter((x) => Date.parse(r.at) - Date.parse(x.at) < 30 * 86400_000 && x.id !== r.id && x.at <= r.at).length;
    facts.push({ text: "Other requests in 30 days", value: String(month), ok: month < 5 });
    return facts;
  }, [r, op, mine, results, loading, bundles, batches, credit, history, requests, ids]);
}
