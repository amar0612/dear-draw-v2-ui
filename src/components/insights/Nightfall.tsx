import { Link } from "react-router";
import type { ReactNode } from "react";
import type { Repeat, Streak } from "../../domain/insights";
import { shortDraw } from "../../domain/insights";
import { numberPath } from "../../domain/numberHistory";
import { formatDrawDate } from "../../domain/time";
import { Reveal } from "./Reveal";
import "./nightfall.css";

/** The lower half of both Insights pages: one night that ends in a sunrise. */
export function Nightfall({ children }: { children: ReactNode }) {
  return (
    <div className="nightfall">
      <span className="nightfall__stars" aria-hidden="true" />
      {children}
      <Reveal className="dawn">
        <p><b>Every draw starts fresh.</b>Nothing above changes what comes next.</p>
        <Link className="btn" to="/about">How results work</Link>
        <svg viewBox="0 0 360 170" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
          <g className="dawn__sun"><circle cx="180" cy="104" r="86" fill="#ffd98f" opacity="0.18" /><circle cx="180" cy="104" r="58" fill="#ffd98f" opacity="0.28" /><circle cx="180" cy="104" r="34" fill="#fff0c4" /></g>
          <path d="M-200 170 V112 L-60 84 L20 118 L78 78 L132 116 L180 92 L236 118 L290 74 L344 116 L430 88 L560 124 V170Z" fill="#6d2f66" />
          <path d="M-200 170 V134 Q-40 112 70 138 T290 134 T560 130 V170Z" fill="#2b1445" />
          <g className="dawn__birds" fill="none" stroke="#2b1445" strokeWidth="2.2" strokeLinecap="round"><path d="M96 46 q7 -8 13 0 q7 -8 13 0" /><path d="M126 32 q5 -6 10 0 q5 -6 10 0" /><path d="M72 30 q5 -6 10 0 q5 -6 10 0" /></g>
        </svg>
      </Reveal>
    </div>
  );
}

/** Numbers that came back in the very next result: a spark leaping from one date to the other. */
export function Leaps({ repeats }: { repeats: Repeat[] }) {
  return (
    <ul className="leaps">
      {repeats.map((r, i) => (
        <li key={`${r.entry}-${r.current.draw_id}`}>
          <Link to={numberPath(r.entry)}>
            <b>{r.entry}</b>
            <svg viewBox="0 0 160 74" aria-hidden="true">
              <path className="leaps__arc" pathLength={1} d="M28 58 Q80 -22 132 58" style={{ animationDelay: `${i * 0.12}s` }} />
              <circle cx="28" cy="58" r="8" /><circle className="leaps__land" cx="132" cy="58" r="8" />
              <circle className="leaps__spark" r="5" style={{ animationDelay: `${i * -0.7}s` }} />
            </svg>
            <span><i>{formatDrawDate(r.previous.draw_date, "short")}</i><i>{formatDrawDate(r.current.draw_date, "short")}</i></span>
            <small>{shortDraw(r.drawName)} draw</small>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Runs of consecutive results: one lantern on the string for each result in the run. */
export function Garlands({ streaks }: { streaks: Streak[] }) {
  return (
    <ul className="garlands">
      {streaks.map((s) => {
        const n = Math.min(s.length, 6);
        return (
          <li key={`${s.entry}-${s.from}`}>
            <Link to={numberPath(s.entry)}>
              <svg viewBox="0 0 160 62" aria-hidden="true">
                <path d="M0 6 Q80 40 160 6" fill="none" stroke="rgb(255 255 255 / 0.5)" />
                {Array.from({ length: n }, (_, i) => {
                  const u = (i + 1) / (n + 1);
                  return <g key={i} transform={`translate(${u * 160} ${6 + 68 * u * (1 - u)})`}><path className="garlands__lamp" style={{ animationDelay: `${i * 0.45}s` }} d="M0 0 V4 M-9 13 Q-9 4 0 4 Q9 4 9 13 L7 27 H-7Z" /></g>;
                })}
              </svg>
              <b>{s.entry}</b>
              <span>{s.length} in a row at {shortDraw(s.drawName)}</span>
              <small>{formatDrawDate(s.from, "short")} to {formatDrawDate(s.to, "short")}</small>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
