/** Saves a file on the device. Returns false if the browser refuses. */
export function downloadBlob(name: string, blob: Blob): boolean {
  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}

export type Saved = "saved" | "declined" | "failed";
interface Host { use?: (name: "downloads") => Promise<{ save: (f: { filename: string; data: Blob }) => Promise<unknown> } | null> }

/** Saves a file. Inside the hosted preview the browser blocks plain downloads, so the page around it is asked to save. */
export async function saveFile(name: string, blob: Blob): Promise<Saved> {
  const host = (window as Window & { claude?: Host }).claude;
  if (!host?.use) return downloadBlob(name, blob) ? "saved" : "failed";
  try {
    const downloads = await host.use("downloads");
    if (!downloads) return "failed";
    await downloads.save({ filename: name, data: blob });
    return "saved";
  } catch (e) {
    return (e as { code?: string } | null)?.code === "declined" ? "declined" : "failed";
  }
}
