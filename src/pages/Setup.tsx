import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ArrowUp, Play, Plus, X } from 'lucide-react';
import { AppLayout } from '../components/Layout';
import { Button, cx, Toggle } from '../components/ui';
import { useCards } from '../cards/data';
import { COLONIES } from '../game/data';
import { hasSavedGame, startGame } from '../game/store';
import type { GameConfig } from '../game/types';
import { Sheet } from '../play/Sheet';
import { COLORS, MAPS, MAX_PLAYERS, MODULES, newPlayerId, useSetup, type Player, type Setup as SetupData } from '../setup/setup';

// One screen for the whole setup, every choice a single tap (SPEC: fast toggling of setup).
// Players on the left in seating order; expansions, the variant and the map on the right.

/** Colony tiles in play: players + 2, one more with one or two players (the source repository's ColonyDealer). */
export const colonyTileCount = (players: number) => players + 2 + (players <= 2 ? 1 : 0);

function toConfig(s: SetupData, colonies: string[]): GameConfig {
  return {
    players: s.players.map((p, i) => ({ name: p.name.trim() || `Player ${i + 1}`, color: p.color })),
    me: Math.max(0, s.players.findIndex((p) => p.id === s.me)),
    first: Math.max(0, s.players.findIndex((p) => p.id === s.firstPlayer)),
    map: s.map,
    modules: { ...s.modules },
    draft: s.variants.draft,
    colonies,
  };
}

export default function Setup() {
  const [setup, update] = useSetup();
  const solo = setup.players.length === 1;
  const file = useCards();
  const navigate = useNavigate();
  const [step, setStep] = useState<null | 'replace' | 'colonies'>(null);
  const [colonies, setColonies] = useState<string[]>([]);
  const need = colonyTileCount(setup.players.length);

  const begin = (chosen: string[]) => {
    if (!file) return;
    startGame(toConfig(setup, chosen), file.cards);
    setStep(null);
    navigate('/resources');
  };
  const next = (from: 'start' | 'replace') => {
    if (from === 'start' && hasSavedGame()) return setStep('replace');
    if (setup.modules.colonies) {
      setColonies([]);
      return setStep('colonies');
    }
    begin([]);
  };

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
        <Button variant="primary" size="sm" press disabled={!file} onClick={() => next('start')}>
          <Play className="size-4" /> Start game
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
      {step === 'replace' && (
        <Sheet label="Replace the game in progress" title="Start a new game?" onClose={() => setStep(null)}>
          <p className="mb-3 text-sm">A game is in progress on this phone. Starting a new one deletes it, with its history.</p>
          <div className="flex gap-2">
            <Button variant="primary" onClick={() => next('replace')}>
              Delete it and start
            </Button>
            <Button onClick={() => navigate('/resources')}>Back to the game</Button>
          </div>
        </Sheet>
      )}
      {step === 'colonies' && (
        <Sheet
          label="Colony tiles"
          title={`Colony tiles in play (${colonies.length}/${need})`}
          subtitle={`${setup.players.length} player${solo ? '' : 's'}: ${need} tiles. Tap the ones on the table.`}
          onClose={() => setStep(null)}
          actions={
            <Button variant="primary" size="sm" disabled={colonies.length !== need} onClick={() => begin(colonies)}>
              Start
            </Button>
          }
        >
          <div className="grid grid-cols-3 gap-1">
            {COLONIES.map((c) => {
              const missing = c.needs && !setup.modules[c.needs as keyof SetupData['modules']];
              const on = colonies.includes(c.name);
              return (
                <Toggle
                  key={c.name}
                  on={on}
                  disabled={!!missing || (!on && colonies.length >= need)}
                  onChange={(v) => setColonies(v ? [...colonies, c.name] : colonies.filter((n) => n !== c.name))}
                  className="min-h-10 px-2.5 text-[0.8125rem]"
                >
                  {c.name}
                  {missing && <span className="block text-[0.625rem] opacity-70">needs {MODULES.find((m) => m.id === c.needs)?.name ?? c.needs}</span>}
                </Toggle>
              );
            })}
          </div>
        </Sheet>
      )}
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
