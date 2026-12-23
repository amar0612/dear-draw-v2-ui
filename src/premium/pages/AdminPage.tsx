import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { about, describe } from "../../account/describe";
import { account, AccountError, say, type AdminList, type AdminMe, type AdminRequest } from "../../account/client";
import { useSession } from "../../account/session";
import { SignIn } from "../../account/SignIn";
import "../../account/account.css";
import { IconCheck, IconClose } from "../../components/icons";
import { useNow } from "../../hooks/useNow";
import { RealShopCards } from "../check/RealShopCards";
import { useOffice } from "../admin/office";
import { AdminDoors, PracticeOffice } from "../admin/PracticeOffice";
import "../desk/desk.css";
import "../desk/paper.css";
import "./admin.css";

const REASONS = ["Another shop has this name", "This is not a proper shop name", "Please call us first"];
const CHANGE_REASONS = ["Send a photo of the receipt", "The numbers do not match", "Please call us first"];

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

/** Where an admin answers shop name changes and changes to locked ledger days. Only a signed-in admin gets in; the server checks it again on every answer. */
export function AdminPage() {
  const { who } = useOffice();
  if (account()?.practice) return who ? <PracticeOffice key={who} who={who} /> : <AdminDoors />;
  return <RealDoor />;
}

function RealDoor() {
  const a = account();
  const { signedIn } = useSession();
  const [me, setMe] = useState<AdminMe | null>(null);
  const [bad, setBad] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const check = useCallback(() => {
    if (a && signedIn) a.me().then((x) => { setBad(null); setMe(x); }, (e: unknown) => setBad(say(e)));
  }, [a, signedIn]);
  useEffect(() => { check(); }, [check]);

  const leave = async () => { await a?.signOut(); setMe(null); };
  const shut = (text: string, button?: { label: string; go: () => void }) => (
    <div className="premium-page desk">
      <section className="adm__shut paper"><h1>Admin office</h1><p>{text}</p>
        {button ? <button type="button" className="btn btn--primary" onClick={button.go} data-testid="admin-sign-in">{button.label}</button> : null}
        <Link to="/" className="btn">Go to Home</Link></section>
      {open ? <SignIn why="Admin office" onClose={() => setOpen(false)} onDone={() => { setOpen(false); check(); }} /> : null}
    </div>
  );
  const signIn = { label: "Sign in", go: () => setOpen(true) };
  if (!a) return shut("This isn't open yet. It needs a secure admin sign-in first.");
  if (!signedIn) return shut("Only admins can come in. Sign in with your own number, a code and your password.", signIn);
  if (bad) return shut(bad, { label: "Try again", go: check });
  if (!me) return shut("Checking your sign-in…");
  if (!me.can_answer && !me.can_check) return shut("This account isn't an admin. Sign in with an admin account.", { label: "Use another account", go: () => void leave().then(() => setOpen(true)) });
  if (!me.ready) return shut("For safety, admins sign in again every 12 hours.", signIn);
  const out = <p className="adm__who">Signed in as admin <button type="button" className="btn" onClick={() => void leave()}>Sign out</button></p>;
  return <RealOffice who={out} me={me} onSignIn={() => setMe({ ...me, ready: false })} />;
}

const NO_REASON = "Type a short reason first.";

/** One request, with the change as the server worked it out. */
function RealCard({ r, now, onAnswer }: { r: AdminRequest; now: number; onAnswer: (ok: boolean, reason?: string) => void }) {
  return (
    <li className="paper adm__card" data-testid="admin-request">
      <p className="adm__meta">{r.shop || "Shop with no name yet"} · asked {ago(now - Date.parse(r.created_at))}</p>
      {r.changes.map((d) => {
        const lines = describe(d);
        return <div key={`${d.kind}|${d.id}`}><h3>{about(d)}</h3><ul className="adm__diff">{lines.length ? lines.map((l) => <li key={l.field}><b>{l.field}</b><s>{l.from}</s><i aria-hidden="true">→</i><span className="visually-hidden">to</span><strong>{l.to}</strong></li>) : <li><b>Only times and marks change</b></li>}</ul></div>;
      })}
      <p className="adm__said">{r.why ? `“${r.why}”` : "The seller gave no reason."}</p>
      {r.name_taken ? <p className="adm__warn">Another shop already has this name.</p> : null}
      {r.own ? <p className="adm__warn">This is your own shop. Another admin must answer.</p> : <Decide reasons={r.what === "shop_name" ? REASONS : CHANGE_REASONS} onAnswer={onAnswer} />}
    </li>
  );
}

function RealOffice({ who, me, onSignIn }: { who: ReactNode; me: AdminMe; onSignIn: () => void }) {
  const now = useNow(30_000).getTime();
  const [list, setList] = useState<AdminList | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const failed = useCallback((e: unknown) => { if (e instanceof AccountError && e.code === "step_up_required") onSignIn(); else setNote(say(e)); }, [onSignIn]);
  const load = useCallback(() => account()?.requests().then(setList, failed), [failed]);
  useEffect(() => { void load(); }, [load]);
  const answer = async (r: AdminRequest, ok: boolean, reason?: string) => {
    if (busy) return;
    if (!ok && !reason) { setNote(NO_REASON); return; }
    setBusy(true);
    setNote(null);
    try { if ((await account()?.decide(r, ok, reason)) === "moved_on") setNote("Nothing was changed: these records had changed since the seller asked. The seller has been told to ask again."); } catch (e) { failed(e); }
    await load();
    setBusy(false);
  };
  return (
    <div className="premium-page desk adm" aria-busy={busy}>
      <section className="adm__top" aria-labelledby="adm-title">
        <p>Every answer is recorded</p>
        <h1 id="adm-title">Admin office</h1>
        <DeskArt />
        <dl><div><dt>Waiting</dt><dd data-testid="adm-waiting">{list?.waiting_total ?? "–"}</dd></div>
          <div><dt>Approved</dt><dd>{list?.answered.filter((x) => x.status === "approved").length ?? "–"}</dd></div>
          <div><dt>Declined</dt><dd>{list?.answered.filter((x) => x.status === "declined").length ?? "–"}</dd></div></dl>
      </section>
      {who}
      {note ? <p className="adm__warn" role="alert">{note}</p> : null}
      {me.can_check ? <RealShopCards onSignIn={onSignIn} /> : null}
      <section aria-labelledby="adm-ask">
        <h2 id="adm-ask">Waiting for your answer</h2>
        {!list ? <p className="adm__none">Loading…</p> : list.waiting.length ? <ul className="adm__list">{list.waiting.map((r) => <RealCard key={r.id} r={r} now={now} onAnswer={(ok, why) => void answer(r, ok, why)} />)}</ul> : <p className="adm__none">All done. New requests show here.</p>}
      </section>
      {list?.answered.length ? (
        <section aria-labelledby="adm-log"><h2 id="adm-log">Last 20 answers</h2>
          <ul className="adm__log">{list.answered.map((x) => <li key={x.id} data-ok={x.status === "approved" || undefined}><b>{x.status === "approved" ? "Approved" : "Declined"}</b><span><strong>{x.shop || "Shop with no name yet"}</strong>{x.what === "shop_name" ? "Shop name" : "Ledger change"}{x.reason ? ` · ${x.reason}` : ""}</span></li>)}</ul></section>
      ) : null}
      <button type="button" className="btn adm__back" onClick={() => void load()}>Look for new requests</button>
    </div>
  );
}
