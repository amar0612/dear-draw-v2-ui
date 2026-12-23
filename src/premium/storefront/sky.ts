export const istHour = (ms: number) => new Date(ms + 5.5 * 3600_000).getUTCHours();
export function skyAt(ms: number): "day" | "dusk" | "night" {
  const h = istHour(ms);
  return h >= 18 || h < 5 ? "night" : h >= 16 || h < 7 ? "dusk" : "day";
}
