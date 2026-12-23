import type { PracticeCheck } from "../premium/check/practice";
import { toLngLat, type Pt } from "../premium/geo";

/** A shop an admin has checked where it stands, so customers can see it. */
export function checkedAt(loc: Pt): PracticeCheck {
  const [lng, lat] = toLngLat(loc);
  return { stage: "checked", at: 1, photos: {}, details: { name: "Test Shop", owner_name: "Test Owner", address: "Road", locality: "Town", district: "Cooch Behar", state: "WB", pincode: "736101", lat, lng } };
}
