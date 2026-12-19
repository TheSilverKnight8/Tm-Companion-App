import { useMemo, useState } from 'react';
import { Undo2 } from 'lucide-react';
import { Button, cx } from '../components/ui';
import { baseName, displayName, GLOBAL_EVENTS, maybeCard, PARTIES } from '../game/data';
import { nameOf, RES_NAMES } from '../game/rules';
import { answer, cancelPending, undo, type GameView } from '../game/store';
import type { Answer, Payment, Prompt } from '../game/types';
import { CardPicker, type Pool } from './CardPicker';
import { describeAction } from './describe';
import { MapView } from './MapView';
import { Choice, Sheet } from './Sheet';
import { playerColors } from './uiState';
import { normalize } from '../cards/data';

// The app needs an answer to finish an action: a player, a space, a card... (SPEC: the app
// resolves what it can and asks for the rest). Back undoes the last answer; Cancel drops
// the whole action.

export function PromptSheet({ view }: { view: GameView }) {
  const { state: s, pending } = view;
  if (!pending) return null;
  const { prompt, action } = pending;
  const colors = playerColors(s);
  const back = action.choices.length > 0;
  const wide = prompt.kind === 'space';
  return (
    <Sheet
      label="Question"
      title={prompt.title}
      subtitle={describeAction(s, action)}
      closeOnBackdrop={false}
      wide={wide}
      className={cx(prompt.kind === 'cardNames' || prompt.kind === 'space' || prompt.kind === 'event' ? 'flex flex-col' : '')}
      actions={
        <>
          {back && (
            <Button size="sm" variant="ghost" onClick={undo} aria-label="Back: undo the last answer">
              <Undo2 className="size-4" /> Back
            </Button>
          )}
          <Button size="sm" onClick={cancelPending}>
            Cancel
          </Button>
        </>
      }
    >
      <Body key={`${view.saved.actions.length}-${action.choices.length}`} prompt={prompt} view={view} colors={colors} />
    </Sheet>
  );
}

function Body({ prompt, view, colors }: { prompt: Prompt; view: GameView; colors: string[] }) {
  const s = view.state;
  const send = (a: Answer) => answer(a);
  switch (prompt.kind) {
    case 'player':
      return (
        <div className="grid grid-cols-2 gap-1.5">
          {prompt.players.map((p) => (
            <Choice key={p} onClick={() => send(p)} sub={p >= 0 ? `${s.players[p].res.megacredits} M€ · ${s.players[p].tr} TR` : undefined}>
              <span className="mr-1.5 inline-block size-3 rounded-full align-[-1px]" style={{ background: p >= 0 ? colors[p] : '#9ca3af' }} />
              {nameOf(s, p)}
            </Choice>
          ))}
          {prompt.optional && <Choice onClick={() => send(null)}>Nobody</Choice>}
        </div>
      );
    case 'option':
      return (
        <div>
          {prompt.detail && <p className="mb-2 whitespace-pre-line text-sm text-muted">{prompt.detail}</p>}
          <div className="grid grid-cols-2 gap-1.5">
            {prompt.options.map((o, i) => (
              <Choice key={i} onClick={() => send(i)}>
                {o}
              </Choice>
            ))}
          </div>
        </div>
      );
    case 'number':
      return <NumberBody min={prompt.min} max={prompt.max} initial={prompt.initial} onDone={send} />;
    case 'card':
      return (
        <div className="grid grid-cols-2 gap-1.5">
          {prompt.cards.map((c) => {
            const n = s.players[c.owner]?.cardRes[c.name];
            const res = maybeCard(c.name)?.resource;
            return (
              <Choice key={`${c.owner}:${c.name}`} onClick={() => send(`${c.owner}:${c.name}`)} sub={`${nameOf(s, c.owner)}${res ? ` · ${n ?? 0} ${res.toLowerCase()}` : ''}`}>
                <span className="mr-1.5 inline-block size-3 rounded-full align-[-1px]" style={{ background: colors[c.owner] ?? '#9ca3af' }} />
                {displayName(c.name)}
              </Choice>
            );
          })}
          {prompt.optional && <Choice onClick={() => send(null)}>None</Choice>}
        </div>
      );
    case 'space':
      return <SpaceBody prompt={prompt} view={view} colors={colors} onPick={send} />;
    case 'cardNames': {
      const me = s.players[s.config.me];
      const pool: Pool = prompt.pool ?? 'all';
      // Cards in hand are listed first only when the question is about the hand.
      const known = pool === 'played' ? [...new Set(s.players.flatMap((x) => x.tableau.map(baseName)))] : pool === 'hand' ? me.hand : [];
      return (
        <CardPicker
          title={prompt.exact ? `Name ${prompt.count}` : `Name up to ${prompt.count}`}
          pool={pool}
          modules={s.config.modules}
          hand={known}
          filter={prompt.filter}
          max={prompt.count}
          exact={prompt.exact}
          onDone={(names) => send(names)}
        />
      );
    }
    case 'payment':
      return <PaymentBody prompt={prompt} onDone={send} />;
    case 'colony':
      return (
        <div className="grid grid-cols-2 gap-1.5">
          {prompt.colonies.map((c) => {
            const st = s.colonies.find((x) => x.name === c);
            return (
              <Choice key={c} onClick={() => send(c)} sub={st ? `track ${st.track} · ${st.colonies.length}/3 colonies` : undefined}>
                {c}
              </Choice>
            );
          })}
        </div>
      );
    case 'party':
      return (
        <div className="grid grid-cols-2 gap-1.5">
          {prompt.parties.map((name) => {
            const party = s.turmoil?.parties[name];
            const total = party ? Object.values(party.delegates).reduce((a, b) => a + b, 0) : 0;
            return (
              <Choice key={name} onClick={() => send(name)} sub={`${total} delegate${total === 1 ? '' : 's'}${party?.leader !== undefined ? ` · leader ${nameOf(s, party.leader)}` : ''}`}>
                {name}
              </Choice>
            );
          })}
        </div>
      );
    case 'event':
      return <EventBody onDone={send} />;
    case 'confirm':
      return (
        <div className="flex flex-col gap-3">
          <p className="whitespace-pre-line text-sm">{prompt.detail}</p>
          <p className="text-xs text-muted">The app may count something differently from the table. Record it anyway, or cancel.</p>
          <div className="flex gap-2">
            <Button variant="primary" onClick={() => send(true)}>
              Record anyway
            </Button>
            <Button onClick={cancelPending}>Cancel</Button>
          </div>
        </div>
      );
  }
}

