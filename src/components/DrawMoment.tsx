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
import { Fireworks } from "./show/Fireworks";
import { Machine } from "./show/Machine";
import { setSoundOn, ShowSound, soundOn } from "./show/sound";
import { StageArt } from "./stage/StageArt";
import "./stage/stage.css";
import "./show/show.css";

const calm = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const PAGE = 25;
const BALL_GAP = 0.2;
const COLOURS: Record<Metal, readonly string[]> = {
  gold: ["#ffc93c", "#ff9f1c", "#fff0b3"],
  echo: ["#ffc93c", "#ff9f1c", "#fff0b3"],
  silver: ["#c9d6ea", "#8fa6c9", "#f4f8ff"],
  bronze: ["#e8935a", "#c4662f", "#ffd0ae"],
  jade: ["#37d399", "#12a172", "#b6f7dd"],
  sapphire: ["#5aa9ff", "#3b6fe0", "#bfe0ff"]
};

/** One screen of the show: part of a tier, or the headline. */
interface Beat { tier: Tier; metal: Metal; entries: string[]; from: number; ms: number }

/** Rows of a pyramid with the point on top: 10 numbers stand as 1, 2, 3, 4. */
function pyramid(entries: string[]): string[][] {
  let width = 1;
  while ((width * (width + 1)) / 2 < entries.length) width++;
  const rows: string[][] = [];
  let end = entries.length;
  for (let w = width; end > 0; w--) {
    const start = Math.max(0, end - Math.max(1, w));
    rows.unshift(entries.slice(start, end));
    end = start;
  }
  return rows;
}

/**
 * The draw as a show: lowest tier first, the first tier last. Balls drop from
 * the drum, long tiers turn over on a board 25 at a time, and the headline
 * opens one character at a time. It only ever receives a published Result
 * (see toDrawView) and draws only its real entries; a character still to
 * open is a star. A tier that repeats the headline's digits is held back for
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
        if (tier.entries.length <= 10) return [{ tier, metal, entries: tier.entries, from: 0, ms: 2000 + tier.entries.length * BALL_GAP * 1000 }];
        return Array.from({ length: Math.ceil(tier.entries.length / PAGE) }, (_, p) => ({ tier, metal, entries: tier.entries.slice(p * PAGE, (p + 1) * PAGE), from: p * PAGE, ms: 2300 })).reverse();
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

  const beat = beats[at];
  const final = at >= finale;
  const done = final && opened >= longest;

  useEffect(() => {
    if (final) return;
    const t = setTimeout(() => setAt((a) => a + 1), beat?.ms ?? 0);
    return () => clearTimeout(t);
  }, [at, final, beat]);

  useEffect(() => {
    if (!final || done) return;
    const t = setTimeout(() => setOpened((n) => n + 1), opened === 0 ? 1500 : opened >= longest - 2 ? 850 : 480);
    return () => clearTimeout(t);
  }, [final, done, opened, longest]);

  // Sound and vibration follow the show; both are extras.
  useEffect(() => {
    if (!sound) return;
    const s = (audio.current ??= new ShowSound());
    if (!final && beat) s.pops(Math.min(beat.entries.length, 12), beat.entries.length > 10 ? 0.07 : BALL_GAP);
  }, [sound, at, final, beat]);
  useEffect(() => {
    if (!final || opened === 0 || calm()) return;
    haptic(done ? [60, 60, 60, 60, 220] : 18);
    if (!sound) return;
    const s = (audio.current ??= new ShowSound());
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
    if (!final) setAt((a) => a + 1);
    else setOpened(longest);
  }, [final, longest]);

  if (!beat) return null;
  const tone = toneOf(result.definition_id) ?? "night";
  const paged = beat.tier.entries.length > 10;
  const rows = final || paged ? [] : pyramid(beat.entries);
  const total = beat.entries.length;
  let n = 0;

  // Portalled to <body>: ancestors with backdrop-filter would otherwise confine a fixed overlay.
  return createPortal(
    <div className={`show${done ? " is-done" : ""}`} data-metal={beat.metal} role="dialog" aria-modal="true" aria-labelledby="moment-title" ref={dialogRef} tabIndex={-1} data-testid="draw-moment">
      <div className="stage show__scene" data-tone={tone} aria-hidden="true"><StageArt tone={tone} /></div>
      <span className="show__beams" aria-hidden="true"><i /><i /><i /></span>
      {done ? <><span className="show__glow" aria-hidden="true"><i className="show__rays" /></span>{calm() ? null : <Fireworks />}</> : null}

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
        {done ? <IconCrown className="show__crown" aria-hidden="true" /> : <Machine colours={COLOURS[beat.metal]} wild={final} />}
        <h2 id="moment-title" key={beat.tier.id}>{beat.tier.label}</h2>

        {final ? (
          <>
            <p className="show__sub">{done ? "The winning number" : "And the number is…"}</p>
            {beat.entries.map((e) => (
              <Link key={e} to={`${numberPath(e)}?from=${encodeURIComponent(result.draw_id)}`} className="show__prize" onClick={(ev) => { ev.stopPropagation(); onClose(); }} data-testid="moment-headline">
                <span className="visually-hidden">{e}</span>
                <span className="show__chars" aria-hidden="true">
                  {[...e].map((ch, i) => ch === " " ? <i key={i} /> : <b key={`${i}-${i < opened}`} className={i < opened ? "is-open" : i === opened ? "is-next" : ""}>{i < opened ? ch : "★"}</b>)}
                </span>
              </Link>
            ))}
            {done ? echoes.map((t) => <p key={t.id} className="show__echo"><span>{t.label}</span> <b>{t.entries.join(", ")}</b></p>) : null}
          </>
        ) : paged ? (
          <>
            <p className="show__sub">{beat.from + 1}–{beat.from + total} of {beat.tier.entries.length}</p>
            <ul className="show__board">
              {beat.entries.map((e, i) => <li key={`${beat.from}-${i}`} style={{ "--i": (i % 5) + Math.floor(i / 5) } as CSSProperties}>{e}</li>)}
            </ul>
          </>
        ) : (
          <>
            <p className="show__sub">{total} {total === 1 ? "number" : "numbers"}</p>
            <div className="show__pyramid" key={beat.tier.id}>
              {rows.map((row, r) => (
                <ul key={r}>
                  {row.map((e) => { const i = total - 1 - n++; return <li key={e} style={{ "--d": `${(i * BALL_GAP).toFixed(2)}s`, "--r": r } as CSSProperties}>{e}</li>; })}
                </ul>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="show__actions">
        {done ? (
          <>
            <Link className="btn btn--primary" to={`/draws/${encodeURIComponent(result.draw_id)}`} onClick={onClose}>View full result</Link>
            {calm() ? null : <button type="button" className="btn" onClick={() => { setOpened(0); setAt(0); }}><IconRefresh aria-hidden="true" /> Watch again</button>}
          </>
        ) : (
          <button type="button" className="btn" onClick={() => { setAt(finale); if (final) setOpened(longest); }}>{final ? "Show it now" : "Skip to 1st prize"}</button>
        )}
      </div>
      <p className="show__note">{mode === "mock" ? "Synthetic demo data. Not a real lottery result." : done ? "" : "Tap anywhere to go faster"}</p>
    </div>,
    document.body
  );
}
