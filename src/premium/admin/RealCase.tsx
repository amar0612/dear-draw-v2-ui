import { useCallback, useEffect, useState } from "react";
import { about, describe } from "../../account/describe";
import { account, AccountError, say, type AdminRequest, type Diff } from "../../account/client";
import { ITEM, ITEMS, type AdminCase, type CaseItem, type CaseName, type ProofItem } from "../../account/proof";
import { IconCamera, IconCheck, IconClose } from "../../components/icons";
import { formatRupees, PRIZES } from "../../ledger/domain";
import { PhotoViewer } from "../components/PhotoViewer";
import { Sheet } from "../components/Sheet";
import { Checks, Facts, Reason } from "./caseParts";
import { CHECKS, type Fact } from "./proof";

const REASONS = { shop_name: ["Another shop has this name", "This is not a proper shop name", "Please call us first"], ledger: ["Send a photo of the receipt", "The numbers do not match", "Please call us first"] };
const times = (n: number) => (n ? `${n} ${n === 1 ? "time" : "times"}` : "Never");
const move = (a: number | undefined, b: number | undefined, f: (n: number) => string): Pick<Fact, "value" | "ok"> => {
  const [x, y] = [a === undefined ? "Nothing" : f(a), b === undefined ? "Nothing" : f(b)];
  return x === y ? { value: `${x}, stays the same`, ok: true } : { value: `${x} → ${y}`, ok: false };
};

function itemFacts(i: CaseItem): Fact[] {
  const out: Fact[] = [];
  const t = (x: CaseItem["was"]) => (x ? `${x.sold}, ${x.returned}, ${x.kept}` : "Not in the ledger");
  out.push({ text: "Sold, returned, kept", value: t(i.was) === t(i.becomes) ? t(i.was) : `${t(i.was)} → ${t(i.becomes)}` });
  if (i.numbers.length) out.push({ text: "Numbers that change", value: i.numbers.slice(0, 12).join(", ") + (i.numbers.length > 12 ? ` and ${i.numbers.length - 12} more` : "") });
  const wins = i.numbers.length ? i.wins.filter((w) => w.asked) : i.wins;
  if (!i.result) out.push({ text: "Winning tickets", value: "This draw has no result yet", ok: false });
  else if (!wins.length) out.push({ text: "Winning tickets", value: i.numbers.length ? "None of these numbers won" : "None in these tickets", ok: true });
  else {
    for (const w of wins.slice(0, 5)) { const p = PRIZES.find((x) => x.id === w.tier); out.push({ text: `${w.number} is a winning number`, value: p ? `${p.label}, ${formatRupees(p.amount)} a ticket` : w.tier, ok: false }); }
    if (wins.length > 5) out.push({ text: "More winning numbers", value: String(wins.length - 5), ok: false });
  }
  if (i.result === "provisional") out.push({ text: "This result is", value: "Provisional, not yet matched with the official sheet" });
  out.push({ text: "Agency bill", ...move(i.was?.bill, i.becomes?.bill, formatRupees) }, { text: "Sales", ...move(i.was?.sales, i.becomes?.sales, formatRupees) });
  for (const b of i.buyers.slice(0, 3)) { const credit = b.endsWith("|credit"); out.push({ text: "Sold to, in the book now", value: `${(credit ? b.slice(0, -7) : b) || "Unknown customer"}${credit ? ", on credit" : ""}` }); }
  out.push({ text: "Changed before", value: times(i.changed_before), ok: i.changed_before < 3 });
  return out;
}
function nameFacts(n: CaseName): Fact[] {
  return [
    { text: "Other shops with this name", value: n.same_name ? String(n.same_name) : "None", ok: !n.same_name },
    ...n.nearby.map((x) => ({ text: `“${x.name}” on the map`, value: x.metres < 1000 ? `${x.metres} m away` : `${(x.metres / 1000).toFixed(1)} km away`, ok: false })),
    { text: "Phone number in the name", value: n.phone_in_name ? "Yes" : "No", ok: !n.phone_in_name },
    { text: "Sounds like an official office", value: n.sounds_official ? "Yes" : "No", ok: !n.sounds_official },
    { text: "Name changed before", value: times(n.changed_before), ok: n.changed_before < 2 },
    { text: "Shop check", value: n.shop_checked ? `Passed as “${n.checked_name ?? ""}”, owner ${n.owner_name ?? ""}` : "Not passed yet", ok: n.shop_checked }
  ];
}

export function RealDiff({ changes }: { changes: Diff[] }) {
  return changes.map((d) => {
    const lines = describe(d);
    return <div key={`${d.kind}|${d.id}`}><h3>{about(d)}</h3><ul className="adm__diff">{lines.length ? lines.map((l) => <li key={l.field}><b>{l.field}</b><s>{l.from}</s><i aria-hidden="true">→</i><span className="visually-hidden">to</span><strong>{l.to}</strong></li>) : <li><b>Only times and marks change</b></li>}</ul></div>;
  });
}

