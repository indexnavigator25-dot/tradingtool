'use client';

import { useEffect } from 'react';
import { ThemeProvider, useTheme } from 'next-themes';
import { APPEARANCE_THEME_NAMES, type AppearanceThemeName } from '@/lib/appearance-themes';

const LEGACY_THEME_MAP: Record<string, AppearanceThemeName> = {
  aurora: 'dark',
  ocean: 'dark',
  sunset: 'dark',
  forest: 'dark',
  amethyst: 'dark',
  'quantum-neon': 'dark',
  'royal-gold': 'dark',
  'midnight-eclipse': 'dark',
  'crimson-storm': 'dark',
  'aurora-dream': 'dark',
  'neon-samurai': 'dark',
  'ice-phantom': 'dark',
  'royal-galaxy': 'dark',
  'cyber-matrix': 'dark',
};

function MigrateThemePreference() {
  const { theme, setTheme } = useTheme();

  useEffect(() => {
    if (!theme) return;
    const migratedTheme = LEGACY_THEME_MAP[theme];
    if (migratedTheme) {
      document.documentElement.classList.remove(theme);
      setTheme(migratedTheme);
    } else if (!APPEARANCE_THEME_NAMES.some((name) => name === theme)) {
      document.documentElement.classList.remove(theme);
      setTheme('light');
    }
  }, [setTheme, theme]);

  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="light"
      themes={[...APPEARANCE_THEME_NAMES]}
      enableSystem={false}
      disableTransitionOnChange
    >
      <MigrateThemePreference />
      {children}
    </ThemeProvider>
  );
}
