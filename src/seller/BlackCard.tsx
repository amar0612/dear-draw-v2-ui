import { useEffect, useRef, useState } from "react";
import { formatRupees, round2 } from "../ledger/domain";
import { useTilt } from "../premium/tilt";

const stillPhone = () => !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const signed = (n: number) => `${n > 0 ? "+" : ""}${formatRupees(n)}`;

/** Runs up to the amount once, then stays exact. Screen readers only get the final amount. */
function RunningAmount({ value }: { value: number }) {
  const [part, setPart] = useState(() => (stillPhone() ? 1 : 0));
  useEffect(() => {
    if (stillPhone()) return;
    let frame = 0;
    let start: number | null = null;
    const tick = (t: number) => {
      start ??= t;
      const x = Math.min(1, (t - start) / 1100);
      setPart(1 - (1 - x) ** 4);
      if (x < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);
  const whole = Number.isInteger(round2(value));
  return (
    <>
      <span aria-hidden="true">{signed(part === 1 ? value : whole ? Math.round(value * part) : round2(value * part))}</span>
      <span className="visually-hidden">{signed(value)}</span>
    </>
  );
}

/** A matte black card with the shop's name and profit. Light crosses it as the phone tilts. */
export function BlackCard({ name, profit, when, sold }: { name: string; profit: number; when: string; sold: number }) {
  const ref = useRef<HTMLElement>(null);
  const tilt = useTilt(4);
  useEffect(() => {
    if (stillPhone()) return;
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.gamma === null) return;
      ref.current?.style.setProperty("--mx", `${(50 + Math.max(-35, Math.min(35, e.gamma)) * 1.6).toFixed(1)}%`);
    };
    window.addEventListener("deviceorientation", onTilt);
    return () => window.removeEventListener("deviceorientation", onTilt);
  }, []);
  return (
    <section className="blackcard" aria-labelledby="sl-title" ref={ref} {...tilt}>
      <svg className="blackcard__lines" viewBox="0 0 200 200" aria-hidden="true">
        {Array.from({ length: 24 }, (_, i) => <ellipse key={i} cx="100" cy="100" rx="98" ry="34" transform={`rotate(${i * 7.5} 100 100)`} />)}
      </svg>
      <header>
        <h1 id="sl-title">Shop ledger</h1>
        <p className="blackcard__name">{name}</p>
      </header>
      <div className="blackcard__sum">
        <p>{profit < 0 ? "Loss" : "Profit"}</p>
        <b data-testid="sl-profit"><RunningAmount key={when} value={profit} /></b>
      </div>
      <footer><span>{when}</span><span>{sold.toLocaleString("en-IN")} sold</span></footer>
    </section>
  );
}
