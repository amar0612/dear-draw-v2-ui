/** Saves text as a file on the device. Returns false if the browser refuses. */
export const downloadText = (name: string, text: string, type = "text/csv") => downloadBlob(name, new Blob([text], { type }));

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
