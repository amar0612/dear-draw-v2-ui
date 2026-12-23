import { describe, expect, it } from "vitest";
import type { Bundle } from "./domain";
import { amountStatus, bundlesFromReceipt, readReceiptMeta, readReceiptText, receiptChecks, rowCode } from "./receiptImport";
import { sampleReceipt } from "../premium/receipt";
import { nextDrawDate } from "../premium/draws";

// Synthetic receipt shaped like on-device OCR of an agency receipt. Every value is made up.
const CLEAN = `DEMO LOTTERY AGENCY
Party: DEMO SELLER    PRID:X1
DCNo:5521    MNo:111    Date:30/12/26
SN Lottery DDate <- Ticket No -> Qty Amount
1  M5    31/12  21G  10100-149  250  1655.00
2  M10   31/12  33A  20200-219  200  1324.00
3  M501  31/12  44A  30300-301  100   662.00
4  D30   31/12  55A  40400-409  300  1986.00
5  E502  01/01  66A  50500-500  100   662.00
6  E504  01/01  77A  60600-600  200  1324.00
Rate : 6.6200            Total     1150   7613.00`;

// The same receipt as a poor photo reads it: SN missing on row 2, letters misread,
// amounts cut off at the edge, totals unreadable.
const NOISY = `De DEMO LOTTRY AGENGY
pONo- 5521     MNo:111   Date 30/12/26
1  M5    31/12 216 10100-149 250 1655.00 [4
  M10    31/12 33A 20200219 200 13
3 W501   31/12 44A 30300-301 100 66
4 D30    31/12 55A 40400-409 300 1989
5 E02   01712 66A 50500-500 100
6 E504    01/01 77A 60600-600 200 1324 00
Rate © 6 6200       Total        64     6`;

describe("receipt import", () => {
  it("reads the header: agency, date, DC number, rate and totals", () => {
    expect(readReceiptMeta(CLEAN)).toEqual({ agency: "DEMO LOTTERY AGENCY", date: "2026-12-30", dcNo: "5521", rate: 6.62, totalQty: 1150, totalAmount: 7613 });
    const n = readReceiptMeta(NOISY);
    expect(n).toMatchObject({ agency: "DEMO LOTTRY AGENCY", date: "2026-12-30", dcNo: "5521", rate: 6.62, totalQty: null, totalAmount: null });
  });

  it("maps M/D/E to 1/6/8 PM and set codes to series per number, with the year rolling over", () => {
    const { rows } = readReceiptText(CLEAN);
    expect(rows.map((r) => [r.sn, rowCode(r), r.slot, r.perNumber, r.date])).toEqual([
      [1, "M5", "1pm", 5, "2026-12-31"],
      [2, "M10", "1pm", 10, "2026-12-31"],
      [3, "M501", "1pm", 50, "2026-12-31"],
      [4, "D30", "6pm", 30, "2026-12-31"],
      [5, "E502", "8pm", 100, "2027-01-01"],
      [6, "E504", "8pm", 200, "2027-01-01"]
    ]);
  });

  it("passes every check on a clean receipt", () => {
    const { meta, rows } = readReceiptText(CLEAN);
    const checks = receiptChecks(meta, rows);
    expect(checks.every((c) => c.level === "ok")).toBe(true);
    expect(checks.map((c) => c.id)).toEqual(["sn", "rows", "qty", "amount"]);
    expect(rows.every((r) => amountStatus(r, meta.rate) === "match")).toBe(true);
  });

  it("recovers a noisy photo and asks the seller to check what it could not confirm", () => {
    const { meta, rows } = readReceiptText(NOISY);
    expect(rows).toHaveLength(6);
    expect(rows[1]).toMatchObject({ sn: 2, snGuessed: true, from: 20200, to: 20219 });
    expect(rows[0]?.series).toBe("21G");
    expect(rowCode(rows[2] ?? { slot: "6pm", perNumber: 0 })).toBe("M501");
    expect(rowCode(rows[4] ?? { slot: "6pm", perNumber: 0 })).toBe("E502");
    expect(rows.map((r) => amountStatus(r, meta.rate))).toEqual(["match", "cut", "cut", "differs", "missing", "match"]);
    const checks = receiptChecks(meta, rows);
    const by = (id: string) => checks.find((c) => c.id === id);
    expect(by("sn")).toMatchObject({ level: "warn" });
    expect(by("rows")).toMatchObject({ level: "ok" });
    expect(by("qty")?.text).toContain("1,150 tickets");
    expect(by("amount")?.text).toContain("₹7,613.00");
    expect(by("rowamt")?.text).toContain("SN 4");
    expect(checks.some((c) => c.level === "error")).toBe(false);
  });

  it("blocks a receipt with a missing row or wrong total", () => {
    const missing = CLEAN.split("\n").filter((l) => !l.startsWith("3 ")).join("\n");
    const r1 = readReceiptText(missing);
    expect(receiptChecks(r1.meta, r1.rows).find((c) => c.id === "sn")).toMatchObject({ level: "error" });
    expect(receiptChecks(r1.meta, r1.rows).find((c) => c.id === "qty")).toMatchObject({ level: "error" });
    const r2 = readReceiptText(CLEAN.replace("200  1324.00\nRate", "300  1324.00\nRate"));
    expect(receiptChecks(r2.meta, r2.rows).find((c) => c.id === "rows")).toMatchObject({ level: "error" });
  });

  it("turns confirmed rows into ledger bundles with the rate as cost, and spots a receipt already added", () => {
    const { meta, rows } = readReceiptText(CLEAN);
    const built = bundlesFromReceipt(meta, rows, { supplier: "Demo Agency", rate: "6.62", sellPrice: "7", paid: "credit" });
    if (typeof built === "string") throw new Error(built);
    expect(built).toHaveLength(6);
    expect(built[0]).toMatchObject({ date: "2026-12-31", slot: "1pm", series: "21G", perNumber: 5, from: 10100, to: 10149, buyPrice: 6.62, sellPrice: 7, supplier: "Demo Agency", paid: "credit", receipt: { dcNo: "5521", date: "2026-12-30", sn: 1 } });
    const saved = built.map((b, i) => ({ ...b, id: `x${i}`, unsold: {}, addedAt: "" })) as Bundle[];
    expect(receiptChecks(meta, rows, saved).find((c) => c.id === "dup")).toMatchObject({ level: "error" });
    expect(bundlesFromReceipt(meta, rows, { supplier: "Demo Agency", rate: "", sellPrice: "7", paid: "now" })).toMatch(/buying price/);
  });
});

describe("receipt import: look-alike letters", () => {
  it("asks to check a series ending in H, which photos confuse with A", () => {
    const { rows } = readReceiptText("Date:30/12/26\n1  E501  31/12  75H  66560-564  250  1655.00\nRate : 6.6200");
    expect(rows[0]?.notes.join(" ")).toContain("A and H look alike");
  });
});

describe("receipt import: demo receipt at any time of day", () => {
  // 09:00, 14:00, 19:00 and 21:00 IST: before and after each draw.
  const times = ["2026-12-20T03:30:00Z", "2026-12-20T08:30:00Z", "2026-12-20T13:30:00Z", "2026-12-20T15:30:00Z"];
  it.each(times)("has no date warning at %s", (iso) => {
    const now = Date.parse(iso);
    const { meta, rows } = readReceiptText(sampleReceipt((slot) => nextDrawDate(slot, now)));
    expect(receiptChecks(meta, rows).find((c) => c.id === "date")?.level ?? "ok").toBe("ok");
  });
});
