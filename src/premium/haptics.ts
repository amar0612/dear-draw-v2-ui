/**
 * A short vibration on phones that support it (Android browsers). iPhone
 * browsers do not expose vibration, so there the press animation is the feedback.
 */
export function haptic(pattern: number | number[]) {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(pattern);
  } catch {
    // not allowed here: ignore
  }
}

export const HAPTIC_SOLD = [14, 50, 30];
export const HAPTIC_TAP = 10;
