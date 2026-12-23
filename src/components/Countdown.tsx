import { useId } from "react";
import { useResultText } from "../i18n/format";
import { splitDuration } from "../domain/schedule";

/**
 * Time to a scheduled draw. `from` is the previous scheduled instant, used
 * only to draw the progress ring. Announces the target time, not every tick.
 */
export function Countdown({ at, from, now, timeZone, size = "lg" }: { at: string; from?: string | null; now: Date; timeZone: string; size?: "lg" | "sm" }) {
  const { t, time } = useResultText();
  const target = Date.parse(at);
  const remaining = target - now.getTime();
  const { h, m, s } = splitDuration(remaining);
  const start = from ? Date.parse(from) : target - 24 * 3600e3;
  const progress = Math.min(1, Math.max(0, (now.getTime() - start) / (target - start)));
  const gid = `cd-grad-${useId().replace(/:/g, "")}`;
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <div className={`countdown countdown--${size}`} role="timer" aria-label={t("r.drawAt", { time: time(at, timeZone) })} data-testid="countdown">
      {size === "lg" ? (
        <svg className="countdown__ring" viewBox="0 0 120 120" aria-hidden="true">
          <defs>
            <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" className="countdown__stop-a" />
              <stop offset="100%" className="countdown__stop-b" />
            </linearGradient>
          </defs>
          <g className="countdown__ticks">
            {Array.from({ length: 60 }, (_, i) => (
              <line key={i} x1="60" y1="1.5" x2="60" y2={i % 5 === 0 ? 5.5 : 3.8} transform={`rotate(${i * 6 + 90} 60 60)`} className={i <= Math.round(Number(s)) ? "is-lit" : undefined} />
            ))}
          </g>
          <circle cx="60" cy="60" r={r} className="countdown__track" />
          <circle cx="60" cy="60" r={r} className="countdown__progress" style={{ stroke: `url(#${gid})` }} strokeDasharray={c} strokeDashoffset={c * (1 - progress)} />
          <circle className="countdown__head" r="2.6" cx={60 + r * Math.cos(2 * Math.PI * progress)} cy={60 + r * Math.sin(2 * Math.PI * progress)} />
        </svg>
      ) : null}
      <span className="countdown__digits" aria-hidden="true">
        <span className="countdown__unit"><b>{h}</b><small>{t("r.h")}</small></span>
        <span className="countdown__sep">:</span>
        <span className="countdown__unit"><b>{m}</b><small>{t("r.m")}</small></span>
        <span className="countdown__sep">:</span>
        <span className="countdown__unit"><b key={s} className="tick">{s}</b><small>{t("r.s")}</small></span>
      </span>
    </div>
  );
}
