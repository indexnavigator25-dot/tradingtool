'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { FocusScope } from '@radix-ui/react-focus-scope';
import { LogOut, Menu, Settings2, X } from 'lucide-react';
import { Localize } from '@deriv-com/translations';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { ThemeToggle } from '@/components/custom/theme-toggle';
import { cn } from '@/lib/utils';
import { formatBalance } from '@/lib/locale-format';
import { useAppTranslations } from '@/components/custom/i18n-provider';
import { LanguageSwitcher } from '@/components/custom/language-switcher';
import type { AuthState, DerivAccount } from '@deriv/core';

interface HeaderProps {
  authState: AuthState;
  accounts: DerivAccount[];
  activeAccount: DerivAccount | null;
  onLogin: () => Promise<void>;
  onLogout: () => void;
  onSwitchAccount: (accountId: string) => Promise<void>;
  /** When provided, a Sign up button is rendered to the right of the Log in button. */
  onSignUp?: () => Promise<void>;
  /** Logo source URL or data URL. When omitted, a placeholder badge is shown until
   *  the user provides a logo via the app builder (passed as a data URL via PREVIEW_BRANDING). */
  logoSrc?: string;
  /** App name used for the header text and the fallback logo letter when no logoSrc
   *  is provided. Prefers the live preview / Customise name, then
   *  NEXT_PUBLIC_DERIV_APP_NAME, then 'Pulse Factor'. */
  appName?: string;
  settingsOpen?: boolean;
  onSettingsOpenChange?: (open: boolean) => void;
  mobileSidebarOpen?: boolean;
  onMobileSidebarOpenChange?: (open: boolean) => void;
  hideBrandOnDesktop?: boolean;
}

function AccountLabel({ type }: { type: 'demo' | 'real' }) {
  return (
    <span
      className={cn(
        'text-sm font-medium whitespace-nowrap truncate',
        type === 'demo' ? 'text-orange-500' : 'text-emerald-600'
      )}
    >
      {type === 'demo' ? (
        <Localize i18n_default_text="Demo account" />
      ) : (
        <Localize i18n_default_text="Real account" />
      )}
    </span>
  );
}

function resolveHeaderAppName(appName?: string): string {
  const fromEnv = process.env.NEXT_PUBLIC_DERIV_APP_NAME?.trim();
  return appName?.trim() || fromEnv || 'Pulse Factor';
}

function AuthButtons({
  isAuthenticated,
  isAuthenticating,
  onLogin,
  onLogout,
  onSignUp,
}: {
  isAuthenticated: boolean;
  isAuthenticating: boolean;
  onLogin: () => Promise<void>;
  onLogout: () => void;
  onSignUp?: () => Promise<void>;
}) {
  if (isAuthenticated) {
    return (
      <Button
        variant="outline"
        size="sm"
        className="h-8 shrink-0 px-2 text-[11px] sm:h-9 sm:px-3 sm:text-sm"
        onClick={onLogout}
      >
        <Localize i18n_default_text="Log out" />
      </Button>
    );
  }

  return (
    <div className="flex items-center gap-1 sm:gap-2">
      <Button
        variant="outline"
        size="sm"
        className="h-8 shrink-0 px-2 text-[11px] sm:h-9 sm:px-3 sm:text-sm"
        onClick={onLogin}
        disabled={isAuthenticating}
      >
        {isAuthenticating ? (
          <Localize i18n_default_text="Logging in..." />
        ) : (
          <Localize i18n_default_text="Log in" />
        )}
      </Button>
      {onSignUp && (
        <Button
          size="sm"
          className="h-8 shrink-0 px-2 text-[11px] sm:h-9 sm:px-3 sm:text-sm"
          onClick={onSignUp}
          disabled={isAuthenticating}
        >
          <Localize i18n_default_text="Sign up" />
        </Button>
      )}
    </div>
  );
}

function preventDismissFromPopoverOrHeader(event: {
  preventDefault: () => void;
  target: EventTarget | null;
  detail?: { originalEvent?: Event };
}) {
  const node = event.detail?.originalEvent?.target ?? event.target;
  if (
    node instanceof Element &&
    node.closest('[data-radix-popper-content-wrapper], [data-radix-popover-content], header')
  ) {
    event.preventDefault();
  }
}

function AppearanceControl() {
  return (
    <div className="flex items-center justify-between gap-4">
      <p className="text-sm font-semibold text-foreground">
        <Localize i18n_default_text="Appearance" />
      </p>
      <ThemeToggle />
    </div>
  );
}

