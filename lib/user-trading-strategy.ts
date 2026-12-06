import type { ActiveSymbol } from '@deriv/core';
import { getLastDigit, pipSizeFromPip } from '@/lib/digit-stats';
import { MARKET_SCAN_TICK_COUNT } from '@/lib/market-scanner';
import type { MarketScanCandidate } from '@/lib/market-scanner';
import type { ContractMode } from '@/lib/types';
import type { TradeDurationUnit } from '@/lib/duration-utils';

type DigitTrigger =
  | { kind: 'digit'; digit: number; description: string }
  | { kind: 'sequence'; digits: number[]; description: string }
  | { kind: 'parity-run'; parity: 'even' | 'odd'; length: number; description: string }
  | { kind: 'range-run'; range: 'high' | 'low'; length: number; description: string }
  | { kind: 'loss-run'; length: number; description: string };

export interface StrategyContractOption {
  contractMode: Exclude<ContractMode, 'DIGITMATCH'>;
  barrier: number | null;
  contractDescription: string;
}

export const OVER_FIVE_UNDER_FOUR_OPTIONS: StrategyContractOption[] = [
  { contractMode: 'DIGITOVER', barrier: 5, contractDescription: 'Over 5' },
  { contractMode: 'DIGITUNDER', barrier: 4, contractDescription: 'Under 4' },
];

export function isOverFiveUnderFourPair(
  options: readonly StrategyContractOption[]
): boolean {
  return options.length === 2 &&
    options.some((option) => option.contractMode === 'DIGITOVER' && option.barrier === 5) &&
    options.some((option) => option.contractMode === 'DIGITUNDER' && option.barrier === 4);
}

export interface UserTradingStrategy {
  contractMode: Exclude<ContractMode, 'DIGITMATCH'>;
  barrier: number | null;
  contractOptions: StrategyContractOption[];
  triggers: DigitTrigger[];
  automaticConditions?: boolean;
  description: string;
  contractDescription: string;
}

export type StrategyGroup = 'A' | 'B' | 'C';
export type RecoveryGroupSelection = 'auto' | 'none' | StrategyGroup;

export interface StrategyRecoveryState {
  baseGroup: StrategyGroup;
  activeGroup: StrategyGroup;
  recoveryActive: boolean;
  recoveryGroup: RecoveryGroupSelection;
}

export interface SavedBotSettings {
  marketSymbol?: string | null;
  stake?: string;
  duration?: number;
  durationUnit?: TradeDurationUnit;
  recoveryEnabled?: boolean;
  recoveryMultiplier?: string;
  recoveryGroup?: RecoveryGroupSelection;
  takeProfit?: string;
  stopLoss?: string;
}

export type StrategyCompilation =
  | { strategy: UserTradingStrategy; error: null }
  | { strategy: null; error: string };

export function formatUserTradingStrategyDescription(description: string): string {
  return description
    .replace(/\b(?:differs?|different)\s+(?:from\s+)?[0-9]\b/gi, 'differs (0-9)')
    .replace(/\s+and\s+/gi, ' or ');
}

export function getStrategyGroup(strategy: UserTradingStrategy): StrategyGroup | null {
  const options = strategy.contractOptions;
  if (options.some((option) =>
    option.contractMode === 'DIGITDIFF' ||
    (option.contractMode === 'DIGITOVER' && option.barrier === 0) ||
    (option.contractMode === 'DIGITUNDER' && option.barrier === 9)
  )) {
    return 'A';
  }
  if (options.some((option) =>
    option.contractMode === 'DIGITEVEN' || option.contractMode === 'DIGITODD'
  )) {
    return 'C';
  }
  if (options.some((option) =>
    option.contractMode === 'DIGITOVER' || option.contractMode === 'DIGITUNDER'
  )) {
    return 'B';
  }
  return null;
}

