import { AccountError } from "../../account/errors";
import type { CheckAnswer, PhotoKind, ShopCheck, ShopDesk, ShopDetails } from "../../account/shopCheck";
import { distKm, fromLngLat, type Pt } from "../geo";
import { premiumStore, type SellerProfile } from "../store";

/** The demo's shop check, kept in this browser. The real one is on the server (0024). */
export interface PracticeCheck { stage: ShopCheck["stage"]; reason?: string | null; details: ShopDetails | null; photos: Partial<Record<PhotoKind, string>>; away?: number | null; at: number }

const mine = (): PracticeCheck => premiumStore().get().seller.check ?? { stage: "none", details: null, photos: {}, at: 0 };
const put = (check: PracticeCheck) => premiumStore().update((s) => ({ ...s, seller: { ...s.seller, check } }));
const view = (c: PracticeCheck): ShopCheck => ({ stage: c.stage, reason: c.reason ?? null, owner_photo: !!c.photos.owner_photo, shop_photo: !!c.photos.shop_photo, sent_at: c.at ? new Date(c.at).toISOString() : null, details: c.details });
const place = (d: { lat: number; lng: number }): Pt => fromLngLat(d.lng, d.lat);

/** The shop has stood somewhere else since: about 30 m, so a small nudge of the pin is not a move. */
export const hasMoved = (d: ShopDetails | null | undefined, loc: Pt | null) => !!d && !!loc && distKm(place(d), loc) > 0.03;
/** Customers see only a shop that an admin has checked, where it was checked. */
export const isChecked = (s: SellerProfile) => s.check?.stage === "checked" && !hasMoved(s.check.details, s.loc);

const open = () => { const c = mine(); if (c.stage !== "draft" && c.stage !== "asked") throw new AccountError(c.stage === "waiting" ? "check_already_sent" : "check_not_started"); return c; };

export const practiceDesk: ShopDesk = {
  mine: async () => view(mine()),
  async save(details) {
    const c = mine();
    if (c.stage === "waiting") throw new AccountError("check_already_sent");
    if (c.stage === "checked" && !hasMoved(c.details, place(details))) throw new AccountError("already_checked");
    // A shop that moved needs a new photo of itself; its owner is already known.
    const photos: PracticeCheck["photos"] = c.stage === "checked" ? (c.photos.owner_photo ? { owner_photo: c.photos.owner_photo } : {}) : c.stage === "declined" || c.stage === "none" ? {} : c.photos;
    put({ ...c, stage: c.stage === "asked" ? "asked" : "draft", details, photos });
    return view(mine());
  },
  async photo(kind, picture, at) {
    const c = open();
    put({ ...c, photos: { ...c.photos, [kind]: picture }, ...(kind === "shop_photo" ? { away: at && c.details ? Math.round(distKm(place(at), place(c.details)) * 1000) : null } : {}) });
    return view(mine());
  },
  async send() {
    const c = open();
    if (!c.photos.owner_photo || !c.photos.shop_photo) throw new AccountError("photos_needed");
    put({ ...c, stage: "waiting", reason: null, at: Date.now() });
    return view(mine());
  },
  async takeBack() {
    put({ ...mine(), stage: "none", photos: {}, reason: null, at: 0 });
    return view(mine());
  },
  requests: async () => ({ waiting: [], answered: [], waiting_total: 0 }),
  picture: async () => { throw new AccountError("photo_not_found"); },
  decide: async () => undefined
};

/** The practice admin's answer. */
export function answerCheck(answer: CheckAnswer, reason?: string) {
  const c = mine();
  if (c.stage !== "waiting") return;
  put({ ...c, stage: answer === "approve" ? "checked" : answer === "ask" ? "asked" : "declined", reason: answer === "approve" ? null : reason ?? null });
}
/** The super admin takes an answer back: the request waits again. False if the seller has changed it since. */
export function reopenCheck(at: number): boolean {
  const c = mine();
  if (c.at !== at || !["checked", "asked", "declined"].includes(c.stage) || !c.photos.owner_photo || !c.photos.shop_photo) return false;
  put({ ...c, stage: "waiting", reason: null });
  return true;
}
