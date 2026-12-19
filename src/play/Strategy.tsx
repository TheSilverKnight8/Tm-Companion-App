import { useMemo, useSyncExternalStore } from 'react';
import { Link } from 'react-router';
import { ChevronRight, Lightbulb } from 'lucide-react';
import { cx } from '../components/ui';
import type { GameState, Who } from '../game/types';
import { suggest } from '../strategy/strategize';
import { closePanel } from './uiState';

// The strategizer's views (suggestions only, SPEC; nothing here records an action):
//  - StrategyBody: the win con the app reads from the position, and the moves it ranks
//    highest now. The Strategy screen shows it for any player.
//  - StrategySide: a short version beside the player columns on wide screens.
//  - TopIdea: the best move, a link to the Strategy screen, where a player looks first.

export const STRATEGY_PATH = '/strategy';

export type Suggestions = ReturnType<typeof suggest>;

export function useSuggestions(s: GameState, p: Who): Suggestions {
  return useMemo(() => suggest(s, p), [s, p]);
}

/** One line on the reading: generations left and what a VP is worth now. */
export function outlook(r: Suggestions) {
  return `${r.gensLeft === 0 ? 'Last generation' : `About ${r.gensLeft} generation${r.gensLeft === 1 ? '' : 's'} left`}; 1 VP ≈ ${r.vpWorth.toFixed(1)} M€ now.`;
}

function WinCons({ r, n, compact = false }: { r: Suggestions; n: number; compact?: boolean }) {
  return (
    <section aria-label="Win con">
      <h3 className="label-caps mb-1">Win con</h3>
      {r.winCons.length === 0 ? (
        <p className="text-sm text-muted">Nothing to read yet: enter the corporation first.</p>
      ) : (
        <ol className="flex flex-col gap-1.5">
          {r.winCons.slice(0, n).map((w, i) => (
            <li key={w.id} className={cx('rounded-xl border px-2 py-1', i === 0 ? 'border-navy bg-surface' : 'border-line')}>
              <p className="flex items-baseline gap-1.5 text-sm font-semibold">
                <span className="min-w-0 flex-1">{w.label}</span>
                <span className="text-xs font-normal text-muted tabular-nums">{w.score}</span>
              </p>
              {!compact && <p className="text-[0.6875rem] leading-snug text-muted">{w.why.slice(0, 4).join(' · ')}</p>}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function Moves({ s, p, r, n, compact = false }: { s: GameState; p: Who; r: Suggestions; n: number; compact?: boolean }) {
  const x = s.players[p];
  return (
    <section aria-label="Suggested moves">
      <h3 className="label-caps mb-1">Moves now</h3>
      {!r.handKnown && p === s.config.me && <p className="mb-1 text-[0.6875rem] text-muted">Name the cards in your hand (corporation and research) to get card suggestions.</p>}
      {p !== s.config.me && <p className="mb-1 text-[0.6875rem] text-muted">{x.name}’s hand is not known, so cards in hand are left out.</p>}
      <ol className="flex flex-col gap-1">
        {r.moves.slice(0, n).map((m, i) => (
          <li key={i} className="flex items-start gap-2 rounded-xl border border-line bg-surface px-2 py-1">
            <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-navy text-[0.6875rem] font-bold text-cream">{i + 1}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium leading-tight">{m.title}</span>
              {!compact && (
                <span className="block text-[0.6875rem] leading-snug text-muted">
                  {m.why}
                  {m.rough && ' · rough: part of its effect is not valued'}
                </span>
              )}
            </span>
            <span className="shrink-0 text-xs tabular-nums text-muted" title="Estimated net worth in M€">
              {m.value >= 0 ? '+' : ''}
              {Math.round(m.value)}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function StrategyBody({ s, p, r }: { s: GameState; p: Who; r: Suggestions }) {
  return (
    <div className="grid grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] gap-3">
      <WinCons r={r} n={3} />
      <div>
        <Moves s={s} p={p} r={r} n={10} />
        <p className="mt-1.5 text-[0.625rem] leading-snug text-muted">Values are rough estimates in M€ (gain minus cost), tilted toward the win con. They are suggestions; the table decides.</p>
      </div>
    </div>
  );
}

/** Beside the player columns on wide screens: the phone owner's win con and best moves. */
export function StrategySide({ s }: { s: GameState }) {
  const me = s.config.me;
  const r = useSuggestions(s, me);
  return (
    <aside aria-label="Strategy for you" className="flex w-80 shrink-0 flex-col gap-2 overflow-y-auto border-l border-line bg-surface/60 p-2">
      <div className="flex items-center gap-1.5">
        <Lightbulb className="size-5 text-accent" aria-hidden />
        <h2 className="min-w-0 flex-1 truncate text-lg">Strategy · {s.players[me].name}</h2>
      </div>
      <p className="text-[0.6875rem] text-muted">{outlook(r)}</p>
      <WinCons r={r} n={2} compact />
      <Moves s={s} p={me} r={r} n={5} compact />
      <Link to={STRATEGY_PATH} className="flex items-center gap-1 text-sm font-medium text-navy underline">
        All suggestions and reasons <ChevronRight className="size-4" aria-hidden />
      </Link>
    </aside>
  );
}

/** The best move for a player, as a link to the Strategy screen. */
export function TopIdea({ s, p, className }: { s: GameState; p: Who; className?: string }) {
  const r = useSuggestions(s, p);
  const top = r.moves[0];
  if (!top) return null;
  return (
    <Link
      to={STRATEGY_PATH}
      onClick={closePanel}
      className={cx('flex min-w-0 items-center gap-1.5 rounded-lg border border-accent/50 bg-accent/10 px-2 py-1 text-[0.8125rem] font-medium text-ink hover:bg-accent/20', className)}
    >
      <Lightbulb className="size-4 shrink-0 text-accent" aria-hidden />
      <span className="min-w-0 truncate">Top idea: {top.title}</span>
      <ChevronRight className="size-4 shrink-0" aria-hidden />
    </Link>
  );
}

const WIDE = '(min-width: 1024px)';

/** Whether the screen has room for the strategy panel beside the players (a computer or tablet). */
export function useWide() {
  return useSyncExternalStore(
    (l) => {
      const m = window.matchMedia(WIDE);
      m.addEventListener('change', l);
      return () => m.removeEventListener('change', l);
    },
    () => window.matchMedia(WIDE).matches,
    () => false,
  );
}