export function createStrategyForGroup(
  strategy: UserTradingStrategy,
  group: StrategyGroup
): UserTradingStrategy {
  if (isOverFiveUnderFourPair(strategy.contractOptions)) return strategy;

  const contractOptions: StrategyContractOption[] = group === 'A'
    ? [
        { contractMode: 'DIGITOVER', barrier: 0, contractDescription: 'Over 0' },
        { contractMode: 'DIGITUNDER', barrier: 9, contractDescription: 'Under 9' },
        ...Array.from({ length: 10 }, (_, barrier) => ({
          contractMode: 'DIGITDIFF' as const,
          barrier,
          contractDescription: `Differs from ${barrier}`,
        })),
      ]
    : group === 'B'
      ? [
          { contractMode: 'DIGITOVER', barrier: 1, contractDescription: 'Over 1' },
          { contractMode: 'DIGITUNDER', barrier: 8, contractDescription: 'Under 8' },
        ]
      : [
          { contractMode: 'DIGITEVEN', barrier: null, contractDescription: 'Even' },
          { contractMode: 'DIGITODD', barrier: null, contractDescription: 'Odd' },
        ];
  const firstOption = contractOptions[0]!;
  const contractDescription = Array.from(new Set(contractOptions.map((option) =>
    option.contractMode === 'DIGITDIFF' ? 'Differs (0-9)' : option.contractDescription
  ))).join(' or ');

  return {
    ...strategy,
    contractMode: firstOption.contractMode,
    barrier: firstOption.barrier,
    contractOptions,
    contractDescription,
  };
}

export function createStrategyRecoveryState(
  baseGroup: StrategyGroup,
  recoveryGroup: RecoveryGroupSelection = 'auto'
): StrategyRecoveryState {
  return {
    baseGroup,
    activeGroup: baseGroup,
    recoveryActive: false,
    recoveryGroup,
  };
}

export function advanceStrategyRecoveryState(
  state: StrategyRecoveryState,
  settledProfit: number
): StrategyRecoveryState {
  if (!Number.isFinite(settledProfit) || settledProfit === 0) {
    return state;
  }

  if (settledProfit > 0) {
    return state.recoveryActive
      ? { ...state, activeGroup: state.baseGroup, recoveryActive: false }
      : state;
  }

  if (state.recoveryGroup === 'none') {
    return settledProfit < 0
      ? { ...state, activeGroup: state.baseGroup, recoveryActive: true }
      : state;
  }

  if (state.recoveryGroup === 'A' || state.recoveryGroup === 'B' ||
    state.recoveryGroup === 'C') {
    return { ...state, activeGroup: state.recoveryGroup, recoveryActive: true };
  }

  if (state.baseGroup === 'C') {
    return { ...state, activeGroup: 'C', recoveryActive: true };
  }

  if (state.activeGroup === 'A') {
    return { ...state, activeGroup: 'B', recoveryActive: true };
  }
  return { ...state, activeGroup: 'C', recoveryActive: true };
}

