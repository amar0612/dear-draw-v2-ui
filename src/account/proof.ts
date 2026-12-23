/** What an admin looks at before answering, and photos asked of the seller. Backend: docs/specs/admin-proof.md. */
export type ProofItem = "agency_receipt" | "tickets" | "shop_sign" | "trade_licence";
export interface Tally { tickets: number; sold: number; returned: number; kept: number; bill: number; sales: number }
export interface CaseItem {
  about: Record<string, unknown>; was: Tally | null; becomes: Tally | null; numbers: string[]; result: "provisional" | "verified" | null;
  wins: { number: string; tier: "first" | "second" | "third" | "fourth" | "fifth"; asked: boolean; sold: number; returned: number; kept: number }[];
  /** Empty: an unknown customer. `|credit` ends one on credit. */
  buyers: string[]; changed_before: number;
}
export interface CaseName { same_name: number; nearby: { name: string; metres: number }[]; phone_in_name: boolean; sounds_official: boolean; changed_before: number; shop_checked: boolean; checked_name: string | null; owner_name: string | null }
export interface AdminCase {
  id: string; what: "ledger" | "shop_name"; sha256: string; own: boolean; checks: string[]; can_skip: boolean; with_us_since: string; other_requests: number; declined_before: number;
  items: CaseItem[]; name: CaseName | null; proof: { id: string; item: ProofItem; asked_at: string; sent_at: string | null; opened: boolean }[];
}
export interface ProofWanted { id: string; item: ProofItem; client_id: string; what: "ledger" | "shop_name"; asked_at: string }

export interface ProofDesk {
  open(request: string): Promise<AdminCase>;
  ask(request: string, item: ProofItem): Promise<void>;
  /** Each look is recorded. */
  picture(proof: string): Promise<string>;
  wanted(): Promise<ProofWanted[]>;
  send(proof: string, picture: string): Promise<void>;
}
export const ITEM: Record<ProofItem, string> = {
  agency_receipt: "Photo of the agency receipt", tickets: "Photo of the tickets", shop_sign: "Photo of your shop's sign", trade_licence: "Photo of your trade licence"
};
export const ITEMS: Record<AdminCase["what"], ProofItem[]> = { ledger: ["agency_receipt", "tickets"], shop_name: ["shop_sign", "trade_licence"] };
