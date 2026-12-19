/**
 * Turns what a customer says ("five four six six zero", "double five four
 * six one", "seventy eight G 54660") into a ticket number a seller can look up.
 */

const DIGIT_WORDS: Record<string, string> = {
  zero: "0", oh: "0", o: "0", nil: "0",
  one: "1", won: "1",
  two: "2", to: "2", too: "2",
  three: "3", tree: "3",
  four: "4", for: "4", fore: "4",
  five: "5",
  six: "6", sex: "6",
  seven: "7",
  eight: "8", ate: "8",
  nine: "9", nein: "9"
};
const TEENS: Record<string, number> = { ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const REPEAT: Record<string, number> = { double: 2, triple: 3 };

export interface SpokenNumber {
  /** The five-digit number, or a shorter ending if fewer digits were heard. */
  digits: string;
  /** Series such as "78G", when one was said before the number. */
  series: string | null;
}

/** Read digits and an optional series out of a speech transcript. */
export function parseSpoken(text: string): SpokenNumber | null {
  const tokens = text.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(Boolean);
  let out = "";
  let letter: string | null = null;
  let letterAt = -1;
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i] ?? "";
    const next = tokens[i + 1] ?? "";
    if (/^\d+$/.test(t)) { out += t; continue; }
    // "78g" said as one token
    const mixed = /^(\d{2})([a-z])$/.exec(t);
    if (mixed?.[1] && mixed[2]) { out += mixed[1]; letter = mixed[2].toUpperCase(); letterAt = out.length; continue; }
    if (REPEAT[t] && (DIGIT_WORDS[next] ?? /^\d$/.test(next))) {
      const d = DIGIT_WORDS[next] ?? next;
      out += d.repeat(REPEAT[t] ?? 1);
      i++;
      continue;
    }
    if (DIGIT_WORDS[t] && t !== "o" && t !== "to" && t !== "for") { out += DIGIT_WORDS[t]; continue; }
    if ((t === "o" || t === "to" || t === "for") && out.length > 0) { out += DIGIT_WORDS[t]; continue; }
    if (TEENS[t] !== undefined) { out += String(TEENS[t]); continue; }
    if (TENS[t] !== undefined) {
      const unit = DIGIT_WORDS[next];
      if (unit && unit !== "0") { out += String((TENS[t] ?? 0) + Number(unit)); i++; }
      else out += String(TENS[t]);
      continue;
    }
    if (t === "hundred") { out += "00"; continue; }
    // A single letter after two digits is the series letter: "seven eight g".
    if (/^[a-z]$/.test(t) && out.length === 2 && letter === null) { letter = t.toUpperCase(); letterAt = 2; continue; }
  }
  if (letter && letterAt === 2 && out.length >= 6) {
    return { series: `${out.slice(0, 2)}${letter}`, digits: out.slice(2).slice(-5) };
  }
  if (out.length < 3) return null;
  return { digits: out.slice(-5), series: null };
}
