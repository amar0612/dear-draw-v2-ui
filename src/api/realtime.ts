/**
 * Realtime nudges. An event says only that a draw changed; it never carries
 * numbers or a state to display. On an event the UI refetches that draw
 * (and the lists) through the documented contract endpoints, so every rule
 * about draw.state and verification still applies to what is shown.
 *
 * The v1 contract has no push endpoint, so API mode has no RealtimeSource
 * and falls back to polling. docs/REALTIME_PROPOSAL.md describes the
 * endpoint the backend would need.
 */
export interface DrawChanged {
  draw_id: string;
}

export interface RealtimeSource {
  subscribe(listener: (e: DrawChanged) => void): () => void;
}
