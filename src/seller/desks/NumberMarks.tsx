import { useState } from "react";
import { IconTrophy } from "../../components/icons";
import { formatRupees } from "../../ledger/domain";
import { plural } from "../book";
import { numbersIn, pad5, soldOf, type BundleOutcome } from "../domain";
import { MARK, useGuard, type Mark, type Show } from "./view";
import "../../premium/desk/today.css";


/** `tickets` of a number go to one state; the rest stay as they were, as far as they fit. */
function move(had: { kept: number; returned: number }, per: number, to: Mark, tickets: number) {
  const rest = per - tickets;
  if (to === "returned") return { returned: tickets, kept: Math.min(had.kept, rest) };
  if (to === "kept") return { kept: tickets, returned: Math.min(had.returned, rest) };
  const returned = Math.min(had.returned, rest);
  return { returned, kept: rest - returned };
}

/** Every number of a bundle and what became of it. Pick some, then say what is right. */
export function NumberMarks({ r, show = "all", readOnly, onBuyer, buyerOf }: { r: BundleOutcome; show?: Show; readOnly?: boolean; onBuyer?: (nums: number[]) => void; /** The customer of a number already sold. */ buyerOf?: (n: number) => { who?: string; credit: boolean } | undefined }) {
  const b = r.bundle;
  const guard = useGuard();
  const [picked, setPicked] = useState<number[]>([]);
  const [some, setSome] = useState<number | null>(null);
  const [typed, setTyped] = useState<string | null>(null);
  const won = new Set(r.wins.map((w) => w.number));
  const parts = (n: number) => { const num = pad5(n); return { num, sold: soldOf(b, num), returned: b.returned?.[num] ?? 0, kept: b.unsold[num] ?? 0 }; };
  const nums = numbersIn(b).filter((n) => { const p = parts(n); return show === "all" || (show === "won" ? won.has(p.num) : p[show] > 0); });
  const mine = picked.filter((n) => nums.includes(n));
  const count = mine.length === 1 && some !== null ? some : b.perNumber;
  const buyers = mine.map((n) => buyerOf?.(n));
  const names = [...new Set(buyers.map((x) => x?.who ?? ""))];
  // Someone who owes money keeps their name here; the customer form changes both together.
  const canName = !!onBuyer && !buyers.some((x) => x?.credit);
  const who = typed ?? (names.length === 1 ? names[0] ?? "" : "");
  const reset = () => { setPicked([]); setSome(null); setTyped(null); };
  const mark = (to: Mark) => guard({ kind: "counts", bundle: b.id, set: mine.map((n) => { const p = parts(n); return { num: p.num, ...move(p, b.perNumber, to, count) }; }), ...(to === "sold" && canName && who.trim() ? { who } : {}) }, () => { reset(); if (to === "sold" && !(canName && who.trim())) onBuyer?.(mine); });
  const toggle = (n: number) => { setSome(null); if (mine.length === 1 && mine[0] === n) setTyped(null); setPicked(mine.includes(n) ? mine.filter((x) => x !== n) : [...mine, n]); };
  const soldPicked = mine.filter((n) => parts(n).sold > 0);
  if (!nums.length) return null;
  return (
    <div className="marks">
      <ul className="marks__grid" aria-label="Numbers">
        {nums.map((n) => {
          const p = parts(n);
          const state = [p.sold, p.returned, p.kept].filter(Boolean).length > 1 ? "mixed" : p.sold ? "sold" : p.returned ? "returned" : "kept";
          const text = state === "mixed" ? ([["sold", p.sold], ["returned", p.returned], ["not returned", p.kept]] as const).filter(([, k]) => k).map(([w, k]) => `${k} ${w}`).join(", ") : MARK[state].toLowerCase();
          const body = <><b>{p.num}</b><small>{state === "mixed" ? "Mixed" : state === "sold" ? "Sold" : state === "returned" ? "Returned" : "Kept"}</small>{won.has(p.num) ? <IconTrophy aria-hidden="true" /> : null}</>;
          const label = `${p.num}, ${text}${won.has(p.num) ? ", won" : ""}`;
          return <li key={n}>{readOnly ? <span data-state={state} role="img" aria-label={label}>{body}</span> : <button type="button" data-state={state} aria-pressed={mine.includes(n)} aria-label={label} onClick={(e) => { toggle(n); const at = e.currentTarget; if (!mine.length) requestAnimationFrame(() => at.scrollIntoView?.({ block: "nearest" })); }}>{body}</button>}</li>;
        })}
      </ul>
      {readOnly ? <p className="marks__key">{plural(r.sold)} sold, {r.returned.toLocaleString("en-IN")} returned{r.returned ? ` (${formatRupees(r.refund)} back)` : ""}, {r.unsold.toLocaleString("en-IN")} kept.</p> : mine.length ? (
        <div className="marks__do" data-testid="marks-do">
          <p><strong>{mine.length === 1 ? pad5(mine[0] ?? 0) : `${mine.length} numbers`}</strong>{onBuyer && soldPicked.length ? <button type="button" className="sl-link" onClick={() => onBuyer(soldPicked)}>{canName ? "Price or credit" : "Customer and price"}</button> : null}<button type="button" className="sl-link" onClick={reset}>Clear</button></p>
          {mine.length === 1 && b.perNumber > 1 ? (
            <div className="marks__some"><span>Tickets</span>
              <button type="button" className="btn" aria-label="One ticket fewer" disabled={count <= 1} onClick={() => setSome(count - 1)}>−</button><b aria-live="polite">{count} of {b.perNumber}</b>
              <button type="button" className="btn" aria-label="One ticket more" disabled={count >= b.perNumber} onClick={() => setSome(count + 1)}>+</button>
            </div>
          ) : null}
          {canName ? <label className="marks__who"><span>Customer</span><input className="input" maxLength={40} autoComplete="off" value={who} placeholder="Name, if you like" onChange={(e) => setTyped(e.target.value)} data-testid="marks-who" /></label> : onBuyer ? <p className="marks__owed">{names.filter(Boolean).join(", ")}, on credit. Tap Customer and price to change the name.</p> : null}
          <div className="marks__to">
            {(["returned", "kept", "sold"] as const).map((x) => <button key={x} type="button" className="btn" data-state={x} onClick={() => mark(x)}>{MARK[x]}</button>)}
          </div>
        </div>
      ) : <p className="marks__key">Tap the numbers that are wrong, then choose what is right. Choose returned only if the agency took the ticket back before the draw.<button type="button" className="sl-link" onClick={() => setPicked(nums)}>Pick all {nums.length}</button></p>}
    </div>
  );
}
