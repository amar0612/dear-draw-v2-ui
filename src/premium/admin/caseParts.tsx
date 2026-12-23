import { useState } from "react";
import { IconCheck } from "../../components/icons";
import type { Fact } from "./proof";
import "./case.css";

/** The pieces that the practice case file and the real one share. */
export function Reason({ ask, reasons, button, onDone, onBack }: { ask: string; reasons: string[]; button: string; onDone: (why: string) => void; onBack: () => void }) {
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

export function Facts({ facts }: { facts: Fact[] }) {
  return (
    <ul className="case-facts">
      {facts.map((f, i) => <li key={`${f.text}${i}`} data-ok={f.ok}><span>{f.text}</span><strong>{f.value}</strong>{f.ok === undefined ? null : f.ok ? <IconCheck aria-label="Fine" /> : <b aria-label="Look at this">!</b>}</li>)}
    </ul>
  );
}

export function Checks({ list, onMark }: { list: { q: string; yes?: boolean | undefined; /** Another admin answered it. */ by?: string }[]; onMark: (i: number, yes: boolean) => void }) {
  return (
    <ul className="case-checks">
      {list.map(({ q, yes, by }, i) => (
        <li key={q}>
          <span id={`case-q${i}`}>{q}{by ? <small>Answered by {by}</small> : null}</span>
          <div role="group" aria-labelledby={`case-q${i}`}>
            <button type="button" aria-pressed={yes === true} onClick={() => onMark(i, true)}>Yes</button>
            <button type="button" aria-pressed={yes === false} data-no onClick={() => onMark(i, false)}>No</button>
          </div>
        </li>
      ))}
    </ul>
  );
}
