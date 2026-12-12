import type { GameView } from '../game/store';
import { Sheet } from './Sheet';
import { closePanel, playerColors } from './uiState';

// What the app recorded and worked out, newest first: the way to check what an action did.

export function LogSheet({ view }: { view: GameView }) {
  const s = view.state;
  const colors = playerColors(s);
  const lines = [...s.log].reverse();
  return (
    <Sheet label="Log" title="Log" subtitle={`${view.saved.actions.length} actions recorded`} onClose={closePanel}>
      {lines.length === 0 ? (
        <p className="text-sm text-muted">Nothing recorded yet.</p>
      ) : (
        <ol className="flex flex-col text-[0.8125rem]">
          {lines.map((l, i) => {
            const head = l.who === undefined && /^Generation|^Action phase|^Game over|^Last generation/.test(l.text);
            return (
              <li key={i} className={head ? 'mt-1.5 border-b border-navy/40 pb-0.5 font-display text-[0.8125rem] uppercase tracking-[0.04em]' : 'flex gap-1.5 border-b border-line/60 py-0.5'}>
                {!head && <span className="mt-1 size-2.5 shrink-0 rounded-full" style={{ background: l.who !== undefined && l.who >= 0 ? colors[l.who] : 'transparent' }} />}
                <span className={l.text.startsWith('⚠') ? 'text-warn' : undefined}>
                  {l.who !== undefined && l.who >= 0 && <b>{s.players[l.who]?.name} </b>}
                  {l.text}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </Sheet>
  );
}
