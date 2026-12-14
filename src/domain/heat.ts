/** Sequential steps of one hue (cyan), from the dark surface up; the last step means "4 or more". */
export const HEAT_STEPS = ["#111a2d", "#14465a", "#1b7489", "#36a9bf", "#8be4f1"] as const;

export function heatColor(count: number): string {
  return HEAT_STEPS[Math.min(count, HEAT_STEPS.length - 1)] ?? HEAT_STEPS[0];
}
