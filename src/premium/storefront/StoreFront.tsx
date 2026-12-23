import type { CSSProperties, ReactElement } from "react";
import { BasicScene, ChristmasCrown, ChristmasScene, DiwaliCrown, DiwaliScene, NeonCrown, NeonScene, PalaceCrown, PalaceScene } from "./scenes";
import { themeOf } from "./themes";
import "./storefront.css";

const SCENES: Record<string, () => ReactElement> = { diwali: DiwaliScene, christmas: ChristmasScene, palace: PalaceScene, neon: NeonScene };
const CROWNS: Record<string, () => ReactElement> = { diwali: DiwaliCrown, christmas: ChristmasCrown, palace: PalaceCrown, neon: NeonCrown };

/** The inside of a shop in one theme. Decorative. */
export function Scene({ theme }: { theme: string }) {
  const Inside = SCENES[theme] ?? BasicScene;
  return <Inside />;
}

/** A shop's front, the same for its seller and for customers. Decorative: the page says the same in words. */
export function StoreFront({ name, theme, open, soldOut, tickets, empty = "No tickets hanging now" }: { name: string; theme: string | undefined; open: boolean; soldOut: boolean; tickets: string[]; empty?: string }) {
  const look = themeOf(theme);
  const Crown = CROWNS[look.id];
  return (
    <div className="sf" data-theme={look.id} data-open={open || undefined} aria-hidden="true">
      {Crown ? <Crown /> : null}
      <div className="sf__sign"><span style={{ fontSize: `clamp(0.9375rem, ${Math.max(3.6, Math.min(7, 90 / Math.max(8, name.length || 9)))}vw, 1.75rem)` }}>{name || "Your shop"}</span></div>
      <div className="sf__awning">{Array.from({ length: 11 }, (_, i) => <i key={i} />)}</div>
      <div className="sf__window">
        <Scene theme={look.id} />
        <div className="sf__line">
          {tickets.length ? tickets.slice(0, 3).map((n, i) => <span key={n} style={{ "--i": i } as CSSProperties}>{n}</span>) : <span className="is-empty">{empty}</span>}
        </div>
        {soldOut ? <b className="sf__out">Sold out</b> : null}
        <div className="sf__shutter"><b>Closed</b></div>
      </div>
      <div className="sf__step" />
    </div>
  );
}
