import { describe, expect, it } from "vitest";
import { batchCount, expandTo, parseReceipt, sampleReceipt, mergeReads, missingRows } from "./receipt";

// Synthetic text shaped like on-device OCR output of an agency receipt, with
// the kinds of misreads seen in practice. No real receipt data.
const NOISY = `DEMO AGENCY
Party: DEMO      PRID:X1      Date:13/12/26
SN lottery DDate <- Ticket No -> Qty Amount
1  45    14/12 786 54650-699 250 1655.00 [4
  M5    14/12 78G 54500-549 250 1655.00 RE
M10    14/12 43A 25150189 400 2648 00 Ea
8 W504     14/12 40A B8B051-051 200 1324 00  <5
18 EB    14/12 676 71500-549 250 1g
21 E10    14/12 47A 54410-449 400 gag
22 E10    14/12 47h 54360-399 400 2648
25 E02      14712  JOA 35317-317  100   662
26 E504    14/12 BOA 93586-586 200 1394
Rate 6 6200       Total        64     6`;

describe("receipt parser", () => {
  it("expands a range end written as its last digits", () => {
    expect(expandTo(54650, "699")).toBe(54699);
    expect(expandTo(88051, "051")).toBe(88051);
    expect(expandTo(25150, "89")).toBe(25189);
  });

  it("reads every row of the sample receipt with matching quantities", () => {
    const r = parseReceipt(sampleReceipt((s) => (s === "1pm" ? "2026-12-14" : "2026-12-15")));
    expect(r.rows).toHaveLength(10);
    expect(r.rows.every((x) => x.issues.length === 0)).toBe(true);
    const first = r.rows[0]?.batch;
    expect(first).toMatchObject({ slot: "1pm", code: "M5", series: "31C", from: 12100, to: 12149, perNumber: 5, qty: 250, drawDate: "2026-12-14" });
    expect(r.rows.find((x) => x.batch?.code === "E504")?.batch).toMatchObject({ slot: "8pm", perNumber: 200, from: 90876, to: 90876, drawDate: "2026-12-15" });
  });

  it("recovers common OCR misreads and flags what it guessed", () => {
    const r = parseReceipt(NOISY);
    const by = (from: number) => r.rows.find((x) => x.batch?.from === from);
    expect(r.rows).toHaveLength(9);
    // "45" with no lottery letter: guessed from the next row, set from the quantity.
    expect(by(54650)?.batch).toMatchObject({ code: "M5", series: "78G", to: 54699, drawDate: "2026-12-14" });
    expect(by(54650)?.issues.join()).toMatch(/guessed M/);
    // Missing dash in the range.
    expect(by(25150)?.batch).toMatchObject({ to: 25189, perNumber: 10 });
    // W for M, B for 8, and an extra leading character.
    expect(by(88051)?.batch).toMatchObject({ code: "M504", perNumber: 200, to: 88051 });
    // EB is corrected to E5 from 50 numbers × 5 = 250.
    expect(by(71500)?.batch).toMatchObject({ code: "E5", series: "67G", slot: "8pm" });
    expect(by(71500)?.issues.join()).toMatch(/corrected to E5/);
    // A date read as 14712, a series read as JOA, a set read as E02.
    expect(by(35317)?.batch).toMatchObject({ code: "E502", series: "70A", drawDate: "2026-12-14" });
    expect(by(93586)?.batch?.series).toBe("80A");
    // Same set, same series digits, different letter: ask the seller to check.
    expect(by(54360)?.issues.join()).toMatch(/check the letter/);
  });

  it("never keeps anything but ticket rows", () => {
    const r = parseReceipt(`AGENCY NAME\nParty: SOMEONE  PAN: ABCDE1234F\nMOB: 9000000000\n1 M5 14/12 78G 54650-699 250 1655.00`);
    expect(r.rows).toHaveLength(1);
    expect(JSON.stringify(r)).not.toMatch(/SOMEONE|ABCDE|9000000000/);
  });

  const row = (t: string) => parseReceipt(t).rows[0]!;
  it("settles a doubled digit when the set and the quantity agree, and looks past a pen mark", () => {
    const r = row("7 M502 Ml 25/12 59K 91295-2295 100 662.00");
    expect(r).toMatchObject({ sn: 7, issues: [], batch: { code: "M502", from: 91295, to: 91295 } });
    expect(row("12 D10O | 25/12 67D 64800-8339 400 2648.00")).toMatchObject({ issues: [], batch: { code: "D10", to: 64839 } });
    // Nothing to settle it with: still asked.
    expect(row("7 M502 25/12 59K 91295-2295 160 662.00").issues).not.toEqual([]);
  });

  it("asks when two readings of one photo differ, and takes the sure one when only one is in doubt", () => {
    const line = (sn: number, series: string, qty = 250) => `${sn} M5 25/12 ${series} ${10000 + sn * 100}-${sn}49 ${qty} 1655.00`;
    const a = parseReceipt([line(1, "30H"), line(2, "41A", 256), line(4, "55C")].join("\n"));
    const b = parseReceipt([line(1, "36H"), line(2, "41A"), line(3, "52B"), line(4, "55C")].join("\n"));
    const r = mergeReads(a, b);
    expect(r.rows.map((x) => x.sn)).toEqual([1, 2, 3, 4]);
    expect(r.rows[0]?.issues.join()).toMatch(/Could also be 30H/);
    expect(r.rows[1]).toMatchObject({ issues: [], batch: { qty: 250 } });
    expect(r.rows[2]?.issues).toEqual(["Read clearly only once"]);
    expect(r.rows[3]?.issues).toEqual([]);
    expect(missingRows(a.rows)).toEqual([3]);
    expect(missingRows(r.rows)).toEqual([]);
  });

  it("treats what is printed as plain text, and cuts text made to flood the phone", () => {
    const r = parseReceipt(`1 M5 25/12 78G 54650-699 250 1655.00 <img src=x onerror=alert(1)>\n=HYPERLINK("http://x")\n'; drop table x; --`);
    expect(r.rows).toHaveLength(1);
    expect(r.rows[0]?.batch).toMatchObject({ series: "78G", from: 54650, to: 54699 });
    expect(JSON.stringify(r.rows[0]?.batch)).not.toMatch(/onerror|HYPERLINK|drop/i);
    expect(parseReceipt("1 M5 25/12 78G 54650-699 250 1655.00\n".repeat(50_000)).rows.length).toBeLessThanOrEqual(400);
  });

  it("counts numbers in a batch", () => {
    expect(batchCount({ from: 54650, to: 54699 })).toBe(50);
  });
});
