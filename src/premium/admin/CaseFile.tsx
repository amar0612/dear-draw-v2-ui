import { useEffect, useState } from "react";
import { IconCamera, IconCheck, IconClose } from "../../components/icons";
import { CheckDecide, ShopFacts } from "../check/ShopRequest";
import { SAMPLE_PHOTO } from "../check/samplePhotos";
import { PhotoViewer } from "../components/PhotoViewer";
import { Sheet } from "../components/Sheet";
import { checkName } from "../desk/nameChecks";
import { usePremium } from "../store";
import type { Shop } from "../world";
import { allChecked, answer, askProof, deskName, look, mark, OWN_CHECK, ranTool, remove, REPLY_MS, sendProof, TWO_PEOPLE, useOffice, workOf, type Case, type Dept, type Desk } from "./office";
import { ASK_FOR, CHECKS, sampleProof, type Fact, type Paper, type Proof } from "./proof";
import { useLedgerProof } from "./useLedgerProof";
import "./case.css";

const REASONS: Record<Dept, string[]> = {
  names: ["Another shop has this name", "This is not a proper shop name", "Please call us first"],
  verify: ["The photo is not clear", "Please call us first"],
  ledger: ["Send a photo of the receipt", "The numbers do not match", "Please call us first"],
  money: ["We found only one payment", "Please call us first"],
  results: ["It matches the printed sheet", "Send a photo of the sheet"],
  help: ["We could not check who you are", "Please call us first"]
};
const REMOVE = ["Sent twice", "Fake or abusive", "Sent by mistake"];

function Reason({ ask, reasons, button, onDone, onBack }: { ask: string; reasons: string[]; button: string; onDone: (why: string) => void; onBack: () => void }) {
  const [why, setWhy] = useState("");
  return (
    <form className="adm__why" onSubmit={(e) => { e.preventDefault(); if (why.trim()) onDone(why.trim()); }}>
      <p>{ask}</p>
      <div className="chips">{reasons.map((x) => <button type="button" className="chip" key={x} aria-pressed={why === x} onClick={() => setWhy(x)}>{x}</button>)}</div>
      <label className="field"><span className="field__label">Or write it yourself</span><input className="input" maxLength={80} value={why} onChange={(e) => setWhy(e.target.value)} data-testid="decline-reason" /></label>
      <div className="adm__do"><button type="submit" className="btn choices__sold" disabled={!why.trim()}>{button}</button><button type="button" className="btn" onClick={onBack}>Go back</button></div>
    </form>
  );
}

export function CaseDiff({ c }: { c: Case }) {
  if (!c.lines.length) return null;
  if (c.dept === "names") return <div className="adm__names"><span className="name-board is-old">{c.lines[0]?.from}</span><i aria-hidden="true">↓</i><span className="visually-hidden">wants to be</span><span className="name-board">{c.lines[0]?.to}</span></div>;
  return (
    <>
      <ul className="adm__diff">{c.lines.slice(0, 12).map((l, i) => <li key={`${l.field}${i}`}><b>{l.field}</b><s>{l.from}</s><i aria-hidden="true">→</i><span className="visually-hidden">to</span><strong>{l.to}</strong></li>)}</ul>
      {c.lines.length > 12 ? <p className="adm__meta">And {c.lines.length - 12} more.</p> : null}
      {c.why ? <p className="adm__said">“{c.why}”</p> : null}
    </>
  );
}

function Facts({ facts }: { facts: Fact[] }) {
  return (
    <ul className="case-facts">
      {facts.map((f, i) => <li key={`${f.text}${i}`} data-ok={f.ok}><span>{f.text}</span><strong>{f.value}</strong>{f.ok === undefined ? null : f.ok ? <IconCheck aria-label="Fine" /> : <b aria-label="Look at this">!</b>}</li>)}
    </ul>
  );
}

