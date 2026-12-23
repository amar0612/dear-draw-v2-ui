/**
 * Store front themes. A theme is a look for the same shop: its colours are in
 * storefront.css under [data-theme]. Every shop has Basic. Premium themes are
 * added here later, with the Google Play product that unlocks them.
 */
export interface StoreTheme {
  id: string;
  name: string;
  about: string;
  /** Google Play product. Null: free for every shop. */
  playProduct: string | null;
}

export const BASIC: StoreTheme = { id: "basic", name: "Basic", about: "Free for every shop", playProduct: null };
export const THEMES: StoreTheme[] = [BASIC];

/** A theme this app does not know, or one that is not free, falls back to Basic. */
export const themeOf = (id: string | undefined): StoreTheme => THEMES.find((t) => t.id === id && t.playProduct === null) ?? BASIC;
