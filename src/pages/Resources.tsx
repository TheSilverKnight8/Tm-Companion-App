import { Link } from 'react-router';
import { Button, Chip, cx } from '../components/ui';
import { RESOURCES, Round, Square, TAGS } from '../cards/symbols';
import { displayName, maybeCard } from '../game/data';
import { allPassed, lastSoloGeneration, nextActor } from '../game/engine';
import { isSolo, marsTerraformed, tags } from '../game/rules';
import { victoryPoints } from '../game/scoring';
import { act, type GameView } from '../game/store';
import { RES, type GameState } from '../game/types';
import { GameFrame } from '../play/GameFrame';
import { Globals } from '../play/Globals';
import { StrategySide, TopIdea, useWide } from '../play/Strategy';
import { openPanel, playerColors } from '../play/uiState';

// The Resources screen (SPEC: separate screens for cards, resources and the board): every
// player's resources, production, TR and hand at a glance. A tap on a player opens the
// action composer for them. On wide screens the strategizer sits beside the players.

export default function Resources() {
  return <GameFrame title="Resources">{(view) => <Body view={view} />}</GameFrame>;
}

function Body({ view }: { view: GameView }) {
  const s = view.state;
  const wide = useWide();
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center gap-2 border-b border-line px-2 py-1">
        <Globals s={s} className="min-w-0 flex-1" />
        {isSolo(s) && <span className="text-xs text-muted">Solo: ends after generation {lastSoloGeneration(s)}</span>}
      </div>
      <PhaseBar s={s} />
      {s.phase === 'end' ? (
        <Scores s={s} />
      ) : (
        <div className="flex min-h-0 flex-1">
          <Players s={s} />
          {wide && <StrategySide s={s} />}
        </div>
      )}
    </div>
  );
}

function PhaseBar({ s }: { s: GameState }) {
  const preludes = s.config.modules.prelude || s.config.modules.prelude2;
  const items: React.ReactNode[] = [];
  const step = (key: string, label: string, onClick: () => void, primary = false) =>
    items.push(
      <Button key={key} size="xs" variant={primary ? 'primary' : 'secondary'} onClick={onClick}>
        {label}
      </Button>,
    );
  let text = '';
  // Steps of the first generation that the app cannot skip on its own.
  if (s.generation === 1 && (s.phase === 'start' || s.phase === 'action')) {
    if (isSolo(s) && !s.soloSetUp) step('solo', 'Neutral cities', () => act(-1, { t: 'soloSetup' }), true);
    if (s.turmoil && !s.turmoil.coming) step('turmoil', 'Global events', () => act(-1, { t: 'turmoilSetup' }), true);
  }
  if (s.phase === 'start') {
    text = 'Setup: corporations' + (preludes ? ' and preludes' : '');
    s.players.forEach((x, i) => {
      const pre = x.tableau.filter((n) => maybeCard(n)?.type === 'prelude').length;
      if (!x.corps.length) step(`c${i}`, `${x.name}: corporation`, () => openPanel({ kind: 'act', player: i }), true);
      else if (preludes && pre < 2) step(`p${i}`, `${x.name}: prelude ${pre + 1}`, () => openPanel({ kind: 'act', player: i }));
    });
    step('begin', 'Start actions', () => act(-1, { t: 'begin' }));
  } else if (s.phase === 'research') {
    text = `Generation ${s.generation}: research`;
    step('research', 'Cards bought', () => openPanel({ kind: 'research' }), true);
  } else if (s.phase === 'action') {
    if (allPassed(s)) {
      text = 'Everyone has passed.';
      step('prod', 'Production', () => act(-1, { t: 'production' }), true);
    } else {
      const n = nextActor(s);
      if (n === s.config.me) {
        text = 'Your turn (best guess)';
        items.push(<TopIdea key="idea" s={s} p={n} className="max-w-[24rem]" />);
      } else text = `Next up (best guess): ${s.players[n].name}`;
    }
  } else if (s.phase === 'final') {
    text = 'Last generation: plants into greeneries, then finish.';
    step('finish', 'Finish game', () => act(-1, { t: 'finish' }), true);
  } else if (s.phase === 'end') {
    text = 'Game over.';
  }
  if (!text && !items.length) return null;
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-line bg-raised/60 px-2 py-1 text-[0.8125rem]" data-testid="phase-bar">
      <span className="font-medium">{text}</span>
      {items}
      {s.phase === 'end' && (
        <Link to="/setup" className="text-xs underline">
          New game
        </Link>
      )}
    </div>
  );
}

const TAG_ORDER = ['building', 'space', 'science', 'power', 'earth', 'jovian', 'venus', 'plant', 'microbe', 'animal', 'city', 'wild'];

