import { afterEach, describe, expect, it, vi } from "vitest";
import { packFor, packLoader } from "./mapPack";

const manifest = {
  version: 1 as const,
  packs: [
    { file: "pack-base.txt", minZ: 0, maxZ: 12 },
    { file: "pack-14-0.txt", minZ: 14, maxZ: 14, minX: 100, maxX: 199 }
  ]
};

async function packText(entries: Record<string, number[]>): Promise<string> {
  const index: Record<string, [number, number]> = {};
  const data: number[] = [];
  for (const [k, bytes] of Object.entries(entries)) {
    index[k] = [data.length, bytes.length];
    data.push(...bytes);
  }
  const head = new TextEncoder().encode(JSON.stringify(index));
  const raw = new Uint8Array(4 + head.length + data.length);
  new DataView(raw.buffer).setUint32(0, head.length, true);
  raw.set(head, 4);
  raw.set(data, 4 + head.length);
  const gz = new Uint8Array(await new Response(new Response(raw).body?.pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
  return btoa(String.fromCharCode(...gz));
}

afterEach(() => vi.unstubAllGlobals());

describe("map pack", () => {
  it("finds the pack for a tile or a font", () => {
    expect(packFor(manifest, "tiles/9/380/220")?.file).toBe("pack-base.txt");
    expect(packFor(manifest, "tiles/14/150/7000")?.file).toBe("pack-14-0.txt");
    expect(packFor(manifest, "tiles/14/250/7000")).toBeUndefined();
    expect(packFor(manifest, "glyphs/Noto Sans Regular/0-255")?.file).toBe("pack-base.txt");
  });

  it("serves tiles and fonts from the pack, and empty data for gaps", async () => {
    const text = await packText({ "14/150/7000": [1, 2, 3], "glyphs/Noto Sans Regular/0-255": [9, 9] });
    vi.stubGlobal("fetch", vi.fn(async () => new Response(text)));
    const load = packLoader(manifest);
    expect([...new Uint8Array((await load({ url: "ddpack://tiles/14/150/7000" })).data)]).toEqual([1, 2, 3]);
    expect([...new Uint8Array((await load({ url: "ddpack://glyphs/Noto%20Sans%20Regular,Noto%20Sans%20Bold/0-255" })).data)]).toEqual([9, 9]);
    expect((await load({ url: "ddpack://tiles/14/151/7000" })).data.byteLength).toBe(0);
  });
});
