import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { ChevronLeft, Search, X } from 'lucide-react';
import { AppLayout } from '../components/Layout';
import { cx } from '../components/ui';
import { CardView } from '../cards/CardView';
import { isLibraryCard, searchCards, useCards } from '../cards/data';
import { MODULE_NAMES, TYPE_COLORS, TYPE_NAMES } from '../cards/names';
import { RESOURCES, Square } from '../cards/symbols';
import type { CardData } from '../cards/types';
import { baseName, displayName } from '../game/data';
import { loadGame, useGame } from '../game/store';
import { colorHex } from '../play/uiState';

// The Cards screen: the card library (every in-scope card, searched by name), and during a
// game your hand and the cards each player has in play. The chosen card is shown in full
// beside the list.

type Tab = 'library' | 'hand' | 'play';
type Row = { key: string; c: CardData };

export default function Cards() {
  const file = useCards();
  useEffect(() => {
    if (file) loadGame(file.cards);
  }, [file]);
  const game = useGame();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query);
  const selectedName = params.get('card');
  const tab: Tab = game && (params.get('tab') === 'hand' || params.get('tab') === 'play') ? (params.get('tab') as Tab) : 'library';
  const s = game?.state;
  const owner = Math.min(Number(params.get('player') ?? s?.config.me ?? 0) || 0, (s?.players.length ?? 1) - 1);

  const library = useMemo(() => (file ? file.cards.filter(isLibraryCard) : []), [file]);
  const byName = useMemo(() => new Map(library.map((c) => [c.name, c])), [library]);
  // Rows carry the key the game uses: a second copy in play ("Name#2") has its own resources.
  const listed = useMemo<Row[]>(() => {
    if (!s || tab === 'library') return library.map((c) => ({ key: c.name, c }));
    const names = tab === 'hand' ? s.players[s.config.me].hand : [...s.players[owner].tableau, ...s.players[owner].events];
    return names.flatMap((n, i) => {
      const c = byName.get(baseName(n));
      return c ? [{ key: tab === 'hand' ? `${n}|${i}` : n, c }] : [];
    });
  }, [s, tab, owner, library, byName]);
  const results = useMemo<Row[]>(() => (tab === 'library' ? searchCards(library, deferred).map((c) => ({ key: c.name, c })) : listed), [listed, library, deferred, tab]);
  const selected = selectedName ? library.find((c) => c.name === selectedName) : undefined;
  const setTab = (next: Tab, player?: number) => {
    const q = new URLSearchParams(params);
    if (next === 'library') q.delete('tab');
    else q.set('tab', next);
    if (player !== undefined) q.set('player', String(player));
    setParams(q, { replace: true });
  };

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
    <AppLayout title={tab === 'library' ? 'Card library' : tab === 'hand' ? 'Your hand' : 'Cards in play'}>
      <div className="flex h-full">
        {/* On a narrow screen the list and the card take turns; side by side otherwise. */}
        <section className={cx('flex min-w-0 flex-col border-line sm:flex sm:w-[42%] sm:max-w-sm sm:border-r', selected ? 'hidden' : 'flex w-full')} aria-label="Card list">
          {game && s && (
            <div className="flex shrink-0 gap-1 px-2 pt-2" role="tablist" aria-label="Card lists">
              {(
                [
                  ['library', 'Library'],
                  ['hand', `Hand (${s.players[s.config.me].hand.length})`],
                  ['play', 'In play'],
                ] as [Tab, string][]
              ).map(([id, label]) => (
                <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={cx('rounded-lg px-2 py-1 font-display text-[0.75rem] uppercase tracking-[0.05em]', tab === id ? 'bg-navy text-on-accent' : 'hover:bg-raised')}>
                  {label}
                </button>
              ))}
            </div>
          )}
          {tab === 'play' && s && (
            <div className="flex shrink-0 flex-wrap gap-1 px-2 pt-1.5" role="radiogroup" aria-label="Player">
              {s.players.map((x, i) => (
                <button key={i} type="button" role="radio" aria-checked={i === owner} onClick={() => setTab('play', i)} className={cx('flex h-7 items-center gap-1 rounded-lg border px-1.5 text-xs', i === owner ? 'border-navy bg-navy text-on-accent' : 'border-line bg-surface')}>
                  <span className="size-2.5 rounded-full" style={{ background: colorHex(x.color) }} />
                  {x.name}
                </button>
              ))}
            </div>
          )}
          {tab === 'library' ? (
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
          ) : (
            <p className="shrink-0 px-3 py-1 text-[0.6875rem] text-muted">
              {tab === 'hand'
                ? results.length
                  ? `${results.length} cards named in your hand`
                  : 'No cards named yet. Name them when choosing a corporation, in research, and when drawing.'
                : `${results.length} cards played by ${s?.players[owner].name}`}
            </p>
          )}
          <ul ref={listRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 pb-2">
            {results.map(({ key, c }) => (
              <li key={key}>
                <button
                  type="button"
                  onClick={() => select(c.name)}
                  aria-current={c.name === selectedName ? 'true' : undefined}
                  className={cx('flex min-h-11 w-full items-center gap-2 rounded-xl px-2 py-1 text-left transition', c.name === selectedName ? 'bg-navy text-on-accent' : 'hover:bg-raised')}
                >
                  <span className="size-2.5 shrink-0 rounded-full border border-navy/30" style={{ background: TYPE_COLORS[c.type] }} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium leading-tight">{tab === 'play' ? displayName(key) : c.name}</span>
                    <span className={cx('block truncate text-[0.6875rem] leading-tight', c.name === selectedName ? 'text-cream/75' : 'text-muted')}>
                      {TYPE_NAMES[c.type]} · {MODULE_NAMES[c.module]}
                      {tab === 'play' && s && c.resource && ` · ${s.players[owner].cardRes[key] ?? 0} ${c.resource.toLowerCase()}`}
                      {tab === 'play' && s?.players[owner].used.includes(key) && ' · used'}
                    </span>
                  </span>
                  {tab !== 'play' && c.cost !== undefined && (c.type === 'automated' || c.type === 'active' || c.type === 'event') && <Square look={RESOURCES.megacredits}>{c.cost}</Square>}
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
            <div className="grid h-full place-items-center px-6 text-center text-sm text-muted">{tab === 'library' ? 'Search by name, then tap a card to see it in full.' : 'Tap a card to see it in full.'}</div>
          )}
        </section>
      </div>
    </AppLayout>
  );
}
