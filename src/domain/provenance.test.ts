import { PRECEDENCE, PROVENANCE_STATUSES, derivedStatus, lowerTo, toProvenanceStatus, weakest } from "./provenance";

describe("provenance rules (docs/ARCHITECTURE.md §4)", () => {
  it("has exactly the six canonical statuses, each once in the precedence order", () => {
    expect(PROVENANCE_STATUSES).toHaveLength(6);
    expect([...PRECEDENCE].sort()).toEqual([...PROVENANCE_STATUSES].sort());
  });

  it.each([undefined, null, "", "verified", "official_verified", 1, {}])("maps %p to UNKNOWN", (value) => {
    expect(toProvenanceStatus(value)).toBe("UNKNOWN");
  });

  it("weakest wins", () => {
    expect(weakest(["OFFICIAL_VERIFIED", "PROVISIONAL"])).toBe("PROVISIONAL");
    expect(weakest(["OFFICIAL_VERIFIED", "MOCK_FIXTURE", "PROVISIONAL"])).toBe("MOCK_FIXTURE");
    expect(weakest(["QUARANTINED", "UNKNOWN"])).toBe("UNKNOWN");
    expect(weakest([])).toBe("UNKNOWN");
  });

  it("caps frontend-derived content below OFFICIAL_VERIFIED", () => {
    expect(derivedStatus(["OFFICIAL_VERIFIED", "OFFICIAL_VERIFIED"])).toBe("PROVISIONAL");
    expect(derivedStatus(["OFFICIAL_VERIFIED", "MOCK_FIXTURE"])).toBe("MOCK_FIXTURE");
    for (const a of PROVENANCE_STATUSES) for (const b of PROVENANCE_STATUSES) {
      expect(derivedStatus([a, b])).not.toBe("OFFICIAL_VERIFIED");
    }
  });

  it("never raises a status", () => {
    for (const current of PROVENANCE_STATUSES) for (const proposed of PROVENANCE_STATUSES) {
      const result = lowerTo(current, proposed);
      expect(PRECEDENCE.indexOf(result)).toBeLessThanOrEqual(PRECEDENCE.indexOf(current));
    }
  });
});
