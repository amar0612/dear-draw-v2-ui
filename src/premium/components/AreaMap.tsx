import { lazy, Suspense, useState, type ComponentProps } from "react";
import { DemoMap } from "./DemoMap";

const RealMap = lazy(() => import("./RealMap").then((m) => ({ default: m.RealMap })));

function hasWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") ?? c.getContext("webgl"));
  } catch {
    return false;
  }
}

type Props = ComponentProps<typeof DemoMap>;

/**
 * The real 3D map when the device can draw it, else the drawn demo map.
 * If the tiles cannot load (offline, or blocked where the page is hosted)
 * it switches to the drawn map too.
 */
export function AreaMap(props: Props) {
  const [real, setReal] = useState(() => typeof window !== "undefined" && hasWebGL());
  if (!real) return <DemoMap {...props} />;
  return (
    <Suspense fallback={<div className="demo-map real-map"><div className="real-map__loading">Loading map…</div></div>}>
      <RealMap {...props} onFail={() => setReal(false)} />
    </Suspense>
  );
}