function Players({ s }: { s: GameState }) {
  const colors = playerColors(s);
  const next = s.phase === 'action' ? nextActor(s) : -2;
  // Five columns are narrow on a phone: smaller symbols and numbers so all of them fit.
  const dense = s.players.length >= 5;
  return (
    <div className="flex min-h-0 min-w-0 flex-1 gap-1 overflow-x-auto p-1">
      {s.players.map((x, i) => {
        const tagCounts = TAG_ORDER.map((t) => [t, tags(s, i, t, true)] as const).filter(([, n]) => n > 0);
        return (
          <button
            key={i}
            type="button"
            onClick={() => openPanel({ kind: 'act', player: i })}
            aria-label={`${x.name}: record an action`}
            data-testid="player-column"
            className={cx('flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl border bg-surface text-left transition hover:bg-raised/40', i === next ? 'border-navy' : 'border-line', x.passed && 'opacity-70')}
          >
            <div className="flex items-center gap-1.5 px-1.5 pt-1" style={{ boxShadow: `inset 0 4px 0 ${colors[i]}` }}>
              <span className="min-w-0 flex-1 truncate pt-1 text-sm font-semibold">{x.name}</span>
              <span className="pt-1 text-right leading-none">
                <span className="block text-lg font-bold tabular-nums">{x.tr}</span>
                <span className="block text-[0.5625rem] uppercase tracking-wider text-muted">TR</span>
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1 px-1.5 text-[0.6875rem] text-muted">
              <span className="min-w-0 truncate">{x.corps.length ? x.corps.map(displayName).join(' + ') : 'No corporation yet'}</span>
              {i === s.config.me && <Chip tone="navy">You</Chip>}
              {x.passed && <Chip tone="accent">Passed</Chip>}
              {i === next && !x.passed && <Chip>Next?</Chip>}
            </div>
            <div className={cx('grid grid-cols-2 gap-y-1 px-1.5 py-1.5', dense ? 'gap-x-1' : 'gap-x-2')}>
              {RES.map((r) => (
                <span key={r} className={cx('flex items-center', dense ? 'gap-0.5' : 'gap-1')} aria-label={`${r}: ${x.res[r]}, production ${x.prod[r]}`}>
                  <Square look={RESOURCES[r]} className={dense ? 'size-[1.125rem] text-[0.625rem]' : undefined} />
                  <span className={cx('font-bold tabular-nums', dense ? 'text-sm' : 'text-base', x.res[r] < 0 && 'text-warn')}>{x.res[r]}</span>
                  <span className={cx('rounded border px-0.5 tabular-nums', dense ? 'text-[0.625rem]' : 'text-[0.6875rem]', x.prod[r] < 0 ? 'border-accent text-warn' : 'border-[#8a5a33]/50 text-[#8a5a33]')}>
                    {x.prod[r] >= 0 ? '+' : ''}
                    {x.prod[r]}
                  </span>
                </span>
              ))}
            </div>
            <div className="mt-auto border-t border-line/70 px-1.5 py-1 text-[0.6875rem]">
              <p className="mb-0.5 truncate text-muted">
                {x.handCount} in hand{i === s.config.me && x.hand.length ? ` (${x.hand.length} named)` : ''} · {x.tableau.length - x.corps.length} played
              </p>
              <p className="flex flex-wrap gap-x-1.5 gap-y-0.5">
                {[...tagCounts, ...(x.events.length ? [['event', x.events.length] as const] : [])].map(([t, n]) => (
                  <span key={t} className="flex items-center gap-0.5 tabular-nums">
                    <Round look={TAGS[t]} small />
                    {n}
                  </span>
                ))}
              </p>
            </div>
          </button>
        );
      })}
    </div>
  );
}

function Scores({ s }: { s: GameState }) {
  const colors = playerColors(s);
  const rows = s.players.map((_, i) => victoryPoints(s, i));
  const best = Math.max(...rows.map((r) => r.total));
  const lines: [string, keyof (typeof rows)[number]][] = [
    ['Terraform rating', 'tr'],
    ['Milestones', 'milestones'],
    ['Awards', 'awards'],
    ['Greeneries', 'greeneries'],
    ['Cities', 'cities'],
    ['Cards', 'cards'],
  ];
  return (
    <div className="min-h-0 flex-1 overflow-auto p-2">
      <table className="w-full border-collapse text-sm" data-testid="scores">
        <thead>
          <tr>
            <th className="text-left font-normal text-muted">Victory points</th>
            {s.players.map((x, i) => (
              <th key={i} className="px-2 text-right">
                <span className="mr-1 inline-block size-2.5 rounded-full" style={{ background: colors[i] }} />
                {x.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lines.map(([label, k]) => (
            <tr key={k} className="border-t border-line">
              <td className="py-1">{label}</td>
              {rows.map((r, i) => (
                <td key={i} className="px-2 text-right tabular-nums">
                  {r[k]}
                </td>
              ))}
            </tr>
          ))}
          <tr className="border-t-2 border-navy font-bold">
            <td className="py-1">Total</td>
            {rows.map((r, i) => (
              <td key={i} className={cx('px-2 text-right tabular-nums', r.total === best && 'text-accent')}>
                {r.total}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
      <p className="mt-2 text-xs text-muted">
        {isSolo(s)
          ? `Solo: the game is won only if temperature, oxygen and oceans are all maxed by the end of generation ${lastSoloGeneration(s)}; ${marsTerraformed(s) ? 'they are' : 'they are not'}.`
          : 'Ties go to the player with the most M€ left.'}{' '}
        If a count is off, Adjust it or Undo; the scores update.
      </p>
    </div>
  );
}
