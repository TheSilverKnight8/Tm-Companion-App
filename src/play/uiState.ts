import { useSyncExternalStore } from 'react';
import { COLORS } from '../setup/setup';
import type { GameState } from '../game/types';

// Which panel is open on the game screens. Kept outside the screens so a panel stays open
// when the user switches screens.

export type Panel = null | { kind: 'act'; player: number } | { kind: 'research' } | { kind: 'strategy' } | { kind: 'log' };

let panel: Panel = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function openPanel(p: Panel) {
  panel = p;
  emit();
}

export const closePanel = () => openPanel(null);

export function usePanel(): Panel {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => panel,
    () => panel,
  );
}

export const colorHex = (id: string) => COLORS.find((c) => c.id === id)?.hex ?? '#888';
export const playerColors = (s: GameState) => s.players.map((p) => colorHex(p.color));
