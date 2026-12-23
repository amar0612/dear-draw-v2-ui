import { describe, expect, it } from "vitest";
import { tierMetals } from "./tierStyle";

const tier = (id: string, entries: string[]) => ({ id, label: id, ordered: false, entries });

describe("tierMetals", () => {
  it("ranks tiers by order and spots one that repeats the first prize", () => {
    expect(tierMetals({ tiers: [tier("1", ["37Y 81111"]), tier("c", ["81111"]), tier("2", ["10734", "26620"]), tier("3", ["0718"]), tier("4", ["0687"]), tier("5", ["0021"])] }))
      .toEqual(["gold", "echo", "silver", "bronze", "jade", "sapphire"]);
  });
  it("does not treat a tier that merely includes the digits as a repeat", () => {
    expect(tierMetals({ tiers: [tier("1", ["37Y 81111"]), tier("2", ["81111", "10734"])] })).toEqual(["gold", "silver"]);
  });
});
