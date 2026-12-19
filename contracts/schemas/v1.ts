/**
 * Runtime schemas for the public results API v1 (contracts/openapi-v1.json).
 *
 * Hand-written to mirror the OpenAPI component schemas exactly: every object
 * is strict (the contract sets additionalProperties: false), and every
 * pattern, enum, bound and nullable field is copied from the contract.
 * test/contract/schemas.test.ts checks that the inferred types equal the
 * generated ones and that Zod and Ajv agree on every fixture, so the two
 * cannot drift apart. `zod/mini` keeps the runtime small on low-end phones. Never relax a schema to accept a payload the contract
 * forbids: a payload that fails here is an error, not a partial success.
 */
import * as z from "zod/mini";

const DEFINITION_ID = /^[a-z0-9][a-z0-9-]{2,60}$/;
const DRAW_ID = /^[a-z0-9][a-z0-9-]{2,60}:[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const DATE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const INSTANT = /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$/;
const CURSOR = /^[A-Za-z0-9_-]{1,512}$/;

export const PATTERNS = { DEFINITION_ID, DRAW_ID, DATE, INSTANT, CURSOR } as const;

export const ErrorCode = z.enum(["invalid_parameter", "not_found", "method_not_allowed", "service_unavailable", "internal_error"]);

export const ErrorBody = z.strictObject({
  error: z.strictObject({
    code: ErrorCode,
    message: z.string().check(z.maxLength(200))
  })
});

export const Health = z.strictObject({
  status: z.enum(["ok", "unavailable"]),
  api_version: z.literal("1.0.0"),
  database: z.enum(["ok", "unavailable"])
});

export const State = z.strictObject({
  code: z.string().check(z.regex(/^[A-Z]{2}$/)),
  name: z.string()
});

export const Schedule = z.strictObject({
  local_time: z.string().check(z.regex(/^[0-9]{2}:[0-9]{2}$/)),
  days_of_week: z.array(z.int().check(z.minimum(0), z.maximum(6))).check(z.minLength(1), z.maxLength(7)),
  effective_from: z.string().check(z.regex(DATE))
});

export const DrawDefinition = z.strictObject({
  id: z.string().check(z.regex(DEFINITION_ID)),
  state: State,
  lottery: z.string(),
  name: z.string(),
  time_zone: z.string(),
  status: z.enum(["active", "paused"]),
  schedule: z.nullable(Schedule)
});

export const DrawDefinitionList = z.strictObject({ data: z.array(DrawDefinition) });

export const Tier = z.strictObject({
  id: z.string().check(z.regex(/^[a-z][a-z0-9_]{0,30}$/)),
  label: z.string(),
  ordered: z.boolean(),
  entries: z.array(z.string().check(z.regex(/^[0-9A-Z ]{1,20}$/))).check(z.minLength(1))
});

export const Source = z.strictObject({
  id: z.string(),
  name: z.string(),
  authority: z.enum(["official", "secondary", "internal"]),
  medium: z.enum(["api", "html", "pdf", "manual", "legacy_archive"])
});

export const Provenance = z.strictObject({
  version: z.int().check(z.minimum(1)),
  payload_hash: z.string().check(z.regex(/^[0-9a-f]{64}$/)),
  verification_level: z.enum(["single_source", "multi_source", "manual_verified", "official_document"]),
  established_at: z.string().check(z.regex(INSTANT)),
  established_by: z.enum(["rules", "operator"]),
  basis_observation_count: z.int().check(z.minimum(0)),
  sources: z.array(Source)
});

export const Result = z.strictObject({
  draw_id: z.string().check(z.regex(DRAW_ID)),
  definition_id: z.string().check(z.regex(DEFINITION_ID)),
  state: State,
  lottery: z.string(),
  draw_name: z.string(),
  time_zone: z.string(),
  draw_date: z.string().check(z.regex(DATE)),
  scheduled_at: z.nullable(z.string().check(z.regex(INSTANT))),
  verification: z.enum(["verified", "provisional"]),
  format: z.strictObject({ id: z.string(), version: z.int().check(z.minimum(1)) }),
  tiers: z.array(Tier).check(z.minLength(1)),
  provenance: Provenance
});

export const ResultList = z.strictObject({ data: z.array(Result) });

export const ResultPage = z.strictObject({
  data: z.array(Result),
  page: z.strictObject({
    limit: z.int().check(z.minimum(1), z.maximum(100)),
    next_cursor: z.nullable(z.string().check(z.regex(CURSOR)))
  })
});

export const DRAW_STATE_VALUES = ["published", "pending", "under_review", "withheld", "missing", "cancelled"] as const;

export const Draw = z.strictObject({
  draw_id: z.string().check(z.regex(DRAW_ID)),
  definition_id: z.string().check(z.regex(DEFINITION_ID)),
  draw_date: z.string().check(z.regex(DATE)),
  scheduled_at: z.nullable(z.string().check(z.regex(INSTANT))),
  state: z.enum(DRAW_STATE_VALUES)
});

export const DrawDetail = z.strictObject({
  draw: Draw,
  result: z.nullable(Result)
});

/** Query parameters, with the contract's patterns and bounds. */
export const DefinitionParam = z.string().check(z.regex(DEFINITION_ID));
export const DrawIdParam = z.string().check(z.regex(DRAW_ID));
export const DateParam = z.string().check(z.regex(DATE));
export const LimitParam = z.int().check(z.minimum(1), z.maximum(100));
export const CursorParam = z.string().check(z.regex(CURSOR));

export type ErrorBody = z.infer<typeof ErrorBody>;
export type Health = z.infer<typeof Health>;
export type DrawDefinition = z.infer<typeof DrawDefinition>;
export type DrawDefinitionList = z.infer<typeof DrawDefinitionList>;
export type Tier = z.infer<typeof Tier>;
export type Source = z.infer<typeof Source>;
export type Provenance = z.infer<typeof Provenance>;
export type Result = z.infer<typeof Result>;
export type ResultList = z.infer<typeof ResultList>;
export type ResultPage = z.infer<typeof ResultPage>;
export type Draw = z.infer<typeof Draw>;
export type DrawDetail = z.infer<typeof DrawDetail>;
