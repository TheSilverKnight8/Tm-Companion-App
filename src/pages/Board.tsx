import { useState } from 'react';
import { cx } from '../components/ui';
import { colonyActive, colonyData, MAX_TRACK } from '../game/colonies';
import { GLOBAL_EVENTS, PARTIES } from '../game/data';
import { nameOf } from '../game/rules';
import { awardCost, awardScore, awardsInPlay, milestoneProgress, milestonesInPlay } from '../game/scoring';
import type { GameView } from '../game/store';
import { influence } from '../game/turmoil';
import { NEUTRAL, type GameState } from '../game/types';
import { GameFrame } from '../play/GameFrame';
import { Globals } from '../play/Globals';
import { MapView } from '../play/MapView';
import { playerColors } from '../play/uiState';

// The Board screen: the map, sized to the screen's height (SPEC: board just big enough for a
// landscape phone), and beside it milestones and awards, colonies and Turmoil.

type Tab = 'ma' | 'colonies' | 'turmoil';

const SHORT: Record<string, string> = { megacredits: 'M€', steel: 'St', titanium: 'Ti', plants: 'Pl', energy: 'En', heat: 'He' };

export default function Board() {
  return <GameFrame title="Board">{(view) => <Body view={view} />}</GameFrame>;
}

function Body({ view }: { view: GameView }) {
  const s = view.state;
  const colors = playerColors(s);
  const [zoom, setZoom] = useState(1);
  const tabs: [Tab, string][] = [['ma', 'Milestones & awards']];
  if (s.colonies.length) tabs.push(['colonies', 'Colonies']);
  if (s.turmoil) tabs.push(['turmoil', 'Turmoil']);
  const [tab, setTab] = useState<Tab>('ma');
  return (
    <div className="flex h-full min-h-0">
      <div className="relative flex min-w-0 flex-[1.05] flex-col p-1">
        <MapView state={s} colors={colors} zoom={zoom} className="min-h-0 flex-1" />
        <button type="button" onClick={() => setZoom(zoom === 1 ? 1.6 : 1)} className="absolute left-1 top-1 rounded-lg border border-line bg-surface/90 px-2 py-1 text-xs">
          {zoom === 1 ? 'Zoom in' : 'Zoom out'}
        </button>
      </div>
      <section className="flex min-h-0 min-w-0 flex-1 flex-col border-l border-line" aria-label="Board details">
        <div className="shrink-0 border-b border-line px-2 py-1">
          <Globals s={s} />
        </div>
        {tabs.length > 1 && (
          <div className="flex shrink-0 gap-1 border-b border-line px-2 py-1" role="tablist">
            {tabs.map(([id, label]) => (
              <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={cx('rounded-lg px-2 py-1 font-display text-[0.75rem] uppercase tracking-[0.05em]', tab === id ? 'bg-navy text-on-accent' : 'hover:bg-raised')}>
                {label}
              </button>
            ))}
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
          {tab === 'ma' && <MilestonesAwards s={s} colors={colors} />}
          {tab === 'colonies' && <Colonies s={s} colors={colors} />}
          {tab === 'turmoil' && <Turmoil s={s} colors={colors} />}
        </div>
      </section>
    </div>
  );
}

function Dot({ color }: { color: string }) {
  return <span className="inline-block size-2.5 shrink-0 rounded-full border border-navy/30" style={{ background: color }} />;
}

function MilestonesAwards({ s, colors }: { s: GameState; colors: string[] }) {
  if (s.players.length === 1) return <p className="text-sm text-muted">No milestones or awards in a solo game.</p>;
  return (
    <div className="flex flex-col gap-2 text-[0.8125rem]">
      <div>
        <h3 className="label-caps mb-1">Milestones ({s.milestones.length}/3 claimed, 8 M€)</h3>
        <ul className="flex flex-col gap-0.5">
          {milestonesInPlay(s).map((m) => {
            const owner = s.milestones.find((c) => c.name === m)?.player;
            return (
              <li key={m} className={cx('flex items-center gap-2 rounded-lg border px-1.5 py-0.5', owner !== undefined ? 'border-navy bg-navy/10' : 'border-line bg-surface')}>
                <span className="w-28 shrink-0 truncate font-medium">{m}</span>
                {owner !== undefined ? (
                  <span className="flex items-center gap-1">
                    <Dot color={colors[owner]} /> {nameOf(s, owner)} · 5 VP
                  </span>
                ) : (
                  <span className="flex flex-wrap gap-x-2 text-xs text-muted">
                    {s.players.map((_, i) => {
                      const [have, need] = milestoneProgress(s, i, m);
                      return (
                        <span key={i} className={cx('flex items-center gap-0.5 tabular-nums', have >= need && 'font-bold text-ink')}>
                          <Dot color={colors[i]} />
                          {have}/{need}
                        </span>
                      );
                    })}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </div>
      <div>
        <h3 className="label-caps mb-1">Awards ({s.awards.length}/3 funded, next {awardCost(s, s.config.me)} M€)</h3>
        <ul className="flex flex-col gap-0.5">
          {awardsInPlay(s).map((a) => {
            const funder = s.awards.find((c) => c.name === a)?.player;
            const scores = s.players.map((_, i) => awardScore(s, i, a));
            const best = Math.max(...scores);
            return (
              <li key={a} className={cx('flex items-center gap-2 rounded-lg border px-1.5 py-0.5', funder !== undefined ? 'border-navy bg-navy/10' : 'border-line bg-surface')}>
                <span className="w-28 shrink-0 truncate font-medium">{a}</span>
                <span className="flex flex-wrap gap-x-2 text-xs text-muted">
                  {scores.map((n, i) => (
                    <span key={i} className={cx('flex items-center gap-0.5 tabular-nums', n === best && 'font-bold text-ink')}>
                      <Dot color={colors[i]} />
                      {n}
                    </span>
                  ))}
                </span>
                {funder !== undefined && <span className="ml-auto text-[0.6875rem] text-muted">by {nameOf(s, funder)}</span>}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function Colonies({ s, colors }: { s: GameState; colors: string[] }) {
  return (
    <ul className="flex flex-col gap-1 text-[0.8125rem]">
      {s.colonies.map((c) => {
        const d = colonyData(c.name);
        const on = colonyActive(s, c);
        return (
          <li key={c.name} className={cx('rounded-lg border border-line bg-surface px-1.5 py-1', !on && 'opacity-60')}>
            <div className="flex items-center gap-2">
              <span className="font-medium">{c.name}</span>
              {!on && <span className="text-[0.6875rem] text-muted">waits for a {d.cardResource?.toLowerCase()} card</span>}
              <span className="ml-auto flex gap-0.5" aria-label={`Colonies: ${c.colonies.map((o) => nameOf(s, o)).join(', ') || 'none'}`}>
                {[0, 1, 2].map((k) => (
                  <span key={k} className="grid size-4 place-items-center rounded-full border border-navy/40" style={{ background: c.colonies[k] !== undefined ? colors[c.colonies[k]] : 'transparent' }} />
                ))}
              </span>
            </div>
            <div className="mt-0.5 flex items-center gap-0.5" aria-label={`Track at ${c.track}`}>
              {Array.from({ length: MAX_TRACK + 1 }, (_, k) => (
                <span key={k} className={cx('grid h-5 flex-1 place-items-center rounded text-[0.625rem] tabular-nums', k === c.track ? 'bg-navy text-on-accent' : k < c.colonies.length ? 'bg-raised text-muted' : 'bg-raised/50 text-muted')}>
                  {Array.isArray(d.trade.quantity) ? d.trade.quantity[k] : d.trade.quantity}
                  {Array.isArray(d.trade.resource) && ` ${SHORT[d.trade.resource[k]] ?? d.trade.resource[k]}`}
                </span>
              ))}
            </div>
            <p className="mt-0.5 text-[0.6875rem] text-muted">
              Trade: {d.trade.description} · Colony bonus: {d.colony.description}
              {c.traded.length > 0 && ` · fleet: ${c.traded.map((t) => nameOf(s, t)).join(', ')}`}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

function Turmoil({ s, colors }: { s: GameState; colors: string[] }) {
  const t = s.turmoil!;
  const ruling = PARTIES.find((p) => p.name === t.ruling);
  const ev = (name?: string) => (name ? GLOBAL_EVENTS.find((e) => e.name === name) : undefined);
  const color = (w: number) => (w === NEUTRAL ? '#9ca3af' : colors[w]);
  return (
    <div className="flex flex-col gap-2 text-[0.8125rem]">
      <p>
        <b>{t.ruling}</b> rule · chairman <Dot color={color(t.chairman)} /> {nameOf(s, t.chairman)} · dominant <b>{t.dominant}</b>
      </p>
      {ruling && <p className="text-xs text-muted">Policy: {ruling.policy.description}</p>}
      <ul className="flex flex-col gap-0.5">
        {PARTIES.map((p) => {
          const party = t.parties[p.name];
          const dots = Object.entries(party?.delegates ?? {}).flatMap(([w, n]) => Array.from({ length: n }, () => Number(w)));
          return (
            <li key={p.name} className={cx('flex items-center gap-2 rounded-lg border px-1.5 py-0.5', p.name === t.dominant ? 'border-navy' : 'border-line', 'bg-surface')}>
              <span className="w-24 shrink-0 truncate font-medium">{p.name}</span>
              <span className="flex flex-wrap gap-0.5">
                {dots.map((w, k) => (
                  <span key={k} className={cx('size-3 rounded-full border border-navy/30', party?.leader === w && k === dots.indexOf(w) && 'ring-2 ring-navy')} style={{ background: color(w) }} />
                ))}
              </span>
              {party?.leader !== undefined && <span className="ml-auto text-[0.6875rem] text-muted">leader {nameOf(s, party.leader)}</span>}
            </li>
          );
        })}
      </ul>
      <p className="text-xs">
        Reserve:{' '}
        {s.players.map((_, i) => (
          <span key={i} className="mr-2 inline-flex items-center gap-0.5">
            <Dot color={colors[i]} />
            {t.reserve[i]} · influence {influence(s, i)}
          </span>
        ))}
      </p>
      <div className="flex flex-col gap-0.5 text-xs">
        {(['current', 'coming', 'distant'] as const).map((k) => {
          const e = ev(t[k]);
          return (
            <p key={k}>
              <span className="label-caps mr-1 text-[0.6875rem]">{k}</span>
              {e ? (
                <>
                  <b>{e.name}</b> <span className="text-muted">— {e.description}</span>
                </>
              ) : (
                <span className="text-muted">none yet</span>
              )}
            </p>
          );
        })}
      </div>
    </div>
  );
}