function compileTrigger(condition: string): DigitTrigger | null {
  const lossRunMatch = condition.match(
    /\b(\d+)\s+consecutive\s+losing\s+digits?\b/
  );
  if (lossRunMatch?.[1]) {
    const length = Number(lossRunMatch[1]);
    if (length >= 1 && length <= 8) {
      return {
        kind: 'loss-run',
        length,
        description: `after ${length} consecutive losing digits`,
      };
    }
  }

  const sequenceMatch = condition.match(
    /\b(?:last\s+)?(?:digit\s+)?(?:sequence\s+)?(\d(?:\s*(?:,|then)\s*\d){1,4})\b/
  );
  if (sequenceMatch?.[1]) {
    const digits = sequenceMatch[1].match(/\d/g)?.map(Number) ?? [];
    if (digits.length >= 2 && digits.length <= 5) {
      return {
        kind: 'sequence',
        digits,
        description: `after the sequence ${digits.join(', ')}`,
      };
    }
  }

  const digitMatch = condition.match(/\b(?:last\s+)?digit\s+(?:is|equals?)\s+([0-9])\b/);
  if (digitMatch?.[1]) {
    const digit = Number(digitMatch[1]);
    return { kind: 'digit', digit, description: `when the last digit is ${digit}` };
  }

  const directDigitMatch = condition.match(/\b(?:last\s+)?digit\s+([0-9])\b/);
  if (directDigitMatch?.[1]) {
    const digit = Number(directDigitMatch[1]);
    return { kind: 'digit', digit, description: `when the last digit is ${digit}` };
  }

  const singleParityMatch = condition.match(
    /\b(?:last\s+)?digit\s+(?:is|equals?)\s+(even|odd)\b/
  );
  if (singleParityMatch?.[1]) {
    const parity = singleParityMatch[1] as 'even' | 'odd';
    return {
      kind: 'parity-run',
      parity,
      length: 1,
      description: `when the last digit is ${parity}`,
    };
  }

  const singleRangeMatch = condition.match(
    /\b(?:last\s+)?digit\s+(?:is|equals?)\s+(high|low)\b/
  );
  if (singleRangeMatch?.[1]) {
    const range = singleRangeMatch[1] as 'high' | 'low';
    return {
      kind: 'range-run',
      range,
      length: 1,
      description: `when the last digit is ${range}`,
    };
  }

  const parityRunMatch = condition.match(
    /\b(?:last\s+)?(\d+)\s+consecutive\s+(even|odd)\s+digits?\b/
  ) ?? condition.match(/\blast\s+(\d+)\s+digits?\s+(?:are|all)\s+(even|odd)\b/);
  if (parityRunMatch?.[1] && parityRunMatch[2]) {
    const length = Number(parityRunMatch[1]);
    if (length >= 1 && length <= 8) {
      const parity = parityRunMatch[2] as 'even' | 'odd';
      return {
        kind: 'parity-run',
        parity,
        length,
        description: `after ${length} consecutive ${parity} digits`,
      };
    }
  }

  const rangeRunMatch = condition.match(
    /\b(?:last\s+)?(\d+)\s+consecutive\s+(high|low)\s+digits?\b/
  );
  if (rangeRunMatch?.[1] && rangeRunMatch[2]) {
    const length = Number(rangeRunMatch[1]);
    if (length >= 1 && length <= 8) {
      const range = rangeRunMatch[2] as 'high' | 'low';
      return {
        kind: 'range-run',
        range,
        length,
        description: `after ${length} consecutive ${range} digits`,
      };
    }
  }

  return null;
}

export function compileUserTradingStrategy(description: string): StrategyCompilation {
  const normalized = description.trim().replace(/\s+/g, ' ');
  if (!normalized) {
    return { strategy: null, error: 'Describe a contract and an entry condition first.' };
  }

  const conditionStart = normalized.search(/\b(?:when|after)\b/i);
  const contractText = (conditionStart < 0
    ? normalized
    : normalized.slice(0, conditionStart)
  ).toLowerCase();
  const conditionText = conditionStart < 0
    ? ''
    : normalized.slice(conditionStart).toLowerCase();
  const contractOptions: StrategyContractOption[] = [];
  const addContractOption = (option: StrategyContractOption) => {
    if (!contractOptions.some(
      (candidate) =>
        candidate.contractMode === option.contractMode &&
        candidate.barrier === option.barrier
    )) {
      contractOptions.push(option);
    }
  };
  const addDiffersOptions = () => {
    for (let digit = 0; digit <= 9; digit += 1) {
      addContractOption({
        contractMode: 'DIGITDIFF',
        barrier: digit,
        contractDescription: `Differs from ${digit}`,
      });
    }
  };
  if (/\b(?:differs?|different)\s+\(0-9\)/i.test(contractText)) {
    addDiffersOptions();
  }
  const contractPattern =
    /\b(?:differs?|different)\s+(?:from\s+)?([0-9])\b|\b(?:over|above|greater\s+than)\s+([0-8])\b|\b(?:under|below|less\s+than)\s+([1-9])\b|\b(even|odd)\b/gi;
  for (const match of contractText.matchAll(contractPattern)) {
    if (match[1]) {
      addDiffersOptions();
    } else if (match[2]) {
      addContractOption({
        contractMode: 'DIGITOVER',
        barrier: Number(match[2]),
        contractDescription: `Over ${match[2]}`,
      });
    } else if (match[3]) {
      addContractOption({
        contractMode: 'DIGITUNDER',
        barrier: Number(match[3]),
        contractDescription: `Under ${match[3]}`,
      });
    } else if (match[4]) {
      const contractMode = match[4] === 'even' ? 'DIGITEVEN' : 'DIGITODD';
      addContractOption({
        contractMode,
        barrier: null,
        contractDescription: match[4] === 'even' ? 'Even' : 'Odd',
      });
    }
  }

  if (contractOptions.length === 0) {
    return {
      strategy: null,
      error: 'Specify a contract such as “differs from 5”, “over 1”, “under 8”, “even”, or “odd”.',
    };
  }
  const { contractMode, barrier } = contractOptions[0]!;
  const contractDescription = Array.from(new Set(contractOptions.map((option) =>
    option.contractMode === 'DIGITDIFF'
      ? 'Differs (0-9)'
      : option.contractDescription
  )))
    .join(' / ');

  const conditionParts = conditionText.trim()
    ? conditionText.split(/\s+(?:and|or)\s+/i)
    : [];
  const triggers = conditionParts.map(compileTrigger).filter(
    (trigger): trigger is DigitTrigger => trigger !== null
  );
  if (triggers.length !== conditionParts.length) {
    return {
      strategy: null,
      error: 'Entry logic was not recognized. Use a digit, a digit sequence, consecutive even/odd or high/low digits, or consecutive losing digits.',
    };
  }

  return {
    strategy: {
      contractMode,
      barrier,
      contractOptions,
      triggers,
      automaticConditions: triggers.length === 0,
      description: formatUserTradingStrategyDescription(normalized),
      contractDescription,
    },
    error: null,
  };
}

