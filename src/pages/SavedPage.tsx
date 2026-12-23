import { useState, type CSSProperties } from "react";
import { Link, useSearchParams } from "react-router";
import { ErrorBlock } from "../components/StatusBlocks";
import { IconBell, IconCrown, IconMoon, IconStore, IconSun, IconSunset, IconTrash } from "../components/icons";
import { deleteAt, DURATIONS, remainingShare, type SavedNumber, type TallyRow } from "../domain/saved";
import { splitDuration } from "../domain/schedule";
import { formatDrawDate, formatTime } from "../domain/time";
import { endingKey } from "../domain/warmth";
import { SaveNumberForm } from "../saved/SaveNumberForm";
import { savedStore } from "../saved/store";
import { useSavedTally } from "../saved/useSavedTally";
import { useNow } from "../hooks/useNow";
import { RELEASE_1_DRAWS } from "../app/release";
import "./saved.css";

function left(ms: number): string {
  if (ms <= 0) return "0:00:00";
  const { h, m, s } = splitDuration(ms);
  return `${Number(h)}:${m}:${s}`;
}

function NotifyButton() {
  const supported = typeof Notification !== "undefined";
  const [state, setState] = useState(supported ? Notification.permission : "unsupported");
  if (!supported) return <p className="card__meta">This browser cannot show notifications. The answer shows here instead.</p>;
  if (state === "granted") return <p className="card__meta"><IconBell className="inline-icon" aria-hidden="true" /> Notifications are on for saved numbers.</p>;
  if (state === "denied") return <p className="card__meta">Notifications are blocked in your browser settings. The answer shows here instead.</p>;
  return (
    <button type="button" className="btn" onClick={() => void Notification.requestPermission().then(setState)}>
      <IconBell aria-hidden="true" /> Notify me when results come in
    </button>
  );
}

const TONE: Record<string, { tone: string; Icon: typeof IconSun }> = Object.fromEntries(
  RELEASE_1_DRAWS.map((d) => [d.id, { tone: d.icon, Icon: d.icon === "sun" ? IconSun : d.icon === "dusk" ? IconSunset : IconMoon }])
);

function Row({ item, row, i }: { item: SavedNumber; row: TallyRow; i: number }) {
  const { draw } = row;
  const { tone, Icon } = TONE[draw.definition.id] ?? { tone: "moon", Icon: IconMoon };
  const hl = endingKey(item.value);
  const href = `/draws/${encodeURIComponent(draw.drawId)}${hl ? `?hl=${hl}` : ""}`;
  return (
    <li className="check" style={{ "--i": i } as CSSProperties} data-tone={tone} data-testid="tally-row" data-kind={row.kind}>
      <span className="check__icon"><Icon aria-hidden="true" /></span>
      <div>
        <b>{draw.definition.name.replace(/^Nagaland /, "")}</b> <small>{formatDrawDate(draw.date, "short")}, {formatTime(draw.at, draw.definition.time_zone)}</small>
        {row.kind === "waiting" ? <p>Waiting for the draw</p> : row.kind === "due" ? <p>Result not out yet</p> : row.kind === "hit" ? (
          <>
            {row.hits.map((h) => (
              <p key={`${h.entry}-${h.tierIndex}`} className="check__hit">{h.tierIndex === 0 ? <IconCrown aria-hidden="true" /> : null}On the result: {h.tierLabel} <b>{h.entry}</b></p>
            ))}
            <Link to={href}>See the full result</Link>
          </>
        ) : (
          <>
            <p>Not on this result</p>
            {row.near.length ? (
              <small>
                Nearby: {row.near.slice(0, 3).map((n) => `${n.entry} (${n.diff > 0 ? "+" : "−"}${Math.abs(n.diff)}, ${n.tierLabel})`).join(", ")}
                {row.near.length > 3 ? ` +${row.near.length - 3} more` : ""}
              </small>
            ) : null}
            <Link to={href}>See the full result</Link>
          </>
        )}
      </div>
    </li>
  );
}

