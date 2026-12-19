import { useState, type ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';
import { Button, cx } from '../components/ui';
import { HANDLERS } from '../game/cards';
import { colonyActive, tradeCost } from '../game/colonies';
import { baseName, displayName, maybeCard } from '../game/data';
import { MAX_AWARDS, MAX_MILESTONES, MILESTONE_COST, spCost, STANDARD_PROJECTS } from '../game/engine';
import { active, costOf, isSolo, limits, unmet } from '../game/rules';
import { awardCost, awardScore, awardsInPlay, milestoneProgress, milestonesInPlay } from '../game/scoring';
import { act, type GameView } from '../game/store';
import { LOBBY_COST, partyActionName } from '../game/turmoil';
import { RES, type Adjustment, type GameState, type Res, type Who } from '../game/types';
import { RESOURCES, Square } from '../cards/symbols';
import { CardPicker } from './CardPicker';
import { TopIdea } from './Strategy';
import { Choice, Sheet, Stepper } from './Sheet';
import { closePanel, openPanel, playerColors } from './uiState';

// The action composer: pick who acted, then what they did. Every visible action at the
// table is one or two taps here; anything the app then needs comes up as a question.

type Mode = 'menu' | 'first' | 'play' | 'corp' | 'keep' | 'keepNames' | 'prelude' | 'cardAction' | 'sp' | 'milestone' | 'award' | 'trade' | 'adjust';

const SP_NAMES: Record<string, string> = { 'Power Plant:SP': 'Power Plant', 'Asteroid:SP': 'Asteroid' };

/** The corporation's first action, while it is still to be taken (it must be the player's first action). */
function pendingFirstAction(s: GameState, p: Who) {
  const x = s.players[p];
  const corp = x?.corps[0] ? maybeCard(x.corps[0]) : undefined;
  if (s.phase !== 'action' || !corp || x.memo['firstAction']) return undefined;
  return corp.firstAction || HANDLERS[corp.name]?.firstAction ? corp : undefined;
}

export function ActionSheet({ view, player }: { view: GameView; player: Who }) {
  const s = view.state;
  // A player whose corporation has a first action still to take starts there.
  const [mode, setMode] = useState<Mode>(() => (pendingFirstAction(s, Math.min(player, s.players.length - 1)) ? 'first' : 'menu'));
  const [corp, setCorp] = useState('');
  const [kept, setKept] = useState(0);
  const p = Math.min(player, s.players.length - 1);
  const x = s.players[p];
  const colors = playerColors(s);
  const isMe = p === s.config.me;

  const done = (kind: Parameters<typeof act>[1]) => {
    closePanel();
    act(p, kind);
  };

  const titles: Record<Mode, string> = {
    menu: 'What did they do?',
    first: 'First action',
    play: 'Play a card',
    corp: 'Corporation',
    keep: 'Cards kept',
    keepNames: 'Cards kept',
    prelude: 'Prelude',
    cardAction: 'Card action',
    sp: 'Standard project',
    milestone: 'Claim a milestone',
    award: 'Fund an award',
    trade: 'Trade',
    adjust: 'Adjust',
  };

  return (
    <Sheet
      label="Record an action"
      title={
        <span className="flex items-center gap-1.5">
          {mode !== 'menu' && (
            <button type="button" aria-label="Back to actions" onClick={() => setMode('menu')} className="-ml-1 grid size-8 place-items-center rounded-lg hover:bg-raised">
              <ChevronLeft className="size-5" />
            </button>
          )}
          {titles[mode]}
        </span>
      }
      onClose={closePanel}
      className={cx(mode === 'play' || mode === 'corp' || mode === 'prelude' || mode === 'keepNames' ? 'flex flex-col' : '')}
      actions={
        <div className="flex gap-1" role="radiogroup" aria-label="Who acted">
          {s.players.map((q, i) => (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={i === p}
              aria-label={q.name}
              title={q.name}
              onClick={() => {
                openPanel({ kind: 'act', player: i });
                setMode(pendingFirstAction(s, i) ? 'first' : 'menu');
              }}
              className={cx('flex h-8 max-w-24 items-center gap-1 rounded-lg border px-1.5 text-xs font-medium', i === p ? 'border-navy bg-navy text-on-accent' : 'border-line bg-surface')}
            >
              <span className="size-2.5 shrink-0 rounded-full border border-cream/60" style={{ background: colors[i] }} />
              <span className="truncate">{q.name}</span>
            </button>
          ))}
        </div>
      }
    >
      {mode === 'menu' && <Menu s={s} p={p} setMode={setMode} done={done} />}
      {mode === 'first' && <FirstAction s={s} p={p} setMode={setMode} done={done} />}
      {mode === 'play' && (
        <CardPicker
          title={`${x.name} plays`}
          pool="project"
          modules={s.config.modules}
          hand={isMe ? x.hand : []}
          extra={(c) => {
            const miss = unmet(s, p, c).length > 0;
            const cost = costOf(s, p, c);
            return `${miss ? '⚠ ' : ''}${cost !== c.cost ? `${cost} M€ here` : ''}`.trim() || undefined;
          }}
          onDone={([name]) => name && done({ t: 'play', card: name })}
        />
      )}
      {mode === 'corp' && (
        <CardPicker
          title={`${x.name}’s corporation`}
          pool="corporation"
          modules={s.config.modules}
          onDone={([name]) => {
            if (!name) return;
            setCorp(name);
            setMode('keep');
          }}
        />
      )}
      {mode === 'keep' && (
        <div>
          <p className="mb-2 text-sm">
            {displayName(corp)}: how many of the starting cards did {x.name} keep? ({corp === 'Polyphemos' ? 5 : corp === 'TerraLabs Research' ? 1 : 3} M€ each)
          </p>
          <div className="grid grid-cols-6 gap-1.5">
            {Array.from({ length: 11 }, (_, k) => (
              <Choice
                key={k}
                className="items-center"
                onClick={() => {
                  if (isMe && k > 0) {
                    setKept(k);
                    setMode('keepNames');
                  } else done({ t: 'corp', card: corp, kept: k });
                }}
              >
                {k}
              </Choice>
            ))}
          </div>
        </div>
      )}
      {mode === 'keepNames' && <CardPicker title={`Which ${kept} cards did you keep?`} pool="project" modules={s.config.modules} max={kept} doneLabel="Keep" onDone={(names) => done({ t: 'corp', card: corp, kept, names })} />}
      {mode === 'prelude' && <CardPicker title={`${x.name}’s prelude`} pool="prelude" modules={s.config.modules} onDone={([name]) => name && done({ t: 'prelude', card: name })} />}
      {mode === 'cardAction' && <CardActions s={s} p={p} done={done} />}
      {mode === 'sp' && (
        <div className="grid grid-cols-2 gap-1.5">
          {STANDARD_PROJECTS.filter((n) => (n !== 'Air Scrapping' || s.config.modules.venus) && (n !== 'Build Colony' || s.config.modules.colonies) && n !== 'Buffer Gas').map((n) => (
            <Choice key={n} onClick={() => done({ t: 'sp', name: n })} sub={n === 'Sell Patents' ? '1 M€ per card' : `${spCost(s, p, n)} M€`}>
              {SP_NAMES[n] ?? n}
            </Choice>
          ))}
        </div>
      )}
      {mode === 'milestone' && (
        <div className="grid grid-cols-2 gap-1.5">
          {milestonesInPlay(s).map((m) => {
            const owner = s.milestones.find((c) => c.name === m)?.player;
            const [have, need] = milestoneProgress(s, p, m);
            return (
              <Choice key={m} disabled={owner !== undefined} onClick={() => done({ t: 'milestone', name: m })} sub={owner !== undefined ? `claimed by ${s.players[owner]?.name}` : `${have} / ${need}${have >= need ? ' · reached' : ''}`}>
                {m}
              </Choice>
            );
          })}
          <p className="col-span-2 text-xs text-muted">
            {s.milestones.length}/{MAX_MILESTONES} claimed · {MILESTONE_COST} M€
          </p>
        </div>
      )}
      {mode === 'award' && (
        <div className="grid grid-cols-2 gap-1.5">
          {awardsInPlay(s).map((a) => {
            const funder = s.awards.find((c) => c.name === a)?.player;
            const scores = s.players.map((_, i) => awardScore(s, i, a));
            const best = Math.max(...scores);
            return (
              <Choice key={a} disabled={funder !== undefined} onClick={() => done({ t: 'award', name: a })} sub={funder !== undefined ? `funded by ${s.players[funder]?.name}` : `${x.name} ${scores[p]} · best ${best}`}>
                {a}
              </Choice>
            );
          })}
          <p className="col-span-2 text-xs text-muted">
            {s.awards.length}/{MAX_AWARDS} funded · next costs {awardCost(s, p)} M€
          </p>
        </div>
      )}
      {mode === 'trade' && (
        <div className="grid grid-cols-2 gap-1.5">
          {s.colonies.map((c) => {
            const on = colonyActive(s, c);
            const busy = c.traded.length > 0;
            return (
              <Choice key={c.name} disabled={!on} onClick={() => done({ t: 'trade', colony: c.name })} sub={!on ? 'not active yet' : `track ${c.track}${busy ? ` · fleet of ${c.traded.map((t) => s.players[t]?.name).join(', ')}` : ''}`}>
                {c.name}
              </Choice>
            );
          })}
          <p className="col-span-2 text-xs text-muted">
            Fleets {x.fleets - x.fleetsUsed}/{x.fleets} free · costs {tradeCost(s, p).megacredits} M€, {tradeCost(s, p).energy} energy or {tradeCost(s, p).titanium} titanium
          </p>
        </div>
      )}
      {mode === 'adjust' && <AdjustEditor s={s} p={p} done={done} />}
    </Sheet>
  );
}

/** The corporation's first action, offered on its own when the player opens the composer. */
function FirstAction({ s, p, setMode, done }: { s: GameState; p: Who; setMode: (m: Mode) => void; done: (k: Parameters<typeof act>[1]) => void }) {
  const x = s.players[p];
  const corp = pendingFirstAction(s, p);
  if (!corp) return <Menu s={s} p={p} setMode={setMode} done={done} />;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm">
        {x.name}’s first action is {displayName(corp.name)}’s: <strong>{corp.initialActionText ?? 'its first action'}</strong>.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={() => done({ t: 'firstAction' })}>
          Record first action
        </Button>
        <Button onClick={() => setMode('menu')}>Something else</Button>
      </div>
    </div>
  );
}

