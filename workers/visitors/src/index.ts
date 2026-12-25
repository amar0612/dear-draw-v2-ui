import { DurableObject } from "cloudflare:workers";
import { Counter, type Totals } from "./counter";
import { handle, type Env } from "./handle";

/** One counter per website address, so the preview's visits never mix with the real site's. */
export class Visitors extends DurableObject<Env> {
  private counter: Counter | null = null;

  private async load(): Promise<Counter> {
    const saved = await this.ctx.storage.get<Totals>("totals");
    return (this.counter ??= new Counter(saved ?? null, (t) => { void this.ctx.storage.put("totals", t); }));
  }
  async seen(id: string, first: boolean) { return (this.counter ?? (await this.load())).seen(id, first, Date.now()); }
  async read() { return (this.counter ?? (await this.load())).read(Date.now()); }
}

export default { fetch: (request: Request, env: Env) => handle(request, env) };
