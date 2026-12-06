'use client';

import { useState } from 'react';
import { ArrowUpRight, BarChart3, Bot, ChevronRight, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useAppTranslations } from '@/components/custom/i18n-provider';
import { compileUserTradingStrategy, type StrategyCompilation } from '@/lib/user-trading-strategy';

export interface StrategyTemplate {
  id: string;
  group: 'A' | 'B' | 'C' | 'D';
  name: string;
  contracts: string[];
  description: string;
}

interface StrategyGroupTemplate {
  id: string;
  group: StrategyTemplate['group'];
  name: string;
  summary: string;
  contracts: string[];
  contractPrompt: string;
  entryLogics: Array<{ id: string; label: string; prompt: string }>;
}

const STRATEGY_TEMPLATES: StrategyGroupTemplate[] = [
  {
    id: 'group-a',
    group: 'A',
    name: 'Group A',
    summary: 'Broad digit contracts: over, under, and differs.',
    contracts: ['Over 0', 'Under 9', 'Differs from 5'],
    contractPrompt: 'over 0 or under 9 or differs from 5',
    entryLogics: [
      { id: 'last-digit-5', label: 'Last digit is 5', prompt: 'when the last digit is 5' },
      { id: 'two-losses', label: '2 consecutive losing digits', prompt: 'after 2 consecutive losing digits' },
    ],
  },
  {
    id: 'group-b',
    group: 'B',
    name: 'Group B',
    summary: 'Directional contracts for digits over 1 or under 8.',
    contracts: ['Over 1', 'Under 8'],
    contractPrompt: 'over 1 or under 8',
    entryLogics: [
      { id: 'three-even', label: '3 consecutive even digits', prompt: 'after 3 consecutive even digits' },
      { id: 'sequence-123', label: 'Sequence 1, 2, 3', prompt: 'after the sequence 1, 2, 3' },
    ],
  },
  {
    id: 'group-c',
    group: 'C',
    name: 'Group C',
    summary: 'Parity contracts for even and odd outcomes.',
    contracts: ['Even', 'Odd'],
    contractPrompt: 'even or odd',
    entryLogics: [
      { id: 'two-even', label: '2 consecutive even digits', prompt: 'after 2 consecutive even digits' },
      { id: 'two-odd', label: '2 consecutive odd digits', prompt: 'after 2 consecutive odd digits' },
    ],
  },
  {
    id: 'group-d',
    group: 'D',
    name: 'Group D',
    summary: 'Over 5 + Under 4 open together. Digits 4 or 5 lose both; bot thresholds use combined profit/loss.',
    contracts: ['Over 5', 'Under 4'],
    contractPrompt: 'over 5 and under 4',
    entryLogics: [
      { id: 'three-low', label: '3 consecutive low digits', prompt: 'after 3 consecutive low digits' },
      { id: 'three-high', label: '3 consecutive high digits', prompt: 'after 3 consecutive high digits' },
    ],
  },
];

const STRATEGY_CARD_TONES: Record<StrategyTemplate['group'], `chart-${1 | 2 | 3 | 4}`> = {
  A: 'chart-1',
  B: 'chart-2',
  C: 'chart-3',
  D: 'chart-4',
};

interface StrategiesLibraryProps {
  onUseTemplate: (template: StrategyTemplate) => void;
  canSave: boolean;
  storageError: string | null;
  onCreateBot: (name: string, prompt: string) => boolean;
}

