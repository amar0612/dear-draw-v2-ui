/**
 * Test-only HTTP scenarios: a fetch stub that records requests, and payloads
 * that break the contract in specific ways. Never imported by production code.
 */
import { handleMockRequest } from "../../mocks";

export interface Recorded {
  readonly url: string;
  readonly init: RequestInit | undefined;
}

export type Reply = { status: number; body?: unknown; contentType?: string } | Error | "hang";

/**
 * A fetch stub. `respond` gets each request URL and returns a reply: a
 * status and JSON body, an Error (network failure), or "hang" (never answers
 * until the request is aborted).
 */
export function stubFetch(respond: (url: string) => Reply) {
  const calls: Recorded[] = [];
  const fn = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = input instanceof Request ? input.url : String(input);
    calls.push({ url, init });
    const r = respond(url);
    if (r instanceof Error) return Promise.reject(r);
    if (r === "hang") {
      return new Promise<Response>((_, reject) => {
        init?.signal?.addEventListener("abort", () => { reject(new DOMException("aborted", "AbortError")); }, { once: true });
      });
    }
    const text = r.body === undefined ? "" : typeof r.body === "string" ? r.body : JSON.stringify(r.body);
    return Promise.resolve(new Response(text, { status: r.status, headers: { "content-type": r.contentType ?? "application/json" } }));
  };
  return { fetch: fn, calls };
}

/** Replays the synthetic API (wire bodies only, without the mock marker), as a real server would send them. */
export function replayMock(url: string): Reply {
  const u = new URL(url);
  const res = handleMockRequest(`${u.pathname}${u.search}`);
  return { status: res.status, body: res.body };
}

type Json = Record<string, unknown>;

/** A valid published draw detail from the synthetic API. */
export function publishedDetail(drawId = "nl-dear-8pm:2026-12-05"): Json {
  return structuredClone(handleMockRequest(`/v1/draws/${drawId}`).body) as Json;
}

/** Contract-breaking variants of a valid draw detail. */
export function brokenDetails(): Record<string, Json> {
  const extraField = publishedDetail();
  (extraField.result as Json).extra = true;
  const mockVerification = publishedDetail();
  (mockVerification.result as Json).verification = "MOCK_FIXTURE";
  const unknownState = publishedDetail();
  (unknownState.draw as Json).state = "approved";
  const badHash = publishedDetail();
  ((badHash.result as Json).provenance as Json).payload_hash = "not-a-hash";
  const missingProvenance = publishedDetail();
  delete (missingProvenance.result as Json).provenance;
  const lowercaseEntry = publishedDetail();
  (((lowercaseEntry.result as Json).tiers as Json[])[0] as Json).entries = ["84h 76357"];
  return {
    extraField, mockVerification, unknownState, badHash, missingProvenance, lowercaseEntry,
    mockEnvelope: { marker: "MOCK_FIXTURE", status: 200, body: publishedDetail() }
  };
}
