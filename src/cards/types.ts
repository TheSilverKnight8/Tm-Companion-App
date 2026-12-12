// The shape of src/data/cards.json, written by scripts/export-cards.ts from the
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
  /** How the repository defines the card's rules: all in data, with triggered effects, or with custom code. Used from Stage 4. */
  impl: 'data' | 'triggered' | 'custom';
}

export interface CardFile {
  source: { repo: string; license: string; commit: string; commitDate: string };
  cards: CardData[];
}
