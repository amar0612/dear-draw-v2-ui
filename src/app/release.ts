/**
 * Release 1 scope: Nagaland Dear 1 PM and 8 PM, and Sikkim Dear 6 PM. The 6 PM
 * draw is a Sikkim State draw, kept distinct from the Nagaland records. Ids are
 * the backend registry ids used throughout the API contract docs; display
 * names, schedules and time zones always come from GET /v1/draw-definitions.
 */
export const RELEASE_1_DRAWS = [
  { id: "nl-dear-1pm", short: "1 PM", icon: "sun" },
  { id: "sk-dear-6pm", short: "6 PM", icon: "dusk" },
  { id: "nl-dear-8pm", short: "8 PM", icon: "moon" }
] as const;

export type Release1DrawId = (typeof RELEASE_1_DRAWS)[number]["id"];

export function isRelease1Draw(id: string): id is Release1DrawId {
  return RELEASE_1_DRAWS.some((d) => d.id === id);
}

/** Colour identity per draw: warm "sun" for 1 PM, rose "dusk" for 6 PM, "night" for 8 PM. */
export function toneOf(definitionId: string | undefined): "sun" | "dusk" | "night" | undefined {
  const d = RELEASE_1_DRAWS.find((r) => r.id === definitionId);
  if (!d) return undefined;
  return d.icon === "sun" ? "sun" : d.icon === "dusk" ? "dusk" : "night";
}

/**
 * Preset ticket prefixes ("series"): a two-digit number and a letter, e.g. 67Z.
 * I and O are left out because they read as 1 and 0. Adjust here if the
 * printed tickets use a narrower set.
 */
export const SERIES_NUMBERS: readonly string[] = Array.from({ length: 100 }, (_, i) => String(i).padStart(2, "0"));
export const SERIES_LETTERS: readonly string[] = "ABCDEFGHJKLMNPQRSTUVWXYZ".split("");