function NumberBody({ min, max, initial, onDone }: { min: number; max: number; initial?: number; onDone: (n: number) => void }) {
  const [n, setN] = useState(initial ?? min);
  if (max - min <= 15) {
    return (
      <div className="grid grid-cols-6 gap-1.5">
        {Array.from({ length: max - min + 1 }, (_, i) => min + i).map((k) => (
          <Choice key={k} onClick={() => onDone(k)} active={k === initial} className="items-center">
            {k}
          </Choice>
        ))}
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      {[-10, -1].map((d) => (
        <Button key={d} onClick={() => setN(Math.max(min, n + d))}>
          {d}
        </Button>
      ))}
      <span className="min-w-14 text-center text-2xl font-bold tabular-nums">{n}</span>
      {[1, 10].map((d) => (
        <Button key={d} onClick={() => setN(Math.min(max, n + d))}>
          +{d}
        </Button>
      ))}
      <Button variant="primary" onClick={() => onDone(n)}>
        OK
      </Button>
    </div>
  );
}

function SpaceBody({ prompt, view, colors, onPick }: { prompt: Extract<Prompt, { kind: 'space' }>; view: GameView; colors: string[]; onPick: (id: string) => void }) {
  const [anySpace, setAny] = useState(prompt.spaces.length === 0);
  const [zoom, setZoom] = useState(1);
  const spaces = anySpace && prompt.any ? prompt.any : prompt.spaces;
  return (
    <div className="flex h-full min-h-0 gap-2">
      <MapView state={view.state} highlight={spaces} onPick={onPick} zoom={zoom} colors={colors} className="min-w-0 flex-1" />
      <div className="flex w-36 shrink-0 flex-col gap-1.5 text-xs">
        <p className="text-muted">Tap a space outlined in red. {prompt.spaces.length} legal by the app’s count.</p>
        {prompt.any && (
          <button type="button" onClick={() => setAny(!anySpace)} aria-pressed={anySpace} className={cx('rounded-lg border px-2 py-1.5 text-left', anySpace ? 'border-navy bg-navy text-on-accent' : 'border-line bg-surface')}>
            Any free space
            <span className="block text-[0.625rem] opacity-80">when the table placed it elsewhere</span>
          </button>
        )}
        <button type="button" onClick={() => setZoom(zoom === 1 ? 1.6 : 1)} className="rounded-lg border border-line bg-surface px-2 py-1.5 text-left">
          {zoom === 1 ? 'Zoom in' : 'Zoom out'}
        </button>
      </div>
    </div>
  );
}

const PAY_LABEL: Record<keyof Payment, string> = {
  megacredits: 'M€',
  steel: RES_NAMES.steel,
  titanium: RES_NAMES.titanium,
  heat: 'heat',
  plants: 'plants',
  floaters: 'floaters',
  microbes: 'microbes',
  graphene: 'graphene',
  asteroids: 'asteroids',
  science: 'science',
  seeds: 'seeds',
};

function PaymentBody({ prompt, onDone }: { prompt: Extract<Prompt, { kind: 'payment' }>; onDone: (p: Payment) => void }) {
  const others = (Object.keys(prompt.means) as (keyof Payment)[]).filter((k) => k !== 'megacredits');
  const [use, setUse] = useState<Partial<Record<keyof Payment, number>>>({});
  const covered = others.reduce((n, k) => n + (use[k] ?? 0) * prompt.means[k]!.value, 0);
  const mc = Math.max(0, prompt.cost - covered);
  const haveMc = prompt.means.megacredits?.have ?? 0;
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm">
        Cost <b>{prompt.cost} M€</b>. Set what else was used; the rest is M€.
      </p>
      <ul className="flex flex-col gap-1">
        {others.map((k) => {
          const m = prompt.means[k]!;
          const n = use[k] ?? 0;
          const most = Math.min(m.have, Math.ceil(prompt.cost / m.value));
          return (
            <li key={k} className="flex items-center gap-2 rounded-xl border border-line bg-surface px-2 py-1">
              <span className="min-w-0 flex-1 text-sm">
                {PAY_LABEL[k]} <span className="text-xs text-muted">({m.value} M€ each, has {m.have})</span>
              </span>
              <button type="button" className="h-9 rounded-lg px-2 text-xs underline" onClick={() => setUse({ ...use, [k]: most })}>
                Max
              </button>
              <span className="inline-flex items-center rounded-lg border border-line">
                <button type="button" aria-label={`Less ${PAY_LABEL[k]}`} disabled={n <= 0} onClick={() => setUse({ ...use, [k]: n - 1 })} className="h-9 w-9 text-lg font-bold disabled:opacity-30">
                  −
                </button>
                <span className="min-w-7 text-center font-semibold tabular-nums">{n}</span>
                <button type="button" aria-label={`More ${PAY_LABEL[k]}`} disabled={n >= most} onClick={() => setUse({ ...use, [k]: n + 1 })} className="h-9 w-9 text-lg font-bold disabled:opacity-30">
                  +
                </button>
              </span>
            </li>
          );
        })}
      </ul>
      <p className={cx('text-sm', mc > haveMc && 'text-warn')}>
        M€: <b>{mc}</b> of {haveMc}
        {mc > haveMc && ' (more than the app counts; Adjust can fix the count)'}
      </p>
      <Button variant="primary" className="self-start" onClick={() => onDone({ ...Object.fromEntries(others.map((k) => [k, use[k] ?? 0])), megacredits: mc })}>
        Pay
      </Button>
    </div>
  );
}

function EventBody({ onDone }: { onDone: (name: string) => void }) {
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const n = normalize(q);
    return GLOBAL_EVENTS.filter((e) => !n || normalize(e.name).includes(n)).sort((a, b) => a.name.localeCompare(b.name));
  }, [q]);
  return (
    <div className="flex h-full min-h-0 flex-col gap-1.5">
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search global events"
        aria-label="Search global events"
        className="h-10 w-full shrink-0 select-text rounded-xl border border-line bg-raised px-3 text-[0.9375rem] outline-none focus:border-navy"
      />
      <ul className="min-h-0 flex-1 overflow-y-auto rounded-lg border border-line bg-surface">
        {list.map((e) => (
          <li key={e.name}>
            <button type="button" onClick={() => onDone(e.name)} className="w-full border-b border-line/70 px-2 py-1.5 text-left hover:bg-raised">
              <span className="block text-sm font-medium">{e.name}</span>
              <span className="block text-[0.6875rem] text-muted">
                {PARTIES.find((p) => p.name === e.revealed) ? `${e.revealed} → ${e.current}` : ''} · {e.description}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
