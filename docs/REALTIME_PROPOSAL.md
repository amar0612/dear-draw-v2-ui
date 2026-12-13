# Proposal: realtime draw updates (not in the v1 contract)

Status: **proposal for the backend team. Nothing is implemented in `dear-draw-v2`.**
The UI already has the client side (`src/api/realtime.ts`), running against the
synthetic mock. In API mode it falls back to polling `GET /v1/draws/{id}` every
30 s while a draw is pending.

## What the UI needs

A one-way stream that says *which draw changed*, and nothing else:

```
GET /v1/events            (text/event-stream, Server-Sent Events)

event: draw.changed
data: {"draw_id":"nl-dear-8pm:2026-12-13"}
```

- **No numbers and no state in the event.** On each event the UI refetches
  `GET /v1/draws/{draw_id}`, `GET /v1/results/latest` and the open result lists.
  All publication rules, response validation and caching therefore stay in the
  existing endpoints, and a forged or replayed event can at most trigger a
  harmless refetch.
- Emitted when a draw's public `draw.state` changes, or when its published
  version or `verification` changes (publication, conflict, correction,
  source approval change).
- A heartbeat comment every ~25 s keeps intermediaries from closing the stream.
  Clients reconnect with `EventSource`'s built-in retry.

## Why SSE rather than WebSockets

One-way, plain HTTP, works through CDNs and the existing CORS allowlist, and
automatic reconnection is built into browsers.

## Cost notes (to be confirmed at deployment approval)

Long-lived connections are the main cost driver on serverless platforms. Options,
cheapest first:

1. **Keep polling** (current fallback). `GET /v1/draws/{id}` is already
   `Cache-Control: public, max-age=60`, so the edge absorbs most requests.
2. **SSE from a single coordinating instance** that fans out publication events
   to connected clients.
3. **Web Push** for people who opt in to notifications (see the PR discussion);
   it also covers users who do not have the page open.

## Open questions for the backend

- Where publication events originate (ingest worker, operator functions,
  source-approval changes) and how they reach the stream.
- Rate limiting and connection caps per client at the edge.
