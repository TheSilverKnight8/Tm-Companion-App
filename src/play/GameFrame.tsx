import { useEffect, type ReactNode } from 'react';
import { Compass, ScrollText, Plus, Undo2 } from 'lucide-react';
import { AppLayout } from '../components/Layout';
import { Button, ButtonLink, Chip } from '../components/ui';
import { useCards } from '../cards/data';
import { nextActor } from '../game/engine';
import { hasSavedGame, loadGame, undo, useGame, type GameView } from '../game/store';
import type { GameState } from '../game/types';
import { ActionSheet } from './ActionSheet';
import { describeAction } from './describe';
import { LogSheet } from './LogSheet';
import { PromptSheet } from './PromptSheet';
import { ResearchSheet } from './ResearchSheet';
import { StrategySheet } from './StrategySheet';
import { openPanel, usePanel } from './uiState';

// The frame of the game screens (Players, Board, Log): the game's header buttons, and the
// panels for entering actions and answering the app's questions.

const PHASE: Record<GameState['phase'], string> = { start: 'Setup', research: 'Research', action: 'Actions', final: 'Last turn', end: 'Game over' };

export function GameFrame({ title, children, className }: { title: string; children: (view: GameView) => ReactNode; className?: string }) {
  const file = useCards();
  useEffect(() => {
    if (file) loadGame(file.cards);
  }, [file]);
  const view = useGame();
  const panel = usePanel();

  if (!view) {
    return (
      <AppLayout title={title}>
        <div className="grid h-full place-items-center p-4 text-center">
          {!file || hasSavedGame() ? (
            <p className="text-sm text-muted">Loading the game…</p>
          ) : (
            <div>
              <p className="mb-3 text-sm text-muted">No game in progress. Set one up first.</p>
              <ButtonLink to="/setup" variant="primary" press>
                Setup
              </ButtonLink>
            </div>
          )}
        </div>
      </AppLayout>
    );
  }

  const s = view.state;
  const last = view.saved.actions[view.saved.actions.length - 1];
  const undoLabel = view.pending ? 'Undo the last answer' : last ? `Undo: ${describeAction(view.states[view.states.length - 2] ?? s, last)}` : 'Nothing to undo';

  return (
    <AppLayout
      title={title}
      className={className}
      actions={
        <>
          <Chip tone="navy" className="text-[0.75rem]">
            Gen {s.generation} · {PHASE[s.phase]}
          </Chip>
          <Button size="sm" variant="ghost" onClick={undo} disabled={!last && !view.pending} title={undoLabel} aria-label={undoLabel}>
            <Undo2 className="size-4" /> Undo
          </Button>
          <Button size="sm" variant="ghost" onClick={() => openPanel({ kind: 'log' })} aria-label="Log">
            <ScrollText className="size-4" /> Log
          </Button>
          <Button size="sm" onClick={() => openPanel({ kind: 'strategy' })} aria-label="Strategizer">
            <Compass className="size-4" /> Ideas
          </Button>
          <Button size="sm" variant="primary" press onClick={() => openPanel({ kind: 'act', player: s.phase === 'action' ? nextActor(s) : s.config.me })}>
            <Plus className="size-4" /> Action
          </Button>
        </>
      }
    >
      {view.error && (
        <p role="alert" className="border-b border-accent/40 bg-accent/10 px-3 py-1 text-xs text-warn">
          The app could not finish the last action ({view.error}). What it could do is recorded; fix the rest with Adjust or Undo.
        </p>
      )}
      {children(view)}
      {view.pending ? (
        <PromptSheet view={view} />
      ) : panel?.kind === 'act' ? (
        <ActionSheet key={panel.player} view={view} player={panel.player} />
      ) : panel?.kind === 'research' ? (
        <ResearchSheet view={view} />
      ) : panel?.kind === 'strategy' ? (
        <StrategySheet view={view} />
      ) : panel?.kind === 'log' ? (
        <LogSheet view={view} />
      ) : null}
    </AppLayout>
  );
}
