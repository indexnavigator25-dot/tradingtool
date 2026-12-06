'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Localize } from '@deriv-com/translations';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useAppTranslations } from '@/components/custom/i18n-provider';
import { DurationUnitSelect } from '@/components/custom/duration-unit-select';
import { formatAmount } from '@/lib/locale-format';
import { getContractBarrier } from '@/lib/market-scanner';
import type {
  ContractMode,
  TradeType,
  DurationLimits,
  ProposalInfo,
  BuyResult,
} from '../lib/types';
import type { DurationOption, TradeDurationUnit } from '@/lib/duration-utils';

interface TradeControlsProps {
  contractMode: ContractMode;
  pairedTrade?: boolean;
  pairedProposals?: {
    overFive: ProposalInfo | null;
    underFour: ProposalInfo | null;
  };
  isPairedProposalLoading?: boolean;
  selectedDigit: number | null;
  isConnected: boolean;
  stake: string;
  onStakeChange: (value: string) => void;
  duration: number;
  onDurationChange: (value: number) => void;
  durationLimits: DurationLimits;
  durationUnit: TradeDurationUnit;
  onDurationUnitChange: (value: TradeDurationUnit) => void;
  durationOptions: DurationOption[];
  proposal: ProposalInfo | null;
  isProposalLoading: boolean;
  onBuy: () => void;
  isBuying: boolean;
  buyResult: BuyResult | null;
  buyError: string | null;
  onClearBuyResult: () => void;
  autoTradingStatus?: 'idle' | 'scanning' | 'running' | 'stopping';
  /**
   * Pins the Buy button above the footer (fixed) instead of inline. Driven by
   * the same useIsMobile state that picks the view's layout branch — a CSS
   * breakpoint here could disagree with the mounted branch during the
   * first-paint window, where useIsMobile is still false on every viewport.
   */
  isMobile?: boolean;
}

function getContractModeOptions(
  localize: (text: string) => string
): Record<TradeType, { value: ContractMode; label: string }[]> {
  return {
    'matches-differs': [{ value: 'DIGITDIFF', label: localize('Differs') }],
    'over-under': [
      { value: 'DIGITOVER', label: localize('Over 1') },
      { value: 'DIGITUNDER', label: localize('Under 8') },
    ],
    'over-under-pair': [],
    'even-odd': [
      { value: 'DIGITEVEN', label: localize('Even') },
      { value: 'DIGITODD', label: localize('Odd') },
    ],
  };
}

function getPredictionText(
  contractMode: ContractMode,
  localize: (text: string) => string
): string {
  switch (contractMode) {
    case 'DIGITMATCH':
      return localize('match');
    case 'DIGITDIFF':
      return localize('differ from');
    case 'DIGITOVER':
      return localize('be over');
    case 'DIGITUNDER':
      return localize('be under');
    case 'DIGITEVEN':
      return localize('be even');
    case 'DIGITODD':
      return localize('be odd');
  }
}

function showDigitInPrediction(contractMode: ContractMode): boolean {
  return contractMode !== 'DIGITEVEN' && contractMode !== 'DIGITODD';
}

