export const APPEARANCE_THEME_NAMES = [
  'light',
  'dark',
] as const;

export type AppearanceThemeName = (typeof APPEARANCE_THEME_NAMES)[number];
