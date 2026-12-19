import { useDeferredValue, useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { allCards, displayName } from '../game/data';
import { searchCards } from '../cards/data';
import { inDeck } from '../cards/expansions';
import { TYPE_COLORS } from '../cards/names';
import type { CardData } from '../cards/types';
import { Button, cx } from '../components/ui';
import type { CardFilter } from '../game/types';
import type { ModuleId } from '../setup/setup';

// Name cards by search: the cards a player plays or draws. The hand (when known) is listed
// first. `max` cards can be picked; `exact` asks for exactly that many. With `modules`, only
// the cards in that game's deck are offered (src/cards/expansions.ts); cards in hand always are.

export type Pool = 'hand' | 'all' | 'played' | 'corporation' | 'prelude' | 'project';

function inPool(c: CardData, pool: Pool) {
  if (c.type === 'standard_project' || c.type === 'standard_action') return false;
  if (pool === 'corporation') return c.type === 'corporation';
  if (pool === 'prelude') return c.type === 'prelude';
  if (pool === 'project' || pool === 'all' || pool === 'hand') return c.type === 'automated' || c.type === 'active' || c.type === 'event';
  return true;
}

function matches(c: CardData, f?: CardFilter) {
  if (!f) return true;
  if (f.tag && !(c.tags ?? []).includes(f.tag)) return false;
  if (f.type && c.type !== f.type) return false;
  if (f.resource && c.resource !== f.resource) return false;
  return true;
}

export function CardPicker({
  title,
  pool,
  hand = [],
  modules,
  initial = [],
  filter,
  max = 1,
  exact = false,
  onDone,
  doneLabel = 'Done',
  extra,
}: {
  title: string;
  pool: Pool;
  hand?: string[];
  /** The game's modules: cards outside its deck are left out. */
  modules?: Record<ModuleId, boolean>;
  /** Cards already picked when the picker opens. */
  initial?: string[];
  filter?: CardFilter;
  max?: number;
  exact?: boolean;
  onDone: (names: string[]) => void;
  doneLabel?: string;
  extra?: (c: CardData) => string | undefined;
}) {
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<string[]>(initial);
  const deferred = useDeferredValue(query);
  const pooled = useMemo(() => allCards().filter((c) => inPool(c, pool)), [pool]);
  const cards = useMemo(() => (modules && pool !== 'played' ? pooled.filter((c) => inDeck(c, modules)) : pooled), [pooled, modules, pool]);
  const results = useMemo(() => {
    const list = searchCards(cards, deferred);
    // The filter is a hint (what the effect says), so non-matching cards stay findable below.
    return [...list.filter((c) => matches(c, filter)), ...list.filter((c) => !matches(c, filter))];
  }, [cards, deferred, filter]);
  const handCards = useMemo(() => hand.map((n) => pooled.find((c) => c.name === n)).filter((c): c is CardData => !!c), [hand, pooled]);
  const single = max === 1;

  const toggle = (name: string) => {
    if (single) return onDone([name]);
    setPicked((p) => (p.includes(name) ? p.filter((x) => x !== name) : p.length < max ? [...p, name] : p));
  };

  const row = (c: CardData, key: string) => (
    <li key={key}>
      <button
        type="button"
        onClick={() => toggle(c.name)}
        aria-pressed={picked.includes(c.name)}
        className={cx('flex w-full items-center gap-2 border-b border-line/70 px-2 py-2 text-left text-sm', picked.includes(c.name) ? 'bg-navy text-cream' : 'hover:bg-raised')}
      >
        <span className="h-4 w-1.5 shrink-0 rounded-sm" style={{ background: TYPE_COLORS[c.type] }} aria-hidden />
        <span className="min-w-0 flex-1 truncate">{displayName(c.name)}</span>
        {extra?.(c) && <span className="shrink-0 text-xs opacity-80">{extra(c)}</span>}
        {c.cost !== undefined && c.type !== 'prelude' && <span className="shrink-0 tabular-nums text-xs opacity-80">{c.cost} M€</span>}
      </button>
    </li>
  );

  const q = query.trim();
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center gap-2 pb-1.5">
        <h3 className="min-w-0 flex-1 truncate text-base">{title}</h3>
        {!single && (
          <Button size="sm" variant="navy" disabled={exact ? picked.length !== max : false} onClick={() => onDone(picked)}>
            {picked.length === 0 && !exact ? 'Skip' : `${doneLabel}${max > 1 ? ` (${picked.length}/${max})` : ''}`}
          </Button>
        )}
      </div>
      <label className="relative block shrink-0">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name"
          aria-label="Search cards by name"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          className="h-10 w-full select-text rounded-xl border border-line bg-raised pl-8 pr-9 text-[0.9375rem] outline-none placeholder:text-muted/70 focus:border-navy focus:bg-surface [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button type="button" aria-label="Clear search" onClick={() => setQuery('')} className="absolute right-1 top-1/2 grid size-8 -translate-y-1/2 place-items-center text-muted">
            <X className="size-4" />
          </button>
        )}
      </label>
      {picked.length > 0 && !single && <p className="shrink-0 truncate pt-1 text-xs text-muted">{picked.map(displayName).join(', ')}</p>}
      <ul className="mt-1 min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-lg border border-line bg-surface">
        {!q && handCards.length > 0 && (
          <>
            <li className="label-caps bg-raised px-2 py-1 text-muted">In hand</li>
            {handCards.map((c, i) => row(c, `h${i}`))}
            <li className="label-caps bg-raised px-2 py-1 text-muted">All cards</li>
          </>
        )}
        {results.slice(0, q ? 80 : 60).map((c) => row(c, c.name))}
        {q && results.length === 0 && <li className="p-3 text-sm text-muted">No card matches “{q}”.</li>}
      </ul>
    </div>
  );
}
