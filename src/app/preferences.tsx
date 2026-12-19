import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

/**
 * Device-only display preferences (docs/DESIGN_SYSTEM.md §1, §7). Stored in
 * localStorage: they are not personal data and never leave the device.
 */
export type ThemePreference = "system" | "light" | "dark";
export type TextScale = "1" | "1.15" | "1.3";
export type MotionPreference = "system" | "reduce" | "full";

export interface Preferences {
  theme: ThemePreference;
  textScale: TextScale;
  motion: MotionPreference;
}

/** Dark ("night") is the default look (D14); Light and System stay available in Profile. */
export const DEFAULT_PREFERENCES: Preferences = { theme: "dark", textScale: "1", motion: "system" };
export const PREFERENCES_KEY = "dd.preferences.v1";

const THEMES: readonly ThemePreference[] = ["system", "light", "dark"];
const SCALES: readonly TextScale[] = ["1", "1.15", "1.3"];
const MOTIONS: readonly MotionPreference[] = ["system", "reduce", "full"];

function pick<T extends string>(allowed: readonly T[], value: unknown, fallback: T): T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

export function readPreferences(storage: Pick<Storage, "getItem"> | undefined): Preferences {
  try {
    const raw = storage?.getItem(PREFERENCES_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      theme: pick(THEMES, parsed.theme, DEFAULT_PREFERENCES.theme),
      textScale: pick(SCALES, parsed.textScale, DEFAULT_PREFERENCES.textScale),
      motion: pick(MOTIONS, parsed.motion, DEFAULT_PREFERENCES.motion)
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

/** Reflects preferences on <html>: data-theme, data-motion and --text-scale. */
export function applyPreferences(p: Preferences, root: HTMLElement = document.documentElement): void {
  if (p.theme === "system") delete root.dataset.theme;
  else root.dataset.theme = p.theme;
  if (p.motion === "system") delete root.dataset.motion;
  else root.dataset.motion = p.motion;
  root.style.setProperty("--text-scale", p.textScale);
  // Keep the browser's status-bar colour in step with the canvas.
  const canvas = getComputedStyle(root).getPropertyValue("--surface-canvas").trim();
  root.ownerDocument.querySelector('meta[name="theme-color"]')?.setAttribute("content", canvas || "#070b14");
}

function safeStorage(): Storage | undefined {
  try {
    return typeof window === "undefined" ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

interface PreferencesContextValue {
  preferences: Preferences;
  setPreference: <K extends keyof Preferences>(key: K, value: Preferences[K]) => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<Preferences>(() => readPreferences(safeStorage()));

  useEffect(() => {
    applyPreferences(preferences);
    try {
      safeStorage()?.setItem(PREFERENCES_KEY, JSON.stringify(preferences));
    } catch {
      /* storage full or unavailable: preferences still apply for this visit */
    }
  }, [preferences]);

  const setPreference = useCallback(<K extends keyof Preferences>(key: K, value: Preferences[K]) => {
    setPreferences((prev) => ({ ...prev, [key]: value }));
  }, []);

  const value = useMemo(() => ({ preferences, setPreference }), [preferences, setPreference]);
  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error("usePreferences must be used inside PreferencesProvider");
  return ctx;
}
