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

/** The admin's answer. In the demo it comes from the practice buttons; there is no admin service yet. */
export function answerNameRequest(approve: boolean) {
  premiumStore().update((s) => {
    const r = s.seller.nameRequest;
    if (r?.status !== "waiting") return s;
    return { ...s, seller: approve ? { ...s.seller, name: r.name, nameRequest: null } : { ...s.seller, nameRequest: { ...r, status: "declined" } } };
  });
}
