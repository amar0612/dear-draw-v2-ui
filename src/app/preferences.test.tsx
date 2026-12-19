import { act, render } from "@testing-library/react";
import { DEFAULT_PREFERENCES, PREFERENCES_KEY, PreferencesProvider, applyPreferences, readPreferences, usePreferences } from "./preferences";

describe("display preferences", () => {
  beforeEach(() => {
    localStorage.clear();
    applyPreferences(DEFAULT_PREFERENCES);
  });

  it("defaults to the dark (night) theme (D14)", () => {
    expect(DEFAULT_PREFERENCES.theme).toBe("dark");
    expect(readPreferences(localStorage).theme).toBe("dark");
  });

  it("keeps the browser theme-color in step with the canvas", () => {
    const meta = document.createElement("meta");
    meta.name = "theme-color";
    meta.content = "#000000";
    document.head.append(meta);
    applyPreferences({ ...DEFAULT_PREFERENCES, theme: "light" });
    // jsdom has no stylesheet, so the fallback canvas colour is used.
    expect(meta.content).toBe("#070b14");
    meta.remove();
  });

  it("falls back to defaults for missing, corrupt or unknown values", () => {
    expect(readPreferences(localStorage)).toEqual(DEFAULT_PREFERENCES);
    localStorage.setItem(PREFERENCES_KEY, "{not json");
    expect(readPreferences(localStorage)).toEqual(DEFAULT_PREFERENCES);
    localStorage.setItem(PREFERENCES_KEY, JSON.stringify({ theme: "neon", textScale: "9", motion: 1 }));
    expect(readPreferences(localStorage)).toEqual(DEFAULT_PREFERENCES);
    expect(readPreferences(undefined)).toEqual(DEFAULT_PREFERENCES);
  });

  it("applies theme, motion and text scale to the document and persists them", () => {
    let set: ReturnType<typeof usePreferences>["setPreference"] | undefined;
    function Probe() {
      set = usePreferences().setPreference;
      return null;
    }
    render(<PreferencesProvider><Probe /></PreferencesProvider>);
    const root = document.documentElement;
    expect(root.dataset.theme).toBe("dark");

    act(() => { set?.("theme", "light"); set?.("textScale", "1.3"); set?.("motion", "reduce"); });
    expect(root.dataset.theme).toBe("light");
    expect(root.dataset.motion).toBe("reduce");
    expect(root.style.getPropertyValue("--text-scale")).toBe("1.3");
    expect(JSON.parse(localStorage.getItem(PREFERENCES_KEY) ?? "{}")).toEqual({ theme: "light", textScale: "1.3", motion: "reduce" });

    act(() => { set?.("theme", "system"); });
    expect(root.dataset.theme).toBeUndefined();
  });
});
