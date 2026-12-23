import type { ShopDetails } from "../../account/shopCheck";
import { SAMPLE_PHOTO } from "../check/samplePhotos";
import type { Case, Dept } from "./office";

/** What an admin looks at before answering: papers, what our own records say, and one check that can be made on the spot. */
export interface Paper { id: string; title: string; src: string }
export interface Fact { text: string; value: string; /** False: worth a second look. */ ok?: boolean }
export interface Tool { button: string; busy: string; done: Fact[] }
export interface Proof { papers: Paper[]; facts: Fact[]; tool?: Tool; shop?: { details: ShopDetails; away: number; notes: string[] } }

/** Questions the admin answers from the proof. An admin's yes needs a yes to each. */
export const CHECKS: Record<Dept, string[]> = {
  names: ["Does the sign or a paper show the new name?", "Is the name different from every shop nearby?", "Is it a fair name, not official-sounding?"],
  verify: ["Does the photo show a real lottery shop?", "Is the owner's face clear?", "Does the address match the place on the map?"],
  ledger: ["Does a paper or our record prove the change?", "Are you sure it doesn't hide a winning ticket?", "Is the new money total right?"],
  money: ["Are both payments from the same shop, for the same thing?", "Does the payment company show both?", "Does the refund go back to the same account?"],
  results: ["Is the official sheet for this draw and date?", "Can you read the number clearly on it?", "Does a second source agree?"],
  help: ["Did the right code come back from their own number?", "Does what they told us match our record?", "Is there no report of a stolen phone?"]
};
/** What can be asked for. The seller sends a photo of it. */
export const ASK_FOR: Record<Dept, string[]> = {
  names: ["Photo of your shop's sign", "Photo of your trade licence"],
  verify: ["Photo of your trade licence", "A clearer photo of the shop"],
  ledger: ["Photo of the agency receipt", "Photo of the tickets"],
  money: ["Photo of the bank message", "Photo of the bank statement"],
  results: ["Photo of the printed sheet"],
  help: ["Photo of the phone's sign-in message"]
};

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const svg = (h: number, body: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 ${h}" font-family="sans-serif">${body}<rect y="${h - 26}" width="320" height="26" fill="#3a1d10"/><text x="160" y="${h - 8}" font-weight="700" font-size="14" fill="#ffe3a1" text-anchor="middle">SAMPLE, not a real paper</text></svg>`)}`;
const paper = (head: string, sub: string, rows: [string, string][]) => svg(150 + rows.length * 34, `<rect width="320" height="600" fill="#f7f0dc"/><path d="M10 10h300v${104 + rows.length * 34}H10z" fill="none" stroke="#7d6233" stroke-width="2"/><text x="160" y="42" font-weight="700" font-size="19" fill="#2b1804" text-anchor="middle">${esc(head)}</text><text x="160" y="64" font-size="13" fill="#55401c" text-anchor="middle">${esc(sub)}</text>${rows.map(([a, b], i) => `<text x="24" y="${100 + i * 34}" font-size="12" fill="#6b5228">${esc(a)}</text><text x="296" y="${100 + i * 34}" font-size="15" font-weight="700" fill="#2b1804" text-anchor="end">${esc(b)}</text><path d="M24 ${110 + i * 34}h272" stroke="#d9c795"/>`).join("")}`);
const sign = (name: string) => svg(220, `<rect width="320" height="220" fill="#cfe6f5"/><path d="M0 176h320v44H0z" fill="#b99b74"/><path d="M24 40h272v140H24z" fill="#f1e0b8"/><path d="M16 26h288v54H16z" fill="#6d1826" stroke="#e9a23c" stroke-width="3"/><text x="160" y="60" font-weight="700" font-size="${name.length > 16 ? 19 : 26}" fill="#ffe3a1" text-anchor="middle">${esc(name)}</text><path d="M48 94h224v52H48z" fill="#3a2114"/><path d="M60 100h34v40H60zM104 100h34v40h-34zM148 100h34v40h-34zM192 100h34v40h-34z" fill="#ffd98a"/>`);
const message = (from: string, text: string[]) => svg(130 + text.length * 22, `<rect width="320" height="400" fill="#e8edf5"/><text x="20" y="30" font-weight="700" font-size="15" fill="#23274f">${esc(from)}</text><rect x="14" y="42" width="292" height="${30 + text.length * 22}" rx="14" fill="#fff"/>${text.map((t, i) => `<text x="28" y="${68 + i * 22}" font-size="14" fill="#1a1d38">${esc(t)}</text>`).join("")}`);
const sheet = svg(300, `<rect width="320" height="300" fill="#fbfaf4"/><text x="160" y="28" font-weight="700" font-size="17" text-anchor="middle">DEAR 6 PM, OFFICIAL RESULT</text><text x="160" y="46" font-size="12" text-anchor="middle">Draw date: same as this request</text><rect x="16" y="58" width="288" height="24" fill="#23274f"/><text x="160" y="75" font-weight="700" font-size="13" fill="#fff" text-anchor="middle">4th prize</text>${[["0418", "0927", "1243", "1906"], ["2275", "2831", "3460", "4097"], ["5512", "6084", "7139", "8866"]].map((r, y) => r.map((t, x) => `<text x="${52 + x * 72}" y="${112 + y * 34}" font-family="monospace" font-weight="700" font-size="19" text-anchor="middle">${t}</text>`).join("")).join("")}<path d="M165 90h62v31h-62z" fill="none" stroke="#c3291d" stroke-width="2.5"/><text x="160" y="222" font-size="12" text-anchor="middle">Signed by the director</text><path d="M120 240q20-18 34 0t40-4" fill="none" stroke="#23274f" stroke-width="2"/>`);

const at = (c: Case, back: number) => new Date(c.at - back * 60_000).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

/** The made-up requests' proof. Two of them have something wrong on purpose, to practise on. */
export function sampleProof(c: Case): Proof {
  const to = c.lines[0]?.to ?? "";
  switch (c.id) {
    case "s1": return {
      papers: [{ id: "sign", title: "The shop's sign now", src: sign(to.toUpperCase()) }, { id: "licence", title: "Trade licence", src: paper("TRADE LICENCE", "Municipality, sample", [["Trade name", to], ["Owner", "Joy Barman"], ["Valid until", "31 March 2027"]]) }],
      facts: [{ text: "Owner on our record", value: "Joy Barman", ok: true }, { text: "On Dear Draw", value: "For 7 months" }, { text: "Names changed before", value: "Never", ok: true }, { text: "Complaints", value: "None", ok: true }]
    };
    case "s2": return {
      papers: [{ id: "sign", title: "The shop's sign now", src: sign(c.lines[0]?.from.toUpperCase() ?? "") }],
      facts: [{ text: "The sign says", value: c.lines[0]?.from ?? "", ok: false }, { text: "Trade licence", value: "Not sent", ok: false }, { text: "Names changed before", value: "2 times", ok: false }]
    };
    case "s3": return {
      papers: [{ id: "licence", title: "Trade licence", src: paper("TRADE LICENCE", "Municipality, sample", [["Trade name", "Maa Tara Tickets"], ["Owner", "Tara Roy"], ["Address", "Station Road"], ["Valid until", "31 March 2027"]]) }, { id: "agency", title: "Agency letter", src: paper("AGENCY LETTER", "Sample Agency", [["Seller", "Tara Roy"], ["Buying since", "2024"]]) }],
      facts: [{ text: "Owner's phone", value: "Checked by code", ok: true }, { text: "Asked before", value: "Never" }],
      shop: { details: { name: "Maa Tara Tickets", owner_name: "Tara Roy", address: "Station Road", locality: "Dinhata", district: "Cooch Behar", state: "WB", pincode: "736135", lat: 26.128, lng: 89.466 }, away: 40, notes: [] }
    };
    case "s4": return {
      papers: [{ id: "bank", title: "Bank messages", src: message("Messages from the bank", ["Rs 149.00 paid to Dear Draw.", `Ref SAMPLE-4471, ${at(c, 62)}`, "", "Rs 149.00 paid to Dear Draw.", `Ref SAMPLE-4478, ${at(c, 60)}`]) }],
      facts: [{ text: "1st payment", value: `₹149, ${at(c, 62)}`, ok: true }, { text: "2nd payment", value: `₹149, ${at(c, 60)}`, ok: true }, { text: "Bought", value: "Diwali theme, once", ok: true }, { text: "Refunds asked before", value: "None", ok: true }],
      tool: { button: "Ask the payment company", busy: "Asking the payment company…", done: [{ text: "SAMPLE-4471", value: "Received, ₹149", ok: true }, { text: "SAMPLE-4478", value: "Received, ₹149", ok: true }, { text: "Refund goes to", value: "The same account, ending 21", ok: true }] }
    };
    case "s5": return {
      papers: [{ id: "sheet", title: "Official sheet, 4th prize", src: sheet }],
      facts: [{ text: "Our app shows", value: "1234", ok: false }, { text: "The official sheet shows", value: "1243", ok: true }, { text: "Two digits swapped", value: "Typing mistake likely" }, { text: "Saved tickets this changes", value: "3 tickets" }],
      tool: { button: "Compare the other source", busy: "Reading the other source…", done: [{ text: "The second source shows", value: "1243", ok: true }, { text: "1234 anywhere in this draw", value: "Not found", ok: true }] }
    };
    default: return {
      papers: [{ id: "message", title: "What their new phone shows", src: message("Dear Draw", ["This account is blocked.", "Too many wrong codes.", "", "Ask for help from the menu."]) }],
      facts: [{ text: "Customer", value: "R••• D••, 98•••••210" }, { text: "Why it was blocked", value: `5 wrong codes, ${at(c, 40)}`, ok: false }, { text: "Usual town", value: "Dinhata", ok: true }, { text: "New phone's town", value: "Dinhata", ok: true }, { text: "Stolen phone reported", value: "No", ok: true }],
      tool: { button: "Send a code to their own number", busy: "Waiting for the code…", done: [{ text: "Code sent to 98•••••210", value: "The right code came back", ok: true }] }
    };
  }
}
/** What a made-up shop sends when it is asked for more. */
export const sampleReply = (what: string) => (/sign|shop/i.test(what) ? SAMPLE_PHOTO.shop_photo : paper(what.replace(/^(Photo of (your |the )?)/, "").toUpperCase(), "Sent when you asked", [["Matches the request", "Yes, sample"]]));