function Menu({ s, p, setMode, done }: { s: GameState; p: Who; setMode: (m: Mode) => void; done: (k: Parameters<typeof act>[1]) => void }) {
  const x = s.players[p];
  const preludes = s.config.modules.prelude || s.config.modules.prelude2;
  const preludesPlayed = x.tableau.filter((n) => maybeCard(n)?.type === 'prelude').length;
  const actions = cardsWithActions(s, p);
  const unused = actions.filter((n) => !x.used.includes(n)).length;
  const solo = isSolo(s);
  const t = s.turmoil;
  const partyAct = partyActionName(s);
  const greenery = x.mods.greeneryCost;
  const l = limits(s);
  const items: ReactNode[] = [];
  const add = (key: string, label: ReactNode, onClick: () => void, sub?: ReactNode, o: { primary?: boolean; disabled?: boolean } = {}) =>
    items.push(
      <Choice key={key} onClick={onClick} sub={sub} disabled={o.disabled} className={o.primary ? 'border-accent' : undefined}>
        {label}
      </Choice>,
    );

  if (s.phase === 'start') {
    if (!x.corps.length) add('corp', 'Corporation', () => setMode('corp'), 'and the cards kept', { primary: true });
    if (preludes && preludesPlayed < 2) add('prelude', 'Prelude', () => setMode('prelude'), `${preludesPlayed} of 2 played`, { primary: !!x.corps.length });
  }
  if (s.phase === 'action') {
    add('play', 'Play a card', () => setMode('play'), x.hand.length ? `${x.hand.length} named in hand` : `${x.handCount} in hand`, { primary: s.phase === 'action' });
    add('action', 'Card action', () => setMode('cardAction'), actions.length ? `${unused} of ${actions.length} unused` : 'no actions in play', { disabled: actions.length === 0 });
    add('sp', 'Standard project', () => setMode('sp'));
  }
  if (s.phase === 'action' || s.phase === 'final') {
    add('plants', `${greenery} plants → greenery`, () => done({ t: 'convert', what: 'plants' }), `has ${x.res.plants} plants`, { primary: s.phase === 'final' });
  }
  if (s.phase === 'action') {
    add('heat', '8 heat → temperature', () => done({ t: 'convert', what: 'heat' }), s.temperature >= l.temperature.max ? 'temperature is maxed' : `has ${x.res.heat} heat`);
    if (!solo) {
      add('milestone', 'Milestone', () => setMode('milestone'), `${s.milestones.length}/${MAX_MILESTONES} claimed`);
      add('award', 'Award', () => setMode('award'), `${s.awards.length}/${MAX_AWARDS} funded · ${awardCost(s, p)} M€`);
    }
    if (s.colonies.length) add('trade', 'Trade', () => setMode('trade'), `${x.fleets - x.fleetsUsed} of ${x.fleets} fleets free`);
    if (t) {
      add('lobby', 'Lobby', () => done({ t: 'lobby' }), t.lobbyUsed.includes(p) ? `${LOBBY_COST} M€ from reserve` : 'free delegate from lobby');
      if (partyAct) add('party', `${t.ruling} action`, () => done({ t: 'partyAction' }), partyAct.split(': ')[1]);
    }
    add('pass', 'Pass', () => done({ t: 'pass' }), x.passed ? 'passed already' : 'for this generation');
  }
  add('adjust', 'Adjust', () => setMode('adjust'), 'fix any count');

  return (
    <div>
      {s.phase === 'research' && <p className="mb-2 text-sm text-muted">Research phase: enter the cards bought with Research, at the top of the Players screen.</p>}
      {s.phase === 'final' && <p className="mb-2 text-sm text-muted">Last generation: players may turn plants into greeneries, then finish the game.</p>}
      {x.passed && s.phase === 'action' && <p className="mb-2 text-sm text-warn">{x.name} has passed this generation.</p>}
      {p === s.config.me && s.phase === 'action' && !x.passed && <TopIdea s={s} p={p} className="mb-2" />}
      <div className="grid grid-cols-3 gap-1.5">{items}</div>
    </div>
  );
}