/** One request on the real service: the server's own facts, photos it asked for, the checks, then the answer. The server refuses a yes that skips them. */
export function RealCase({ r, busy, onAnswer, onSignIn, onClose }: { r: AdminRequest; busy: boolean; onAnswer: (ok: boolean, reason: string | undefined, checks: Record<string, boolean>) => void; onSignIn: () => void; onClose: () => void }) {
  const [c, setC] = useState<AdminCase | null>(null);
  const [marks, setMarks] = useState<Record<string, boolean>>({});
  const [photo, setPhoto] = useState<{ title: string; src: string } | null>(null);
  const [asking, setAsking] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const failed = useCallback((e: unknown) => { if (e instanceof AccountError && e.code === "step_up_required") onSignIn(); else setNote(say(e)); }, [onSignIn]);
  const load = useCallback(() => account()?.proof.open(r.id).then(setC, failed), [r.id, failed]);
  useEffect(() => { void load(); }, [load]);
  const run = async (go: () => Promise<unknown> | undefined) => { setNote(null); try { await go(); } catch (e) { failed(e); } await load(); };
  const look = (id: string, item: ProofItem) => run(async () => { const src = await account()?.proof.picture(id); if (src) setPhoto({ title: ITEM[item], src }); });

  const questions = CHECKS[r.what === "shop_name" ? "names" : "ledger"];
  const sent = c?.proof.filter((p) => p.sent_at) ?? [], waiting = c?.proof.filter((p) => !p.sent_at) ?? [];
  const ready = !!c && c.checks.every((k) => marks[k]) && sent.every((p) => p.opened);
  const isNo = Object.values(marks).includes(false);
  const facts = c ? [...(c.name ? nameFacts(c.name) : []),
    { text: "With Dear Draw since", value: new Date(c.with_us_since).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }) },
    { text: "Other requests in 30 days", value: String(c.other_requests), ok: c.other_requests < 5 }, { text: "Requests declined before", value: times(c.declined_before), ok: c.declined_before < 2 }] : [];

  return (
    <Sheet title={r.what === "shop_name" ? "New shop name" : "Change a locked day"} eyebrow={r.shop || "Shop with no name yet"} onClose={onClose} testId="real-case">
      <div className="case" aria-busy={busy || !c}>
        <section className="paper"><RealDiff changes={r.changes} /><p className="adm__said">{r.why ? `“${r.why}”` : "The seller gave no reason."}</p></section>
        {note ? <p className="case-wait" role="alert">{note}</p> : null}
        {!c ? (note ? <button type="button" className="btn btn--block" onClick={() => { setNote(null); void load(); }}>Try again</button> : <p className="adm__none">Loading…</p>) : <>
          {c.items.map((i, n) => <section className="paper" key={n}><h3>{c.items.length > 1 ? about({ kind: "bundle", id: String(n), was: null, became: null, about: i.about }) : "These tickets, by our records"}</h3><Facts facts={itemFacts(i)} /></section>)}
          <section className="paper"><h3>{c.name ? "This name and shop" : "This shop"}</h3><Facts facts={facts} /></section>
          <section className="paper">
            <h3>Photos</h3>
            {sent.length ? <ul className="case-sent">{sent.map((p) => <li key={p.id}><span>{ITEM[p.item]}</span><button type="button" className="btn" onClick={() => void look(p.id, p.item)}>{p.opened ? "Open again" : "Open"}</button></li>)}</ul> : waiting.length ? null : <p className="case-none">None yet. Ask for one if you need it.</p>}
            {waiting.map((p) => <p className="case-wait" key={p.id}>Asked for: {ITEM[p.item]}. Waiting for the seller.</p>)}
            {asking ? (
              <div className="adm__why"><p>What do you need to see?</p>
                <div className="chips">{ITEMS[c.what].map((x) => <button type="button" className="chip" key={x} onClick={() => { setAsking(false); void run(() => account()?.proof.ask(r.id, x)); }}>{ITEM[x]}</button>)}</div>
                <button type="button" className="btn" onClick={() => setAsking(false)}>Go back</button></div>
            ) : <button type="button" className="btn btn--block" onClick={() => setAsking(true)} data-testid="ask-proof"><IconCamera aria-hidden="true" /> Ask for a photo</button>}
            {waiting.length ? <button type="button" className="btn btn--block" onClick={() => void run(() => undefined)}>See if it has come</button> : null}
          </section>
          <section className="paper"><h3>Your checks</h3>
            <Checks list={c.checks.map((k, i) => ({ q: questions[i] ?? k, yes: marks[k] }))} onMark={(i, yes) => { const k = c.checks[i]; if (k) setMarks({ ...marks, [k]: yes }); }} /></section>
          <section className="paper case-end"><h3>Your answer</h3>
            {declining ? <Reason ask="Tell the seller why:" reasons={REASONS[r.what]} button="Decline" onDone={(why) => onAnswer(false, why, marks)} onBack={() => setDeclining(false)} /> : <>
              {ready ? null : <p className="case-none" role="status">{c.can_skip ? "Not everything is checked. You can still approve, and the logbook will show it." : isNo ? "One of your checks says no, so this can't be approved. Decline it, or ask for a photo." : "Answer every check with Yes and open every photo to approve."}</p>}
              <div className="adm__do">
                <button type="button" className="btn adm__yes" disabled={busy || (!ready && !c.can_skip)} onClick={() => onAnswer(true, undefined, marks)}><IconCheck aria-hidden="true" /> Approve</button>
                <button type="button" className="btn" disabled={busy} onClick={() => setDeclining(true)}><IconClose aria-hidden="true" /> Decline</button>
              </div></>}
          </section></>}
      </div>
      {photo ? <PhotoViewer {...photo} onClose={() => setPhoto(null)} /> : null}
    </Sheet>
  );
}
