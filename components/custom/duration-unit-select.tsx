'use client';

import { useAppTranslations } from '@/components/custom/i18n-provider';
import type { DurationOption, TradeDurationUnit } from '@/lib/duration-utils';

interface DurationUnitSelectProps {
  durationUnit: TradeDurationUnit;
  durationOptions: DurationOption[];
  onDurationUnitChange: (value: TradeDurationUnit) => void;
  disabled?: boolean;
}

export function DurationUnitSelect({
  durationUnit,
  durationOptions,
  onDurationUnitChange,
  disabled = false,
}: DurationUnitSelectProps) {
  const { localize } = useAppTranslations();

  return (
    <select
      className="h-9 min-w-0 rounded-md border border-input bg-background px-2 text-xs text-foreground shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
      value={durationUnit}
      onChange={(event) => {
        const value = event.target.value;
        if (
          (value === 't' || value === 's' || value === 'm') &&
          durationOptions.some((option) => option.unit === value)
        ) {
          onDurationUnitChange(value);
        }
      }}
      disabled={disabled || durationOptions.length <= 1}
      aria-label={localize('Duration unit')}
    >
      {durationOptions.map((option) => (
        <option key={option.unit} value={option.unit}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
