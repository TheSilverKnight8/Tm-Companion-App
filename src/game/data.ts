import game from '../data/game.json' with { type: 'json' };
import type { CardData } from '../cards/types';
import type { MapId } from '../setup/setup';

// Typed access to src/data/game.json and to the card list (loaded once by src/cards/data.ts
// and handed to the engine with setCards before a game is worked out).

export interface Space {
  id: string;
  type: 'land' | 'ocean' | 'colony';
  x: number;
  y: number;
  bonus?: string[];
  volcanic?: boolean;
  adjacent?: string[];
}

export interface TrackBonus {
  value: number;
  bonus: string;
}

export interface MapData {
  id: MapId;
  noctisCity?: string;
  spaces: Space[];
  tracks: { temperature: TrackBonus[]; oxygen: TrackBonus[]; venus: TrackBonus[] };
  milestones: string[];
  awards: string[];
}

export interface Benefit {
  description: string;
  type: string;
  quantity: number | number[];
  resource?: string | string[];
}

export interface ColonyData {
  name: string;
  build: Benefit;
  trade: Benefit;
  colony: Benefit;
  cardResource?: string;
  needs?: string;
  increaseTrack?: 'yes' | 'no' | 'ask';
}

export interface GlobalEventData {
  name: string;
  description: string;
  revealed: string;
  current: string;
  needs?: string[];
  negative?: boolean;
}

export const MAPS_DATA = game.maps as unknown as MapData[];
export const MILESTONES = game.milestones as { name: string; description: string; threshold?: number }[];
export const AWARDS = game.awards as { name: string; description: string }[];
export const COLONIES = game.colonies as unknown as ColonyData[];
export const PARTIES = game.parties as { name: string; bonus: { id: string; description: string }; policy: { id: string; description: string } }[];
export const PARTY_NAMES = PARTIES.map((p) => p.name);
export const GLOBAL_EVENTS = game.globalEvents as unknown as GlobalEventData[];
export const DATA_SOURCE = game.source;

const mapCache = new Map<string, { map: MapData; byId: Map<string, Space> }>();
export function mapOf(id: MapId) {
  let m = mapCache.get(id);
  if (!m) {
    const map = MAPS_DATA.find((x) => x.id === id) ?? MAPS_DATA[0];
    m = { map, byId: new Map(map.spaces.map((s) => [s.id, s])) };
    mapCache.set(id, m);
  }
  return m;
}

/** Spaces that are not on Mars: Ganymede Colony, Phobos Space Haven, Stanford Torus and the Venus cities. */
export const OFF_MARS_NAMES: Record<string, string> = {
  c01: 'Ganymede Colony',
  c02: 'Phobos Space Haven',
  c69: 'Stanford Torus',
  c70: 'Luna Metropolis',
  c71: 'Dawn City',
  c72: 'Stratopolis',
  c73: 'Maxwell Base',
};

/** Rows of a map, for drawing. */
export function rowsOf(map: MapData) {
  let maxY = 0;
  for (const s of map.spaces) if (s.type !== 'colony') maxY = Math.max(maxY, s.y);
  return maxY + 1;
}

// ---- Cards ----

let byName = new Map<string, CardData>();
let all: CardData[] = [];

export function setCards(cards: CardData[]) {
  all = cards;
  byName = new Map(cards.map((c) => [c.name, c]));
}

export function cardsLoaded() {
  return all.length > 0;
}

export function allCards() {
  return all;
}

// A second copy of a card in one player's play area (a table with two copies of a promo, say)
// is kept as "Name#2", so its resources and its action are its own.

/** The card's name without the copy number. */
export function baseName(key: string) {
  return key.replace(/#\d+$/, '');
}

/** Which copy a key is: 1 for the card's plain name. */
export function copyNumber(key: string) {
  return Number(/#(\d+)$/.exec(key)?.[1] ?? 1);
}

/** The key for one more copy of `name` among the cards already in play. */
export function newCopyKey(inPlay: string[], name: string) {
  if (!inPlay.includes(name)) return name;
  let k = 2;
  while (inPlay.includes(`${name}#${k}`)) k++;
  return `${name}#${k}`;
}

export function card(name: string): CardData {
  const c = byName.get(baseName(name));
  if (!c) throw new Error(`Unknown card: ${name}`);
  return c;
}

export function maybeCard(name: string): CardData | undefined {
  return byName.get(baseName(name));
}

/** Names as printed: the repository adds ":promo" or ":SP" to a few names to keep them apart. A second copy reads "Name (2)". */
export function displayName(name: string) {
  const n = copyNumber(name);
  const printed = baseName(name).replace(/:(SP|promo|ares|u|Pathfinders|Turmoil)$/i, '');
  return n > 1 ? `${printed} (${n})` : printed;
}
