import { useState } from "react";
import { Link } from "react-router";
import { useApiRuntime } from "../../api/context";
import { IconCheck, IconClose } from "../../components/icons";
import { useNow } from "../../hooks/useNow";
import { DemoNotice } from "../components/DemoNotice";
import { PlaceName } from "../components/PlacePicker";
import { checkName, type NameCheck } from "../desk/nameChecks";
import { answerNameRequest } from "../desk/shopName";
import { istDate } from "../draws";
import type { Pt } from "../geo";
import { usePremium } from "../store";
import { answerChange } from "../../seller/edits";
import { useShopLedger, type ChangeRequest } from "../../seller/store";
import { buildWorld, TOWNS } from "../world";
import "../desk/desk.css";
import "../desk/paper.css";
import "./admin.css";

const REASONS = ["Another shop has this name", "This is not a proper shop name", "Please call us first"];
const CHANGE_REASONS = ["Send a photo of the receipt", "The numbers do not match", "Please call us first"];
interface Ask { id: string; from: string; to: string; loc: Pt | null; at: number; sample?: boolean }
interface Answer { id: string; from: string; to: string; at: number; ok: boolean; reason?: string; sample?: boolean }

const ago = (ms: number) => { const m = Math.max(0, Math.floor(ms / 60_000)); return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : `${Math.floor(m / 1440)} d ago`; };

/** The admin's desk with its rubber stamps. Decorative. */
function DeskArt() {
  return (
    <svg viewBox="0 0 360 120" aria-hidden="true" preserveAspectRatio="xMidYMax slice">
      <path d="M0 92h360v28H0z" fill="#5a301b" /><path d="M0 89h360v5H0z" fill="#d9ab4e" />
      <g transform="translate(58 92)"><path d="M-30-8h60v8h-60z" fill="#f1e0b8" /><path d="M-26-16h56v8h-56z" fill="#b3261c" /><path d="M-30-24h52v8h-52z" fill="#1f6f6a" /></g>
      <g transform="translate(180 92)"><path d="M-62-60h124v50h-124z" fill="#fff6df" transform="rotate(-2)" /><path d="M-46-46h70M-46-34h92M-46-22h54" stroke="#c9ae78" strokeWidth="5" strokeLinecap="round" /></g>
      <g className="adm__stamp"><g transform="translate(222 82)"><path d="M-8-58a8 8 0 0 1 16 0c0 12-3 14-2 28h-12c1-14-2-16-2-28z" fill="#8d2335" /><path d="M-22-30h44v12h-44z" fill="#5b1220" /><path d="M-19-18h38v5h-38z" fill="#17855a" /></g></g>
      <g transform="translate(306 92)"><path d="M-3-52h6v44h-6z" fill="#d9ab4e" /><path d="M-26-46a26 18 0 0 1 52 0z" fill="#17855a" /><path d="M-18-8h36v8h-36z" fill="#d9ab4e" /></g>
    </svg>
  );
}

function RequestCard({ r, checks, now, onAnswer }: { r: Ask; checks: NameCheck[]; now: number; onAnswer: (ok: boolean, reason?: string) => void }) {
  return (
    <li className="paper adm__card" data-testid="name-request">
      <p className="adm__meta">{r.sample ? <em>Sample</em> : null}{r.loc ? <PlaceName at={r.loc} /> : "Not on the map yet"} · asked {ago(now - r.at)}</p>
      <div className="adm__names"><span className="name-board is-old">{r.from}</span><i aria-hidden="true">↓</i><span className="visually-hidden">wants to be</span><span className="name-board">{r.to}</span></div>
      <ul className="adm__checks">{checks.map((c) => <li key={c.text} data-ok={c.ok || undefined}>{c.ok ? <IconCheck aria-label="Fine" /> : <b aria-label="Look at this">!</b>}{c.text}</li>)}</ul>
      <Decide reasons={REASONS} onAnswer={onAnswer} />
    </li>
  );
}

/** A yes, or a no with the reason the seller will read. */
function Decide({ reasons, onAnswer }: { reasons: string[]; onAnswer: (ok: boolean, reason?: string) => void }) {
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState("");
  return (
    <>
      {declining ? (
        <form className="adm__why" onSubmit={(e) => { e.preventDefault(); onAnswer(false, reason.trim() || undefined); }}>
          <p>Tell the seller why:</p>
          <div className="chips">{reasons.map((x) => <button type="button" className="chip" key={x} aria-pressed={reason === x} onClick={() => setReason(x)}>{x}</button>)}</div>
          <label className="field"><span className="field__label">Or write it yourself</span><input className="input" maxLength={80} value={reason} onChange={(e) => setReason(e.target.value)} data-testid="decline-reason" /></label>
          <div className="adm__do"><button type="submit" className="btn choices__sold">Decline</button><button type="button" className="btn" onClick={() => setDeclining(false)}>Go back</button></div>
        </form>
      ) : (
        <div className="adm__do">
          <button type="button" className="btn adm__yes" onClick={() => onAnswer(true)}><IconCheck aria-hidden="true" /> Approve</button>
          <button type="button" className="btn" onClick={() => setDeclining(true)}><IconClose aria-hidden="true" /> Decline</button>
        </div>
      )}
    </>
  );
}

