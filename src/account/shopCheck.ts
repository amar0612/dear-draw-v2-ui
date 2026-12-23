/** The shop check: a seller sends their shop's place and two photos, an admin answers. Backend: docs/specs/shops-online.md §12. */
export type PhotoKind = "owner_photo" | "shop_photo";
export type CheckStage = "none" | "draft" | "waiting" | "asked" | "declined" | "checked" | "suspended";
export interface ShopDetails { name: string; owner_name: string; address: string; locality: string; district: string; state: string; pincode: string; lat: number; lng: number }
export interface ShopCheck { stage: CheckStage; reason: string | null; owner_photo: boolean; shop_photo: boolean; sent_at: string | null; details: ShopDetails | null }
export type CheckAnswer = "approve" | "ask" | "decline";
export interface ShopRequest extends ShopDetails { id: string; sent_at: string; own: boolean; sha256: string; notes: string[]; photos: { id: string; kind: PhotoKind; metres_away: number | null }[] }
export interface ShopRequests { waiting: ShopRequest[]; answered: { id: string; name: string; status: "approved" | "declined"; reason: string | null; decided_at: string }[]; waiting_total: number }

export interface ShopDesk {
  mine(): Promise<ShopCheck>;
  save(d: ShopDetails): Promise<ShopCheck>;
  /** A picture just taken, as a data: address. `at` is used only for the distance to the shop. */
  photo(kind: PhotoKind, picture: string, at: { lat: number; lng: number } | null): Promise<ShopCheck>;
  send(): Promise<ShopCheck>;
  takeBack(): Promise<ShopCheck>;
  requests(): Promise<ShopRequests>;
  picture(id: string): Promise<string>;
  decide(r: ShopRequest, answer: CheckAnswer, reason?: string): Promise<void>;
}

/** What an admin picks and the seller reads. */
export const WHY: Record<string, { admin: string; seller: string }> = {
  photo_unclear: { admin: "A photo is not clear", seller: "A photo is not clear. Take it again in good light." },
  photo_not_shop: { admin: "The photo doesn't show the shop", seller: "The shop photo doesn't show your shop. Stand outside and take the whole front." },
  owner_not_seen: { admin: "The owner's face can't be seen", seller: "Your face can't be seen clearly. Take your photo again." },
  place_wrong: { admin: "The place on the map is wrong", seller: "The place on the map doesn't match your shop. Move the pin." },
  details_wrong: { admin: "The address or name is wrong", seller: "Your name or address doesn't look right. Check it." },
  duplicate_shop: { admin: "This shop is already listed", seller: "This shop is already on the map under another account." },
  not_genuine: { admin: "This isn't a real shop", seller: "We could not confirm that this is a real shop." }
};
/** Reasons that the seller can put right, and reasons that end it. */
export const FIX = ["photo_unclear", "photo_not_shop", "owner_not_seen", "place_wrong", "details_wrong"];
export const NO = ["not_genuine", "duplicate_shop", "photo_not_shop"];
export const NOTES: Record<string, string> = {
  name_taken: "Another checked shop has this name", place_taken: "Another checked shop is at this place",
  photo_used: "The same photo was sent for another shop", declined_before: "This shop was declined before"
};
