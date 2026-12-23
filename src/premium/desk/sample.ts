import { sendAsk } from "../asks";
import { fromLngLat } from "../geo";
import { nextDrawDate } from "../draws";
import { parseReceipt, sampleReceipt } from "../receipt";
import { shopLedgerStore } from "../../seller/store";
import type { PracticeCheck } from "../check/practice";
import { premiumStore, type PremiumState } from "../store";

const PREFIX = "sample-";
const NAME = "Lucky Centre";
const LOC = fromLngLat(89.451, 26.324);

const SAMPLE_CHECK: PracticeCheck = { stage: "checked", at: 1, photos: {}, details: { name: NAME, owner_name: "Sample Owner", address: "Station Road", locality: "Cooch Behar", district: "Cooch Behar", state: "WB", pincode: "736101", lat: 26.324, lng: 89.451 } };

export const isSample = (s: PremiumState) => s.seller.batches.some((b) => b.id.startsWith(PREFIX));

/** Fills an empty desk with a made-up shop, so a new seller can see how it looks in use. */
export function loadSample() {
  const { rows } = parseReceipt(sampleReceipt((slot) => nextDrawDate(slot, Date.now())));
  const batches = rows.flatMap(({ batch: b }, i) => (b ? [{ ...b, id: `${PREFIX}${i}`, sold: Array.from({ length: Math.floor((b.to - b.from + 1) * (i % 3 ? 0.3 : 0.45)) }, (_, k) => b.from + k * 2).filter((n) => n <= b.to) }] : []));
  premiumStore().update((s) => ({ ...s, seller: { ...s.seller, name: NAME, loc: LOC, check: SAMPLE_CHECK, nameRequest: null, hasOpened: true, outOfStock: false, batches } }));
  const [b] = batches;
  if (b) sendAsk({ id: "own", name: NAME }, b, b.to, "have");
}

/** Takes the sample away again and keeps anything the seller has added or changed since. */
export function clearSample() {
  for (const b of premiumStore().get().seller.batches) if (b.id.startsWith(PREFIX)) for (const s of b.sales ?? []) if (s.credit) shopLedgerStore().removeCredit(s.credit);
  for (const b of shopLedgerStore().get().bundles) if (b.deskId?.startsWith(PREFIX)) shopLedgerStore().removeBundle(b.id);
  premiumStore().update((s) => ({
    ...s,
    asks: (s.asks ?? []).filter((a) => a.shopId !== "own"),
    seller: {
      ...s.seller,
      name: s.seller.name === NAME ? "" : s.seller.name,
      hasOpened: s.seller.name === NAME ? false : s.seller.hasOpened ?? false,
      sharing: s.seller.name === NAME ? false : s.seller.sharing,
      check: s.seller.check?.at === SAMPLE_CHECK.at ? null : s.seller.check ?? null,
      nameRequest: s.seller.name === NAME ? null : s.seller.nameRequest ?? null,
      loc: s.seller.loc?.x === LOC.x && s.seller.loc.y === LOC.y ? null : s.seller.loc,
      batches: s.seller.batches.filter((b) => !b.id.startsWith(PREFIX))
    }
  }));
}
