/**
 * The results-only build (Android release 1): published results, draw state and
 * history, nothing else. The Android build sets this at compile time
 * (vite.android.config.ts), so what it switches off is not in that bundle.
 */
export const RESULTS_ONLY: boolean = import.meta.env.VITE_RESULTS_ONLY === "1";
