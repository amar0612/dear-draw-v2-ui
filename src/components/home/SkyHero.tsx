import { useRef, memo, type CSSProperties, type ReactNode } from "react";
import { useRestOffscreen } from "../../hooks/useRestOffscreen";
import type { DrawDefinition } from "../../api/types";
import { RELEASE_1_DRAWS } from "../../app/release";
import { dayOfWeek, todayIn, zonedToUtcIso } from "../../domain/time";
import { previousScheduled, soonest } from "../../domain/schedule";
import { useNow } from "../../hooks/useNow";
import { useResultText } from "../../i18n/format";
import { Countdown } from "../Countdown";
import { IconCheck } from "../icons";

/** The stretch of the day drawn as the sky's arc, in local hours. */
const FROM = 9;
const TO = 22;

type Phase = "dawn" | "day" | "dusk" | "night";
const phaseOf = (h: number): Phase => (h < 5 || h >= 18.5 ? "night" : h < 8 ? "dawn" : h < 16 ? "day" : "dusk");
const greetingOf = (h: number) => (h < 4 || h >= 17 ? "r.evening" : h < 12 ? "r.morning" : "r.afternoon");

function localHours(now: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return get("hour") + get("minute") / 60;
}

/** Position on the arc for a share of the way across, 0 to 1. */
const at = (p: number) => ({ left: `${(8 + p * 84).toFixed(2)}%`, top: `${((1 - 4 * p * (1 - p)) * 100).toFixed(2)}%` });
const share = (h: number) => Math.min(1, Math.max(0, (h - FROM) / (TO - FROM)));

const WINDOWS: [number, number][] = [
  [92, 112], [104, 118], [210, 104], [222, 110], [300, 121], [428, 108], [440, 113], [452, 106], [498, 124], [560, 104], [571, 110], [584, 103],
  [640, 119], [655, 112], [668, 116], [742, 108], [756, 113], [840, 122], [902, 106], [915, 112], [1010, 118], [1080, 108], [1094, 113]
];
const STARS = Array.from({ length: 34 }, (_, i) => ({ x: (i * 61.8) % 100, y: (i * 37.3) % 62, d: (i % 7) * 0.6 }));

/** The hills never change with the clock, so they are drawn once; the time of day only changes their colours. */
const Hills = memo(function Hills() {
  return (
    <svg className="sky__hills" viewBox="0 0 1200 170" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="sky-snow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="sky__snow" />
          <stop offset="0.3" className="sky__snow" stopOpacity="0.55" />
          <stop offset="0.55" className="sky__far" />
        </linearGradient>
      </defs>
      <path fill="url(#sky-snow)" d="M0 92 L70 58 L118 80 L190 34 L232 62 L282 44 L350 86 L418 52 L462 68 L528 18 L566 46 L598 30 L650 70 L706 42 L752 66 L828 22 L880 60 L930 46 L1004 84 L1070 50 L1130 74 L1200 48 V170 H0Z" />
      <path className="sky__mid" d="M0 112 C70 84 130 92 196 100 S318 122 392 104 S510 78 588 96 S716 122 790 104 S912 80 990 102 S1130 120 1200 94 V170 H0Z" />
      <g className="sky__windows">{WINDOWS.map(([x, y], i) => <rect key={x} x={x} y={y} width="3.4" height="4.4" rx="0.6" style={{ "--d": `${(i % 6) * 0.9}s` } as CSSProperties} />)}</g>
      <path className="sky__near" d="M0 140 C96 118 190 128 280 138 S450 150 540 134 S700 122 800 138 S1010 152 1200 126 V170 H0Z" />
    </svg>
  );
});

function NextDraw({ definitions, timeZone }: { definitions: DrawDefinition[]; timeZone: string }) {
  const { t } = useResultText();
  const now = useNow(1000);
  const next = soonest(definitions, now);
  if (!next) return null;
  const tomorrow = next.date !== todayIn(timeZone, now);
  return (
    <div className="sky__next" data-testid="next-draw">
      <p>
        <span>{t(tomorrow ? "r.nextTomorrow" : "r.next")}</span>
        <b>{next.definition.name}</b>
      </p>
      <Countdown at={next.at} from={previousScheduled(next.definition, new Date(Date.parse(next.at) - 1000))?.at ?? null} now={now} timeZone={next.definition.time_zone} size="sm" />
    </div>
  );
}

/**
 * Top of the homepage: hill country under the sky as it is now where the
 * draws are held. The sun or moon crosses the day's draws, which light up as
 * their time passes. It shows schedule times only, never a result.
 */
export function SkyHero({ definitions, timeZone, action }: { definitions: DrawDefinition[]; timeZone: string; action?: ReactNode }) {
  const { t, date } = useResultText();
  const scene = useRef<HTMLElement>(null);
  useRestOffscreen(scene);
  const now = useNow(30_000);
  const hours = localHours(now, timeZone);
  const phase = phaseOf(hours);
  const today = todayIn(timeZone, now);
  const moon = hours >= 17.5 || hours < 5;
  // After the last draw the moon crosses the sky once more, until morning.
  const body = hours >= TO || hours < 5 ? ((hours - TO + 24) % 24) / 7 : share(hours);
  const next = soonest(definitions, now);

  return (
    <header ref={scene} className="sky" data-phase={phase}>
      <div className="sky__stars" aria-hidden="true">
        {STARS.map((s) => <i key={s.x} style={{ left: `${s.x}%`, top: `${s.y}%`, "--d": `${s.d}s` } as CSSProperties} />)}
      </div>
      <div className="sky__clouds" aria-hidden="true"><i /><i /><i /></div>
      <div className="sky__head">
        <p className="sky__hello">{t(greetingOf(hours))} · {date(today)}</p>
        <h1>{t("r.heroTitle")}</h1>
        <p className="sky__lede">{t("r.heroLede")}</p>
      </div>
      {action}
      <Hills />
      <div className="sky__arc" aria-hidden="true">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M8 100 Q50 -100 92 100" vectorEffect="non-scaling-stroke" /></svg>
        <span className={`sky__body${moon ? " is-moon" : ""}`} style={at(body)} />
        {definitions.map((d) => {
          if (!d.schedule?.days_of_week.includes(dayOfWeek(today))) return null;
          const [h = 0, m = 0] = d.schedule.local_time.split(":").map(Number);
          const done = Date.parse(zonedToUtcIso(today, d.schedule.local_time, d.time_zone)) <= now.getTime();
          const isNext = next?.definition.id === d.id && next.date === today;
          return (
            <span key={d.id} className={`sky__mark${done ? " is-done" : ""}${isNext ? " is-next" : ""}`} style={at(share(h + m / 60))}>
              <i>{done ? <IconCheck /> : null}</i>
              <b>{RELEASE_1_DRAWS.find((r) => r.id === d.id)?.short}</b>
            </span>
          );
        })}
      </div>
      <NextDraw definitions={definitions} timeZone={timeZone} />
    </header>
  );
}
