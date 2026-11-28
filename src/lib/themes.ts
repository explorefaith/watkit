/**
 * Single source of truth for the color-theme catalog.
 *
 * The CSS variables themselves live in `src/app/globals.css` under
 * `html[data-theme="..."]` blocks — that file is the one we paste
 * theme tokens into. This module only carries the metadata the UI
 * (settings picker, no-flash boot script) needs.
 *
 * Adding a new theme is a two-step change:
 *   1. Append the new `html[data-theme="<id>"]` block in globals.css
 *      with every token from an existing theme (use violet as the
 *      shape reference).
 *   2. Add an entry below. The order here drives the picker grid.
 */

export const THEME_IDS = [
  "violet",
  "emerald",
  "cobalt",
  "amber",
  "rose",
] as const;

export type ThemeId = (typeof THEME_IDS)[number];

export const DEFAULT_THEME: ThemeId = "emerald";

export const STORAGE_KEY = "watkit.theme";

/**
 * MODE — the light/dark dimension, orthogonal to the accent theme.
 *
 * The CSS variables live in `src/app/globals.css` under
 * `html[data-mode="..."]` blocks (neutral surfaces only). Applied
 * at runtime via `document.documentElement.dataset.mode`. Light
 * ("ink on paper") is the app's identity since the WatKit rebrand;
 * dark is the opt-in alternative for low-light work.
 *
 * Persisted under its own localStorage key so it composes freely
 * with the accent choice (you can run Violet-light or Violet-dark).
 */
export const MODES = ["light", "dark"] as const;

export type Mode = (typeof MODES)[number];

export const DEFAULT_MODE: Mode = "light";

export const MODE_STORAGE_KEY = "watkit.mode";

export function isMode(value: unknown): value is Mode {
  return (
    typeof value === "string" && (MODES as ReadonlyArray<string>).includes(value)
  );
}

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  tagline: string;
  /**
   * Static swatch color for the picker chip. Hard-coded so the boot
   * script / picker cards don't need a getComputedStyle round trip
   * before the page settles. Must mirror `--primary` of the same
   * theme in globals.css.
   */
  swatch: string;
}

export const THEMES: ReadonlyArray<ThemeMeta> = [
  {
    id: "emerald",
    name: "Emerald",
    tagline: "The default — pine green, WhatsApp-adjacent without copying it.",
    swatch: "oklch(0.52 0.115 160)",
  },
  {
    id: "violet",
    name: "Violet",
    tagline: "Quiet plum — creative studios and boutiques.",
    swatch: "oklch(0.48 0.15 305)",
  },
  {
    id: "cobalt",
    name: "Cobalt",
    tagline: "Slate blue — calm, product-y, B2B.",
    swatch: "oklch(0.5 0.13 250)",
  },
  {
    id: "amber",
    name: "Amber",
    tagline: "Dry ochre — warm and friendly for SMB teams.",
    swatch: "oklch(0.66 0.125 68)",
  },
  {
    id: "rose",
    name: "Rose",
    tagline: "Clay rose — D2C, creator-economy, lifestyle.",
    swatch: "oklch(0.55 0.15 20)",
  },
];

export function isThemeId(value: unknown): value is ThemeId {
  return (
    typeof value === "string" &&
    (THEME_IDS as ReadonlyArray<string>).includes(value)
  );
}
