/**
 * Release 1 scope: the two Nagaland Dear draws named in the brief. Ids are
 * the backend registry ids used throughout the API contract docs; display
 * names, schedules and time zones always come from GET /v1/draw-definitions.
 */
export const RELEASE_1_DRAWS = [
  { id: "nl-dear-1pm", short: "1 PM", icon: "sun" },
  { id: "nl-dear-8pm", short: "8 PM", icon: "moon" }
] as const;

export type Release1DrawId = (typeof RELEASE_1_DRAWS)[number]["id"];

export function isRelease1Draw(id: string): id is Release1DrawId {
  return RELEASE_1_DRAWS.some((d) => d.id === id);
}