/** Tickets tucked into a wallet, with a lens moving over them. Decorative. */
function WalletArt() {
  return (
    <svg viewBox="0 0 260 130" aria-hidden="true">
      <g className="wallet__t1"><g transform="rotate(-11 100 56)"><rect x="48" y="20" width="110" height="62" rx="8" fill="#ffd9e2" /><path d="M74 20 v62" stroke="#a8486a" strokeDasharray="4 4" strokeWidth="2" /><path d="M86 38 h56 M86 52 h40" stroke="#a8486a" strokeWidth="6" strokeLinecap="round" /></g></g>
      <g className="wallet__t2"><g transform="rotate(8 160 50)"><rect x="104" y="12" width="110" height="62" rx="8" fill="#ffe08c" /><path d="M130 12 v62" stroke="#96610f" strokeDasharray="4 4" strokeWidth="2" /><path d="M142 30 h56 M142 44 h40" stroke="#96610f" strokeWidth="6" strokeLinecap="round" /></g></g>
      <path d="M36 58 h188 a10 10 0 0 1 10 10 v52 a10 10 0 0 1 -10 10 h-188 a10 10 0 0 1 -10 -10 v-52 a10 10 0 0 1 10 -10z" fill="#7a1f2f" /><path d="M34 66 h192 M34 122 h192" stroke="#e7b75a" strokeWidth="2" strokeDasharray="6 5" />
      <path d="M234 80 h-34 a13 13 0 0 0 0 28 h34z" fill="#5b1220" /><circle cx="204" cy="94" r="6" fill="#ffd873" />
    </svg>
  );
}

export function SavedPage() {
  const t = useSavedTally();
  const tick = useNow(1000);
  const [sp] = useSearchParams();
  const prefill = sp.get("n") ?? "";
  return (
    <div className="wallet">
      <header className="wallet__head">
        <WalletArt />
        <h1>Saved numbers</h1>
        <p>Keep your ticket here. We check it when the result comes out.</p>
      </header>

      <SaveNumberForm key={prefill} defs={t.defs} count={t.items.length} prefill={prefill} />

      {t.error ? <ErrorBlock error={t.error} /> : null}

      {t.items.length === 0 ? (
        <p className="wallet__empty" role="status"><b>No saved numbers</b>Your ticket will appear here with its countdown.</p>
      ) : (
        <section aria-labelledby="mine-title">
          <h2 id="mine-title">In your wallet</h2>
          <ul className="saved-list">
            {t.items.map((item) => {
              const rows = t.rows.get(item.id) ?? [];
              const hit = rows.some((r) => r.kind === "hit");
              const share = remainingShare(item, tick);
              const ending = left(deleteAt(item) - tick.getTime());
              return (
                <li key={item.id} className={`keep${hit ? " is-hit" : ""}`} data-testid="saved-item">
                  <div className="keep__face">
                    <b className="keep__value">{item.value}</b>
                    {item.store ? <span className="keep__store" data-testid="saved-store"><IconStore aria-hidden="true" /> {item.store}</span> : null}
                    <span className="keep__meta">
                      {item.draws === "both" ? "All draws" : (t.defs.find((d) => d.id === item.draws)?.name.replace(/^Nagaland /, "") ?? item.draws)}
                      {" · "}
                      {DURATIONS.find((d) => d.id === item.duration)?.label ?? ""}
                    </span>
                    {hit ? <span className="keep__stamp">Found!</span> : null}
                    <button type="button" className="keep__bin" aria-label={`Remove ${item.value}`} onClick={() => savedStore().remove(item.id)}><IconTrash /></button>
                  </div>
                  <div className="keep__time">
                    <span data-testid="saved-expiry">deletes in <b>{ending}</b></span>
                    <div role="progressbar" aria-label={`Time left before ${item.value} is deleted`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share * 100)}>
                      <i style={{ transform: `scaleX(${share})` }} />
                    </div>
                  </div>
                  {rows.length ? (
                    <ol className="checks">{rows.map((r, i) => <Row key={r.draw.drawId} item={item} row={r} i={i} />)}</ol>
                  ) : (
                    <p className="keep__none">No draw of that kind is scheduled in this time.</p>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <footer className="wallet__foot">
        <NotifyButton />
        <p>Kept only on this phone, for up to 48 hours. Numbers are checked while Dear Draw is open, or the next time you open it. Always confirm with the official result.</p>
      </footer>
    </div>
  );
}