function getTriggerLength(trigger: DigitTrigger): number {
  switch (trigger.kind) {
    case 'digit':
      return 1;
    case 'sequence':
      return trigger.digits.length;
    case 'parity-run':
    case 'range-run':
    case 'loss-run':
      return trigger.length;
  }
}

function triggerMatches(
  digits: number[],
  trigger: DigitTrigger,
  contractOption: StrategyContractOption
): boolean {
  switch (trigger.kind) {
    case 'digit':
      return digits.length === 1 && digits[0] === trigger.digit;
    case 'sequence':
      return digits.length === trigger.digits.length &&
        trigger.digits.every((digit, index) => digits[index] === digit);
    case 'parity-run':
      return digits.length === trigger.length && digits.every(
        (digit) => digit % 2 === (trigger.parity === 'even' ? 0 : 1)
      );
    case 'range-run':
      return digits.length === trigger.length && digits.every(
        (digit) => trigger.range === 'high' ? digit >= 5 : digit <= 4
      );
    case 'loss-run':
      return digits.length === trigger.length && digits.every(
        (digit) => !isWinningDigit(digit, contractOption.contractMode, contractOption.barrier)
      );
  }
}

export function getAutomaticTriggers(digits: number[] = []): DigitTrigger[] {
  const triggers: DigitTrigger[] = [];

  for (let digit = 0; digit <= 9; digit += 1) {
    triggers.push({
      kind: 'digit',
      digit,
      description: `when the last digit is ${digit}`,
    });
  }

  for (const parity of ['even', 'odd'] as const) {
    for (let length = 1; length <= 8; length += 1) {
      triggers.push({
        kind: 'parity-run',
        parity,
        length,
        description: `after ${length} consecutive ${parity} digits`,
      });
    }
  }

  for (const range of ['high', 'low'] as const) {
    for (let length = 1; length <= 8; length += 1) {
      triggers.push({
        kind: 'range-run',
        range,
        length,
        description: `after ${length} consecutive ${range} digits`,
      });
    }
  }

  for (let length = 1; length <= 8; length += 1) {
    triggers.push({
      kind: 'loss-run',
      length,
      description: `after ${length} consecutive losing digits`,
    });
  }

  for (let length = 2; length <= 5; length += 1) {
    const sequences = new Map<string, number[]>();
    for (let endIndex = length; endIndex < digits.length; endIndex += 1) {
      const sequence = digits.slice(endIndex - length, endIndex);
      sequences.set(sequence.join(','), sequence);
    }
    sequences.forEach((sequence) => {
      triggers.push({
        kind: 'sequence',
        digits: sequence,
        description: `after the sequence ${sequence.join(', ')}`,
      });
    });
  }

  return triggers;
}

