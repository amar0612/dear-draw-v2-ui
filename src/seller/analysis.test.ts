import { describe, expect, it } from "vitest";
import { drawInstant } from "../premium/draws";
import { before, bySlot, byWeekday, change, findings } from "./analysis";
import { bundleOutcome, type Bundle } from "./domain";

/** Ten numbers of ten tickets, bought at ₹6 and sold at ₹7; `kept` numbers stay unsold. */
const day = (date: string, slot: Bundle["slot"], kept: number, supplier = "Agency One", buyPrice = 6) => bundleOutcome({
  id: `${date}${slot}`, date, slot, series: "78G", perNumber: 10, from: 100, to: 109, buyPrice, sellPrice: 7, supplier, paid: "now", addedAt: "x",
  unsold: Object.fromEntries(Array.from({ length: kept }, (_, i) => [`0010${i}`, 10]))
}, undefined);

describe("ledger analysis", () => {
  it("compares with the same part of the period before", () => {
    // Weeks from Monday 7 and 14 December 2026; it is Tuesday 15 December, after the 1 PM draw.
    const rows = [day("2026-12-07", "8pm", 0), day("2026-12-08", "1pm", 0), day("2026-12-08", "8pm", 0), day("2026-12-09", "1pm", 0), day("2026-12-14", "1pm", 0)];
    const now = drawInstant("2026-12-15", "1pm") + 60_000;
    expect(before(rows, "week", "2026-12-14", now).map((r) => r.bundle.id)).toEqual(["2026-12-078pm", "2026-12-081pm"]);
    expect(before(rows, "all", "2026-12-14", now)).toEqual([]);
    expect([change(150, 100), change(50, 100), change(5, 0)]).toEqual([50, -50, null]);
  });

  it("finds the best draw, the busiest day and the cheaper agency only when they stand out", () => {
    const dates = ["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-14", "2026-12-15", "2026-12-16"];
    const rows = dates.flatMap((d, i) => [day(d, "1pm", 1, "Agency One", 6), day(d, "8pm", i % 3 === 0 ? 1 : 6, "Agency Two", 6.5)]);
    expect(bySlot(rows).map((s) => [s.label, s.t.sold, s.t.tickets])).toEqual([["1 PM", 540, 600], ["8 PM", 340, 600]]);
    expect(byWeekday(rows).slice(0, 4).map((d) => d.sold)).toEqual([180, 130, 130, 0]);
    const titles = findings(rows, []).map((f) => f.title);
    // 60 kept at ₹6 and 260 at ₹6.50.
    expect(titles).toEqual(["₹2,050 lost on tickets you kept", "1 PM sells best", "Monday is your busiest day", "Agency One is cheaper"]);
    expect(findings(dates.flatMap((d) => [day(d, "1pm", 1), day(d, "8pm", 1)]), []).map((f) => f.id)).toEqual(["kept"]);
    expect(findings([], [])).toEqual([]);
  });
});
