/** The one piece of Cloudflare's runtime this Worker uses. */
declare module "cloudflare:workers" {
  export abstract class DurableObject<E> {
    protected ctx: { storage: { get<T>(key: string): Promise<T | undefined>; put(key: string, value: unknown): Promise<void> } };
    protected env: E;
  }
}