function isWinningDigit(
  digit: number,
  contractMode: StrategyContractOption['contractMode'],
  barrier: number | null
): boolean {
  switch (contractMode) {
    case 'DIGITDIFF':
      return digit !== barrier;
    case 'DIGITOVER':
      return digit > (barrier ?? 1);
    case 'DIGITUNDER':
      return digit < (barrier ?? 8);
    case 'DIGITEVEN':
      return digit % 2 === 0;
    case 'DIGITODD':
      return digit % 2 !== 0;
  }
}

function getAutomaticTriggerKey(trigger: DigitTrigger): string {
  switch (trigger.kind) {
    case 'digit':
      return `digit:${trigger.digit}`;
    case 'sequence':
      return `sequence:${trigger.digits.join(',')}`;
    case 'parity-run':
      return `parity-run:${trigger.parity}:${trigger.length}`;
    case 'range-run':
      return `range-run:${trigger.range}:${trigger.length}`;
    case 'loss-run':
      return `loss-run:${trigger.length}`;
  }
}

interface AutomaticTriggerIndex {
  triggersByKey: Map<string, AutomaticTriggerEntry>;
  orderedTriggers: AutomaticTriggerEntry[];
  sequenceLengths: number[];
  parityLengths: number[];
  rangeLengths: number[];
  lossLengths: number[];
}

interface AutomaticTriggerEntry {
  key: string;
  trigger: DigitTrigger;
  order: number;
}

function createAutomaticTriggerIndex(triggers: DigitTrigger[]): AutomaticTriggerIndex {
  const triggersByKey = new Map<string, AutomaticTriggerEntry>();
  const orderedTriggers: AutomaticTriggerEntry[] = [];
  const sequenceLengths = new Set<number>();
  const parityLengths = new Set<number>();
  const rangeLengths = new Set<number>();
  const lossLengths = new Set<number>();

  for (const [order, trigger] of triggers.entries()) {
    const key = getAutomaticTriggerKey(trigger);
    const entry = { key, trigger, order };
    triggersByKey.set(key, entry);
    orderedTriggers.push(entry);
    switch (trigger.kind) {
      case 'sequence':
        sequenceLengths.add(trigger.digits.length);
        break;
      case 'parity-run':
        parityLengths.add(trigger.length);
        break;
      case 'range-run':
        rangeLengths.add(trigger.length);
        break;
      case 'loss-run':
        lossLengths.add(trigger.length);
        break;
    }
  }

  return {
    triggersByKey,
    orderedTriggers,
    sequenceLengths: Array.from(sequenceLengths),
    parityLengths: Array.from(parityLengths),
    rangeLengths: Array.from(rangeLengths),
    lossLengths: Array.from(lossLengths),
  };
}

function getAutomaticSignalMatchCounts(
  digits: number[],
  triggerIndex: AutomaticTriggerIndex,
  parityRunLengths: number[],
  rangeRunLengths: number[]
): Map<string, number> {
  const counts = new Map<string, number>();
  triggerIndex.triggersByKey.forEach((_, key) => counts.set(key, 0));
  const increment = (key: string) => {
    const count = counts.get(key);
    if (count !== undefined) counts.set(key, count + 1);
  };

  for (let outcomeIndex = 1; outcomeIndex < digits.length; outcomeIndex += 1) {
    const previousIndex = outcomeIndex - 1;
    const previousDigit = digits[previousIndex]!;
    increment(`digit:${previousDigit}`);

    for (const length of triggerIndex.sequenceLengths) {
      if (outcomeIndex < length) continue;
      const sequence = digits.slice(outcomeIndex - length, outcomeIndex).join(',');
      increment(`sequence:${sequence}`);
    }

    const parity = previousDigit % 2 === 0 ? 'even' : 'odd';
    for (const length of triggerIndex.parityLengths) {
      if (parityRunLengths[previousIndex]! >= length) {
        increment(`parity-run:${parity}:${length}`);
      }
    }

    const range = previousDigit >= 5 ? 'high' : 'low';
    for (const length of triggerIndex.rangeLengths) {
      if (rangeRunLengths[previousIndex]! >= length) {
        increment(`range-run:${range}:${length}`);
      }
    }
  }

  return counts;
}

