import { ArrowUp, Plus, X } from 'lucide-react';
import { AppLayout } from '../components/Layout';
import { Button, cx, StageTag, Toggle } from '../components/ui';
import { COLORS, MAPS, MAX_PLAYERS, MODULES, newPlayerId, useSetup, type Player, type Setup as SetupData } from '../setup/setup';

// One screen for the whole setup, every choice a single tap (SPEC: fast toggling of setup).
// Players on the left in seating order; expansions, the variant and the map on the right.

export default function Setup() {
  const [setup, update] = useSetup();
  const solo = setup.players.length === 1;

  const setPlayer = (id: string, change: Partial<Player>) => update((s) => ({ ...s, players: s.players.map((p) => (p.id === id ? { ...p, ...change } : p)) }));

  const nextColor = (s: SetupData, from?: string) => {
    const used = new Set(s.players.map((p) => p.color));
    const start = from ? COLORS.findIndex((c) => c.id === from) : -1;
    for (let i = 1; i <= COLORS.length; i++) {
      const c = COLORS[(start + i) % COLORS.length];
      if (!used.has(c.id)) return c.id;
    }
    return undefined;
  };

  const addPlayer = () =>
    update((s) => {
      if (s.players.length >= MAX_PLAYERS) return s;
      const color = nextColor(s) ?? 'red';
      return { ...s, players: [...s.players, { id: newPlayerId(), name: `Player ${s.players.length + 1}`, color }] };
    });

  const removePlayer = (id: string) =>
    update((s) => {
      if (s.players.length <= 1) return s;
      const players = s.players.filter((p) => p.id !== id);
      return { ...s, players, me: s.me === id ? players[0].id : s.me, firstPlayer: s.firstPlayer === id ? players[0].id : s.firstPlayer };
    });

  const moveUp = (index: number) =>
    update((s) => {
      if (index <= 0) return s;
      const players = [...s.players];
      [players[index - 1], players[index]] = [players[index], players[index - 1]];
      return { ...s, players };
    });

  return (
    <AppLayout
      title="Setup"
      actions={
        <Button variant="primary" size="sm" disabled title="Tracking a game comes in Stage 2">
          Start game <StageTag stage={2} className="ml-1 border-cream/40 bg-cream/20 text-cream" />
        </Button>
      }
    >
      <div className="grid h-full grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <section className="flex min-h-0 flex-col overflow-y-auto overscroll-contain border-r border-line p-2" aria-label="Players">
          <div className="mb-1 flex items-baseline gap-2 px-1">
            <h2 className="label-caps">Players</h2>
            <span className="text-[0.6875rem] text-muted">in seating order{solo ? ' · solo game' : ''}</span>
          </div>
          <ol className="flex flex-col gap-1">
            {setup.players.map((p, i) => {
              const color = COLORS.find((c) => c.id === p.color)!;
              const isMe = setup.me === p.id;
              const isFirst = setup.firstPlayer === p.id;
              return (
                <li key={p.id} className="flex items-center gap-1 rounded-xl border border-line bg-surface p-1" data-testid="player-row">
                  <button
                    type="button"
                    onClick={() => {
                      const c = nextColor(setup, p.color);
                      if (c) setPlayer(p.id, { color: c });
                    }}
                    aria-label={`${p.name || `Player ${i + 1}`}: color ${color.name}, tap to change`}
                    title={`${color.name}: tap to change`}
                    className="size-9 shrink-0 rounded-lg border-2 border-navy/70"
                    style={{ background: color.hex }}
                  />
                  <input
                    value={p.name}
                    onChange={(e) => setPlayer(p.id, { name: e.target.value })}
                    placeholder={`Player ${i + 1}`}
                    aria-label={`Name of player ${i + 1}`}
                    maxLength={24}
                    autoComplete="off"
                    className="h-9 min-w-0 flex-1 select-text rounded-lg border border-transparent bg-transparent px-1.5 text-sm font-medium outline-none hover:border-line focus:border-navy focus:bg-raised"
                  />
                  <PillButton on={isMe} onClick={() => update((s) => ({ ...s, me: p.id }))} label={`${p.name || `Player ${i + 1}`} is you`}>
                    You
                  </PillButton>
                  <PillButton on={isFirst} onClick={() => update((s) => ({ ...s, firstPlayer: p.id }))} label={`${p.name || `Player ${i + 1}`} goes first`}>
                    1st
                  </PillButton>
                  <SmallIcon label={`Move ${p.name || `player ${i + 1}`} up`} disabled={i === 0} onClick={() => moveUp(i)}>
                    <ArrowUp className="size-4" />
                  </SmallIcon>
                  <SmallIcon label={`Remove ${p.name || `player ${i + 1}`}`} disabled={setup.players.length <= 1} onClick={() => removePlayer(p.id)}>
                    <X className="size-4" />
                  </SmallIcon>
                </li>
              );
            })}
          </ol>
          {setup.players.length < MAX_PLAYERS && (
            <Button size="sm" className="mt-1.5 self-start" onClick={addPlayer}>
              <Plus className="size-4" /> Add player
            </Button>
          )}
        </section>

        <section className="min-h-0 overflow-y-auto overscroll-contain p-2" aria-label="Expansions, variant and map">
          <h2 className="label-caps mb-1 px-1">Expansions</h2>
          <div className="grid grid-cols-3 gap-1">
            {MODULES.map((m) => (
              <Toggle key={m.id} className="min-h-10 px-2.5 text-[0.8125rem]" on={setup.modules[m.id]} onChange={(on) => update((s) => ({ ...s, modules: { ...s.modules, [m.id]: on } }))}>
                {m.name}
              </Toggle>
            ))}
            <Toggle className="min-h-10 px-2.5 text-[0.8125rem]" on={setup.variants.draft} onChange={(on) => update((s) => ({ ...s, variants: { ...s.variants, draft: on } }))} label="Draft variant">
              Draft <span className="opacity-70">variant</span>
            </Toggle>
          </div>

          <h2 className="label-caps mb-1 mt-2.5 px-1">Map</h2>
          <div className="grid grid-cols-3 gap-1" role="radiogroup" aria-label="Map">
            {MAPS.map((m) => {
              const on = setup.map === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => update((s) => ({ ...s, map: m.id }))}
                  className={cx('flex min-h-10 items-center gap-2 rounded-xl border px-2.5 text-left text-[0.8125rem] leading-tight transition', on ? 'border-accent bg-accent text-on-accent' : 'border-line bg-surface hover:bg-raised')}
                >
                  <span className={cx('size-3 shrink-0 rounded-full border-2', on ? 'border-cream bg-navy' : 'border-muted/60')} aria-hidden />
                  {m.name}
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </AppLayout>
  );
}

function PillButton({ on, onClick, label, children }: { on: boolean; onClick: () => void; label: string; children: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={label}
      onClick={onClick}
      className={cx('h-9 w-10 shrink-0 rounded-lg border font-display text-[0.75rem] uppercase tracking-[0.05em] transition', on ? 'border-navy bg-navy text-on-accent' : 'border-line bg-raised/50 text-muted hover:text-ink')}
    >
      {children}
    </button>
  );
}

function SmallIcon({ label, disabled, onClick, children }: { label: string; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick} className="grid h-9 w-7 shrink-0 place-items-center rounded-lg text-muted transition hover:bg-raised hover:text-ink disabled:opacity-30">
      {children}
    </button>
  );
}