export function SettingsAuthActions({
  isAuthenticated,
  isAuthenticating,
  onLogin,
  onLogout,
  onSignUp,
}: {
  isAuthenticated: boolean;
  isAuthenticating: boolean;
  onLogin: () => Promise<void>;
  onLogout: () => void;
  onSignUp?: () => Promise<void>;
}) {
  const className = 'w-full h-11 font-semibold';

  if (isAuthenticated) {
    return (
      <Button variant="outline" className={className} onClick={onLogout}>
        <LogOut className="h-4 w-4 mr-2" />
        <Localize i18n_default_text="Log out" />
      </Button>
    );
  }

  return (
    <>
      <Button
        variant="outline"
        className={cn(className, 'bg-transparent hover:bg-transparent')}
        onClick={onLogin}
        disabled={isAuthenticating}
      >
        {isAuthenticating ? (
          <Localize i18n_default_text="Logging in..." />
        ) : (
          <Localize i18n_default_text="Log in" />
        )}
      </Button>
      {onSignUp && (
        <Button className={className} onClick={onSignUp} disabled={isAuthenticating}>
          <Localize i18n_default_text="Sign up" />
        </Button>
      )}
    </>
  );
}

export function SettingsPanelFields({
  authState,
  onClose,
}: {
  authState: AuthState;
  onClose?: () => void;
}) {
  return (
    <>
      <AppearanceControl />
      <div className="space-y-3">
        <p className="text-sm font-semibold text-foreground">
          <Localize i18n_default_text="Language" />
        </p>
        <LanguageSwitcher className="w-full h-11 font-semibold" />
      </div>
      {authState === 'authenticated' && (
        <div className="space-y-3">
          <p className="text-sm font-semibold text-foreground">
            <Localize i18n_default_text="Trading" />
          </p>
          <Button asChild variant="outline" className="w-full justify-start">
            <Link href="/reports" onClick={onClose}>
              <Localize i18n_default_text="View your positions →" />
            </Link>
          </Button>
        </div>
      )}
    </>
  );
}

