import { useState } from 'react';
import { Button } from '../components/ui';
import { buyCost } from '../game/rules';
import { act, type GameView } from '../game/store';
import { CardPicker } from './CardPicker';
import { Sheet, Stepper } from './Sheet';
import { closePanel, playerColors } from './uiState';

// Research phase: how many cards each player bought (SPEC: opponents' count only), and the
// names of the cards bought by the player using this phone. Naming the cards comes back to
// this list; one Record saves every count and the names together.

const MAX_BOUGHT = 4;

export function ResearchSheet({ view }: { view: GameView }) {
  const s = view.state;
  const [counts, setCounts] = useState<number[]>(() => s.players.map(() => 0));
  const [names, setNames] = useState<string[]>([]);
  const [naming, setNaming] = useState(false);
  const colors = playerColors(s);
  const me = s.config.me;
  const setCount = (i: number, n: number) => {
    setCounts(counts.map((c, k) => (k === i ? n : c)));
    if (i === me && names.length > n) setNames(names.slice(0, n));
  };
  const record = () => {
    closePanel();
    act(-1, { t: 'research', counts, names: names.length ? names : undefined });
  };
  return (
    <Sheet label="Research phase" title={`Generation ${s.generation}: research`} onClose={closePanel} className={naming ? 'flex flex-col' : ''}>
      {naming ? (
        <CardPicker
          title="Which cards did you buy?"
          pool="project"
          modules={s.config.modules}
          initial={names}
          max={MAX_BOUGHT}
          doneLabel="Done"
          onDone={(picked) => {
            setNames(picked);
            // Naming more cards than the count raises the count.
            if (picked.length > counts[me]) setCounts(counts.map((c, k) => (k === me ? picked.length : c)));
            setNaming(false);
          }}
        />
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted">Cards bought by each player ({s.config.draft ? 'after the draft, ' : ''}up to {MAX_BOUGHT}).</p>
          <ul className="flex flex-col gap-1">
            {s.players.map((x, i) => (
              <li key={i} className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-line bg-surface px-2 py-1">
                <span className="size-3 shrink-0 rounded-full" style={{ background: colors[i] }} />
                <span className="min-w-0 flex-1 truncate text-sm font-medium">
                  {x.name}
                  {i === me && <span className="ml-1 text-xs text-muted">(you)</span>}
                </span>
                {i === me && (
                  <Button size="sm" onClick={() => setNaming(true)}>
                    {names.length ? `Named ${names.length}` : 'Name your cards'}
                  </Button>
                )}
                <span className="text-xs text-muted">
                  {counts[i] * buyCost(s, i)} M€ of {x.res.megacredits}
                </span>
                <Stepper label={`${x.name}: cards bought`} value={counts[i]} min={0} max={MAX_BOUGHT} onChange={(n) => setCount(i, n)} />
                {i === me && names.length > 0 && <span className="w-full truncate pl-5 text-xs text-muted">{names.join(', ')}</span>}
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            <Button variant="primary" onClick={record}>
              Record
            </Button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
