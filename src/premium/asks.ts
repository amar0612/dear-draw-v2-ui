import { drawInstant } from "./draws";
import { hash01 } from "./live";
import type { DrawSlot, StockBatch } from "./receipt";
import { premiumStore } from "./store";
import type { Shop } from "./world";

/**
 * Questions a customer sends a shop about one number. The words are fixed, so
 * nobody can write anything else, and a call opens only after the shop's yes.
 * No phone number is shared. In this demo both sides live in this browser, and
 * the made-up shops answer by themselves.
 */
export type Want = "have" | "keep";
export interface Ask {
  id: string;
  shopId: string;
  shopName: string;
  slot: DrawSlot;
  date: string;
  series: string;
  n: number;
  want: Want;
  at: number;
  reply?: "yes" | "no";
}

export const pad5 = (n: number) => String(n).padStart(5, "0");
export const WANTS: Record<Want, (what: string) => string> = {
  have: (what) => `Is ${what} available?`,
  keep: (what) => `Can you keep ${what} for me?`
};
export const askText = (a: Pick<Ask, "want" | "series" | "n">) => WANTS[a.want](`${a.series} ${pad5(a.n)}`);

/** Unanswered questions one customer may have with a shop at a time. */
export const MAX_WAITING = 3;
export const DEMO_REPLY_MS = 5000;

/** How a made-up shop answers: mostly yes. */
const demoReply = (a: Ask) => (hash01(`${a.shopId}:${a.series}:${a.n}`) < 0.2 ? "no" : "yes") as "yes" | "no";
const answerLater = (a: Ask) => setTimeout(() => answerAsk(a.id, demoReply(a)), Math.max(0, a.at + DEMO_REPLY_MS - Date.now()));
/** Made-up shops still answer after the app was closed or refreshed in between. */
export const settleDemoAsks = () => { for (const a of premiumStore().get().asks ?? []) if (a.shopId !== "own" && !a.reply) answerLater(a); };

/** Questions about draws still to come. */
export const openAsks = (asks: Ask[] | undefined, now: number) => (asks ?? []).filter((a) => drawInstant(a.date, a.slot) > now);
export const asksOf = (asks: Ask[] | undefined, shopId: string, slot: DrawSlot, date: string) =>
  (asks ?? []).filter((a) => a.shopId === shopId && a.slot === slot && a.date === date);
export const findAsk = (asks: Ask[], series: string, n: number) => asks.find((a) => a.series === series && a.n === n);

export function sendAsk(shop: Pick<Shop, "id" | "name">, b: Pick<StockBatch, "slot" | "drawDate" | "series">, n: number, want: Want) {
  const ask: Ask = { id: `q${Date.now().toString(36)}-${n}`, shopId: shop.id, shopName: shop.name, slot: b.slot, date: b.drawDate, series: b.series, n, want, at: Date.now() };
  premiumStore().update((s) => {
    const mine = asksOf(s.asks, shop.id, b.slot, b.drawDate);
    if (findAsk(mine, b.series, n) || mine.filter((a) => !a.reply).length >= MAX_WAITING) return s;
    return { ...s, asks: [...(s.asks ?? []), ask] };
  });
  if (shop.id !== "own") answerLater(ask);
}

export function answerAsk(id: string, reply: "yes" | "no") {
  premiumStore().update((s) => ({ ...s, asks: (s.asks ?? []).map((a) => (a.id === id && !a.reply ? { ...a, reply } : a)) }));
}

/** Questions the seller has still to answer. */
export const waitingForSeller = (asks: Ask[] | undefined, now: number) => openAsks(asks, now).filter((a) => a.shopId === "own" && !a.reply);