/** Cards in play with an action (from the data or a hand-written rule). */
export function cardsWithActions(s: GameState, p: Who) {
  return active(s, p).filter((n) => {
    const c = maybeCard(n);
    return !!(c?.action || HANDLERS[baseName(n)]?.action);
  });
}

function CardActions({ s, p, done }: { s: GameState; p: Who; done: (k: Parameters<typeof act>[1]) => void }) {
  const x = s.players[p];
  const list = cardsWithActions(s, p);
  if (!list.length) return <p className="text-sm text-muted">{x.name} has no card with an action in play.</p>;
  return (
    <div className="grid grid-cols-2 gap-1.5">
      {list.map((n) => {
        const c = maybeCard(n);
        const used = x.used.includes(n);
        const res = c?.resource ? `${x.cardRes[n] ?? 0} ${c.resource.toLowerCase()}` : '';
        return (
          <Choice key={n} onClick={() => done({ t: 'cardAction', card: n })} sub={[used ? 'used this generation' : '', res].filter(Boolean).join(' · ')} className={used ? 'opacity-60' : undefined}>
            {displayName(n)}
          </Choice>
        );
      })}
    </div>
  );
}

const PARAMS = [
  { k: 'temperature', label: 'Temperature (2° steps)' },
  { k: 'oxygen', label: 'Oxygen %' },
  { k: 'oceans', label: 'Oceans' },
  { k: 'venus', label: 'Venus (2% steps)' },
] as const;

