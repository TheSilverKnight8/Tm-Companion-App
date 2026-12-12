import { useCallback, useSyncExternalStore } from 'react';

// The game setup: players, expansions, map and variants. It is kept in this browser
// (localStorage) and changes take effect at once, so the next game starts from the last
// setup and only what differs needs a tap. Rule data itself is never edited here (SPEC).

export const SETUP_FORMAT = 'mars-companion-setup';
/** Raise this when the saved shape changes, and teach upgrade() to bring older setups forward. */
export const SETUP_VERSION = 1;
const KEY = 'mars-companion.setup';

export type ModuleId = 'corpera' | 'venus' | 'colonies' | 'prelude' | 'prelude2' | 'turmoil' | 'promo';

/** Expansions and modules that can be switched on or off. The base game is always in. */
export const MODULES: { id: ModuleId; name: string }[] = [
  { id: 'corpera', name: 'Corporate Era' },
  { id: 'prelude', name: 'Prelude' },
  { id: 'prelude2', name: 'Prelude 2' },
  { id: 'venus', name: 'Venus Next' },
  { id: 'colonies', name: 'Colonies' },
  { id: 'turmoil', name: 'Turmoil' },
  { id: 'promo', name: 'Promos' },
];

export type MapId = 'tharsis' | 'hellas' | 'elysium' | 'utopia-planitia' | 'terra-cimmeria' | 'amazonis-planitia' | 'vastitas-borealis';

/** The in-scope maps (SPEC: Content Scope). `source` is the map's file in the card repository. */
export const MAPS: { id: MapId; name: string; source: string }[] = [
  { id: 'tharsis', name: 'Tharsis', source: 'TharsisBoard' },
  { id: 'hellas', name: 'Hellas', source: 'HellasBoard' },
  { id: 'elysium', name: 'Elysium', source: 'ElysiumBoard' },
  { id: 'utopia-planitia', name: 'Utopia Planitia', source: 'UtopiaPlanitiaBoard' },
  { id: 'terra-cimmeria', name: 'Terra Cimmeria', source: 'TerraCimmeriaNovaBoard' },
  { id: 'amazonis-planitia', name: 'Amazonis Planitia', source: 'AmazonisPlanitiaBoard' },
  { id: 'vastitas-borealis', name: 'Vastitas Borealis', source: 'VastitasBorealisNovaBoard' },
];

export type ColorId = 'red' | 'green' | 'blue' | 'yellow' | 'black';
export const COLORS: { id: ColorId; name: string; hex: string }[] = [
  { id: 'red', name: 'Red', hex: '#d63a3a' },
  { id: 'green', name: 'Green', hex: '#3f8f3a' },
  { id: 'blue', name: 'Blue', hex: '#2f6fb5' },
  { id: 'yellow', name: 'Yellow', hex: '#e8c13a' },
  { id: 'black', name: 'Black', hex: '#1f2233' },
];

export const MAX_PLAYERS = 5;

export interface Player {
  id: string;
  name: string;
  color: ColorId;
}

export interface Setup {
  format: typeof SETUP_FORMAT;
  version: number;
  /** In seating (turn) order. One player is a solo game. */
  players: Player[];
  /** The player using this phone. */
  me: string;
  firstPlayer: string;
  modules: Record<ModuleId, boolean>;
  map: MapId;
  variants: { draft: boolean };
}

let nextId = 0;
export function newPlayerId() {
  return `p${Date.now().toString(36)}${(nextId++).toString(36)}`;
}

export function defaultSetup(): Setup {
  const a = { id: newPlayerId(), name: 'Player 1', color: 'red' as const };
  const b = { id: newPlayerId(), name: 'Player 2', color: 'blue' as const };
  return {
    format: SETUP_FORMAT,
    version: SETUP_VERSION,
    players: [a, b],
    me: a.id,
    firstPlayer: a.id,
    modules: { corpera: true, venus: false, colonies: false, prelude: false, prelude2: false, turmoil: false, promo: false },
    map: 'tharsis',
    variants: { draft: false },
  };
}

/** Reads a saved setup defensively: anything missing or unexpected falls back to the default. */
function upgrade(raw: unknown): Setup {
  const d = defaultSetup();
  if (!raw || typeof raw !== 'object') return d;
  const s = raw as Partial<Setup>;
  if (s.format !== SETUP_FORMAT || typeof s.version !== 'number' || s.version > SETUP_VERSION) return d;
  const players = Array.isArray(s.players)
    ? s.players
        .filter((p): p is Player => !!p && typeof p.id === 'string' && typeof p.name === 'string' && COLORS.some((c) => c.id === p.color))
        .slice(0, MAX_PLAYERS)
    : [];
  if (players.length === 0) return d;
  const ids = players.map((p) => p.id);
  return {
    format: SETUP_FORMAT,
    version: SETUP_VERSION,
    players,
    me: ids.includes(s.me ?? '') ? s.me! : ids[0],
    firstPlayer: ids.includes(s.firstPlayer ?? '') ? s.firstPlayer! : ids[0],
    modules: Object.fromEntries(MODULES.map((m) => [m.id, typeof s.modules?.[m.id] === 'boolean' ? s.modules[m.id] : d.modules[m.id]])) as Setup['modules'],
    map: MAPS.some((m) => m.id === s.map) ? s.map! : d.map,
    variants: { draft: typeof s.variants?.draft === 'boolean' ? s.variants.draft : d.variants.draft },
  };
}

let current: Setup | null = null;
const listeners = new Set<() => void>();

function read(): Setup {
  if (!current) {
    try {
      current = upgrade(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
    } catch {
      current = defaultSetup();
    }
  }
  return current;
}

export function saveSetup(next: Setup) {
  current = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage full or blocked: the setup still applies until the app closes.
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useSetup(): [Setup, (change: (s: Setup) => Setup) => void] {
  const setup = useSyncExternalStore(subscribe, read, read);
  const update = useCallback((change: (s: Setup) => Setup) => saveSetup(change(read())), []);
  return [setup, update];
}
