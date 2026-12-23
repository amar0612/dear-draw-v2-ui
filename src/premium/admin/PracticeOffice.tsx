import { useState, type FormEvent, type ReactNode } from "react";
import { PRACTICE_CODE } from "../../account/practice";
import { IconCheck, IconSearchDoc } from "../../components/icons";
import { useNow } from "../../hooks/useNow";
import { useShopLedger } from "../../seller/store";
import { PlaceName } from "../components/PlacePicker";
import { Sheet } from "../components/Sheet";
import { istDate } from "../draws";
import { usePremium } from "../store";
import { buildWorld } from "../world";
import { CaseDiff, CaseFile } from "./CaseFile";
import { ADMINS, casesOf, deskName, DEPT_IDS, DEPTS, enter, giveDept, leave, pause, seenBy, TWO_PEOPLE, undo, useOffice, workOf, type Case, type Desk, type Entry } from "./office";
import { CHECKS } from "./proof";
import "../desk/desk.css";
import "../desk/paper.css";
import "../pages/admin.css";
import "../../account/account.css";
import "./office.css";

const ago = (ms: number) => { const m = Math.max(0, Math.floor(ms / 60_000)); return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : `${Math.floor(m / 1440)} d ago`; };
const SAY: Record<Entry["act"], string> = { approved: "Approved", declined: "Declined", checked: "Checked", removed: "Removed", undone: "Undone", team: "Team", asked: "Sent back", more: "Asked for" };

/** An ID card: gold with a crown for the super admin, a numbered one for each admin. */
function Badge({ who }: { who: Desk }) {
  const top = who === "super";
  return (
    <svg viewBox="0 0 64 76" aria-hidden="true" data-top={top || undefined} className="ofc-id">
      <path d="M22 0l10 14L42 0" fill="none" stroke={top ? "#f5c451" : "#7fb8d8"} strokeWidth="5" />
      <rect x="6" y="14" width="52" height="60" rx="9" fill={top ? "#f2c65a" : "#e9eefb"} /><rect x="25" y="18" width="14" height="4" rx="2" fill="#23274f" opacity="0.5" />
      {top ? <><path d="M15 58l-3-24 11 9 9-14 9 14 11-9-3 24z" fill="#6d1826" /><path d="M15 62h34" stroke="#6d1826" strokeWidth="4" strokeLinecap="round" /></>
        : <><circle cx="32" cy="36" r="8" fill="#23274f" /><path d="M17 58c0-9 6-13 15-13s15 4 15 13z" fill="#23274f" /><text x="32" y="70" textAnchor="middle" fontSize="11" fontWeight="800" fill="#6d1826">{who.slice(1)}</text></>}
    </svg>
  );
}

