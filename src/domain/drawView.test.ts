import { describe, expect, it } from "vitest";
import { DRAW_STATES } from "../api/types";
import { drawOf, makeResult } from "../test/fixtures";
import { displayVerification, toDrawView, unapprovedBasisCount } from "./drawView";

describe("toDrawView", () => {
  const nonPublished = DRAW_STATES.filter((s) => s !== "published");

  it.each(nonPublished)("never exposes a result for %s, even if the response carries one", (state) => {
    const view = toDrawView({ draw: drawOf(state), result: makeResult() });
    expect(view.kind).toBe("no_result");
    expect(view).not.toHaveProperty("result");
  });

  it("exposes the result only when published and present", () => {
    const result = makeResult();
    const view = toDrawView({ draw: drawOf("published"), result });
    expect(view).toEqual({ kind: "published", draw: drawOf("published"), result });
  });

  it("treats published without a result as inconsistent", () => {
    expect(toDrawView({ draw: drawOf("published"), result: null }).kind).toBe("inconsistent");
  });

  it("treats a result for a different draw as inconsistent", () => {
    const view = toDrawView({ draw: drawOf("published"), result: makeResult({ draw_id: "nl-dear-1pm:2026-12-08" }) });
    expect(view.kind).toBe("inconsistent");
  });
});

describe("displayVerification", () => {
  it("never upgrades: only the exact value verified is verified", () => {
    expect(displayVerification({ verification: "verified" })).toBe("verified");
    expect(displayVerification({ verification: "provisional" })).toBe("provisional");
    expect(displayVerification({ verification: "VERIFIED" as never })).toBe("provisional");
    expect(displayVerification({ verification: undefined as never })).toBe("provisional");
  });
});

describe("unapprovedBasisCount", () => {
  it("is the basis observations not represented by listed approved sources", () => {
    expect(unapprovedBasisCount(makeResult())).toBe(1);
  });
});
