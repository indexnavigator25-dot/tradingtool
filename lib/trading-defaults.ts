export const TRADING_DEFAULTS = {
  stake: '1.67',
  duration: 1,
  takeProfit: '2',
  stopLoss: '15',
  recoveryMultiplier: '2.25',
  tradeIntervalSeconds: 30,
  runDuration: 1,
  runDurationUnit: 'hours',
  durationUnit: 't',
} as const;

export type AutoTradingRunDurationUnit = 'minutes' | 'hours';

export const AUTO_TRADING_SCHEDULE_LIMITS = {
  minTradeIntervalSeconds: 1,
  maxTradeIntervalSeconds: 3_600,
  minDurationMinutes: 1,
  maxDurationMinutes: 1_440,
  minDurationHours: 1,
  maxDurationHours: 24,
} as const;
