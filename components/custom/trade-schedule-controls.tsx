'use client';

import { Clock3 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAppTranslations } from '@/components/custom/i18n-provider';
import {
  AUTO_TRADING_SCHEDULE_LIMITS,
  type AutoTradingRunDurationUnit,
} from '@/lib/trading-defaults';

interface TradeScheduleControlsProps {
  tradeIntervalSeconds: string;
  onTradeIntervalSecondsChange: (value: string) => void;
  runDuration: string;
  onRunDurationChange: (value: string) => void;
  runDurationUnit: AutoTradingRunDurationUnit;
  onRunDurationUnitChange: (value: AutoTradingRunDurationUnit) => void;
  disabled: boolean;
}

export function TradeScheduleControls({
  tradeIntervalSeconds,
  onTradeIntervalSecondsChange,
  runDuration,
  onRunDurationChange,
  runDurationUnit,
  onRunDurationUnitChange,
  disabled,
}: TradeScheduleControlsProps) {
  const { localize } = useAppTranslations();
  const durationMaximum = runDurationUnit === 'hours'
    ? AUTO_TRADING_SCHEDULE_LIMITS.maxDurationHours
    : AUTO_TRADING_SCHEDULE_LIMITS.maxDurationMinutes;

  const changeDurationUnit = (unit: AutoTradingRunDurationUnit) => {
    if (unit !== runDurationUnit) {
      const currentValue = Number(runDuration);
      if (Number.isInteger(currentValue) && currentValue > 0) {
        const currentMinutes = currentValue * (runDurationUnit === 'hours' ? 60 : 1);
        const nextValue = unit === 'hours'
          ? Math.ceil(currentMinutes / 60)
          : currentMinutes;
        const maximum = unit === 'hours'
          ? AUTO_TRADING_SCHEDULE_LIMITS.maxDurationHours
          : AUTO_TRADING_SCHEDULE_LIMITS.maxDurationMinutes;
        onRunDurationChange(String(Math.min(maximum, Math.max(1, nextValue))));
      }
    }
    onRunDurationUnitChange(unit);
  };

  return (
    <Card data-card-tone="chart-5" className="factorpulse-panel border-border/80 bg-card/95">
      <CardHeader className="flex-row items-center gap-2 border-b border-border/70 px-4 py-3">
        <Clock3 className="h-4 w-4 text-primary" />
        <CardTitle className="text-sm font-bold uppercase tracking-[0.12em]">
          {localize('Bot trade timing')}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label className="text-[11px]">{localize('Seconds between bot trades')}</Label>
            <Input
              type="number"
              min={AUTO_TRADING_SCHEDULE_LIMITS.minTradeIntervalSeconds}
              max={AUTO_TRADING_SCHEDULE_LIMITS.maxTradeIntervalSeconds}
              step="1"
              value={tradeIntervalSeconds}
              onChange={(event) => onTradeIntervalSecondsChange(event.target.value)}
              disabled={disabled}
              aria-label={localize('Seconds between bot trades')}
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-[11px]">{localize('Run duration')}</Label>
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2">
              <Input
                type="number"
                min={1}
                max={durationMaximum}
                step="1"
                value={runDuration}
                onChange={(event) => onRunDurationChange(event.target.value)}
                disabled={disabled}
                aria-label={localize('Run duration')}
              />
              <select
                className="h-9 min-w-0 rounded-md border border-input bg-background px-2 text-xs text-foreground shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                value={runDurationUnit}
                onChange={(event) => {
                  const value = event.target.value;
                  if (value === 'minutes' || value === 'hours') {
                    changeDurationUnit(value);
                  }
                }}
                disabled={disabled}
                aria-label={localize('Run duration unit')}
              >
                <option value="minutes">{localize('Minutes')}</option>
                <option value="hours">{localize('Hours')}</option>
              </select>
            </div>
          </div>
        </div>
        <p className="text-[10px] leading-relaxed text-muted-foreground">
          {localize(
            'The scanner waits {{minInterval}}-{{maxInterval}} seconds between bot trades. Run duration: 1-{{maxMinutes}} minutes or 1-{{maxHours}} hours.',
            {
              minInterval: AUTO_TRADING_SCHEDULE_LIMITS.minTradeIntervalSeconds,
              maxInterval: AUTO_TRADING_SCHEDULE_LIMITS.maxTradeIntervalSeconds,
              maxMinutes: AUTO_TRADING_SCHEDULE_LIMITS.maxDurationMinutes,
              maxHours: AUTO_TRADING_SCHEDULE_LIMITS.maxDurationHours,
            }
          )}
        </p>
      </CardContent>
    </Card>
  );
}
