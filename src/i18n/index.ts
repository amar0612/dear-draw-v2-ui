import { useSyncExternalStore } from "react";
import { en, type Key } from "./en";
import { hi } from "./hi";
import { bn } from "./bn";

/**
 * Interface language: English by default, with Hindi and Bengali. The choice
 * is kept on this phone. Screens are translated one by one; a string with no
 * translation yet falls back to English.
 */
export type Lang = "en" | "hi" | "bn";
export type { Key };

export const LANGS: { id: Lang; label: string; short: string }[] = [
  { id: "en", label: "English", short: "EN" },
  { id: "hi", label: "हिन्दी", short: "हि" },
  { id: "bn", label: "বাংলা", short: "বা" }
];

export const DICTS: Record<Lang, Partial<Record<Key, string>>> = { en, hi, bn };

const KEY = "dd.lang.v1";
const isLang = (x: unknown): x is Lang => x === "en" || x === "hi" || x === "bn";

function read(): Lang {
  try {
    const v = window.localStorage.getItem(KEY);
    return isLang(v) ? v : "en";
  } catch {
    return "en";
  }
}

let current: Lang = typeof window === "undefined" ? "en" : read();
const listeners = new Set<() => void>();

function apply(lang: Lang) {
  if (typeof document !== "undefined") document.documentElement.lang = lang === "en" ? "en-IN" : `${lang}-IN`;
}
apply(current);

export function setLang(lang: Lang) {
  current = lang;
  try { window.localStorage.setItem(KEY, lang); } catch { /* kept for this visit only */ }
  apply(lang);
  listeners.forEach((l) => l());
}

export const getLang = () => current;
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export function useLang(): Lang {
  return useSyncExternalStore(subscribe, getLang, getLang);
}

export type Vars = Record<string, string | number>;

/** Fills {name} placeholders. */
export function format(text: string, vars?: Vars): string {
  return vars ? text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : text;
}

export function translate(lang: Lang, key: Key, vars?: Vars): string {
  return format(DICTS[lang][key] ?? en[key], vars);
}

export type T = (key: Key, vars?: Vars) => string;

export function useT(): T {
  const lang = useLang();
  return (key, vars) => translate(lang, key, vars);
}

/** For tests. */
export function resetLang() {
  current = "en";
  apply("en");
  listeners.forEach((l) => l());
}
