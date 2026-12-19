import { act, render } from "@testing-library/react";
import { DEFAULT_PREFERENCES, PREFERENCES_KEY, PreferencesProvider, applyPreferences, readPreferences, usePreferences } from "./preferences";

describe("display preferences", () => {
  beforeEach(() => {
    localStorage.clear();
    applyPreferences(DEFAULT_PREFERENCES);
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
    expect(root.dataset.theme).toBeUndefined();

    act(() => { set?.("theme", "dark"); set?.("textScale", "1.3"); set?.("motion", "reduce"); });
    expect(root.dataset.theme).toBe("dark");
    expect(root.dataset.motion).toBe("reduce");
    expect(root.style.getPropertyValue("--text-scale")).toBe("1.3");
    expect(JSON.parse(localStorage.getItem(PREFERENCES_KEY) ?? "{}")).toEqual({ theme: "dark", textScale: "1.3", motion: "reduce" });

    act(() => { set?.("theme", "system"); });
    expect(root.dataset.theme).toBeUndefined();
  });
});