/** Choosing which admin is signing in. This login has nothing to do with a seller's. */
export function AdminDoors() {
  const { holds, off } = useOffice();
  const [at, setAt] = useState<Desk | null>(null);
  return (
    <div className="premium-page desk ofc">
      <header className="ofc__head"><p>Administration</p><h1>Who is signing in?</h1></header>
      <ul className="ofc__doors">
        {(["super", ...ADMINS] as Desk[]).map((d) => {
          const paused = d !== "super" && off.includes(d);
          return (
            <li key={d}>
              <button type="button" onClick={() => setAt(d)} disabled={paused} data-top={d === "super" || undefined} data-testid={`door-${d}`}>
                <Badge who={d} />
                <span><b>{deskName(d)}</b>{paused ? "Paused by the super admin" : d === "super" ? "Sees everything and has the last word" : DEPT_IDS.filter((x) => holds[x] === d).map((x) => DEPTS[x].title).join(", ") || "No department yet"}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="ofc__note">Sellers sign in from Shops, not here.</p>
      {at ? <Login who={at} onClose={() => setAt(null)} /> : null}
    </div>
  );
}

function Login({ who, onClose }: { who: Desk; onClose: () => void }) {
  const [pass, setPass] = useState("");
  const [code, setCode] = useState("");
  const [bad, setBad] = useState<string | null>(null);
  const go = (e: FormEvent) => {
    e.preventDefault();
    if (pass.length < 6) return setBad("Type a password of at least 6 letters or numbers.");
    if (code !== PRACTICE_CODE) return setBad("That code isn't right. Check it and try again.");
    setBad(enter(who));
  };
  return (
    <Sheet title={deskName(who)} eyebrow="Admin login" onClose={onClose} testId="admin-login">
      <form className="acc ofc__login" onSubmit={go} noValidate>
        <Badge who={who} />
        <label className="field"><span className="field__label">Password</span><input className="input" type="password" autoComplete="off" value={pass} onChange={(e) => { setPass(e.target.value); setBad(null); }} data-testid="adm-pass" /></label>
        <label className="field"><span className="field__label">6-digit code</span><input className="input acc__code" inputMode="numeric" maxLength={6} autoComplete="off" value={code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, "")); setBad(null); }} data-testid="adm-code" /></label>
        {bad ? <p className="acc__bad" role="alert">{bad}</p> : null}
        <button type="submit" className="btn btn--primary btn--block" data-testid="adm-enter">Sign in</button>
        <p><strong>Practice:</strong> any password, and the code {PRACTICE_CODE}.</p>
      </form>
    </Sheet>
  );
}

function CaseCard({ c, now, onOpen }: { c: Case; now: number; onOpen: () => void }) {
  const w = workOf(useOffice(), c);
  const done = CHECKS[c.dept].filter((_, i) => w.marks[i]).length;
  return (
    <li className="paper adm__card" data-testid={c.dept === "ledger" ? "ledger-request" : c.dept === "names" ? "name-request" : "case"}>
      <p className="adm__meta">{c.sample ? <em>Sample</em> : null}{c.shop}{c.loc ? <>, <PlaceName at={c.loc} /></> : null} · asked {ago(now - c.at)}</p>
      <h3>{c.title}</h3>
      <CaseDiff c={c} />
      {c.checked ? <p className="ofc__checked"><IconCheck aria-hidden="true" /> {deskName(c.checked.by)} checked this and said yes</p> : null}
      <p className="case-steps" data-state={w.reply ? "new" : w.asked ? "wait" : undefined}>{w.reply ? "New proof has come" : w.asked ? `Waiting for: ${w.asked.what}` : done ? `${done} of ${CHECKS[c.dept].length} checks answered` : "Not checked yet"}</p>
      <button type="button" className="btn btn--primary btn--block" onClick={onOpen} data-testid="open-case"><IconSearchDoc aria-hidden="true" /> Open and check</button>
    </li>
  );
}

function Log({ log, top }: { log: Entry[]; top: boolean }) {
  const [sure, setSure] = useState<string | null>(null);
  const [bad, setBad] = useState<{ id: string; text: string } | null>(null);
  if (!log.length) return <p className="adm__none">Nothing yet. Every answer is written here and nobody can erase it.</p>;
  return (
    <ul className="adm__log">
      {log.map((e) => (
        <li key={e.id} data-ok={e.act === "approved" || e.act === "checked" || undefined} data-act={e.act} data-testid="log-line">
          <b>{SAY[e.act]}</b>
          <span><strong>{e.title}</strong>{e.shop}{e.reason ? ` · ${e.reason}` : ""}{e.proof ? <em>{e.proof}</em> : null}<small>{deskName(e.by)}, {new Date(e.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" })}{e.undone ? " · undone later" : ""}</small></span>
          {top && e.item && !e.undone ? (
            <div className="ofc__undo">
              {bad?.id === e.id ? <p role="alert">{bad.text}</p> : sure === e.id ? (
                <><p>Put it back as it was? The request will wait for an answer again.</p>
                  <button type="button" className="btn btn--primary" onClick={() => { const text = undo(e.id); setSure(null); if (text) setBad({ id: e.id, text }); }} data-testid="undo-yes">Yes, undo</button>
                  <button type="button" className="btn" onClick={() => setSure(null)}>Keep it</button></>
              ) : <button type="button" className="btn" onClick={() => setSure(e.id)} data-testid="undo">{e.act === "removed" ? "Bring it back" : "Undo this answer"}</button>}
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function Team() {
  const { holds, off } = useOffice();
  return (
    <div className="ofc__team">
      <ul>
        {ADMINS.map((a) => {
          const on = !off.includes(a);
          return <li key={a}><Badge who={a} /><b>{deskName(a)}</b><button type="button" role="switch" aria-checked={on} aria-label={`${deskName(a)} can sign in`} onClick={() => pause(a, on)}><i />{on ? "On" : "Paused"}</button></li>;
        })}
      </ul>
      <h2>Who does what</h2>
      <ul className="ofc__depts">
        {DEPT_IDS.map((d) => (
          <li key={d}>
            <b>{DEPTS[d].title}</b><span>{DEPTS[d].text}{TWO_PEOPLE.includes(d) ? " Your yes is needed too." : ""}</span>
            <div role="group" aria-label={`${DEPTS[d].title} belongs to`}>{ADMINS.map((a) => <button type="button" key={a} aria-pressed={holds[d] === a} onClick={() => giveDept(d, a)}>{deskName(a)}</button>)}</div>
          </li>
        ))}
      </ul>
    </div>
  );
}

type Tab = "wait" | "log" | "team";
/** One admin's room, or the super admin's. */
export function PracticeOffice({ who }: { who: Desk }) {
  const o = useOffice();
  const now = useNow(30_000).getTime();
  const { seller } = usePremium();
  const { requests } = useShopLedger();
  const [shops] = useState(() => buildWorld([istDate(now)]));
  const [tab, setTab] = useState<Tab>("wait");
  const [openId, setOpenId] = useState<string | null>(null);
  const top = who === "super";
  const cases = seenBy(o, casesOf(o, seller, requests));
  const opened = cases.find((c) => c.id === openId);
  const mine = DEPT_IDS.filter((d) => top || o.holds[d] === who);
  const log = top ? o.log : o.log.filter((e) => e.by === who || (e.item && mine.includes(e.item.dept)));
  const tabs: [Tab, ReactNode][] = [["wait", <>Waiting <span>{cases.length}</span></>], ["log", "Logbook"], ...(top ? [["team", "Team"] as [Tab, ReactNode]] : [])];
  return (
    <div className="premium-page desk adm ofc">
      <section className="ofc__top" data-top={top || undefined} aria-labelledby="adm-title">
        <Badge who={who} />
        <div><h1 id="adm-title">{deskName(who)}</h1><p>{top ? "You see everything and have the last word" : mine.map((d) => DEPTS[d].title).join(", ") || "No department yet"}</p></div>
        <button type="button" className="btn" onClick={leave} data-testid="admin-out">Sign out</button>
      </section>
      <div className="ofc__tabs" role="group" aria-label="Office">{tabs.map(([id, text]) => <button type="button" key={id} aria-pressed={tab === id} onClick={() => setTab(id)} data-testid={`ofc-${id}`}>{text}</button>)}</div>
      {tab === "team" ? <Team /> : tab === "log" ? <Log log={log} top={top} /> : cases.length ? mine.filter((d) => cases.some((c) => c.dept === d)).map((d) => (
        <section key={d} aria-labelledby={`ofc-${d}-h`}>
          <h2 id={`ofc-${d}-h`}>{DEPTS[d].title}</h2>
          {top ? <p className="ofc__holder">{deskName(o.holds[d])}'s department</p> : null}
          <ul className="adm__list">{cases.filter((c) => c.dept === d).map((c) => <CaseCard key={c.id} c={c} now={now} onOpen={() => setOpenId(c.id)} />)}</ul>
        </section>
      )) : <p className="adm__none">All done. New requests show here.</p>}
      {opened ? <CaseFile key={`${opened.id}-${opened.at}`} c={opened} who={who} shops={shops} onClose={() => setOpenId(null)} /> : null}
      <p className="ofc__note">Practice office. Samples are made up, and nothing leaves this phone.</p>
    </div>
  );
}
