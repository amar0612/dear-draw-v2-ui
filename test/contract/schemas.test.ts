/**
 * The three descriptions of the API must agree: the vendored OpenAPI
 * document (checked with Ajv), the generated TypeScript types and the
 * hand-written Zod schemas (docs/API_INTEGRATION.md §3).
 */
import { Ajv2020 } from "ajv/dist/2020";
import type * as z from "zod/mini";
import openapi from "../../contracts/openapi-v1.json";
import type { components, paths } from "../../contracts/generated/schema";
import { v1 } from "../../contracts/schemas";
import { handleMockRequest, MOCK_SCENARIOS } from "../../mocks";
import { DRAW_STATES, type DrawState } from "../../src/domain/drawState";
import { brokenDetails, publishedDetail } from "../scenarios/http";

type C = components["schemas"];

describe("Zod schemas and generated types are the same shapes", () => {
  it("each Zod schema infers exactly the generated component type", () => {
    expectTypeOf<z.infer<typeof v1.ErrorBody>>().toEqualTypeOf<C["Error"]>();
    expectTypeOf<z.infer<typeof v1.Health>>().toEqualTypeOf<C["Health"]>();
    expectTypeOf<z.infer<typeof v1.DrawDefinition>>().toEqualTypeOf<C["DrawDefinition"]>();
    expectTypeOf<z.infer<typeof v1.DrawDefinitionList>>().toEqualTypeOf<C["DrawDefinitionList"]>();
    expectTypeOf<z.infer<typeof v1.Tier>>().toEqualTypeOf<C["Tier"]>();
    expectTypeOf<z.infer<typeof v1.Source>>().toEqualTypeOf<C["Source"]>();
    expectTypeOf<z.infer<typeof v1.Provenance>>().toEqualTypeOf<C["Provenance"]>();
    expectTypeOf<z.infer<typeof v1.Result>>().toEqualTypeOf<C["Result"]>();
    expectTypeOf<z.infer<typeof v1.ResultList>>().toEqualTypeOf<C["ResultList"]>();
    expectTypeOf<z.infer<typeof v1.ResultPage>>().toEqualTypeOf<C["ResultPage"]>();
    expectTypeOf<z.infer<typeof v1.Draw>>().toEqualTypeOf<C["Draw"]>();
    expectTypeOf<z.infer<typeof v1.DrawDetail>>().toEqualTypeOf<C["DrawDetail"]>();
  });

  it("the domain's draw states are the contract's", () => {
    expectTypeOf<DrawState>().toEqualTypeOf<C["Draw"]["state"]>();
    expect([...DRAW_STATES].sort()).toEqual([...openapi.components.schemas.Draw.properties.state.enum].sort());
  });

  it("the vendored document is v1.0.0 with exactly the five public GET operations", () => {
    expect(openapi.info.version).toBe("1.0.0");
    expectTypeOf<keyof paths>().toEqualTypeOf<"/v1/health" | "/v1/draw-definitions" | "/v1/results/latest" | "/v1/results" | "/v1/draws/{drawId}">();
    const ops = Object.entries(openapi.paths).flatMap(([p, item]) => Object.keys(item).map((m) => `${m.toUpperCase()} ${p}`));
    expect(ops.sort()).toEqual(["GET /v1/draw-definitions", "GET /v1/draws/{drawId}", "GET /v1/health", "GET /v1/results", "GET /v1/results/latest"]);
  });
});

// Ajv (strict) over the vendored document. The component schemas are moved
// under $defs unchanged, with their "#/components/schemas/" refs pointed there.
const defs: unknown = JSON.parse(JSON.stringify(openapi.components.schemas).replaceAll("#/components/schemas/", "#/$defs/"));
const ajv = new Ajv2020({ strict: true, allErrors: true });
ajv.addSchema({ $id: "openapi.json", $defs: defs });
const ajvFor = (name: keyof C) => {
  const fn = ajv.getSchema(`openapi.json#/$defs/${name}`);
  if (!fn) throw new Error(`no schema ${name}`);
  return fn;
};

type Route = { path: string; ok: { schema: keyof C; zod: z.ZodMiniType }; statuses: readonly number[] };
const routes: Route[] = [
  { path: "/v1/health", ok: { schema: "Health", zod: v1.Health }, statuses: [200, 503] },
  { path: "/v1/draw-definitions", ok: { schema: "DrawDefinitionList", zod: v1.DrawDefinitionList }, statuses: [200] },
  { path: "/v1/results/latest", ok: { schema: "ResultList", zod: v1.ResultList }, statuses: [200] },
  { path: "/v1/results/latest?definition=nl-dear-1pm", ok: { schema: "ResultList", zod: v1.ResultList }, statuses: [200] },
  { path: "/v1/results/latest?definition=nl-dear-6pm", ok: { schema: "ResultList", zod: v1.ResultList }, statuses: [200] },
  { path: "/v1/results?limit=100", ok: { schema: "ResultPage", zod: v1.ResultPage }, statuses: [200] },
  { path: "/v1/results?definition=nl-dear-8pm&from=2026-11-01&to=2026-11-30&limit=5", ok: { schema: "ResultPage", zod: v1.ResultPage }, statuses: [200] },
  { path: "/v1/draws/nl-dear-1pm:2026-12-10", ok: { schema: "DrawDetail", zod: v1.DrawDetail }, statuses: [200] },
  { path: "/v1/draws/nl-dear-8pm:2026-12-13", ok: { schema: "DrawDetail", zod: v1.DrawDetail }, statuses: [200] },
  { path: "/v1/draws/nl-dear-8pm:2026-12-14", ok: { schema: "DrawDetail", zod: v1.DrawDetail }, statuses: [200] }
];
const errorPaths = [
  "/v1/results?limit=0", "/v1/results?bogus=1", "/v1/results?from=2026-02-30", "/v1/results?cursor=%25%25",
  "/v1/results/latest?definition=nl-dear-9pm", "/v1/draws/nl-dear-6pm:2026-12-01", "/v1/draws/BAD", "/v1/nowhere"
];

describe("every mock response is valid under both Ajv (OpenAPI) and Zod", () => {
  for (const scenario of MOCK_SCENARIOS) {
    for (const route of routes) {
      it(`${scenario}: ${route.path}`, () => {
        const res = handleMockRequest(route.path, scenario);
        const isOk = route.statuses.includes(res.status);
        const name: keyof C = isOk ? route.ok.schema : "Error";
        const zod = isOk ? route.ok.zod : v1.ErrorBody;
        const ajvCheck = ajvFor(name);
        expect(ajvCheck(res.body), JSON.stringify(ajvCheck.errors)).toBe(true);
        expect(zod.safeParse(res.body).success).toBe(true);
      });
    }
  }
  for (const path of errorPaths) {
    it(`error: ${path}`, () => {
      const res = handleMockRequest(path);
      expect([400, 404]).toContain(res.status);
      expect(ajvFor("Error")(res.body)).toBe(true);
      expect(v1.ErrorBody.safeParse(res.body).success).toBe(true);
    });
  }
});

describe("Ajv and Zod reject the same contract violations", () => {
  it("accepts the valid baseline", () => {
    expect(ajvFor("DrawDetail")(publishedDetail())).toBe(true);
    expect(v1.DrawDetail.safeParse(publishedDetail()).success).toBe(true);
  });
  for (const [name, body] of Object.entries(brokenDetails())) {
    it(`rejects ${name}`, () => {
      expect(ajvFor("DrawDetail")(body)).toBe(false);
      expect(v1.DrawDetail.safeParse(body).success).toBe(false);
    });
  }
});
