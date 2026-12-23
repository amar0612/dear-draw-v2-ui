/**
 * Store front themes. A theme is a look for the same shop: its colours are in
 * storefront.css under [data-theme] and its drawings in scenes.tsx. Every shop
 * has Basic. The others will be sold through Google Play; until sales open,
 * every shop may wear any of them. When they do, set THEMES_ON_SALE, and take
 * what a shop owns from the server, not from this device.
 */
const THEMES_ON_SALE: boolean = false;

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

/** Whether a shop may wear this theme now. */
export const canWear = (t: StoreTheme) => !THEMES_ON_SALE || t.playProduct === null;

/** The theme a seller's shop really wears, on the desk and for customers. */
export const ownTheme = (id: string | undefined): StoreTheme => {
  const t = themeOf(id);
  return canWear(t) ? t : BASIC;
};

/** Awning colours of each store front theme, so a stall on the map looks like the shop behind it. */
export const AWNING: Record<string, [string, string]> = {
  basic: ["#e8543f", "#fff4dc"], diwali: ["#ff9a24", "#d8327c"], christmas: ["#1f8a55", "#fff"], palace: ["#e6b84a", "#8d2357"], neon: ["#ff3fa4", "#35d6ef"]
};
