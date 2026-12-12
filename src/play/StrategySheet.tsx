import { useMemo, useState } from 'react';
import { cx } from '../components/ui';
import type { GameView } from '../game/store';
import { suggest } from '../strategy/strategize';
import { Sheet } from './Sheet';
import { closePanel, playerColors } from './uiState';

// The strategizer's panel: the win con the app reads from the position, and the moves it
// ranks highest right now. Suggestions only (SPEC); nothing here records an action.

export function StrategySheet({ view }: { view: GameView }) {
  const s = view.state;
  const [p, setP] = useState(s.config.me);
  const r = useMemo(() => suggest(s, p), [s, p]);
  const colors = playerColors(s);
  const x = s.players[p];
  return (
    <Sheet
      label="Strategizer"
      title="Ideas"
      subtitle={`Suggestions for ${x.name}. ${r.gensLeft === 0 ? 'Last generation' : `About ${r.gensLeft} generation${r.gensLeft === 1 ? '' : 's'} left`}; 1 VP ≈ ${r.vpWorth.toFixed(1)} M€ now.`}
      onClose={closePanel}
      actions={
        <div className="flex gap-1" role="radiogroup" aria-label="Player">
          {s.players.map((q, i) => (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={i === p}
              title={q.name}
              aria-label={q.name}
              onClick={() => setP(i)}
              className={cx('flex h-8 max-w-24 items-center gap-1 rounded-lg border px-1.5 text-xs', i === p ? 'border-navy bg-navy text-on-accent' : 'border-line bg-surface')}
            >
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: colors[i] }} />
              <span className="truncate">{q.name}</span>
            </button>
          ))}
        </div>
      }
    >
      <div className="grid grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] gap-3">
        <section aria-label="Win con">
          <h3 className="label-caps mb-1">Win con</h3>
          {r.winCons.length === 0 ? (
            <p className="text-sm text-muted">Nothing to read yet: enter the corporation first.</p>
          ) : (
            <ol className="flex flex-col gap-1.5">
              {r.winCons.slice(0, 3).map((w, i) => (
                <li key={w.id} className={cx('rounded-xl border px-2 py-1', i === 0 ? 'border-navy bg-surface' : 'border-line')}>
                  <p className="flex items-baseline gap-1.5 text-sm font-semibold">
                    <span className="min-w-0 flex-1">{w.label}</span>
                    <span className="text-xs font-normal text-muted tabular-nums">{w.score}</span>
                  </p>
                  <p className="text-[0.6875rem] leading-snug text-muted">{w.why.slice(0, 4).join(' · ')}</p>
                </li>
              ))}
            </ol>
          )}
        </section>
        <section aria-label="Suggested moves">
          <h3 className="label-caps mb-1">Moves now</h3>
          {!r.handKnown && p === s.config.me && <p className="mb-1 text-[0.6875rem] text-muted">Name the cards in your hand (corporation and research) to get card suggestions.</p>}
          {p !== s.config.me && <p className="mb-1 text-[0.6875rem] text-muted">{x.name}’s hand is not known, so cards in hand are left out.</p>}
          <ol className="flex flex-col gap-1">
            {r.moves.map((m, i) => (
              <li key={i} className="flex items-start gap-2 rounded-xl border border-line bg-surface px-2 py-1">
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-navy text-[0.6875rem] font-bold text-cream">{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium leading-tight">{m.title}</span>
                  <span className="block text-[0.6875rem] leading-snug text-muted">
                    {m.why}
                    {m.rough && ' · rough: part of its effect is not valued'}
                  </span>
                </span>
                <span className="shrink-0 text-xs tabular-nums text-muted" title="Estimated net worth in M€">
                  {m.value >= 0 ? '+' : ''}
                  {Math.round(m.value)}
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-1.5 text-[0.625rem] leading-snug text-muted">Values are rough estimates in M€ (gain minus cost), tilted toward the win con. They are suggestions; the table decides.</p>
        </section>
      </div>
    </Sheet>
  );
}
