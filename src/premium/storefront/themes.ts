/**
 * Store front themes. A theme is a look for the same shop: its colours are in
 * storefront.css under [data-theme] and its drawings in scenes.tsx. Every shop
 * has Basic. The others will be sold through Google Play; until then a seller
 * can try them on, but customers keep seeing Basic. When sales open, what a
 * shop owns must come from the server, not from this device.
 */
export interface StoreTheme {
  id: string;
  name: string;
  /** Google Play product. Null: free for every shop. */
  playProduct: string | null;
}

export const BASIC: StoreTheme = { id: "basic", name: "Basic", playProduct: null };
export const THEMES: StoreTheme[] = [
  BASIC,
  { id: "diwali", name: "Diwali", playProduct: "store_theme_diwali" },
  { id: "christmas", name: "Christmas", playProduct: "store_theme_christmas" },
  { id: "palace", name: "Royal palace", playProduct: "store_theme_palace" },
  { id: "neon", name: "Neon night", playProduct: "store_theme_neon" }
];

/** The theme to draw. One this app does not know falls back to Basic. */
export const themeOf = (id: string | undefined): StoreTheme => THEMES.find((t) => t.id === id) ?? BASIC;

/** The theme a seller's shop really wears: only a free one, until premium themes are on sale. */
export const ownTheme = (id: string | undefined): StoreTheme => {
  const t = themeOf(id);
  return t.playProduct === null ? t : BASIC;
};