function getCurrentAutomaticTriggerKeys(
  digits: number[],
  triggerIndex: AutomaticTriggerIndex,
  contractOption: StrategyContractOption,
  parityRunLengths: number[],
  rangeRunLengths: number[]
): Set<string> {
  const matchingKeys = new Set<string>();
  if (digits.length === 0) return matchingKeys;

  const addIfPresent = (key: string) => {
    if (triggerIndex.triggersByKey.has(key)) matchingKeys.add(key);
  };
  const lastIndex = digits.length - 1;
  const lastDigit = digits[lastIndex]!;
  addIfPresent(`digit:${lastDigit}`);

  for (const length of triggerIndex.sequenceLengths) {
    if (digits.length < length) continue;
    const sequence = digits.slice(digits.length - length).join(',');
    addIfPresent(`sequence:${sequence}`);
  }

  const parity = lastDigit % 2 === 0 ? 'even' : 'odd';
  for (const length of triggerIndex.parityLengths) {
    if (parityRunLengths[lastIndex]! >= length) {
      addIfPresent(`parity-run:${parity}:${length}`);
    }
  }

  const range = lastDigit >= 5 ? 'high' : 'low';
  for (const length of triggerIndex.rangeLengths) {
    if (rangeRunLengths[lastIndex]! >= length) {
      addIfPresent(`range-run:${range}:${length}`);
    }
  }

  let lossRunLength = 0;
  for (let index = lastIndex; index >= 0; index -= 1) {
    if (isWinningDigit(
      digits[index]!,
      contractOption.contractMode,
      contractOption.barrier
    )) {
      break;
    }
    lossRunLength += 1;
  }
  for (const length of triggerIndex.lossLengths) {
    if (lossRunLength >= length) addIfPresent(`loss-run:${length}`);
  }

  return matchingKeys;
}

function getLossRunMatchCounts(
  digits: number[],
  lengths: number[],
  contractOption: StrategyContractOption
): Map<number, number> {
  const counts = new Map(lengths.map((length) => [length, 0]));
  let lossRunLength = 0;

  for (let outcomeIndex = 1; outcomeIndex < digits.length; outcomeIndex += 1) {
    const previousDigit = digits[outcomeIndex - 1]!;
    lossRunLength = isWinningDigit(
      previousDigit,
      contractOption.contractMode,
      contractOption.barrier
    )
      ? 0
      : lossRunLength + 1;
    for (const length of lengths) {
      if (lossRunLength >= length) {
        counts.set(length, counts.get(length)! + 1);
      }
    }
  }

  return counts;
}

function getTriggerSignalOutcomes(
  digits: number[],
  trigger: DigitTrigger,
  contractOption: StrategyContractOption
): boolean[] {
  const triggerLength = getTriggerLength(trigger);
  const outcomes: boolean[] = [];

  for (let outcomeIndex = triggerLength; outcomeIndex < digits.length; outcomeIndex += 1) {
    if (triggerMatches(
      digits.slice(outcomeIndex - triggerLength, outcomeIndex),
      trigger,
      contractOption
    )) {
      outcomes.push(
        isWinningDigit(
          digits[outcomeIndex]!,
          contractOption.contractMode,
          contractOption.barrier
        )
      );
    }
  }

  return outcomes;
}

function getWilsonLowerBound(wins: number, sampleCount: number): number {
  const z = 1.6448536269514722;
  const observedRate = wins / sampleCount;
  const denominator = 1 + z ** 2 / sampleCount;
  const center = observedRate + z ** 2 / (2 * sampleCount);
  const margin = z * Math.sqrt(
    (observedRate * (1 - observedRate) + z ** 2 / (4 * sampleCount)) / sampleCount
  );
  return (center - margin) / denominator;
}

