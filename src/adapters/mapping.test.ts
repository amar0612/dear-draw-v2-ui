import { v1 } from "../../contracts/schemas";
import { publishedDetail } from "../../test/scenarios/http";
import { backendStatus, mapDraw, mapResult, numbersAllowed } from "./mapping";

const detail = (id?: string) => v1.DrawDetail.parse(publishedDetail(id));
const resultOf = (id?: string): v1.Result => {
  const r = detail(id).result;
  if (r === null) throw new Error("expected a published result");
  return r;
};

describe("backend status mapping (ARCHITECTURE §4.1), fail closed", () => {
  it.each([
    ["verified", "multi_source", "OFFICIAL_VERIFIED"],
    ["verified", "manual_verified", "OFFICIAL_VERIFIED"],
    ["verified", "official_document", "OFFICIAL_VERIFIED"],
    ["provisional", "single_source", "PROVISIONAL"],
    ["provisional", "multi_source", "PROVISIONAL"],
    // Inconsistent pairs the backend itself refuses to send.
    ["verified", "single_source", "UNKNOWN"],
    ["provisional", "manual_verified", "UNKNOWN"],
    ["provisional", "official_document", "UNKNOWN"],
    // Unrecognised values, including a mock marker arriving over HTTP.
    ["MOCK_FIXTURE", "multi_source", "UNKNOWN"],
    ["OFFICIAL_VERIFIED", "multi_source", "UNKNOWN"],
    ["Verified", "multi_source", "UNKNOWN"],
    [undefined, "multi_source", "UNKNOWN"],
    ["verified", undefined, "UNKNOWN"],
    [null, null, "UNKNOWN"]
  ])("%s + %s → %s", (verification, level, expected) => {
    expect(backendStatus(verification, level)).toBe(expected);
  });

  it("never lets UNKNOWN numbers through", () => {
    expect(numbersAllowed("UNKNOWN", null)).toBe(false);
    expect(numbersAllowed("QUARANTINED", null)).toBe(false);
    expect(numbersAllowed("MOCK_FIXTURE", "UNKNOWN")).toBe(false);
    expect(numbersAllowed("MOCK_FIXTURE", null)).toBe(false);
    expect(numbersAllowed("MOCK_FIXTURE", "PROVISIONAL")).toBe(true);
  });
});

describe("mapResult", () => {
  it("API data keeps the backend status and never becomes MOCK_FIXTURE", () => {
    const r = mapResult(resultOf(), "api");
    expect(r).toMatchObject({ origin: "api", status: "OFFICIAL_VERIFIED", simulates: null });
    expect(r.tiers?.[0]?.entries).toHaveLength(1);
  });

  it("mock data is always MOCK_FIXTURE and records what it simulates", () => {
    expect(mapResult(resultOf(), "mock")).toMatchObject({ origin: "mock", status: "MOCK_FIXTURE", simulates: "OFFICIAL_VERIFIED" });
    expect(mapResult(resultOf("nl-dear-1pm:2026-12-14"), "mock")).toMatchObject({ status: "MOCK_FIXTURE", simulates: "PROVISIONAL" });
  });

  it("drops the numbers of an inconsistent result", () => {
    const base = resultOf();
    const r = mapResult({ ...base, verification: "verified", provenance: { ...base.provenance, verification_level: "single_source" } }, "api");
    expect(r.status).toBe("UNKNOWN");
    expect(r.tiers).toBeNull();
  });

  it("uses tiers exactly as given", () => {
    const raw = resultOf();
    expect(mapResult(raw, "api").tiers).toEqual(raw.tiers);
  });
});

describe("mapDraw", () => {
  it("published + consistent result → result status and numbers", () => {
    const d = mapDraw(detail(), "api");
    expect(d.status).toBe("OFFICIAL_VERIFIED");
    expect(d.result?.tiers).not.toBeNull();
  });

  it.each(["under_review", "withheld"] as const)("%s → QUARANTINED with no result, even if one is sent", (state) => {
    const raw = detail();
    const d = mapDraw({ draw: { ...raw.draw, state }, result: raw.result }, "api");
    expect(d).toMatchObject({ state, status: "QUARANTINED", result: null });
  });

  it.each(["pending", "missing", "cancelled"] as const)("%s → state only, even if a result is sent", (state) => {
    const raw = detail();
    expect(mapDraw({ draw: { ...raw.draw, state }, result: raw.result }, "api")).toMatchObject({ state, status: null, result: null });
  });

  it("published without a result → UNKNOWN", () => {
    const raw = detail();
    expect(mapDraw({ draw: raw.draw, result: null }, "api")).toMatchObject({ status: "UNKNOWN", result: null });
  });

  it("a result for a different draw → UNKNOWN, numbers dropped", () => {
    const raw = detail();
    const other = resultOf("nl-dear-1pm:2026-12-10");
    expect(mapDraw({ draw: raw.draw, result: other }, "api")).toMatchObject({ status: "UNKNOWN", result: null });
  });
});
