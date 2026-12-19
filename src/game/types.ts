import type { MapId, ModuleId } from '../setup/setup';

// The tracked game. The phone keeps a list of the actions entered at the table; the state is
// worked out from that list (engine.ts), so undo is "drop the last action" and a saved game
// is the setup plus the list. Players are numbered in seating order.

export type Res = 'megacredits' | 'steel' | 'titanium' | 'plants' | 'energy' | 'heat';
export const RES: Res[] = ['megacredits', 'steel', 'titanium', 'plants', 'energy', 'heat'];
export type Amounts = Record<Res, number>;

export type Param = 'temperature' | 'oxygen' | 'oceans' | 'venus';

/** -1 is the neutral player (Turmoil's neutral delegates, the solo game's neutral cities). */
export type Who = number;
export const NEUTRAL = -1;

export interface Tile {
  kind: 'city' | 'greenery' | 'ocean' | 'special';
  owner?: Who;
  /** Special tiles: the tile's name (Capital, Mining Area...). Cities from cards: the card. */
  name?: string;
}

export interface PlayerState {
  name: string;
  color: string;
  /** Corporations in play (two after Merger). Also listed first in `tableau`. */
  corps: string[];
  /** Cards in play other than events, corporations and preludes included, in the order played. */
  tableau: string[];
  /** Events played. */
  events: string[];
  /** Cards known to be in hand, by name. Only filled in for the player using this phone. */
  hand: string[];
  /** Cards in hand. For opponents the app knows the count only. */
  handCount: number;
  res: Amounts;
  prod: Amounts;
  tr: number;
  /** Resources on cards, by card name. */
  cardRes: Record<string, number>;
  /** Card and party actions used this generation (card names, or "party:<name>"). */
  used: string[];
  passed: boolean;
  /** TR raised this generation (United Nations Mars Initiative, Pristar). */
  trRaisedThisGen: boolean;
  /** Free trade fleets and fleets used this generation (Colonies). */
  fleets: number;
  fleetsUsed: number;
  /** Small rule modifiers from cards in play. */
  mods: {
    steel: number;
    titanium: number;
    greeneryCost: number;
    tradeDiscount: number;
    tradeOffset: number;
    influence: number;
    /** The next card played this generation costs this much less (Indentured Workers, Conscription). */
    nextCardDiscount: number;
  };
  /** Cards that need to remember something between turns (Pharmacy Union turned face down, Self-replicating Robots' cards...). */
  memo: Record<string, unknown>;
}

export interface ColonyState {
  name: string;
  track: number;
  /** Owners of the colonies on the tile, in the order built. */
  colonies: Who[];
  /** A player's trade fleet is here this generation. */
  traded: Who[];
}

export interface PartyState {
  /** Delegates by owner. Key -1 is neutral. */
  delegates: Record<number, number>;
  leader?: Who;
}

export interface TurmoilState {
  ruling: string;
  dominant: string;
  chairman: Who;
  parties: Record<string, PartyState>;
  /** Delegates in each player's reserve; the neutral reserve is not limited here. */
  reserve: number[];
  /** Players who used their free lobby delegate this generation. */
  lobbyUsed: number[];
  distant?: string;
  coming?: string;
  current?: string;
}

export type Phase = 'start' | 'research' | 'action' | 'final' | 'end';

export interface GameConfig {
  players: { name: string; color: string }[];
  me: number;
  first: number;
  map: MapId;
  modules: Record<ModuleId, boolean>;
  draft: boolean;
  /** Colony tiles in play, chosen at the table. */
  colonies: string[];
}

export interface LogLine {
  /** Index of the action that wrote it. */
  action: number;
  who?: Who;
  text: string;
}

