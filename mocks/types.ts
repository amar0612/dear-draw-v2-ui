import type { components } from "../contracts/generated/schema";

type S = components["schemas"];
export type WireHealth = S["Health"];
export type WireDefinition = S["DrawDefinition"];
export type WireResult = S["Result"];
export type WireDraw = S["Draw"];
export type WireSource = S["Source"];
export type WireTier = S["Tier"];
export type WireError = S["Error"];

/** The marker every mock response carries. MockAdapter rejects anything without it. */
export const MOCK_MARKER = "MOCK_FIXTURE";

/** One synthetic HTTP-like response. `body` has the contract's wire shape. */
export interface MockResponse {
  readonly marker: typeof MOCK_MARKER;
  readonly status: number;
  readonly body: unknown;
}
