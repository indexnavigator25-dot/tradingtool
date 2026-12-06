'use client';

/**
 * The real, functional Digits app (live WebSocket, real auth/trading), rendered
 * via DigitsView. Optionally takes a no-code `appConfig` to render the
 * configurable control styles/order. Shared by the deployed page and the editor
 * (/edit) so the editor preview is fully live.
 */

import { useDeferredValue } from 'react';
import { useDigitsTrading } from '../hooks/use-digits-trading';
import { useDerivWSContext } from '@/components/custom/deriv-ws-provider';
import { useLogoSrc } from '@/components/custom/logo-src-provider';
import { DigitsView } from './digits-view';
import type { DigitsAppConfig } from '../lib/app-config';

export function LiveDigits({
  appConfig,
  editMode,
  onSelect,
  selectedKey,
  rearrangeMode,
  onReorder,
  logoSrc: logoSrcOverride,
  appName,
}: {
  appConfig?: DigitsAppConfig;
  editMode?: boolean;
  onSelect?: (key: string) => void;
  selectedKey?: string | null;
  rearrangeMode?: boolean;
  onReorder?: (order: DigitsAppConfig['order']) => void;
  /** Override the provider logo — used by the editor to show the previewed logo. */
  logoSrc?: string;
  appName?: string;
}) {
  const providerLogo = useLogoSrc();
  const logoSrc = logoSrcOverride ?? providerLogo;
  const { ws, isConnected, isExhausted, auth } = useDerivWSContext();
  const { authState, accounts, activeAccount, login, signUp, logout, switchAccount } = auth;

  const trading = useDigitsTrading({
    ws,
    isConnected,
    isExhausted,
    isAuthenticated: !!auth.wsUrl,
    onAuthWSFailed: logout,
  });
  const currentTick = useDeferredValue(trading.currentTick);
  const lastDigit = useDeferredValue(trading.lastDigit);
  const digitStats = useDeferredValue(trading.digitStats);

  return (
    <DigitsView
      authState={authState}
      accounts={accounts}
      activeAccount={activeAccount}
      onLogin={login}
      onSignUp={signUp}
      onLogout={logout}
      onSwitchAccount={switchAccount}
      logoSrc={logoSrc}
      appName={appName}
      isConnected={trading.isConnected}
      isLoading={trading.isLoading}
      error={trading.error}
      symbols={trading.symbols}
      activeSymbol={trading.activeSymbol}
      selectSymbol={trading.selectSymbol}
      currentTick={currentTick}
      lastDigit={lastDigit}
      digitStats={digitStats}
      pipSize={trading.pipSize}
      openPositions={trading.openPositions}
      tradeType={trading.tradeType}
      setTradeType={trading.setTradeType}
      contractMode={trading.contractMode}
      setContractMode={trading.setContractMode}
      selectedDigit={trading.selectedDigit}
      setSelectedDigit={trading.setSelectedDigit}
      pairedProposals={trading.pairedProposals}
      isPairedProposalLoading={trading.isPairedProposalLoading}
      stake={trading.stake}
      setStake={trading.setStake}
      duration={trading.duration}
      setDuration={trading.setDuration}
      durationLimits={trading.durationLimits}
      durationUnit={trading.durationUnit}
      setDurationUnit={trading.setDurationUnit}
      durationOptions={trading.durationOptions}
      proposal={trading.proposal}
      isProposalLoading={trading.isProposalLoading}
      buyContract={trading.buyContract}
      startAutoTrading={trading.startAutoTrading}
      isBuying={trading.isBuying}
      buyResult={trading.buyResult}
      buyError={trading.buyError}
      clearBuyResult={trading.clearBuyResult}
      takeProfit={trading.takeProfit}
      setTakeProfit={trading.setTakeProfit}
      stopLoss={trading.stopLoss}
      setStopLoss={trading.setStopLoss}
      martingaleMode={trading.martingaleMode}
      setMartingaleMode={trading.setMartingaleMode}
      martingaleValues={trading.martingaleValues}
      setMartingaleValue={trading.setMartingaleValue}
      autoTradingStatus={trading.autoTradingStatus}
      autoTradingTradeCount={trading.autoTradingTradeCount}
      autoTradingProfit={trading.autoTradingProfit}
      autoTradingMarket={trading.autoTradingMarket}
      autoTradingEstimatedWinRate={trading.autoTradingEstimatedWinRate}
      autoTradingScanProgressStore={trading.autoTradingScanProgressStore}
      tradeIntervalSeconds={trading.tradeIntervalSeconds}
      setTradeIntervalSeconds={trading.setTradeIntervalSeconds}
      runDuration={trading.runDuration}
      setRunDuration={trading.setRunDuration}
      runDurationUnit={trading.runDurationUnit}
      setRunDurationUnit={trading.setRunDurationUnit}
      autoTradingSchedule={trading.autoTradingSchedule}
      thresholdResult={trading.thresholdResult}
      clearThresholdResult={trading.clearThresholdResult}
      resetAutoTradingSession={trading.resetAutoTradingSession}
      stopAutoTrading={trading.stopAutoTrading}
      appConfig={appConfig}
      editMode={editMode}
      onSelect={onSelect}
      selectedKey={selectedKey}
      rearrangeMode={rearrangeMode}
      onReorder={onReorder}
    />
  );
}
