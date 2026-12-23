import type { CSSProperties } from "react";
import { RELEASE_1_DRAWS, toneOf } from "../../app/release";
import { useT } from "../../i18n";
import { IconChevronLeft, IconChevronRight } from "../icons";
import "./train.css";

type Season = "winter" | "spring" | "monsoon" | "autumn";
/** The hills' seasons: snow, rhododendron, rain, marigold. */
const seasonOf = (month: string): Season => {
  const m = Number(month.slice(5));
  return m === 12 || m <= 2 ? "winter" : m <= 5 ? "spring" : m <= 9 ? "monsoon" : "autumn";
};
const FALL = Array.from({ length: 26 }, (_, i) => ({ x: (i * 38.2) % 100, d: (i * 0.73) % 6, s: 0.6 + (i % 4) * 0.22 }));

/**
 * Top of the archive: a hill railway through the year. The station board is
 * the month, and changing it brings the train in from that side. The engine
 * and coaches are the draw filter.
 */
export function TimeTrain({ month, label, definition, canGoOn, travel, onMonth, onDraw }: {
  month: string;
  label: string;
  definition: string | undefined;
  canGoOn: boolean;
  travel: "back" | "on" | null;
  onMonth: (by: 1 | -1) => void;
  onDraw: (id: string | undefined) => void;
}) {
  const t = useT();
  const season = seasonOf(month);
  return (
    <header className="ride" data-season={season}>
      <svg className="ride__hills" viewBox="0 0 800 230" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <path className="ride__far" d="M0 110 L80 62 L130 86 L210 36 L262 74 L330 44 L392 88 L452 30 L500 64 L560 40 L640 92 L704 56 L800 96 V230 H0Z" />
        <path className="ride__mid" d="M0 134 C100 100 200 108 300 130 S480 98 590 122 S740 108 800 118 V230 H0Z" />
        <path className="ride__near" d="M0 164 C130 140 260 150 380 162 S640 144 800 156 V230 H0Z" />
        {[150, 246, 560, 640, 60, 720].map((x, i) => <path key={x} className="ride__tree" d={`M${x} ${166 - (i % 3) * 4} l-11 0 l7 -12 l-5 0 l9 -16 l9 16 l-5 0 l7 12Z`} />)}
        <g className="ride__bridge">
          <path d="M0 196 H800 V206 H0Z" />
          {Array.from({ length: 14 }, (_, i) => <path key={i} d={`M${i * 60 - 4} 204 V230 H${i * 60 + 6} C${i * 60 + 8} 214 ${i * 60 + 48} 214 ${i * 60 + 50} 230 H${i * 60 + 56} V204Z`} />)}
        </g>
      </svg>
      <div className="ride__fall" aria-hidden="true">{FALL.map((f) => <i key={f.x} style={{ left: `${f.x}%`, "--d": `${-f.d}s`, "--s": f.s } as CSSProperties} />)}</div>

      <div className="ride__head">
        <h1>{t("r.oldResults")}</h1>
        <p>{t("r.ride")}</p>
      </div>

      <div className="ride__station">
        <button type="button" aria-label={t("r.prevMonth")} onClick={() => onMonth(-1)}><IconChevronLeft /></button>
        <h2 className="ride__board" key={month} aria-live="polite">{label}</h2>
        <button type="button" aria-label={t("r.nextMonth")} disabled={!canGoOn} onClick={() => onMonth(1)}><IconChevronRight /></button>
      </div>

      <div className="train" role="group" aria-label={t("r.draw")} key={`t-${month}`} data-travel={travel ?? undefined}>
        {[...RELEASE_1_DRAWS].reverse().map((d) => (
          <button key={d.id} type="button" className="coach" data-tone={toneOf(d.id)} aria-pressed={definition === d.id} onClick={() => onDraw(d.id)}>
            <span className="coach__windows" aria-hidden="true"><i /><i /><i /></span>
            <b>{d.short}</b>
            <span className="wheels" aria-hidden="true"><i /><i /></span>
          </button>
        ))}
        <button type="button" className="engine" aria-pressed={!definition} onClick={() => onDraw(undefined)}>
          <span className="engine__stack" aria-hidden="true"><i /><i /><i /></span>
          <b>{t("r.all")}</b>
          <span className="wheels" aria-hidden="true"><i /><i /><i /></span>
        </button>
      </div>
    </header>
  );
}