/** A change to a day already locked in a shop's ledger, as it is now and as the seller says it should be. */
function ChangeCard({ r, shop, now }: { r: ChangeRequest; shop: string; now: number }) {
  const label = r.edits[0]?.label ?? "";
  return (
    <li className="paper adm__card" data-testid="ledger-request">
      <p className="adm__meta">{shop} · asked {ago(now - Date.parse(r.at))}</p>
      <h3>{r.edits.every((e) => e.label === label) ? label : `${r.edits.length} changes`}</h3>
      <ul className="adm__diff">{r.edits.slice(0, 12).map((e) => <li key={e.id}><b>{e.field}</b><s>{e.from}</s><i aria-hidden="true">→</i><span className="visually-hidden">to</span><strong>{e.to}</strong></li>)}</ul>
      {r.edits.length > 12 ? <p className="adm__meta">And {r.edits.length - 12} more.</p> : null}
      <p className="adm__said">{r.why ? `“${r.why}”` : "The seller gave no reason."}</p>
      <Decide reasons={CHANGE_REASONS} onAnswer={(ok, reason) => answerChange(r.id, ok, reason)} />
    </li>
  );
}

/** Where an admin answers shop name changes and changes to locked ledger days. Practice only: there is no admin sign-in or service yet. */
export function AdminPage() {
  const { mode } = useApiRuntime();
  if (mode !== "mock") {
    return (
      <div className="premium-page desk"><section className="adm__shut paper"><h1>Admin office</h1><p>This isn't open yet. It needs a secure admin sign-in first.</p><Link to="/" className="btn btn--primary">Go to Home</Link></section></div>
    );
  }
  return <Office />;
}

function Office() {
  const now = useNow(30_000).getTime();
  const { seller } = usePremium();
  const [opened] = useState(now);
  const [shops] = useState(() => buildWorld([istDate(now)]));
  const [samples, setSamples] = useState<Ask[]>(() => [
    { id: "s1", from: "Joy Lottery", to: "Joy Guru Lottery Centre", loc: TOWNS[1]?.loc ?? null, at: opened - 26 * 60_000, sample: true },
    { id: "s2", from: "Mondal Tickets", to: shops[3]?.name ?? "Lucky Centre", loc: shops[3]?.loc ?? null, at: opened - 95 * 60_000, sample: true },
    { id: "s3", from: "New Star", to: "Official Dear Lottery 9800000000", loc: TOWNS[2]?.loc ?? null, at: opened - 27 * 3600_000, sample: true }
  ]);
  const [answered, setAnswered] = useState<Answer[]>([]);

  const { requests } = useShopLedger();
  const changes = requests.filter((r) => r.status === "waiting");
  const decided = requests.filter((r) => r.status !== "waiting");
  const own = seller.nameRequest;
  const asks: Ask[] = [...(own?.status === "waiting" ? [{ id: "own", from: seller.name, to: own.name, loc: seller.loc, at: own.at }] : []), ...samples];
  const log: Answer[] = [...answered, ...(seller.nameLog ?? []).map((x) => ({ ...x, id: `own-${x.at}` }))].sort((a, b) => b.at - a.at);
  const answer = (r: Ask, ok: boolean, reason?: string) => {
    if (!r.sample) return answerNameRequest(ok, reason);
    setSamples((x) => x.filter((s) => s.id !== r.id));
    setAnswered((x) => [{ id: r.id, from: r.from, to: r.to, at: Date.now(), ok, sample: true, ...(reason ? { reason } : {}) }, ...x]);
  };

  return (
    <div className="premium-page desk adm">
      <section className="adm__top" aria-labelledby="adm-title">
        <p>Practice admin screen</p>
        <h1 id="adm-title">Admin office</h1>
        <DeskArt />
        <dl>
          <div><dt>Waiting</dt><dd data-testid="adm-waiting">{asks.length + changes.length}</dd></div>
          <div><dt>Approved</dt><dd>{log.filter((l) => l.ok).length + decided.filter((r) => r.status === "approved").length}</dd></div>
          <div><dt>Declined</dt><dd>{log.filter((l) => !l.ok).length + decided.filter((r) => r.status === "declined").length}</dd></div>
        </dl>
      </section>
      <section aria-labelledby="adm-change">
        <h2 id="adm-change">Changes to locked ledgers</h2>
        {changes.length ? <ul className="adm__list">{changes.map((r) => <ChangeCard key={r.id} r={r} shop={seller.name || "Your shop"} now={now} />)}</ul> : <p className="adm__none">None waiting. When a seller asks to change a locked day, it shows here.</p>}
      </section>
      <section aria-labelledby="adm-ask">
        <h2 id="adm-ask">Shops asking for a new name</h2>
        {asks.length ? <ul className="adm__list">{asks.map((r) => <RequestCard key={r.id} r={r} now={now} checks={checkName(r.to, r.loc, shops)} onAnswer={(ok, why) => answer(r, ok, why)} />)}</ul> : <p className="adm__none">All done. New requests show here.</p>}
      </section>
      {log.length + decided.length ? (
        <section aria-labelledby="adm-log">
          <h2 id="adm-log">Answered</h2>
          <ul className="adm__log">{decided.slice(0, 20).map((r) => <li key={r.id} data-ok={r.status === "approved" || undefined}><b>{r.status === "approved" ? "Approved" : "Declined"}</b><span><strong>{r.edits[0]?.field}: {r.edits[0]?.to}</strong>{r.edits[0]?.label}{r.reason ? ` · ${r.reason}` : ""}</span></li>)}{log.map((l) => <li key={l.id} data-ok={l.ok || undefined}><b>{l.ok ? "Approved" : "Declined"}</b><span><strong>{l.to}</strong>was {l.from}{l.reason ? ` · ${l.reason}` : ""}{l.sample ? " · sample" : ""}</span></li>)}</ul>
        </section>
      ) : null}
      <Link to="/premium/seller" className="btn adm__back">Back to Seller desk</Link>
      <DemoNotice />
    </div>
  );
}
