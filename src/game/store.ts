import { useSyncExternalStore } from 'react';
import type { CardData } from '../cards/types';
import { DATA_SOURCE, setCards, cardsLoaded } from './data';
import { apply, replay } from './engine';
import { GAME_FORMAT, GAME_KEY } from './saved';
import type { Action, ActionKind, Answer, GameConfig, GameState, Prompt, Who } from './types';

// The game in progress, kept in this browser: the setup and the list of actions entered.
// The state is worked out from them on load. Changing what is saved means raising
// GAME_VERSION and teaching upgradeGame() to read older games.

export { GAME_FORMAT };
// Version 2: Supercapacitors asks how much energy turns into heat at production; older games
// keep their results (all energy turned into heat). A second copy of a card in play has its own
// resources and action (no change to the saved actions).
export const GAME_VERSION = 2;
const KEY = GAME_KEY;

interface SavedGame {
  format: typeof GAME_FORMAT;
  version: number;
  config: GameConfig;
  actions: Action[];
  /** Card data commit the game was played with. */
  data: string;
  started: string;
}

export interface GameView {
  saved: SavedGame;
  /** states[i] is the state after the first i actions. */
  states: GameState[];
  state: GameState;
  /** An action waiting for an answer. */
  pending?: { action: Action; prompt: Prompt };
  /** The last action could not be finished by the app. */
  error?: string;
}

let view: GameView | null = null;
let raw: SavedGame | null | undefined;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Reads a saved game, bringing an older version forward. Exported for the tests. */
export function upgradeGame(x: unknown): SavedGame | null {
  if (!x || typeof x !== 'object') return null;
  const g = x as Partial<SavedGame>;
  if (g.format !== GAME_FORMAT || typeof g.version !== 'number' || g.version > GAME_VERSION) return null;
  if (!g.config || !Array.isArray(g.actions)) return null;
  let actions = g.actions;
  // Version 1 turned all energy into heat at production, Supercapacitors or not.
  if (g.version < 2) actions = actions.map((a) => (a.t === 'production' ? { ...a, allEnergyToHeat: true } : a));
  return { format: GAME_FORMAT, version: GAME_VERSION, config: g.config, actions, data: g.data ?? '', started: g.started ?? '' };
}

function readRaw(): SavedGame | null {
  if (raw === undefined) {
    try {
      raw = upgradeGame(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
    } catch {
      raw = null;
    }
  }
  return raw;
}

function save() {
  if (!view) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(view.saved));
  } catch {
    // Storage full or blocked: the game still runs until the app closes.
  }
}

/** Load the saved game once the card data is in. */
export function loadGame(cards: CardData[]) {
  if (!cardsLoaded()) setCards(cards);
  if (view) return;
  const g = readRaw();
  if (!g) return;
  const { states, pending } = replay(g.config, g.actions);
  // An action that now needs an answer it did not have (a rules change) is dropped with the rest.
  const kept = g.actions.slice(0, states.length - 1);
  const saved = { ...g, actions: kept };
  view = { saved, states, state: states[states.length - 1] };
  if (pending) save();
  emit();
}

export function hasSavedGame() {
  return readRaw() !== null;
}

export function startGame(config: GameConfig, cards: CardData[]) {
  if (!cardsLoaded()) setCards(cards);
  const saved: SavedGame = { format: GAME_FORMAT, version: GAME_VERSION, config, actions: [], data: DATA_SOURCE.commit, started: new Date().toISOString() };
  const { states } = replay(config, []);
  view = { saved, states, state: states[0] };
  raw = saved;
  save();
  emit();
}

export function endGame() {
  view = null;
  raw = null;
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
  emit();
}

function run(action: Action) {
  if (!view) return;
  const r = apply(view.state, action, view.saved.actions.length);
  if (r.prompt) {
    view = { ...view, pending: { action, prompt: r.prompt }, error: undefined };
  } else {
    const actions = [...view.saved.actions, action];
    view = { saved: { ...view.saved, actions }, states: [...view.states, r.state], state: r.state, error: r.error };
    save();
  }
  emit();
}

export function act(p: Who, kind: ActionKind) {
  if (!view || view.pending) return;
  run({ ...kind, p, choices: [] } as Action);
}

export function answer(a: Answer) {
  if (!view?.pending) return;
  const action = { ...view.pending.action, choices: [...view.pending.action.choices, a] };
  view = { ...view, pending: undefined };
  run(action);
}

export function cancelPending() {
  if (!view?.pending) return;
  view = { ...view, pending: undefined };
  emit();
}

/** Undo: the last answer of a pending action, or the last action. */
export function undo() {
  if (!view) return;
  if (view.pending) {
    const { action } = view.pending;
    if (action.choices.length === 0) return cancelPending();
    view = { ...view, pending: undefined };
    run({ ...action, choices: action.choices.slice(0, -1) });
    return;
  }
  if (view.saved.actions.length === 0) return;
  const actions = view.saved.actions.slice(0, -1);
  const states = view.states.slice(0, -1);
  view = { saved: { ...view.saved, actions }, states, state: states[states.length - 1] };
  save();
  emit();
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useGame(): GameView | null {
  return useSyncExternalStore(subscribe, () => view, () => view);
}