export function ContractModeSelector({
  tradeType,
  contractMode,
  onContractModeChange,
  disabled = false,
}: {
  tradeType: TradeType;
  contractMode: ContractMode;
  onContractModeChange: (mode: ContractMode) => void;
  disabled?: boolean;
}) {
  const { localize } = useAppTranslations();
  if (tradeType === 'over-under-pair') return <PairedContractSummary />;
  const modeOptions = getContractModeOptions(localize)[tradeType];

  return (
    <ToggleGroup
      type="single"
      value={contractMode}
      disabled={disabled}
      onValueChange={(value) => {
        if (value) onContractModeChange(value as ContractMode);
      }}
      className="w-full gap-0 rounded-lg border border-border bg-muted/80 p-1"
    >
      {modeOptions.map((option) => (
        <ToggleGroupItem
          key={option.value}
          value={option.value}
          className="flex-1 rounded-md text-sm font-medium text-muted-foreground data-[state=on]:bg-primary data-[state=on]:text-primary-foreground data-[state=on]:font-bold data-[state=on]:shadow-sm hover:text-foreground"
        >
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

export function PairedContractSummary() {
  const { localize } = useAppTranslations();

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-primary/30 bg-primary/[0.06] px-3 py-2">
      <span className="rounded-full bg-primary/15 px-2.5 py-1 text-xs font-bold text-primary">
        {localize('Over 5')}
      </span>
      <span className="text-xs font-semibold text-muted-foreground">+</span>
      <span className="rounded-full bg-primary/15 px-2.5 py-1 text-xs font-bold text-primary">
        {localize('Under 4')}
      </span>
      <span className="text-xs text-muted-foreground">
        {localize('Two contracts')}
      </span>
    </div>
  );
}

export function TradeControls({
  contractMode,
  pairedTrade = false,
  pairedProposals,
  isPairedProposalLoading = false,
  selectedDigit,
  isConnected,
  stake,
  onStakeChange,
  duration,
  onDurationChange,
  durationLimits,
  durationUnit,
  onDurationUnitChange,
  durationOptions,
  proposal,
  isProposalLoading,
  onBuy,
  isBuying,
  buyResult,
  buyError,
  onClearBuyResult,
  autoTradingStatus = 'idle',
  isMobile,
}: TradeControlsProps) {
  const { localize, locale } = useAppTranslations();
  const [durationDraft, setDurationDraft] = useState(String(duration));

  useEffect(() => {
    setDurationDraft(String(duration));
  }, [duration, durationUnit]);

  useEffect(() => {
    if (buyError) {
      toast.error(localize('Purchase Failed'), { description: buyError });
      onClearBuyResult();
    }
  }, [buyError, onClearBuyResult, localize]);

  useEffect(() => {
    if (buyResult) {
      onClearBuyResult();
    }
  }, [buyResult, onClearBuyResult]);

  const isAutoTrading = autoTradingStatus !== 'idle';
  const parsedDuration = Number(durationDraft);
  const isDurationValid = durationDraft.trim() !== '' &&
    Number.isInteger(parsedDuration) &&
    parsedDuration >= durationLimits.min &&
    parsedDuration <= durationLimits.max;
  const isStakeValid = stake.trim() !== '' && Number.isFinite(Number(stake)) && Number(stake) > 0;
  const predictionBarrier = getContractBarrier(contractMode, selectedDigit);
  const showPredictionDigit = !pairedTrade &&
    showDigitInPrediction(contractMode) && predictionBarrier !== undefined;
  const awaitingDiffersDigit = contractMode === 'DIGITDIFF' && predictionBarrier === undefined;
  const buyButtonLabel = autoTradingStatus === 'stopping'
    ? localize('Stopping...')
    : isAutoTrading
      ? localize('Stop auto-trading')
      : isBuying
        ? localize('Purchasing...')
        : pairedTrade
          ? localize('Buy both contracts')
          : localize('Start trade');

  return (
    <div className="space-y-2 sm:space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="stake" className="text-xs text-muted-foreground">
            <Localize i18n_default_text="Stake" />
          </Label>
          <Input
            id="stake"
            type="number"
            value={stake}
            onChange={e => onStakeChange(e.target.value)}
            onKeyDown={e => {
              if (['e', 'E', '+', '-'].includes(e.key)) e.preventDefault();
            }}
            min={0}
            step="0.01"
            labelRight="USD"
            disabled={isAutoTrading}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="duration" className="text-xs text-muted-foreground">
            <Localize i18n_default_text="Duration" />
          </Label>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <Input
              id="duration"
              type="number"
              value={durationDraft}
              onChange={e => {
                const value = e.target.value;
                setDurationDraft(value);
                const parsed = Number(value);
                if (value !== '' && Number.isInteger(parsed) &&
                  parsed >= durationLimits.min && parsed <= durationLimits.max) {
                  onDurationChange(parsed);
                }
              }}
              onBlur={() => {
                if (isDurationValid) onDurationChange(parsedDuration);
              }}
              onKeyDown={e => {
                if (['e', 'E', '+', '-'].includes(e.key)) e.preventDefault();
              }}
              min={durationLimits.min}
              max={durationLimits.max}
              step={1}
              disabled={isAutoTrading}
            />
            <DurationUnitSelect
              durationUnit={durationUnit}
              durationOptions={durationOptions}
              onDurationUnitChange={onDurationUnitChange}
              disabled={isAutoTrading}
            />
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-border p-2 sm:p-3 bg-muted/20 space-y-1.5 sm:space-y-2">
        <p className="text-[11px] sm:text-xs text-muted-foreground mb-0 sm:mb-1">
          <Localize i18n_default_text="Prediction" />
        </p>
        <p className="text-xs sm:text-sm font-medium">
          {pairedTrade ? (
            <Localize i18n_default_text="Open Over 5 and Under 4 contracts together." />
          ) : (
            <>
              <Localize i18n_default_text="Last digit of the price will" />{' '}
              <span className="text-primary font-bold">
                {getPredictionText(contractMode, localize)}
              </span>
              {showPredictionDigit && (
                <>
                  {' '}
                  <span className="inline-flex w-5 h-5 rounded-full bg-primary text-primary-foreground items-center justify-center text-xs font-bold">
                    {predictionBarrier}
                  </span>
                </>
              )}
              {awaitingDiffersDigit && (
                <>
                  {' '}
                  <span className="text-muted-foreground">
                    <Localize i18n_default_text="Select a digit for Differs" />
                  </span>
                </>
              )}
            </>
          )}
        </p>
        {pairedTrade ? (
          <div className="space-y-1 border-t border-border pt-1">
            {isPairedProposalLoading ? (
              <Skeleton className="h-4 w-full" />
            ) : pairedProposals?.overFive && pairedProposals.underFour ? (
              <>
                <div className="flex justify-between gap-2 text-xs">
                  <span className="text-muted-foreground">{localize('Over 5 payout')}</span>
                  <span className="font-semibold">
                    {formatAmount(pairedProposals.overFive.payout, locale)} USD
                  </span>
                </div>
                <div className="flex justify-between gap-2 text-xs">
                  <span className="text-muted-foreground">{localize('Under 4 payout')}</span>
                  <span className="font-semibold">
                    {formatAmount(pairedProposals.underFour.payout, locale)} USD
                  </span>
                </div>
                <div className="flex justify-between gap-2 border-t border-border pt-1 text-xs">
                  <span className="text-muted-foreground">{localize('Combined stake / payout')}</span>
                  <span className="font-bold">
                    {formatAmount(
                      pairedProposals.overFive.askPrice + pairedProposals.underFour.askPrice,
                      locale
                    )}
                    {' / '}
                    {formatAmount(
                      pairedProposals.overFive.payout + pairedProposals.underFour.payout,
                      locale
                    )} USD
                  </span>
                </div>
              </>
            ) : null}
          </div>
        ) : (proposal || isProposalLoading) && (
          <div className="flex items-center justify-between pt-1 border-t border-border">
            <span className="text-xs text-muted-foreground">
              <Localize i18n_default_text="Payout" />
            </span>
            {isProposalLoading ? (
              <Skeleton className="h-4 w-24" />
            ) : (
              <span className="text-sm font-bold text-foreground">
                {formatAmount(proposal!.payout, locale)} USD
              </span>
            )}
          </div>
        )}
      </div>

      {/* Buy button — fixed above footer on mobile, inline on desktop */}
      <div
        className={
          isMobile
            ? 'fixed bottom-[calc(env(safe-area-inset-bottom)+2.5rem)] left-3 right-3'
            : undefined
        }
      >
        <Button
          className="h-11 w-full rounded-lg bg-[rgb(var(--buy-background))] px-6 font-bold text-[rgb(var(--buy-foreground))] shadow-[0_0_22px_rgb(0_195_144/0.18)] hover:brightness-110 sm:h-12 sm:px-8"
          disabled={isAutoTrading
            ? autoTradingStatus === 'stopping'
            : !isConnected || isBuying || !isStakeValid || !isDurationValid ||
              awaitingDiffersDigit ||
              (pairedTrade && (
                isPairedProposalLoading ||
                !pairedProposals?.overFive ||
                !pairedProposals.underFour
              ))}
          onClick={onBuy}
        >
          {buyButtonLabel}
        </Button>
      </div>

    </div>
  );
}
