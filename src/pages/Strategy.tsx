import { useSearchParams } from 'react-router';
import { cx } from '../components/ui';
import { GameFrame } from '../play/GameFrame';
import { outlook, StrategyBody, useSuggestions } from '../play/Strategy';
import { playerColors } from '../play/uiState';
import type { GameView } from '../game/store';

// The Strategy screen: the strategizer for any player (the phone owner first). Suggestions
// only (SPEC).

export default function Strategy() {
  return <GameFrame title="Strategy">{(view) => <Body view={view} />}</GameFrame>;
}

function Body({ view }: { view: GameView }) {
  const s = view.state;
  const [params, setParams] = useSearchParams();
  const p = Math.min(Math.max(0, Number(params.get('player') ?? s.config.me) || 0), s.players.length - 1);
  const r = useSuggestions(s, p);
  const colors = playerColors(s);
  return (
    <div className="h-full overflow-y-auto overscroll-contain p-2">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <div className="flex gap-1" role="radiogroup" aria-label="Player">
          {s.players.map((q, i) => (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={i === p}
              title={q.name}
              aria-label={q.name}
              onClick={() => setParams(i === s.config.me ? {} : { player: String(i) }, { replace: true })}
              className={cx('flex h-8 max-w-28 items-center gap-1 rounded-lg border px-1.5 text-xs', i === p ? 'border-navy bg-navy text-on-accent' : 'border-line bg-surface')}
            >
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: colors[i] }} />
              <span className="truncate">{q.name}</span>
            </button>
          ))}
        </div>
        <p className="min-w-0 flex-1 text-xs text-muted">
          Suggestions for {s.players[p].name}. {outlook(r)}
        </p>
      </div>
      <StrategyBody s={s} p={p} r={r} />
    </div>
  );
}
