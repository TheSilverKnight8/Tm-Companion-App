import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { ChevronLeft, Search, X } from 'lucide-react';
import { AppLayout } from '../components/Layout';
import { cx } from '../components/ui';
import { CardView } from '../cards/CardView';
import { isLibraryCard, searchCards, useCards } from '../cards/data';
import { MODULE_NAMES, TYPE_COLORS, TYPE_NAMES } from '../cards/names';
import { RESOURCES, Square } from '../cards/symbols';

// The Cards screen. In Stage 1 it holds the card library: every in-scope card, searched by
// name, with the chosen card shown in full beside the list. Hands and played cards join
// this screen in later stages (docs/decisions.md).

export default function Cards() {
  const file = useCards();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query);
  const selectedName = params.get('card');

  const library = useMemo(() => (file ? file.cards.filter(isLibraryCard) : []), [file]);
  const results = useMemo(() => searchCards(library, deferred), [library, deferred]);
  const selected = selectedName ? library.find((c) => c.name === selectedName) : undefined;

  // A card opened from a link (or after a reload) is scrolled into view in the list.
  const listRef = useRef<HTMLUListElement>(null);
  const scrolled = useRef(false);
  useEffect(() => {
    if (scrolled.current || !selected || !listRef.current) return;
    scrolled.current = true;
    listRef.current.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'center' });
  }, [selected]);

  const select = (name: string | null) => {
    const next = new URLSearchParams(params);
    if (name) next.set('card', name);
    else next.delete('card');
    setParams(next, { replace: true });
  };

  return (
    <AppLayout title="Card library">
      <div className="flex h-full">
        {/* On a narrow screen the list and the card take turns; side by side otherwise. */}
        <section className={cx('flex min-w-0 flex-col border-line sm:flex sm:w-[42%] sm:max-w-sm sm:border-r', selected ? 'hidden' : 'flex w-full')} aria-label="Card list">
          <div className="shrink-0 p-2">
            <label className="relative block">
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
                <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="absolute right-1 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-muted hover:bg-raised">
                  <X className="size-4" />
                </button>
              )}
            </label>
            <p className="mt-1 px-1 text-[0.6875rem] text-muted" data-testid="result-count">
              {!file ? 'Loading cards…' : deferred.trim() ? `${results.length} of ${library.length} cards` : `${library.length} cards`}
            </p>
          </div>
          <ul ref={listRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 pb-2">
            {results.map((c) => (
              <li key={c.name}>
                <button
                  type="button"
                  onClick={() => select(c.name)}
                  aria-current={c.name === selectedName ? 'true' : undefined}
                  className={cx('flex min-h-11 w-full items-center gap-2 rounded-xl px-2 py-1 text-left transition', c.name === selectedName ? 'bg-navy text-on-accent' : 'hover:bg-raised')}
                >
                  <span className="size-2.5 shrink-0 rounded-full border border-navy/30" style={{ background: TYPE_COLORS[c.type] }} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium leading-tight">{c.name}</span>
                    <span className={cx('block truncate text-[0.6875rem] leading-tight', c.name === selectedName ? 'text-cream/75' : 'text-muted')}>
                      {TYPE_NAMES[c.type]} · {MODULE_NAMES[c.module]}
                    </span>
                  </span>
                  {c.cost !== undefined && (c.type === 'automated' || c.type === 'active' || c.type === 'event') && <Square look={RESOURCES.megacredits}>{c.cost}</Square>}
                </button>
              </li>
            ))}
            {file && results.length === 0 && <li className="px-2 py-4 text-sm text-muted">No card name matches “{query}”.</li>}
          </ul>
        </section>

        <section className={cx('min-w-0 flex-1 overflow-y-auto overscroll-contain p-2', selected ? 'block' : 'hidden sm:block')} aria-label="Card">
          {selected ? (
            <div className="mx-auto max-w-xl">
              <button type="button" onClick={() => select(null)} className="mb-1.5 flex items-center gap-1 rounded-lg px-1.5 py-1 font-display text-sm uppercase tracking-[0.05em] hover:bg-raised sm:hidden">
                <ChevronLeft className="size-4" /> List
              </button>
              <CardView key={selected.name} card={selected} className="animate-fade" />
            </div>
          ) : (
            <div className="grid h-full place-items-center px-6 text-center text-sm text-muted">Search by name, then tap a card to see it in full.</div>
          )}
        </section>
      </div>
    </AppLayout>
  );
}