export function Header({
  authState,
  accounts,
  activeAccount,
  onLogin,
  onLogout,
  onSwitchAccount,
  onSignUp,
  logoSrc,
  appName,
  settingsOpen: controlledSettingsOpen,
  onSettingsOpenChange,
  mobileSidebarOpen,
  onMobileSidebarOpenChange,
  hideBrandOnDesktop = false,
}: HeaderProps) {
  const { localize, locale } = useAppTranslations();
  const [logoError, setLogoError] = useState(false);
  const resolvedName = resolveHeaderAppName(appName);
  const logoLetter = resolvedName.charAt(0).toUpperCase() || 'D';
  const [accountSwitcherOpen, setAccountSwitcherOpen] = useState(false);
  const [internalSettingsOpen, setInternalSettingsOpen] = useState(false);
  const settingsDialogOpen = controlledSettingsOpen ?? internalSettingsOpen;
  const setSettingsDialogOpen = onSettingsOpenChange ?? setInternalSettingsOpen;
  const mobileMenuOpen = onMobileSidebarOpenChange
    ? mobileSidebarOpen ?? false
    : settingsDialogOpen;
  const headerRef = useRef<HTMLElement>(null);
  const [menuTop, setMenuTop] = useState(0);
  const isAuthenticated = authState === 'authenticated';
  const isAuthenticating = authState === 'authenticating';

  useLayoutEffect(() => {
    if (!settingsDialogOpen) return;
    const el = headerRef.current;
    const mq = typeof window.matchMedia === 'function' ? window.matchMedia('(min-width: 1024px)') : null;
    const sync = () => {
      setMenuTop(mq?.matches ? 0 : (el?.getBoundingClientRect().bottom ?? 0));
    };
    sync();
    window.addEventListener('resize', sync);
    mq?.addEventListener('change', sync);
    return () => {
      window.removeEventListener('resize', sync);
      mq?.removeEventListener('change', sync);
    };
  }, [settingsDialogOpen]);

  const headerBar = (
      <header ref={headerRef} className="sticky top-0 z-50 flex items-center justify-between border-b border-primary/30 bg-background/90 px-2.5 py-2 shadow-[0_1px_0_rgb(242_161_55/0.08)] backdrop-blur-sm sm:px-6 sm:py-2.5">
      <div className="flex min-w-0 items-center gap-1 sm:gap-3">
        {!hideBrandOnDesktop && (
          <div className="hidden shrink-0 items-center gap-3 lg:flex">
            <DialogPrimitive.Trigger asChild>
              <Button variant="outline" size="sm" className="gap-2">
                <Settings2 className="h-4 w-4" />
                <Localize i18n_default_text="Settings" />
              </Button>
            </DialogPrimitive.Trigger>
          </div>
        )}
        {onMobileSidebarOpenChange ? (
          <Button
            variant="ghost"
            size="icon"
            className="shrink-0 lg:hidden"
            aria-label={localize(mobileMenuOpen ? 'Close menu' : 'Open menu')}
            aria-expanded={mobileMenuOpen}
            onClick={() => onMobileSidebarOpenChange(!mobileMenuOpen)}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        ) : (
          <DialogPrimitive.Trigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="shrink-0 lg:hidden"
              aria-label={localize('Settings')}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </DialogPrimitive.Trigger>
        )}
        <div className={cn('brand-logo-mark hidden shrink-0 items-center justify-center sm:flex', hideBrandOnDesktop && 'lg:hidden')}>
          {!logoSrc || logoError ? (
            <span className="flex h-8 w-8 items-center justify-center rounded bg-primary/10 text-sm font-bold text-primary">
              {logoLetter}
            </span>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- next/image is avoided here intentionally: it errors in the optimizer when /logo.png is absent locally; a plain img with onError gives the same silent fallback behaviour
            <img
              src={logoSrc}
              alt={localize('App Logo')}
              className="h-9 w-auto max-w-[96px] object-contain sm:h-12 sm:max-w-[140px]"
              onError={() => setLogoError(true)}
            />
          )}
        </div>
        <h1 className={cn('brand-name block min-w-0 max-w-[88px] truncate text-xs font-bold tracking-wide sm:max-w-none sm:text-lg', hideBrandOnDesktop && 'lg:hidden')}>
          {resolvedName}
        </h1>
      </div>
      <div className="flex min-w-0 items-center gap-1 sm:gap-3">
        {isAuthenticated && activeAccount && (
          <Popover open={accountSwitcherOpen} onOpenChange={setAccountSwitcherOpen}>
            <PopoverTrigger asChild>
              <button className="flex min-w-0 items-center gap-2 rounded-lg border border-border px-3 hover:bg-muted/50 transition-colors">
                <div className="min-w-0 text-left">
                  <AccountLabel type={activeAccount.account_type} />
                  <p className="text-base font-bold text-foreground whitespace-nowrap truncate">
                    {formatBalance(activeAccount.balance, locale)} {activeAccount.currency}
                  </p>
                </div>
                <svg
                  className={cn(
                    'w-4 h-4 text-muted-foreground transition-transform',
                    accountSwitcherOpen && 'rotate-180'
                  )}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </button>
            </PopoverTrigger>
            <PopoverContent align="end" className="z-[100] w-64 p-2">
              <div className="space-y-1">
                {accounts.map((account) => (
                  <button
                    key={account.account_id}
                    onClick={() => {
                      onSwitchAccount(account.account_id);
                      setAccountSwitcherOpen(false);
                    }}
                    className={cn(
                      'w-full text-left rounded-lg px-3 py-2.5 transition-colors',
                      account.account_id === activeAccount.account_id
                        ? 'bg-muted'
                        : 'hover:bg-muted/50'
                    )}
                  >
                    <AccountLabel type={account.account_type} />
                    <p className="text-base font-bold text-foreground">
                      {formatBalance(account.balance, locale)} {account.currency}
                    </p>
                  </button>
                ))}
              </div>
            </PopoverContent>
          </Popover>
        )}
        <div className="flex shrink-0 items-center gap-1 sm:gap-3">
          <AuthButtons
            isAuthenticated={isAuthenticated}
            isAuthenticating={isAuthenticating}
            onLogin={onLogin}
            onLogout={onLogout}
            onSignUp={onSignUp}
          />
        </div>
      </div>
      </header>
  );

  if (onMobileSidebarOpenChange) return headerBar;

  return (
    <DialogPrimitive.Root
      modal={false}
      open={settingsDialogOpen}
      onOpenChange={setSettingsDialogOpen}
    >
      {/* modal=false keeps the header X and portaled popovers interactive */}
      {headerBar}
      {/* Portal to body: Content is position:fixed z-[100], but a class z-index is
          trapped in the edit-mode `sticky z-50` wrapper, so chart FixedZones at
          z-[60] still steal Appearance/Language clicks ("Gráfico · no editable"). */}
      <DialogPrimitive.Portal>
      <FocusScope loop trapped={settingsDialogOpen}>
      <DialogPrimitive.Content
        aria-modal="true"
        className="fixed bottom-0 left-0 z-[100] flex w-[85vw] max-w-[420px] flex-col border-r border-border bg-background outline-none shadow-2xl lg:inset-y-0"
        style={{ top: menuTop }}
        onPointerDownOutside={preventDismissFromPopoverOrHeader}
        onInteractOutside={preventDismissFromPopoverOrHeader}
        onFocusOutside={preventDismissFromPopoverOrHeader}
      >
        <div className="flex-1 overflow-y-auto px-6 pt-4 space-y-6">
          <div className="flex items-start justify-between gap-4 text-left">
            <div className="space-y-2">
              <DialogPrimitive.Title className="text-lg font-semibold leading-none tracking-tight">
                <Localize i18n_default_text="Settings" />
              </DialogPrimitive.Title>
            </div>
            <DialogPrimitive.Close asChild>
              <Button variant="ghost" size="icon" className="hidden shrink-0 lg:inline-flex" aria-label={localize('Close settings')}>
                <X className="h-4 w-4" />
              </Button>
            </DialogPrimitive.Close>
          </div>
          <SettingsPanelFields
            authState={authState}
            onClose={() => setSettingsDialogOpen(false)}
          />
        </div>
        <div className="mt-auto px-6 pb-8 pt-4 flex flex-col gap-3 border-t border-border">
          <SettingsAuthActions
            isAuthenticated={isAuthenticated}
            isAuthenticating={isAuthenticating}
            onLogin={onLogin}
            onLogout={() => {
              setSettingsDialogOpen(false);
              onLogout();
            }}
            onSignUp={onSignUp}
          />
        </div>
      </DialogPrimitive.Content>
      </FocusScope>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
