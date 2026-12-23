import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router";
import { useApiRuntime } from "../api/context";
import type { Result, Tier } from "../api/types";
import { toneOf } from "../app/release";
import { numberPath } from "../domain/numberHistory";
import { tierMetals, type Metal } from "../domain/tierStyle";
import { formatDrawDate } from "../domain/time";
import { haptic } from "../premium/haptics";
import { IconClose, IconCrown, IconMute, IconRefresh, IconSound } from "./icons";
import { Scene } from "./show/Scene";
import { setSoundOn, ShowSound, soundOn } from "./show/sound";
import "./show/show.css";

const calm = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const PAGE = 25;
const GAP = 0.13;
/** How long a set takes to float away while the next one rises. */
const LEAVE_MS = 1100;
/** Time to take in the place before the first numbers arrive. */
const ARRIVE_MS = 1700;
/** Each draw happens somewhere of its own. */
const PLACE = {
  sun: { name: "Kite day", where: "above a Nagaland village", opening: "Raising the winning number" },
  dusk: { name: "Ropeway ride", where: "through the Sikkim peaks", opening: "Bringing in the winning number" },
  night: { name: "Lantern night", where: "out on the lake", opening: "Lighting the winning number" }
} as const;

/** One screen of the show: part of a tier, or the headline. */
interface Beat { tier: Tier; metal: Metal; entries: string[]; from: number; ms: number }

/** Balanced rows: 10 lanterns hang as 3, 4, 3; longer sets as fives. */
function formation(entries: string[]): string[][] {
  if (entries.length === 10) return [entries.slice(0, 3), entries.slice(3, 7), entries.slice(7)];
  const width = entries.length > 10 ? 5 : entries.length <= 4 ? 4 : Math.ceil(entries.length / 2);
  return Array.from({ length: Math.ceil(entries.length / width) }, (_, i) => entries.slice(i * width, (i + 1) * width));
}

/** One set of numbers: on kites, in cable cars or on lanterns, depending on the draw. */
function Flock({ beat, leaving = false, wait = 0 }: { beat: Beat; leaving?: boolean; wait?: number }) {
  let n = 0;
  return (
    <div className={`flock${leaving ? " is-leaving" : ""}${beat.entries.length > 10 ? " flock--many" : ""}`} data-metal={beat.metal} aria-hidden={leaving || undefined}>
      {formation(beat.entries).map((row, r) => (
        <ul key={r}>
          {row.map((e) => { const i = n++; return <li key={i} style={{ "--d": `${(wait + i * (beat.entries.length > 10 ? GAP / 3 : GAP)).toFixed(2)}s`, "--b": `${-(i * 0.7) % 4}s` } as CSSProperties}><span>{e}</span></li>; })}
        </ul>
      ))}
    </div>
  );
}

/**
 * The draw as a journey, lowest tier first and the first tier last: a kite
 * day at 1 PM, a cable-car ride at 6 PM, a lantern lake at 8 PM. Numbers
 * arrive a set at a time, long tiers 25 at a time, and the place changes as
 * the draw goes on. The headline opens one character at a time. It only ever receives a published Result
 * (see toDrawView) and draws only its real entries; one still
 * to open is blank. A tier that repeats the headline's digits is held back for
 * the end. It can be sped up, skipped or closed at any time, and with reduced
 * motion it opens on the final screen.
 */
