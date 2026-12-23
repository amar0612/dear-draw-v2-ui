import { premiumStore } from "../store";

export const cleanName = (raw: string) => raw.replace(/\s+/g, " ").trim().slice(0, 40);

/** The first name is the seller's own choice. Every later change has to be approved by an admin. */
export function submitShopName(raw: string): string | null {
  const name = cleanName(raw);
  if (name.length < 3) return "Type at least 3 letters.";
  const { seller } = premiumStore().get();
  if (name === seller.name.trim()) return "That is already your shop's name.";
  premiumStore().update((s) => ({
    ...s,
    seller: s.seller.name.trim() ? { ...s.seller, nameRequest: { name, at: Date.now(), status: "waiting" } } : { ...s.seller, name }
  }));
  return null;
}

export function cancelNameRequest() {
  premiumStore().update((s) => ({ ...s, seller: { ...s.seller, nameRequest: null } }));
}

/** The admin's answer. In the demo it comes from the practice admin screen; there is no admin service yet. */
export function answerNameRequest(approve: boolean, reason?: string) {
  premiumStore().update((s) => {
    const r = s.seller.nameRequest;
    if (r?.status !== "waiting") return s;
    const why = reason ? { reason } : {};
    const nameLog = [{ from: s.seller.name, to: r.name, at: Date.now(), ok: approve, ...why }, ...(s.seller.nameLog ?? [])].slice(0, 20);
    return { ...s, seller: approve ? { ...s.seller, nameLog, name: r.name, nameRequest: null } : { ...s.seller, nameLog, nameRequest: { ...r, ...why, status: "declined" } } };
  });
}

/** The super admin takes an answer back: the shop has its old name again and the request waits. False if the seller has moved on since. */
export function reopenName(from: string, to: string, askedAt: number, wasYes: boolean): boolean {
  const { seller } = premiumStore().get();
  if (seller.name !== (wasYes ? to : from) || seller.nameRequest?.status === "waiting" || (!wasYes && seller.nameRequest && seller.nameRequest.name !== to)) return false;
  premiumStore().update((s) => ({ ...s, seller: { ...s.seller, name: from, nameRequest: { name: to, at: askedAt, status: "waiting" } } }));
  return true;
}
