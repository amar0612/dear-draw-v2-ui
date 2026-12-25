import type { Answer } from "./counter";

interface Stub { seen(id: string, first: boolean): Promise<Answer>; read(): Promise<Answer> }
export interface Env {
  VISITORS: { idFromName(name: string): unknown; get(id: unknown): Stub };
  /** Per internet address, held by Cloudflare for a minute. This Worker never stores or logs addresses. */
  LIMIT: { limit(o: { key: string }): Promise<{ success: boolean }> };
  ALLOWED_ORIGINS: string;
}
const ID = /^[0-9a-f-]{36}$/;

export async function handle(request: Request, env: Env): Promise<Response> {
  const origin = request.headers.get("Origin") ?? "";
  if (!env.ALLOWED_ORIGINS.split(",").includes(origin)) return new Response(null, { status: 403 });
  const headers = { "Access-Control-Allow-Origin": origin, Vary: "Origin", "Cache-Control": "no-store", "Content-Type": "application/json" };
  const no = (status: number) => new Response(null, { status, headers });
  const { pathname } = new URL(request.url);
  if (pathname !== "/v1/visitors") return no(404);
  if (request.method !== "GET" && request.method !== "POST") return no(405);
  if (!(await env.LIMIT.limit({ key: request.headers.get("CF-Connecting-IP") ?? "none" })).success) return no(429);
  const site = env.VISITORS.get(env.VISITORS.idFromName(origin));
  if (request.method === "GET") return new Response(JSON.stringify(await site.read()), { headers });
  // Plain text on purpose: the browser then asks once, without a separate permission request.
  const text = await request.text();
  if (text.length > 100) return no(413);
  const [id = "", first] = text.split(" ");
  if (!ID.test(id)) return no(400);
  return new Response(JSON.stringify(await site.seen(id, first === "first")), { headers });
}