export function DrawMoment({ result, onClose }: { result: Result; onClose: () => void }) {
  const { mode } = useApiRuntime();
  const beats = useMemo<Beat[]>(() => {
    const metals = tierMetals(result);
    return result.tiers
      .flatMap((tier, i): Beat[] => {
        const metal = metals[i] ?? "sapphire";
        if (metal === "echo") return [];
        if (i === 0) return [{ tier, metal, entries: tier.entries, from: 0, ms: 0 }];
        if (tier.entries.length <= 10) return [{ tier, metal, entries: tier.entries, from: 0, ms: 3000 + tier.entries.length * GAP * 1000 }];
        return Array.from({ length: Math.ceil(tier.entries.length / PAGE) }, (_, p) => ({ tier, metal, entries: tier.entries.slice(p * PAGE, (p + 1) * PAGE), from: p * PAGE, ms: 3700 })).reverse();
      })
      .reverse();
  }, [result]);
  const echoes = useMemo(() => { const m = tierMetals(result); return result.tiers.filter((_, i) => m[i] === "echo"); }, [result]);
  const stops = [...new Set(beats.map((b) => b.tier))];

  const finale = beats.length - 1;
  const longest = Math.max(0, ...(result.tiers[0]?.entries ?? []).map((e) => e.length));
  const [at, setAt] = useState(() => (calm() ? finale : 0));
  const [opened, setOpened] = useState(() => (calm() ? longest : 0));
  const [sound, setSound] = useState(soundOn);
  const audio = useRef<ShowSound | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  const [gone, setGone] = useState<Beat | null>(null);

  const beat = beats[at];
  const tone = toneOf(result.definition_id) ?? "night";
  const final = at >= finale;
  const done = final && opened >= longest;

  useEffect(() => {
    if (final) return;
    const t = setTimeout(() => { setGone(beat ?? null); setAt((a) => a + 1); }, (beat?.ms ?? 0) + (at === 0 ? ARRIVE_MS : 0));
    return () => clearTimeout(t);
  }, [at, final, beat]);
  useEffect(() => {
    if (!gone) return;
    const t = setTimeout(() => setGone(null), LEAVE_MS);
    return () => clearTimeout(t);
  }, [gone]);

  useEffect(() => {
    if (!final || done) return;
    const t = setTimeout(() => setOpened((n) => n + 1), opened === 0 ? 1500 : opened >= longest - 2 ? 850 : 480);
    return () => clearTimeout(t);
  }, [final, done, opened, longest]);

  // Sound and vibration follow the show; both are extras.
  useEffect(() => {
    if (!sound) { audio.current?.close(); audio.current = null; return; }
    const s = (audio.current ??= new ShowSound(tone));
    if (!final && beat) s.bells(Math.min(beat.entries.length, 10), GAP);
  }, [sound, at, final, beat, tone]);
  useEffect(() => {
    if (!final || opened === 0 || calm()) return;
    haptic(done ? [60, 60, 60, 60, 220] : 18);
    if (!sound) return;
    const s = (audio.current ??= new ShowSound(tone));
    if (done) s.fanfare(); else s.step(opened);
    // Turning sound on later should not replay a step.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [final, opened, done]);
  useEffect(() => () => { audio.current?.close(); audio.current = null; }, []);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
  }, [onClose]);

  const faster = useCallback(() => {
    if (!final) { setGone(beat ?? null); setAt((a) => a + 1); }
    else setOpened(longest);
  }, [final, longest, beat]);

  if (!beat) return null;
  const total = beat.entries.length;

  // Portalled to <body>: ancestors with backdrop-filter would otherwise confine a fixed overlay.
  return createPortal(
    <div className={`show${done ? " is-done" : ""}`} data-tone={tone} data-metal={beat.metal} role="dialog" aria-modal="true" aria-labelledby="moment-title" ref={dialogRef} tabIndex={-1} data-testid="draw-moment">
      <Scene tone={tone} fill={at / Math.max(1, finale)} finale={done} still={calm()} />
      {at === 0 && !final ? <p className="show__place" aria-hidden="true"><b>{PLACE[tone].name}</b>{PLACE[tone].where}</p> : null}

      <div className="show__top">
        <button type="button" className="show__round" aria-pressed={sound} aria-label="Sound" onClick={() => { setSoundOn(!sound); setSound(!sound); }}>
          {sound ? <IconSound /> : <IconMute />}
        </button>
        <p><b>{result.draw_name}</b>{formatDrawDate(result.draw_date)}</p>
        <button type="button" className="show__round" onClick={onClose} aria-label="Close"><IconClose /></button>
      </div>
      <ol className="show__pips" aria-label="Prize tiers">
        {stops.map((t) => (
          <li key={t.id} className={t === beat.tier ? "is-active" : stops.indexOf(t) < stops.indexOf(beat.tier) ? "is-past" : ""} aria-current={t === beat.tier ? "step" : undefined}>
            <span className="visually-hidden">{t.label}</span>
          </li>
        ))}
      </ol>

      <div className="show__main" onClick={done ? undefined : faster}>
        <div className="show__title" key={beat.tier.id}>
          {final ? <IconCrown aria-hidden="true" /> : null}
          <h2 id="moment-title">{beat.tier.label}</h2>
          <p>{final ? (done ? "The winning number" : PLACE[tone].opening) : total < beat.tier.entries.length ? `${beat.from + 1}–${beat.from + total} of ${beat.tier.entries.length}` : `${total} ${total === 1 ? "number" : "numbers"}`}</p>
        </div>

        <div className="show__sky">
          {gone ? <Flock key={`${gone.tier.id}-${gone.from}`} beat={gone} leaving /> : null}
          {final ? (
            <div className="prize-row">
              {beat.entries.map((e) => (
                <Link key={e} to={`${numberPath(e)}?from=${encodeURIComponent(result.draw_id)}`} className="prize-row__link" onClick={(ev) => { ev.stopPropagation(); onClose(); }} data-testid="moment-headline">
                  <span className="visually-hidden">{e}</span>
                  <span className="prize-row__chars" aria-hidden="true">
                    {tone === "dusk" ? <svg className="cable" viewBox="0 0 100 24" preserveAspectRatio="none"><path d="M-20 -23 Q50 71 120 -23" /></svg> : null}
                    {[...e].map((ch, i) => {
                      if (ch === " ") return <i key={i} />;
                      const lift = Math.sin((Math.PI * i) / Math.max(1, e.length - 1));
                      return <b key={i} className={i < opened ? "is-lit" : i === opened ? "is-next" : ""} style={{ "--lift": lift.toFixed(3), "--b": `${-i * 0.5}s` } as CSSProperties}><span>{i < opened ? ch : ""}</span></b>;
                    })}
                  </span>
                </Link>
              ))}
              {done ? echoes.map((t) => <p key={t.id} className="show__echo"><span>{t.label}</span> <b>{t.entries.join(", ")}</b></p>) : null}
            </div>
          ) : <Flock key={`${beat.tier.id}-${beat.from}`} beat={beat} wait={at === 0 ? ARRIVE_MS / 1000 : 0} />}
        </div>
      </div>

      <div className="show__actions">
        {done ? (
          <>
            <Link className="btn btn--primary" to={`/draws/${encodeURIComponent(result.draw_id)}`} onClick={onClose}>View full result</Link>
            {calm() ? null : <button type="button" className="btn" onClick={() => { setGone(null); setOpened(0); setAt(0); }}><IconRefresh aria-hidden="true" /> Watch again</button>}
          </>
        ) : (
          <button type="button" className="btn" onClick={() => { setGone(final ? null : beat); setAt(finale); if (final) setOpened(longest); }}>{final ? "Show it now" : "Skip to 1st prize"}</button>
        )}
      </div>
      <p className="show__note">{mode === "mock" ? "Synthetic demo data. Not a real lottery result." : done ? "" : "Tap anywhere to go faster"}</p>
    </div>,
    document.body
  );
}
