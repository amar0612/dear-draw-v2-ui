/**
 * English catalogue. Hindi and Bengali catalogues are added later with real
 * translators (D8). Official lottery names and ticket identifiers are data,
 * never catalogue entries, and are shown exactly as supplied.
 */
export const en = {
  app: {
    name: "Dear Draw"
  },
  provenance: {
    OFFICIAL_VERIFIED: { label: "Verified", detail: "Verified by the Dear Draw results service: at least two approved sources agree, or an operator or official document confirmed it." },
    PROVISIONAL: { label: "Provisional · Unverified", detail: "Not yet verified. Fewer than two approved sources agree, and this result can still change." },
    MOCK_FIXTURE: { label: "Mock fixture", detail: "Synthetic data generated for development. Not a real lottery result." },
    SIMULATION_UNVALIDATED: { label: "Unvalidated simulation", detail: "Output of a model or simulation without validation evidence." },
    QUARANTINED: { label: "Being checked", detail: "Held back while sources are checked. No numbers are shown until it is resolved." },
    UNKNOWN: { label: "Unknown status", detail: "The status of this information could not be read. Do not rely on it." }
  },
  simulates: "simulates: {{label}}",
  mock: {
    fixtureDate: "Mock fixture dated {{date}} · not a real or current result",
    banner: {
      title: "Synthetic data",
      body: "Everything shown is a mock fixture for development. These are not real draw results and not today's results."
    }
  },
  drawState: {
    published: { label: "Published", detail: "The result is published." },
    pending: { label: "Awaiting result", detail: "No result has been published for this draw yet." },
    under_review: { label: "Being checked", detail: "Sources disagree. The result is being checked and will appear once resolved." },
    withheld: { label: "Being checked", detail: "A result exists but cannot be shown under the publication rules right now." },
    missing: { label: "Missing", detail: "No result was found in time for this draw." },
    cancelled: { label: "Cancelled", detail: "This draw did not take place." }
  },
  sync: {
    pending: "Pending sync",
    syncing: "Syncing",
    synced: "Synced",
    failed: "Sync failed",
    conflict: "Conflict"
  },
  freshness: {
    updated: "Updated {{time}}",
    stale: "May be out of date · updated {{time}}"
  },
  states: {
    loading: "Loading",
    empty: { title: "Nothing here yet", body: "There is nothing to show." },
    error: { title: "Something went wrong", body: "This could not be loaded. Check your connection and try again.", retry: "Try again" },
    offline: { title: "You are offline", body: "Showing the last information saved on this device. It may be out of date." },
    stale: "This information may be out of date.",
    notAvailable: { title: "Not available yet", body: "This part of Dear Draw is not available yet." },
    permissionDenied: { title: "No access", body: "Your account does not have access to this." },
    readOnly: "Read-only: you can view this but not change it.",
    validation: { title: "Please check the highlighted fields", body: "Some information could not be accepted." },
    expired: { title: "No longer available", body: "This record has expired or was deleted." }
  },
  preferences: {
    theme: { label: "Theme", system: "System", light: "Light", dark: "Dark" },
    textSize: { label: "Text size", normal: "Default", large: "Large", larger: "Larger" },
    motion: { label: "Motion", system: "System", reduce: "Reduced", full: "Full" }
  }
} as const;

export type Catalogue = typeof en;