function AdjustEditor({ s, p, done }: { s: GameState; p: Who; done: (k: Parameters<typeof act>[1]) => void }) {
  const x = s.players[p];
  const [a, setA] = useState<Required<Pick<Adjustment, 'res' | 'prod' | 'cardRes'>> & { tr: number; handCount: number; temperature: number; oxygen: number; oceans: number; venus: number }>({
    res: {},
    prod: {},
    cardRes: {},
    tr: 0,
    handCount: 0,
    temperature: 0,
    oxygen: 0,
    oceans: 0,
    venus: 0,
  });
  const resCards = active(s, p).filter((n) => maybeCard(n)?.resource);
  const changed =
    RES.some((r) => a.res[r] || a.prod[r]) || Object.values(a.cardRes).some(Boolean) || a.tr || a.handCount || a.temperature || a.oxygen || a.oceans || a.venus;
  const record = () => {
    const changes: Adjustment = {};
    if (RES.some((r) => a.res[r])) changes.res = a.res;
    if (RES.some((r) => a.prod[r])) changes.prod = a.prod;
    if (Object.values(a.cardRes).some(Boolean)) changes.cardRes = a.cardRes;
    for (const k of ['tr', 'handCount', 'temperature', 'oxygen', 'oceans', 'venus'] as const) if (a[k]) changes[k] = a[k];
    done({ t: 'adjust', changes });
  };
  const setRes = (kind: 'res' | 'prod', r: Res, n: number) => setA({ ...a, [kind]: { ...a[kind], [r]: n } });
  return (
    <div className="flex flex-col gap-2 text-sm">
      <div className="flex items-center gap-2">
        <p className="flex-1 text-xs text-muted">Changes add to {x.name}’s counts. Use it when the table and the app differ.</p>
        <Button variant="primary" size="sm" disabled={!changed} onClick={record}>
          Record
        </Button>
      </div>
      {resCards.length > 0 && (
        <div>
          <h3 className="label-caps mb-1">Resources on cards</h3>
          <div className="flex flex-col gap-1">
            {resCards.map((n) => (
              <div key={n} className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate">
                  {displayName(n)} <span className="text-xs text-muted">({x.cardRes[n] ?? 0} {maybeCard(n)?.resource?.toLowerCase()})</span>
                </span>
                <Stepper label={`${displayName(n)} resources change`} value={a.cardRes[n] ?? 0} onChange={(k) => setA({ ...a, cardRes: { ...a.cardRes, [n]: k } })} />
              </div>
            ))}
          </div>
        </div>
      )}
      <table className="w-full">
        <thead>
          <tr className="text-left text-[0.6875rem] text-muted">
            <th className="font-normal" />
            <th className="font-normal">Stock (has)</th>
            <th className="font-normal">Production</th>
          </tr>
        </thead>
        <tbody>
          {RES.map((r) => (
            <tr key={r}>
              <td className="py-0.5">
                <Square look={RESOURCES[r]} />
              </td>
              <td className="py-0.5">
                <Stepper label={`${r} stock change`} value={a.res[r] ?? 0} onChange={(n) => setRes('res', r, n)} /> <span className="text-xs text-muted">{x.res[r]}</span>
              </td>
              <td className="py-0.5">
                <Stepper label={`${r} production change`} value={a.prod[r] ?? 0} onChange={(n) => setRes('prod', r, n)} /> <span className="text-xs text-muted">{x.prod[r]}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex flex-wrap gap-x-4 gap-y-1.5">
        <label className="flex items-center gap-2">
          TR <Stepper label="TR change" value={a.tr} onChange={(n) => setA({ ...a, tr: n })} /> <span className="text-xs text-muted">{x.tr}</span>
        </label>
        <label className="flex items-center gap-2">
          Cards in hand <Stepper label="Hand change" value={a.handCount} onChange={(n) => setA({ ...a, handCount: n })} /> <span className="text-xs text-muted">{x.handCount}</span>
        </label>
      </div>
      <div>
        <h3 className="label-caps mb-1">Global parameters (steps)</h3>
        <div className="grid grid-cols-2 gap-1.5">
          {PARAMS.filter((q) => q.k !== 'venus' || s.config.modules.venus).map((q) => (
            <label key={q.k} className="flex items-center gap-2">
              <span className="min-w-0 flex-1 text-xs">
                {q.label} <span className="text-muted">({s[q.k]})</span>
              </span>
              <Stepper label={`${q.k} change`} value={a[q.k]} onChange={(n) => setA({ ...a, [q.k]: n })} />
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}
