import type { ReactNode } from "react";
import { IconCheck } from "../../components/icons";
import { Sheet } from "../components/Sheet";

export interface Step { title: string; text: string; done: boolean; action: string; go: () => void }

/**
 * Four steps from an empty desk to an open shop. Only the next one has a
 * button, so it is clear what to do. The first time it stays until the shop
 * has opened; after that it is a reminder that can be closed.
 */
export function SetupSteps({ steps, onClose, onSample, foot }: { steps: Step[]; onClose?: () => void; onSample?: () => void; foot?: ReactNode }) {
  const next = steps.findIndex((s) => !s.done);
  const done = steps.filter((s) => s.done).length;
  return (
    <Sheet title={`Open your shop in ${steps.length} steps`} eyebrow={`${done} of ${steps.length} done`} testId="setup" {...(onClose ? { onClose } : {})} foot={foot}>
      <div className="setup">
        <ol>
          {steps.map((s, i) => (
            <li key={s.title} className={s.done ? "is-done" : i === next ? "is-next" : undefined} aria-current={i === next ? "step" : undefined}>
              <span className="setup__no">{s.done ? <IconCheck aria-label="Done" /> : i + 1}</span>
              <div>
                <h3>{s.title}</h3>
                {i === next ? <><p>{s.text}</p><button type="button" className="btn btn--primary" onClick={s.go}>{s.action}</button></> : null}
              </div>
            </li>
          ))}
        </ol>
        {onSample ? <button type="button" className="btn setup__sample" onClick={onSample} data-testid="sample-shop">Show me a sample shop first</button> : null}
      </div>
    </Sheet>
  );
}

const ink = "#2b1804";
const DAY: { when: string; title: string; text: string; art: ReactNode }[] = [
  {
    when: "Morning", title: "Add your tickets", text: "Photograph the agency receipt. Every number is listed for you.",
    art: <><path d="M58 14 h64 v80 l-8 -6 -8 6 -8 -6 -8 6 -8 -6 -8 6 -8 -6 -8 6z" fill="#fff8e4" /><path d="M68 30 h44 M68 42 h44 M68 54 h30 M68 66 h44" stroke="#b98f3f" strokeWidth="4" strokeLinecap="round" /><g className="day-scan"><path d="M44 24 v-14 h14 M136 24 v-14 h-14 M44 84 v14 h14 M136 84 v14 h-14" stroke={ink} strokeWidth="4" fill="none" /><path d="M46 52 h88" stroke="#c8553d" strokeWidth="3" /></g></>
  },
  {
    when: "All day", title: "Tap when it sells", text: "On the Tickets page, tap a number to mark it sold. Tap its dots to keep it on hold for someone.",
    art: <><g transform="rotate(-6 90 54)"><rect x="34" y="28" width="112" height="52" rx="8" fill="#fff8e4" /><path d="M62 30 V78" stroke="#b98f3f" strokeWidth="2" strokeDasharray="4 4" /><text x="104" y="62" textAnchor="middle" fontSize="20" fontWeight="700" fontFamily="var(--font-mono)" fill={ink}>54660</text></g><g className="day-stamp"><circle cx="136" cy="78" r="19" fill="#17663f" /><path d="M127 78 l7 7 12 -13" stroke="#fff" strokeWidth="4.500" fill="none" strokeLinecap="round" strokeLinejoin="round" /></g></>
  },
  {
    when: "All day", title: "Call customers back", text: "Requests appear on this page. Neither side sees the other's number.",
    art: <><rect x="66" y="8" width="48" height="90" rx="10" fill={ink} /><rect x="71" y="18" width="38" height="68" rx="4" fill="#fff8e4" /><circle cx="90" cy="42" r="10" fill="#c8553d" /><path d="M78 66 c2 -14 22 -14 24 0z" fill="#c8553d" /><g className="day-ring" stroke={ink} strokeWidth="4" fill="none" strokeLinecap="round"><path d="M54 36 q-8 14 0 28 M126 36 q8 14 0 28" /><path d="M42 28 q-13 22 0 44 M138 28 q13 22 0 44" /></g></>
  },
  {
    when: "After each draw", title: "See your winners", text: "Winning numbers from your shop show in the daily feed.",
    art: <><path d="M64 18 h52 v22 c0 20 -14 30 -26 30 s-26 -10 -26 -30z" fill="#fff3c9" stroke={ink} strokeWidth="3" /><path d="M64 26 h-14 c0 18 6 24 16 26 M116 26 h14 c0 18 -6 24 -16 26" fill="none" stroke={ink} strokeWidth="4" /><path d="M85 70 h10 v12 h-10z M72 82 h36 v10 h-36z" fill={ink} /><path className="day-star" d="M90 27 l5 10 11 1.500 -8 8 2 11 -10 -5 -10 5 2 -11 -8 -8 11 -1.500z" fill="#c8553d" /></>
  }
];

/** A day at the counter in four pictures. Open while the shop is new, folded away after that. */
export function DayGuide({ open }: { open: boolean }) {
  return (
    <details className="day-guide" open={open}>
      <summary>Your day, step by step</summary>
      <ol tabIndex={0} aria-label="Your day, step by step">
        {DAY.map((d, i) => (
          <li key={d.title}>
            <svg viewBox="0 0 180 106" aria-hidden="true">{d.art}</svg>
            <small>{i + 1} · {d.when}</small>
            <h3>{d.title}</h3>
            <p>{d.text}</p>
          </li>
        ))}
      </ol>
    </details>
  );
}
