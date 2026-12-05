'use client';

import { useTheme } from 'next-themes';
import { Button } from '@/components/ui/button';
import { useAppTranslations } from '@/components/custom/i18n-provider';

function MoonIllustration() {
  return (
    <svg
      aria-hidden="true"
      className="!h-7 !w-7"
      viewBox="0 0 24 24"
      fill="none"
    >
      <defs>
        <radialGradient id="moon-surface" cx="8" cy="7" r="14" gradientUnits="userSpaceOnUse">
          <stop stopColor="#686868" />
          <stop offset="0.55" stopColor="#414141" />
          <stop offset="1" stopColor="#1B1B1B" />
        </radialGradient>
        <clipPath id="moon-disc">
          <circle cx="12" cy="12" r="10.2" />
        </clipPath>
      </defs>
      <circle cx="12" cy="12" r="10.2" fill="url(#moon-surface)" stroke="#171717" strokeWidth="0.65" />
      <g clipPath="url(#moon-disc)">
        <circle cx="8" cy="8" r="2.1" fill="#222222" fillOpacity="0.8" stroke="#898989" strokeOpacity="0.55" strokeWidth="0.5" />
        <ellipse cx="7.6" cy="7.5" rx="1.35" ry="0.65" fill="#737373" fillOpacity="0.5" transform="rotate(-32 7.6 7.5)" />
        <circle cx="15.7" cy="7.6" r="1.45" fill="#242424" fillOpacity="0.8" stroke="#858585" strokeOpacity="0.45" strokeWidth="0.45" />
        <circle cx="13.8" cy="14.1" r="2.3" fill="#252525" fillOpacity="0.78" stroke="#777777" strokeOpacity="0.5" strokeWidth="0.5" />
        <ellipse cx="13.4" cy="13.7" rx="1.5" ry="0.75" fill="#626262" fillOpacity="0.45" transform="rotate(-25 13.4 13.7)" />
        <circle cx="8.1" cy="16.5" r="1.2" fill="#242424" fillOpacity="0.8" stroke="#858585" strokeOpacity="0.4" strokeWidth="0.4" />
        <circle cx="17.2" cy="16.4" r="0.9" fill="#222222" fillOpacity="0.8" stroke="#858585" strokeOpacity="0.4" strokeWidth="0.35" />
        <circle cx="11.9" cy="5.2" r="0.55" fill="#252525" fillOpacity="0.8" />
      </g>
    </svg>
  );
}

function SunIllustration() {
  return (
    <svg
      aria-hidden="true"
      className="!h-7 !w-7"
      viewBox="0 0 32 32"
      fill="none"
    >
      <defs>
        <radialGradient id="sun-halo" cx="0" cy="0" r="1" gradientTransform="matrix(0 15 -15 0 16 16)" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFD76A" stopOpacity="0.5" />
          <stop offset="1" stopColor="#FF9D1F" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="sun-surface" cx="0" cy="0" r="1" gradientTransform="matrix(-7 10 -10 -7 13 10)" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFF8C6" />
          <stop offset="0.48" stopColor="#FFD75B" />
          <stop offset="1" stopColor="#F58B1F" />
        </radialGradient>
      </defs>
      <circle cx="16" cy="16" r="15" fill="url(#sun-halo)" />
      <g stroke="#F7A927" strokeLinecap="round" strokeWidth="2">
        <path d="M16 2.8v3" />
        <path d="m25.3 6.7-2.1 2.1" />
        <path d="M29.2 16h-3" />
        <path d="m25.3 25.3-2.1-2.1" />
        <path d="M16 29.2v-3" />
        <path d="m6.7 25.3 2.1-2.1" />
        <path d="M2.8 16h3" />
        <path d="m6.7 6.7 2.1 2.1" />
      </g>
      <circle cx="16" cy="16" r="8" fill="url(#sun-surface)" stroke="#F18B20" strokeWidth="0.8" />
      <ellipse cx="13.1" cy="12.8" rx="2.2" ry="1.3" fill="#FFFFFF" fillOpacity="0.45" transform="rotate(-35 13.1 12.8)" />
    </svg>
  );
}

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const { localize } = useAppTranslations();
  const isLight = theme === 'light';
  const nextTheme = isLight ? 'dark' : 'light';
  const actionLabel = isLight ? 'Switch to dark mode' : 'Switch to light mode';

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={localize(actionLabel)}
      title={localize(actionLabel)}
      onClick={() => setTheme(nextTheme)}
    >
      {isLight ? <MoonIllustration /> : <SunIllustration />}
    </Button>
  );
}