export function StrategiesLibrary({
  onUseTemplate,
  canSave,
  storageError,
  onCreateBot,
}: StrategiesLibraryProps) {
  const { localize, locale } = useAppTranslations();
  const [query, setQuery] = useState('');
  const [openGroup, setOpenGroup] = useState<StrategyTemplate['group'] | null>(null);
  const [promptFormOpen, setPromptFormOpen] = useState(false);
  const [botName, setBotName] = useState('');
  const [botPrompt, setBotPrompt] = useState('');
  const [compilation, setCompilation] = useState<StrategyCompilation | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const selectedGroup = STRATEGY_TEMPLATES.find((group) => group.group === openGroup) ?? null;

  return (
    <section
      id="strategies-library"
      aria-labelledby="strategies-heading"
      className="mx-auto w-full max-w-[1600px] px-3 py-5 pb-24 sm:px-6 sm:py-7"
    >
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-primary">
            <BarChart3 className="h-3.5 w-3.5" />
            {localize('Strategy library')}
          </div>
          <h1 id="strategies-heading" className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            {localize('Strategies')}
          </h1>
        </div>
        <Button
          type="button"
          variant="outline"
          className="w-full shrink-0 sm:w-auto"
          aria-expanded={promptFormOpen}
          aria-controls="strategy-prompt-creator"
          onClick={() => setPromptFormOpen((open) => !open)}
        >
          <Bot />
          {localize('Create a bot with a prompt')}
        </Button>
      </header>

      {promptFormOpen && (
        <section
          id="strategy-prompt-creator"
          aria-labelledby="strategy-prompt-heading"
          className="mt-5 space-y-4 rounded-xl border border-primary/30 bg-primary/[0.03] p-4 sm:p-5"
        >
          <div>
            <h2 id="strategy-prompt-heading" className="text-sm font-bold text-foreground">
              {localize('Describe the bot you want')}
            </h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <label htmlFor="prompt-bot-name" className="text-xs font-medium text-foreground">
                {localize('Bot name (optional)')}
              </label>
              <input
                id="prompt-bot-name"
                value={botName}
                onChange={(event) => {
                  setBotName(event.target.value);
                  setSavedNotice(null);
                  setSaveError(null);
                }}
                placeholder={localize('Leave blank to use the prompt')}
                maxLength={80}
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <label htmlFor="prompt-bot-description" className="text-xs font-medium text-foreground">
                {localize('Bot prompt')}
              </label>
              <textarea
                id="prompt-bot-description"
                value={botPrompt}
                onChange={(event) => {
                  setBotPrompt(event.target.value);
                  setCompilation(null);
                  setSavedNotice(null);
                  setSaveError(null);
                }}
                placeholder={localize('Example: Trade over 1 after 3 consecutive even digits')}
                rows={3}
                maxLength={500}
                className="w-full resize-y rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
          </div>

          {compilation?.strategy && (
            <div className="space-y-1 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 text-xs">
              <p className="font-semibold text-foreground">{localize('Prompt ready for review')}</p>
              <p className="text-muted-foreground">
                {localize('Contract: {{contract}}', {
                  contract: compilation.strategy.contractDescription,
                })}
              </p>
              <p className="text-muted-foreground">
                {localize('Entry: {{condition}}', {
                  condition: compilation.strategy.triggers.map((trigger) => trigger.description).join(' or '),
                })}
              </p>
            </div>
          )}
          {compilation?.error && (
            <p role="alert" className="text-xs text-destructive">
              {localize(compilation.error)}
            </p>
          )}
          {storageError && (
            <p role="alert" className="text-xs text-destructive">
              {localize('Saved bots could not be stored: {{error}}', { error: storageError })}
            </p>
          )}
          {saveError && <p role="alert" className="text-xs text-destructive">{saveError}</p>}
          {savedNotice && <p role="status" className="text-xs text-emerald-500">{savedNotice}</p>}

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={() => {
                setCompilation(compileUserTradingStrategy(botPrompt));
                setSavedNotice(null);
                setSaveError(null);
              }}
              disabled={!botPrompt.trim()}
            >
              {localize('Review prompt')}
            </Button>
            {compilation?.strategy && (
              <Button
                type="button"
                className="flex-1"
                disabled={!canSave}
                onClick={() => {
                  const trimmedPrompt = botPrompt.trim();
                  const derivedName = trimmedPrompt.length > 80
                    ? `${trimmedPrompt.slice(0, 77).trimEnd()}...`
                    : trimmedPrompt;
                  const saved = onCreateBot(botName.trim() || derivedName, trimmedPrompt);
                  if (!saved) {
                    setSaveError(localize('The bot could not be saved. Check browser storage and try again.'));
                    return;
                  }
                  setBotName('');
                  setBotPrompt('');
                  setCompilation(null);
                  setSavedNotice(localize('Bot saved with this prompt. Find it in the Bots tab.'));
                  setSaveError(null);
                }}
              >
                {localize('Save bot')}
              </Button>
            )}
          </div>
        </section>
      )}

      <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
        {STRATEGY_TEMPLATES.map((group) => (
          <article
            key={group.id}
            data-card-tone={STRATEGY_CARD_TONES[group.group]}
            className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-border/80 bg-card shadow-sm"
          >
            <button
              type="button"
              aria-haspopup="dialog"
              className="flex w-full flex-col items-stretch gap-3 p-4 text-left transition-colors hover:bg-primary/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary sm:p-5"
              onClick={() => setOpenGroup(group.group)}
            >
              <span className="flex items-center justify-between gap-3">
                <span className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
                    <Zap className="h-5 w-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-base font-bold text-foreground">
                      {localize(group.name)}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {localize('Group {{group}}', { group: group.group })}
                    </span>
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              </span>
              <span className="block border-t border-border/70 pt-3">
                <span className="block text-xs leading-relaxed text-muted-foreground">
                  {localize(group.summary)}
                </span>
                <span className="mt-2 flex flex-wrap gap-1.5">
                  {group.contracts.map((contract) => (
                    <span
                      key={contract}
                      className="rounded-full border border-primary/20 bg-primary/[0.06] px-2 py-1 text-[10px] font-semibold text-foreground"
                    >
                      {localize(contract)}
                    </span>
                  ))}
                </span>
              </span>
            </button>
          </article>
        ))}
      </div>

      <Dialog
        open={selectedGroup !== null}
        onOpenChange={(open) => {
          if (!open) setOpenGroup(null);
        }}
      >
        <DialogContent className="w-[calc(100%-2rem)] max-w-md overflow-visible rounded-2xl bg-card p-0 text-foreground sm:rounded-2xl">
          {selectedGroup && (
            <div className="relative px-5 pb-5 pt-10 sm:px-7 sm:pb-7">
              <div className="absolute -top-8 left-1/2 -translate-x-1/2">
                <div className="flex h-16 w-16 items-center justify-center rounded-full border-4 border-primary/70 bg-card text-primary shadow-xl">
                  <Zap className="h-8 w-8" />
                </div>
              </div>
              <DialogHeader className="space-y-2 text-center">
                <DialogTitle className="text-xl font-extrabold tracking-tight sm:text-2xl">
                  {localize('Choose entry logic')}
                </DialogTitle>
                <DialogDescription>
                  {localize('Choose a starter logic for Group {{group}}.', {
                    group: selectedGroup.group,
                  })}
                </DialogDescription>
              </DialogHeader>
              <div className="mt-5 grid gap-3">
                {selectedGroup.entryLogics.map((logic) => (
                  <Button
                    key={logic.id}
                    type="button"
                    variant="outline"
                    className="h-auto min-h-16 w-full justify-start whitespace-normal rounded-xl border-primary/20 bg-background/70 p-3 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:bg-primary/[0.06] hover:text-foreground"
                    onClick={() => {
                      setOpenGroup(null);
                      onUseTemplate({
                        id: `${selectedGroup.id}-${logic.id}`,
                        group: selectedGroup.group,
                        name: `${selectedGroup.name} · ${logic.label}`,
                        contracts: selectedGroup.contracts,
                        description: `${selectedGroup.contractPrompt} ${logic.prompt}`,
                      });
                    }}
                  >
                    <span className="flex w-full items-center gap-3">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
                        <Zap className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-bold text-foreground">
                          {localize(logic.label)}
                        </span>
                        <span className="mt-1 block text-[10px] font-medium text-muted-foreground">
                          {localize('Starter entry logic')}
                        </span>
                      </span>
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-primary" />
                    </span>
                  </Button>
                ))}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <p className="mt-5 text-[11px] leading-relaxed text-muted-foreground sm:hidden">
        {localize('Templates do not guarantee results. Review risk before trading.')}
      </p>
    </section>
  );
}