export async function evaluateUserTradingStrategyDetailed(
  symbol: ActiveSymbol,
  prices: number[],
  strategy: UserTradingStrategy
): Promise<{
  candidates: MarketScanCandidate[];
  evaluatedCandidateCount: number;
}> {
  const predictionPrices = prices
    .filter(Number.isFinite)
    .slice(-MARKET_SCAN_TICK_COUNT);
  if (strategy.contractOptions.length === 0) {
    return { candidates: [], evaluatedCandidateCount: 0 };
  }

  const pipSize = pipSizeFromPip(symbol.pip_size);
  const digits = predictionPrices.map((price) => getLastDigit(price, pipSize));
  const triggers = strategy.automaticConditions
    ? getAutomaticTriggers(digits)
    : strategy.triggers;
  const eligibleTriggers = triggers.filter(
    (trigger) => digits.length >= getTriggerLength(trigger)
  );
  const parityRunLengths: number[] = [];
  const rangeRunLengths: number[] = [];
  for (let index = 0; index < digits.length; index += 1) {
    const previousDigit = digits[index - 1];
    parityRunLengths[index] = index > 0 &&
      previousDigit! % 2 === digits[index]! % 2
      ? parityRunLengths[index - 1]! + 1
      : 1;
    rangeRunLengths[index] = index > 0 &&
      (previousDigit! >= 5) === (digits[index]! >= 5)
      ? rangeRunLengths[index - 1]! + 1
      : 1;
  }
  const automaticTriggerIndex = strategy.automaticConditions
    ? createAutomaticTriggerIndex(triggers)
    : null;
  const automaticSignalMatchCounts = automaticTriggerIndex
    ? getAutomaticSignalMatchCounts(
        digits,
        automaticTriggerIndex,
        parityRunLengths,
        rangeRunLengths
      )
    : null;
  const eligibleAutomaticTriggers = automaticTriggerIndex?.orderedTriggers.filter(
    ({ trigger }) => digits.length >= getTriggerLength(trigger)
  ) ?? [];
  const rankedNonLossTriggers = automaticSignalMatchCounts
    ? eligibleAutomaticTriggers
        .filter(({ trigger }) => trigger.kind !== 'loss-run')
        .map((entry) => ({
          ...entry,
          signalMatches: automaticSignalMatchCounts.get(entry.key) ?? 0,
        }))
        .sort(
          (left, right) =>
            right.signalMatches - left.signalMatches ||
            left.order - right.order
        )
    : [];
  const candidates: MarketScanCandidate[] = [];
  let evaluatedCandidateCount = 0;
  const addCandidate = (
    contractOption: StrategyContractOption,
    triggerDescription: string,
    ruleMatched: boolean,
    signalOutcomes: boolean[],
    baselineOutcomes: boolean[],
    baselineWins: number,
    baselinePredictedWinRate: number,
    baselineEstimatedWinRate: number
  ) => {
    const useSignalOutcomes = ruleMatched && signalOutcomes.length > 0;
    const useBaselineOutcomes = !useSignalOutcomes && baselineOutcomes.length > 0;
    const outcomeCount = useSignalOutcomes
      ? signalOutcomes.length
      : useBaselineOutcomes
        ? baselineOutcomes.length
        : signalOutcomes.length;
    const wins = useSignalOutcomes || !useBaselineOutcomes
      ? signalOutcomes.reduce((total, won) => total + Number(won), 0)
      : baselineWins;
    const predictedWinRate = useBaselineOutcomes
      ? baselinePredictedWinRate
      : (wins + 1) / (outcomeCount + 2);
    candidates.push({
      symbol,
      contractMode: contractOption.contractMode,
      barrier: contractOption.barrier,
      predictionPrices,
      observedDigits: digits,
      signalOutcomes,
      baselineOutcomes,
      predictedWinRate,
      estimatedWinRate: useBaselineOutcomes
        ? baselineEstimatedWinRate
        : outcomeCount > 0
          ? getWilsonLowerBound(wins, outcomeCount)
          : predictedWinRate,
      ruleMatched,
      sampleCount: predictionPrices.length,
      triggerMatches: signalOutcomes.length,
      triggerDescription,
      expectedReturn: null,
      scoreFactors: null,
      weightedScore: null,
    });
  };

  for (const contractOption of strategy.contractOptions) {
    await new Promise<void>((resume) => setTimeout(resume, 0));
    const baselineOutcomes = digits.slice(1).map((digit) =>
      isWinningDigit(digit, contractOption.contractMode, contractOption.barrier)
    );
    const baselineWins = baselineOutcomes.reduce(
      (total, won) => total + Number(won),
      0
    );
    const baselinePredictedWinRate =
      (baselineWins + 1) / (baselineOutcomes.length + 2);
    const baselineEstimatedWinRate = baselineOutcomes.length > 0
      ? getWilsonLowerBound(baselineWins, baselineOutcomes.length)
      : baselinePredictedWinRate;
    let bestHistoricalFallback: {
      trigger: DigitTrigger;
      triggerMatches: number;
      order: number;
    } | null = null;
    evaluatedCandidateCount += eligibleTriggers.length;

    if (automaticTriggerIndex && automaticSignalMatchCounts) {
      const currentTriggerKeys = getCurrentAutomaticTriggerKeys(
        digits,
        automaticTriggerIndex,
        contractOption,
        parityRunLengths,
        rangeRunLengths
      );
      const lossRunMatchCounts = getLossRunMatchCounts(
        digits,
        automaticTriggerIndex.lossLengths,
        contractOption
      );

      const currentTriggers = Array.from(currentTriggerKeys, (key) =>
        automaticTriggerIndex.triggersByKey.get(key)
      )
        .filter((entry): entry is AutomaticTriggerEntry =>
          entry !== undefined && digits.length >= getTriggerLength(entry.trigger)
        )
        .sort((left, right) => left.order - right.order);
      for (const { trigger } of currentTriggers) {
        addCandidate(
          contractOption,
          trigger.description,
          true,
          getTriggerSignalOutcomes(digits, trigger, contractOption),
          baselineOutcomes,
          baselineWins,
          baselinePredictedWinRate,
          baselineEstimatedWinRate
        );
      }

      const bestNonLossTrigger = rankedNonLossTriggers.find(
        ({ key }) => !currentTriggerKeys.has(key)
      );
      if (bestNonLossTrigger) {
        bestHistoricalFallback = {
          trigger: bestNonLossTrigger.trigger,
          triggerMatches: bestNonLossTrigger.signalMatches,
          order: bestNonLossTrigger.order,
        };
      }
      for (const entry of eligibleAutomaticTriggers) {
        if (
          entry.trigger.kind !== 'loss-run' ||
          currentTriggerKeys.has(entry.key)
        ) {
          continue;
        }
        const signalMatchCount =
          lossRunMatchCounts.get(entry.trigger.length) ?? 0;
        if (
          !bestHistoricalFallback ||
          signalMatchCount > bestHistoricalFallback.triggerMatches ||
          (
            signalMatchCount === bestHistoricalFallback.triggerMatches &&
            entry.order < bestHistoricalFallback.order
          )
        ) {
          bestHistoricalFallback = {
            trigger: entry.trigger,
            triggerMatches: signalMatchCount,
            order: entry.order,
          };
        }
      }
    } else {
      for (const [order, trigger] of eligibleTriggers.entries()) {
        const triggerLength = getTriggerLength(trigger);
        const ruleMatched = triggerMatches(
          digits.slice(digits.length - triggerLength),
          trigger,
          contractOption
        );
        const signalOutcomes = getTriggerSignalOutcomes(digits, trigger, contractOption);

        if (ruleMatched) {
          addCandidate(
            contractOption,
            trigger.description,
            true,
            signalOutcomes,
            baselineOutcomes,
            baselineWins,
            baselinePredictedWinRate,
            baselineEstimatedWinRate
          );
        } else if (
          !bestHistoricalFallback ||
          signalOutcomes.length > bestHistoricalFallback.triggerMatches
        ) {
          bestHistoricalFallback = {
            trigger,
            triggerMatches: signalOutcomes.length,
            order,
          };
        }
      }
    }

    if (bestHistoricalFallback) {
      const signalOutcomes = getTriggerSignalOutcomes(
        digits,
        bestHistoricalFallback.trigger,
        contractOption
      );
      addCandidate(
        contractOption,
        bestHistoricalFallback.trigger.description,
        false,
        signalOutcomes,
        baselineOutcomes,
        baselineWins,
        baselinePredictedWinRate,
        baselineEstimatedWinRate
      );
    }
  }

  return { candidates, evaluatedCandidateCount };
}

export async function evaluateUserTradingStrategy(
  symbol: ActiveSymbol,
  prices: number[],
  strategy: UserTradingStrategy
): Promise<MarketScanCandidate[]> {
  return (await evaluateUserTradingStrategyDetailed(symbol, prices, strategy)).candidates;
}
