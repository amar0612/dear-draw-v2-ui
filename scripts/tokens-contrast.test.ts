import { readFileSync } from "node:fs";

const tokensCss = readFileSync("src/styles/tokens.css", "utf8");

// WCAG 2.1 contrast (docs/DESIGN_SYSTEM.md §3: the test is the authority).
function luminance(hex: string): number {
  const ch = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = ch.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
/** `fg` at `alpha` over `bg`, as the badges and banners tint their background. */
function mix(fg: string, bg: string, alpha: number): string {
  const parts = [1, 3, 5].map((i) => Math.round(parseInt(fg.slice(i, i + 2), 16) * alpha + parseInt(bg.slice(i, i + 2), 16) * (1 - alpha)));
  return "#" + parts.map((v) => v.toString(16).padStart(2, "0")).join("");
}

function block(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of text.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6})\s*;/gi)) out[m[1] as string] = (m[2] as string).toLowerCase();
  return out;
}
function between(start: string, end: string): string {
  const s = tokensCss.indexOf(start);
  const e = tokensCss.indexOf(end);
  if (s < 0 || e < 0) throw new Error(`markers ${start} / ${end} not found`);
  return tokensCss.slice(s, e);
}

const themes = {
  light: block(between("THEME:light:start", "THEME:light:end")),
  dark: block(between("THEME:dark:start", "THEME:dark:end"))
};

const TEXT = ["text-primary", "text-secondary", "text-muted", "info-live", "highlight", "status-verified", "status-warning", "status-quarantined", "status-error", "status-unknown"];
const SURFACES = ["surface-canvas", "surface-panel", "surface-elevated"];
const STATUS = ["info-live", "status-verified", "status-warning", "status-quarantined", "status-error", "status-unknown"];

describe.each(Object.entries(themes))("%s theme tokens", (_name, t) => {
  const get = (k: string): string => {
    const v = t[k];
    if (!v) throw new Error(`token --${k} missing`);
    return v;
  };

  it.each(TEXT.flatMap((fg) => SURFACES.map((bg) => [fg, bg] as const)))("%s on %s is at least 4.5:1", (fg, bg) => {
    expect(contrast(get(fg), get(bg))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(STATUS)("%s on its own 10%% tint (badges) is at least 4.5:1", (fg) => {
    for (const bg of ["surface-panel", "surface-canvas"]) expect(contrast(get(fg), mix(get(fg), get(bg), 0.1))).toBeGreaterThanOrEqual(4.5);
  });

  it("text on primary actions is at least 4.5:1", () => {
    expect(contrast(get("action-on-primary"), get("action-primary"))).toBeGreaterThanOrEqual(4.5);
  });

  it("focus rings and control borders are at least 3:1 against surfaces", () => {
    for (const bg of SURFACES) {
      expect(contrast(get("focus-ring"), get(bg))).toBeGreaterThanOrEqual(3);
      expect(contrast(get("border-strong"), get(bg))).toBeGreaterThanOrEqual(3);
    }
  });

  it("keeps the error and quarantined hues distinct, and unknown reserved", () => {
    expect(get("status-error")).not.toBe(get("status-quarantined"));
    expect(new Set(STATUS.map(get)).size).toBe(STATUS.length);
  });
});

it("the System theme's dark values are identical to the explicit dark theme", () => {
  const media = block(between("@media (prefers-color-scheme: dark)", ':root[data-theme="dark"]'));
  expect(media).toEqual(themes.dark);
});

it("light and dark define the same tokens", () => {
  expect(Object.keys(themes.dark).sort()).toEqual(Object.keys(themes.light).sort());
});

it("uses gold only for the highlight token, never for actions or statuses (D15)", () => {
  for (const t of Object.values(themes)) {
    const gold = t.highlight;
    if (!gold) throw new Error("token --highlight missing");
    const others = Object.entries(t).filter(([k]) => k !== "highlight").map(([, v]) => v);
    expect(others).not.toContain(gold);
    // Distinct from the amber warning colour, so a highlight never reads as a status.
    expect(gold).not.toBe(t["status-warning"]);
  }
});