export interface GameState {
  config: GameConfig;
  generation: number;
  phase: Phase;
  /** First player this generation. */
  first: number;
  players: PlayerState[];
  temperature: number;
  oxygen: number;
  oceans: number;
  venus: number;
  /** Tiles by space id. */
  board: Record<string, Tile>;
  /** Spaces reserved for a player (Land Claim, Arcadian Communities). */
  claims: Record<string, Who>;
  /** Space holding the Mars Nomads token. */
  nomads?: string;
  /** Cities with a cathedral (St. Joseph of Cupertino Mission). */
  cathedrals: string[];
  milestones: { name: string; player: Who }[];
  awards: { name: string; player: Who }[];
  colonies: ColonyState[];
  turmoil?: TurmoilState;
  log: LogLine[];
  /** Per generation: someone removed another player's plants (Crash Site Cleanup). */
  plantsRemoved: boolean;
  /** Per generation, by victim: players who removed their resources or production (Law Suit). */
  harmedBy: Record<number, number[]>;
  /** Last actor and how many actions in a row, for the "who acts next" guess. */
  lastActor?: Who;
  streak: number;
  /** Solo game: neutral player's starting tiles were placed. */
  soloSetUp?: boolean;
}

// ---- What the user enters ----

export type Payment = Partial<Record<'megacredits' | 'steel' | 'titanium' | 'heat' | 'plants' | 'floaters' | 'microbes' | 'graphene' | 'asteroids' | 'science' | 'seeds', number>>;

export type ActionKind =
  | { t: 'corp'; card: string; kept: number; names?: string[] }
  | { t: 'prelude'; card: string }
  | { t: 'research'; counts: number[]; names?: string[] }
  | { t: 'play'; card: string }
  | { t: 'cardAction'; card: string }
  | { t: 'firstAction' }
  | { t: 'sp'; name: string }
  | { t: 'convert'; what: 'plants' | 'heat' }
  | { t: 'milestone'; name: string }
  | { t: 'award'; name: string }
  | { t: 'trade'; colony: string }
  | { t: 'lobby' }
  | { t: 'partyAction' }
  | { t: 'pass' }
  | { t: 'draw'; count: number }
  | { t: 'discard'; count: number }
  | { t: 'adjust'; changes: Adjustment }
  /** Saved before game version 2: all energy turned into heat, with no Supercapacitors question. */
  | { t: 'production'; allEnergyToHeat?: boolean }
  | { t: 'finish' }
  | { t: 'begin' }
  | { t: 'soloSetup' }
  | { t: 'turmoilSetup' };

export type Action = ActionKind & {
  /** Who acted. -1 for game steps (production, finish). */
  p: Who;
  /** Answers to the prompts the action raised, in order (see engine.ts). */
  choices: Answer[];
};

export interface Adjustment {
  res?: Partial<Amounts>;
  prod?: Partial<Amounts>;
  tr?: number;
  handCount?: number;
  cardRes?: Record<string, number>;
  temperature?: number;
  oxygen?: number;
  oceans?: number;
  venus?: number;
  note?: string;
}

// ---- What the app asks ----

export type Prompt =
  | { kind: 'player'; title: string; players: Who[]; optional?: boolean }
  | { kind: 'option'; title: string; options: string[]; detail?: string }
  | { kind: 'number'; title: string; min: number; max: number; initial?: number }
  | { kind: 'card'; title: string; cards: { name: string; owner: Who }[]; optional?: boolean }
  | { kind: 'space'; title: string; spaces: string[]; tile: Tile['kind']; any?: string[] }
  | { kind: 'cardNames'; title: string; count: number; exact: boolean; pool?: 'hand' | 'all' | 'played' | 'corporation' | 'prelude'; filter?: CardFilter }
  | { kind: 'payment'; title: string; cost: number; player: Who; means: PayMeans }
  | { kind: 'colony'; title: string; colonies: string[] }
  | { kind: 'party'; title: string; parties: string[] }
  | { kind: 'event'; title: string }
  | { kind: 'confirm'; title: string; detail: string };

export interface CardFilter {
  tag?: string;
  type?: string;
  /** Card has a resource of this kind. */
  resource?: string;
  hasRequirement?: boolean;
}

/** What a payment may use, with the value of one unit. */
export type PayMeans = Partial<Record<keyof Payment, { have: number; value: number }>>;

export type Answer = number | string | string[] | Payment | boolean | null;

export const MODULE_IDS: ModuleId[] = ['corpera', 'venus', 'colonies', 'prelude', 'prelude2', 'turmoil', 'promo'];
