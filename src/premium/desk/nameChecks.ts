import { distKm, formatKm, type Pt } from "../geo";
import type { Shop } from "../world";

export interface NameCheck { ok: boolean; text: string }
const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** Things worth a look before approving a name. They only inform: the admin decides. */
export function checkName(name: string, loc: Pt | null, shops: Pick<Shop, "name" | "loc" | "own">[]): NameCheck[] {
  const same = shops.filter((s) => !s.own && plain(s.name) === plain(name));
  const near = loc ? same.map((s) => distKm(loc, s.loc)).sort((a, b) => a - b)[0] : undefined;
  const digits = (name.match(/\d/g) ?? []).length;
  const official = /\b(official|govt|government|director|sarkari)\b/i.test(name);
  return [
    same.length ? { ok: false, text: near === undefined || near < 0.1 ? "Another shop already has this name" : `Another shop has this name, ${formatKm(near)} away` } : { ok: true, text: "No other shop has this name" },
    digits >= 6 ? { ok: false, text: "Looks like it has a phone number in it" } : { ok: true, text: "No phone number in it" },
    official ? { ok: false, text: "Sounds like an official or government office" } : { ok: true, text: "Doesn't claim to be official" }
  ];
}
