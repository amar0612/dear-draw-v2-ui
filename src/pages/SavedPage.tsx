import { useState, type CSSProperties } from "react";
import { Link, useSearchParams } from "react-router";
import { PageHead } from "../components/PageHead";
import { VerificationBadge } from "../components/Badges";
import { EmptyBlock, ErrorBlock } from "../components/StatusBlocks";
import { IconBell, IconCrown, IconHourglass, IconStore, IconTrash } from "../components/icons";
import { displayVerification } from "../domain/drawView";
import { deleteAt, DURATIONS, remainingShare, type SavedNumber, type TallyRow } from "../domain/saved";
import { splitDuration } from "../domain/schedule";
import { formatDrawDate, formatTime } from "../domain/time";
import { endingKey } from "../domain/warmth";
import { SaveNumberForm } from "../saved/SaveNumberForm";
import { savedStore } from "../saved/store";
import { useSavedTally } from "../saved/useSavedTally";
import { useNow } from "../hooks/useNow";

function left(ms: number): string {
  if (ms <= 0) return "0:00:00";
  const { h, m, s } = splitDuration(ms);
  return `${Number(h)}:${m}:${s}`;
}

function NotifyButton() {
  const supported = typeof Notification !== "undefined";
  const [state, setState] = useState(supported ? Notification.permission : "unsupported");
  if (!supported) return <p className="card__meta">This browser cannot show notifications; results are announced on the page instead.</p>;
  if (state === "granted") return <p className="card__meta"><IconBell className="inline-icon" aria-hidden="true" /> Notifications are on for saved numbers.</p>;
  if (state === "denied") return <p className="card__meta">Notifications are blocked for this site in the browser settings; results are announced on the page instead.</p>;
  return (
    <button type="button" className="btn" onClick={() => void Notification.requestPermission().then(setState)}>
      <IconBell aria-hidden="true" /> Notify me when results come in
    </button>
  );
}

function Row({ item, row, i }: { item: SavedNumber; row: TallyRow; i: number }) {
  const { draw } = row;
  const when = `${formatDrawDate(draw.date, "short")} · ${draw.definition.name.replace(/^Nagaland /, "")} · ${formatTime(draw.at, draw.definition.time_zone)}`;
  const hl = endingKey(item.value);
  const href = `/draws/${encodeURIComponent(draw.drawId)}${hl ? `?hl=${hl}` : ""}`;
  return (
    <li className={`tally tally--${row.kind}`} style={{ "--i": i } as CSSProperties} data-testid="tally-row" data-kind={row.kind}>
      <span className="tally__when">{when}</span>
      {row.kind === "waiting" ? (
        <span className="tally__state"><IconHourglass aria-hidden="true" /> Waiting for the draw</span>
      ) : row.kind === "due" ? (
        <span className="tally__state"><span className="live-dot" aria-hidden="true" /> Result not published yet</span>
      ) : row.kind === "hit" ? (
        <Link to={href} className="tally__out">
          {row.hits.map((h) => (
            <span key={`${h.entry}-${h.tierIndex}`} className={`tally__hit${h.tierIndex === 0 ? " is-crown" : ""}`}>
              {h.tierIndex === 0 ? <IconCrown aria-hidden="true" /> : null}HIT · {h.tierLabel} <small>{h.entry}</small>
            </span>
          ))}
          <VerificationBadge verification={displayVerification(row.result)} compact />
        </Link>
      ) : (
        <Link to={href} className="tally__out">
          <span className="tally__miss">Not on this result</span>
          {row.near.length ? (
            <span className="tally__near">
              Nearby: {row.near.slice(0, 3).map((n) => `${n.entry} (${n.diff > 0 ? "+" : "−"}${Math.abs(n.diff)}, ${n.tierLabel})`).join(", ")}
              {row.near.length > 3 ? ` +${row.near.length - 3} more` : ""}
            </span>
          ) : null}
          <VerificationBadge verification={displayVerification(row.result)} compact />
        </Link>
      )}
    </li>
  );
}

export function SavedPage() {
  const t = useSavedTally();
  const tick = useNow(1000);
  const [sp] = useSearchParams();
  const prefill = sp.get("n") ?? "";
  return (
    <>
      <PageHead
        eyebrow="On this device"
        title="Saved numbers"
        lede="Save a ticket number and it is checked against every result of the draws you choose. A countdown starts as soon as you save it, up to 48 hours; at zero it is deleted."
      />

      <section className="card save-card">
        <SaveNumberForm key={prefill} defs={t.defs} count={t.items.length} prefill={prefill} />
        <NotifyButton />
        <p className="card__meta">
          Saved numbers stay in this browser only. Checks run while Dear Draw is open, in a tab or as the installed app; results that came out while it was closed are checked the next time you open it. Digits are compared as printed, without prize rules: always confirm with the official result.
        </p>
      </section>

      {t.error ? <ErrorBlock error={t.error} /> : null}

      {t.items.length === 0 ? (
        <EmptyBlock title="No saved numbers">Save a number above to have it checked against the next results.</EmptyBlock>
      ) : (
        <ul className="saved-list" aria-label="Saved numbers">
          {t.items.map((item) => {
            const rows = t.rows.get(item.id) ?? [];
            const hits = rows.filter((r) => r.kind === "hit").length;
            const gone = deleteAt(item) - tick.getTime();
            return (
              <li key={item.id} className={`saved hud${hits ? " saved--hit" : ""}`} data-testid="saved-item">
                <div className="saved__head">
                  <div>
                    <span className="saved__value">{item.value}</span>
                    {item.store ? (
                      <span className="saved__store" data-testid="saved-store">
                        <IconStore aria-hidden="true" /> {item.store}
                      </span>
                    ) : null}
                    <span className="saved__meta">
                      {item.draws === "both" ? "Both draws" : (t.defs.find((d) => d.id === item.draws)?.name.replace(/^Nagaland /, "") ?? item.draws)}
                      {" · "}
                      {DURATIONS.find((d) => d.id === item.duration)?.label ?? ""}
                      {" · "}
                      <span data-testid="saved-expiry">deletes in <span className="saved__clock">{left(gone)}</span></span>
                    </span>
                  </div>
                  <div className="saved__actions">
                    {hits ? <span className="saved__score is-hit">{hits} hit{hits === 1 ? "" : "s"}</span> : null}
                    <button type="button" className="btn btn--ghost" aria-label={`Remove ${item.value}`} onClick={() => savedStore().remove(item.id)}>
                      <IconTrash />
                    </button>
                  </div>
                </div>
                <div className="countdown-bar" role="progressbar" aria-label={`Time left before ${item.value} is deleted`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(remainingShare(item, tick) * 100)}>
                  <span style={{ transform: `scaleX(${remainingShare(item, tick)})` }} />
                </div>
                {rows.length ? (
                  <ol className="tally-list">{rows.map((r, i) => <Row key={r.draw.drawId} item={item} row={r} i={i} />)}</ol>
                ) : (
                  <p className="card__meta">No draw of that kind is scheduled in this time.</p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
