declare module "http_ece" {
  export function decrypt(buffer: Uint8Array, params: Record<string, unknown>): Buffer;
}
