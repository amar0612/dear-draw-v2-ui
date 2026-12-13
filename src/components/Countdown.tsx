import { formatTime } from "../domain/time";
import { splitDuration } from "../domain/schedule";

/**
 * Time to a scheduled draw. `from` is the previous scheduled instant, used
 * only to draw the progress ring. Announces the target time, not every tick.
 */
export function Countdown({ at, from, now, timeZone, size = "lg" }: { at: string; from?: string | null; now: Date; timeZone: string; size?: "lg" | "sm" }) {
  const target = Date.parse(at);
  const remaining = target - now.getTime();
  const { h, m, s } = splitDuration(remaining);
  const start = from ? Date.parse(from) : target - 24 * 3600e3;
  const progress = Math.min(1, Math.max(0, (now.getTime() - start) / (target - start)));
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <div className={`countdown countdown--${size}`} role="timer" aria-label={`Draw at ${formatTime(at, timeZone)}`} data-testid="countdown">
      {size === "lg" ? (
        <svg className="countdown__ring" viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r={r} className="countdown__track" />
          <circle cx="60" cy="60" r={r} className="countdown__progress" strokeDasharray={c} strokeDashoffset={c * (1 - progress)} />
        </svg>
      ) : null}
      <span className="countdown__digits" aria-hidden="true">
        <span className="countdown__unit"><b>{h}</b><small>h</small></span>
        <span className="countdown__sep">:</span>
        <span className="countdown__unit"><b>{m}</b><small>m</small></span>
        <span className="countdown__sep">:</span>
        <span className="countdown__unit"><b key={s} className="tick">{s}</b><small>s</small></span>
      </span>
    </div>
  );
}
