import type { Plugin } from "vite";
import { isAndroidString } from "./src/android/strings";

/* Shared by the results-only Android app and website. */

/** Release 1 is results only: the build fails if code for anything else reaches the bundle. */
const NOT_IN_RELEASE_1 = /\/src\/(premium\/(?!haptics\.ts)|seller\/|account\/|push\/|saved\/|api\/mock\/|api\/config|components\/insights\/|components\/home\/Scratch|pages\/(Insights|Number|Saved|Ledger)Page)/;
export function resultsOnly(): Plugin {
  return {
    name: "dear-draw-results-only",
    generateBundle(_, bundle) {
      const found = Object.values(bundle).flatMap((c) => (c.type === "chunk" ? Object.entries(c.modules).filter(([id, m]) => m.renderedLength > 0 && NOT_IN_RELEASE_1.test(id)).map(([id]) => id) : []));
      if (found.length) this.error(`Not part of the results-only app:\n${found.join("\n")}`);
    }
  };
}

/** Keeps only this app's translated strings. Each one is a single `"key": "text",` line. */
export function ownStrings(): Plugin {
  return {
    name: "dear-draw-own-strings",
    enforce: "pre",
    transform(code, id) {
      if (!/\/src\/i18n\/(en|hi|bn)\.ts$/.test(id)) return null;
      const kept = code.split("\n").filter((line) => { const key = /^\s*"([\w.]+)":/.exec(line)?.[1]; return !key || isAndroidString(key); }).join("\n");
      return { code: kept, map: null };
    }
  };
}
