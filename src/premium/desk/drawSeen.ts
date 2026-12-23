/** The draws whose summary this phone has already been shown. Only the last one matters. */
const KEY = "dd.seller.draw-seen";
let kept: string | null = null;

export function drawSeen(key: string): boolean {
  try { return (localStorage.getItem(KEY) ?? kept) === key; } catch { return kept === key; }
}
export function markDrawSeen(key: string) {
  kept = key;
  try { localStorage.setItem(KEY, key); } catch { /* Storage is blocked: remembered until the page closes. */ }
}
