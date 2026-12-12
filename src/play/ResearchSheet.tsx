import { useState } from 'react';
import { Button } from '../components/ui';
import { buyCost } from '../game/rules';
import { act, type GameView } from '../game/store';
import { CardPicker } from './CardPicker';
import { Sheet, Stepper } from './Sheet';
import { closePanel, playerColors } from './uiState';

// Research phase: how many cards each player bought (SPEC: opponents' count only), and the
// names of the cards bought by the player using this phone.

export function ResearchSheet({ view }: { view: GameView }) {
  const s = view.state;
  const [counts, setCounts] = useState<number[]>(() => s.players.map(() => 0));
  const [naming, setNaming] = useState(false);
  const colors = playerColors(s);
  const me = s.config.me;
  const record = (names?: string[]) => {
    closePanel();
    act(-1, { t: 'research', counts, names: names?.length ? names : undefined });
  };
  return (
    <Sheet label="Research phase" title={`Generation ${s.generation}: research`} onClose={closePanel} className={naming ? 'flex flex-col' : ''}>
      {naming ? (
        <CardPicker title={`Which ${counts[me]} cards did you buy?`} pool="project" max={counts[me]} doneLabel="Record" onDone={record} />
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted">Cards bought by each player ({s.config.draft ? 'after the draft, ' : ''}up to 4).</p>
          <ul className="flex flex-col gap-1">
            {s.players.map((x, i) => (
              <li key={i} className="flex items-center gap-2 rounded-xl border border-line bg-surface px-2 py-1">
                <span className="size-3 shrink-0 rounded-full" style={{ background: colors[i] }} />
                <span className="min-w-0 flex-1 truncate text-sm font-medium">
                  {x.name}
                  {i === me && <span className="ml-1 text-xs text-muted">(you)</span>}
                </span>
                <span className="text-xs text-muted">
                  {counts[i] * buyCost(s, i)} M€ of {x.res.megacredits}
                </span>
                <Stepper label={`${x.name}: cards bought`} value={counts[i]} min={0} max={4} onChange={(n) => setCounts(counts.map((c, k) => (k === i ? n : c)))} />
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            {counts[me] > 0 ? (
              <>
                <Button variant="primary" onClick={() => setNaming(true)}>
                  Name your cards
                </Button>
                <Button onClick={() => record()}>Record without names</Button>
              </>
            ) : (
              <Button variant="primary" onClick={() => record()}>
                Record
              </Button>
            )}
          </div>
        </div>
      )}
    </Sheet>
  );
}
