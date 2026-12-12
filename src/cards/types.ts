// The shape of src/data/cards.json, written by scripts/export-data.ts from the
// terraforming-mars repository (GPL-3.0). Field meanings follow that repository.

/** A node of a card's render data: the layout of its effect icons and rules text. */
export type RenderNode = string | RenderObject;

export interface RenderObject {
  is: 'root' | 'item' | 'symbol' | 'production-box' | 'effect' | 'corp-box-effect' | 'corp-box-action' | 'corp-box-effect-action' | 'tile';
  rows?: RenderNode[][];
  /** Item kind (megacredits, plants, tag, resource, text...) or symbol kind (->, :, OR...). */
  type?: string;
  amount?: number;
  tag?: string;
  resource?: string;
  text?: string;
  innerText?: string;
  tile?: string;
  size?: string;
  anyPlayer?: boolean;
  cancelled?: boolean;
  amountInside?: boolean;
  showDigit?: boolean;
  secondaryTag?: string;
  isPlate?: boolean;
  isSuperscript?: boolean;
  isUppercase?: boolean;
  isBold?: boolean;
  inParens?: boolean;
  over?: number;
}

export type Requirement = {
  count?: number;
  max?: boolean;
  all?: boolean;
  nextTo?: boolean;
  tag?: string;
  oxygen?: number;
  temperature?: number;
  oceans?: number;
  venus?: number;
  greeneries?: number;
  cities?: number;
  colonies?: number;
  floaters?: number;
  production?: string;
  plantsRemoved?: boolean;
  resourceTypes?: number;
  tr?: number;
  party?: string;
  chairman?: object;
  partyLeader?: number;
};

export type VpRender = number | { item: RenderObject; points: number; target: number; asterisk?: boolean; targetOneOrMore?: boolean };

export type CardModule = 'base' | 'corpera' | 'venus' | 'colonies' | 'prelude' | 'prelude2' | 'turmoil' | 'promo';
export type CardType = 'automated' | 'active' | 'event' | 'corporation' | 'prelude' | 'standard_project' | 'standard_action';

export interface CardData {
  name: string;
  module: CardModule;
  type: CardType;
  cost?: number;
  tags?: string[];
  requirements?: Requirement[];
  vp?: number | string | Record<string, unknown>;
  /** The kind of resource the card holds (Animal, Microbe, Floater...). */
  resource?: string;
  startingMegaCredits?: number;
  cardCost?: number;
  number?: string;
  description?: string;
  render?: RenderObject;
  vpRender?: VpRender;
  /** Expansions the card needs besides its own module. */
  needs?: string[];
  /** How the repository defines the card's rules: all in data, with triggered effects, or with custom code. */
  impl: 'data' | 'triggered' | 'custom';
  /** What playing the card does, as data (read by src/game/behavior.ts). */
  behavior?: Behavior;
  /** The card's action, as data. */
  action?: Behavior;
  /** A corporation's first action, as data. */
  firstAction?: Behavior & { text?: string };
  initialActionText?: string;
  cardDiscount?: CardDiscount | CardDiscount[];
  protectedResources?: boolean;
  /** Which of the repository's card hooks the card uses (triggered effects). */
  hooks?: string[];
}

export interface CardDiscount {
  tag?: string;
  amount: number;
  per?: 'card' | 'tag';
}

/** A number, or a count of things in play (see src/game/behavior.ts, count()). */
export type Countable =
  | number
  | {
      tag?: string | string[];
      cities?: { where?: 'onmars' | 'offmars' | 'everywhere' };
      greeneries?: object;
      oceans?: object;
      colonies?: object;
      floaters?: object;
      resourcesHere?: object | number;
      eventsPlayed?: boolean;
      all?: boolean;
      others?: boolean;
      each?: number;
      per?: number;
    };

/** The repository's behavior data: each key is one effect. Only the keys used by in-scope cards are listed. */
export interface Behavior {
  title?: string;
  spend?: Partial<Record<'megacredits' | 'steel' | 'titanium' | 'plants' | 'energy' | 'heat' | 'resourcesHere' | 'cards', number>> & {
    canUseSteel?: boolean;
    canUseTitanium?: boolean;
    resourceFromAnyCard?: { type: string };
  };
  production?: Partial<Record<string, Countable>>;
  stock?: Partial<Record<string, Countable>>;
  standardResource?: number;
  tr?: Countable;
  global?: Partial<Record<'temperature' | 'oxygen' | 'venus', number>>;
  city?: { space?: string; on?: string };
  greenery?: { on?: string };
  ocean?: { count?: number; on?: string };
  tile?: { type: string; on?: string; title?: string };
  addResources?: Countable;
  addResourcesToAnyCard?: AddToAny | AddToAny[];
  removeResourcesFromAnyCard?: { type?: string; count?: number; source?: string };
  removeAnyPlants?: number;
  decreaseAnyProduction?: { type: string; count: number };
  drawCard?: number | { count: Countable; keep?: number; pay?: boolean; tag?: string };
  titaniumValue?: number;
  steelValue?: number;
  greeneryDiscount?: number;
  colonies?: { buildColony?: { allowDuplicates?: boolean }; addTradeFleet?: number; tradeDiscount?: number; tradeOffset?: number };
  turmoil?: { influenceBonus?: number; sendDelegates?: { count: number; manyParties?: boolean } };
  or?: { behaviors: Behavior[]; autoSelect?: boolean; title?: string };
}

export interface AddToAny {
  type?: string;
  count: Countable;
  tag?: string;
  autoSelect?: boolean;
  mustHaveCard?: boolean;
  min?: number;
  robotCards?: boolean;
}

export interface CardFile {
  source: { repo: string; license: string; commit: string; commitDate: string };
  cards: CardData[];
}