/** One request with everything needed to answer it: the proof, our records, the checks, then the answer. */
export function CaseFile({ c, who, shops, onClose }: { c: Case; who: Desk; shops: Pick<Shop, "name" | "loc" | "own">[]; onClose: () => void }) {
  const o = useOffice();
  const w = workOf(o, c);
  const { check } = usePremium().seller;
  const book = useLedgerProof(c.dept === "ledger" ? c.id : "");
  const [paper, setPaper] = useState<Paper | null>(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [end, setEnd] = useState<"decline" | "remove" | null>(null);

  // A made-up shop sends what it was asked for by itself.
  const due = c.sample && w.asked && !w.reply ? w.asked.at + REPLY_MS : 0;
  useEffect(() => {
    if (!due) return;
    const t = setTimeout(() => sendProof(c), Math.max(0, due - Date.now()));
    return () => clearTimeout(t);
  }, [due, c]);
  useEffect(() => {
    if (!busy) return;
    const t = setTimeout(() => { ranTool(c); setBusy(false); }, 1200);
    return () => clearTimeout(t);
  }, [busy, c]);

  const own = c.id === OWN_CHECK && check?.details ? check : null;
  const sign = check?.photos.shop_photo;
  const proof: Proof = c.sample ? sampleProof(c)
    : own?.details ? { papers: [], facts: [] }
    : { papers: c.dept === "names" && sign ? [{ id: "sign", title: "The shop's photo from its check", src: sign }] : [], facts: book };
  const shop = own?.details ? { details: own.details, away: own.away ?? null, notes: [], photos: (["owner_photo", "shop_photo"] as const).map((kind) => ({ kind, src: own.photos[kind] ?? null })) }
    : proof.shop ? { ...proof.shop, photos: (["owner_photo", "shop_photo"] as const).map((kind) => ({ kind, src: SAMPLE_PHOTO[kind] })) } : null;
  const papers = [...proof.papers, ...(w.reply ? [{ id: "reply", title: w.reply.what, src: w.reply.src }] : [])];
  const facts = [...(c.dept === "names" ? checkName(c.lines[0]?.to ?? "", c.loc ?? null, shops).map((x) => ({ text: x.text, value: "", ok: x.ok })) : []), ...proof.facts];
  const ready = allChecked(o, c);
  const top = who === "super";
  const second = !top && TWO_PEOPLE.includes(c.dept);
  const isNo = CHECKS[c.dept].some((_, i) => w.marks[i]?.yes === false);
  const done = (act: () => void) => { act(); onClose(); };

  return (
    <Sheet title={c.title} eyebrow={c.shop} onClose={onClose} testId="case-file">
      <div className="case">
        {c.lines.length ? <section className="paper"><h3>What they ask</h3><CaseDiff c={c} /></section> : null}

        <section className="paper">
          <h3>Proof</h3>
          {shop ? <ShopFacts d={shop.details} photos={shop.photos} away={shop.away} notes={shop.notes} onLook={(kind) => look(c, kind)} /> : null}
          {papers.length ? (
            <ul className="case-papers">
              {papers.map((p) => (
                <li key={p.id}><button type="button" onClick={() => { setPaper(p); look(c, p.id); }} data-testid="paper"><span><img src={p.src} alt="" /></span><b>{p.title}</b><small>{w.opened.includes(p.id) ? "Opened" : p.id === "reply" ? "Just sent" : "Tap to read"}</small></button></li>
              ))}
            </ul>
          ) : shop ? null : <p className="case-none">No photo was sent with this. Ask for one below if you need it.</p>}
          {w.asked && !w.reply ? <p className="case-wait" role="status">Asked for: {w.asked.what}. Waiting for the seller.</p>
            : asking ? (
              <div className="adm__why">
                <p>What do you need to see?</p>
                <div className="chips">{ASK_FOR[c.dept].map((x) => <button type="button" className="chip" key={x} onClick={() => { askProof(c, x); setAsking(false); }}>{x}</button>)}</div>
                <button type="button" className="btn" onClick={() => setAsking(false)}>Go back</button>
              </div>
            ) : own ? null : <button type="button" className="btn btn--block" onClick={() => setAsking(true)} data-testid="ask-proof"><IconCamera aria-hidden="true" /> Ask for more proof</button>}
        </section>

        {facts.length ? <section className="paper"><h3>What our records say</h3><Facts facts={facts} /></section> : null}

        {proof.tool ? (
          <section className="paper">
            <h3>Check it now</h3>
            {w.tool ? <Facts facts={proof.tool.done} /> : <button type="button" className="btn btn--block" disabled={busy} onClick={() => setBusy(true)} data-testid="case-tool">{busy ? proof.tool.busy : proof.tool.button}</button>}
            {w.tool ? <p className="case-none">Practice answer, made up.</p> : null}
          </section>
        ) : null}

        <section className="paper">
          <h3>Your checks</h3>
          <ul className="case-checks">
            {CHECKS[c.dept].map((q, i) => {
              const m = w.marks[i];
              return (
                <li key={q}>
                  <span id={`case-q${i}`}>{q}{m && m.by !== who ? <small>Answered by {deskName(m.by)}</small> : null}</span>
                  <div role="group" aria-labelledby={`case-q${i}`}>
                    <button type="button" aria-pressed={m?.yes === true} onClick={() => mark(c, i, true)}>Yes</button>
                    <button type="button" aria-pressed={m?.yes === false} data-no onClick={() => mark(c, i, false)}>No</button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="paper case-end">
          <h3>Your answer</h3>
          {c.checked ? <p className="ofc__checked"><IconCheck aria-hidden="true" /> {deskName(c.checked.by)} checked this and said yes</p> : null}
          {end === "decline" ? <Reason ask="Tell them why:" reasons={REASONS[c.dept]} button="Decline" onDone={(why) => done(() => answer(c, false, why))} onBack={() => setEnd(null)} />
            : end === "remove" ? <Reason ask="Why remove this request?" reasons={REMOVE} button="Remove" onDone={(why) => done(() => remove(c, why))} onBack={() => setEnd(null)} />
              : <>
                {ready ? null : <p className="case-none" role="status">{isNo ? (top ? "One of your checks says no. You can still approve, and the logbook will show it." : "One of your checks says no, so this can't be approved. Decline it, or ask for more.") : top ? "Not everything is checked. You can still approve, and the logbook will show it." : "Answer every check with Yes to approve."}</p>}
                {own ? <CheckDecide locked={!ready && !top} onAnswer={(a, why) => done(() => answer(c, a === "approve", why, a === "ask"))} /> : (
                  <div className="adm__do">
                    <button type="button" className="btn adm__yes" disabled={!ready && !top} onClick={() => done(() => answer(c, true))}><IconCheck aria-hidden="true" /> {second ? "Looks right" : "Approve"}</button>
                    <button type="button" className="btn" onClick={() => setEnd("decline")}><IconClose aria-hidden="true" /> Decline</button>
                  </div>
                )}
                {second ? <p className="adm__meta">Your yes goes to the super admin for the last word.</p> : null}
                {top ? <button type="button" className="ofc__remove" onClick={() => setEnd("remove")}>Remove this request</button> : null}
              </>}
        </section>
      </div>
      {paper ? <PhotoViewer src={paper.src} title={paper.title} onClose={() => setPaper(null)} /> : null}
    </Sheet>
  );
}
