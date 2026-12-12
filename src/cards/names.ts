import type { CardModule, CardType } from './types';

export const MODULE_NAMES: Record<CardModule, string> = {
  base: 'Base',
  corpera: 'Corporate Era',
  venus: 'Venus Next',
  colonies: 'Colonies',
  prelude: 'Prelude',
  prelude2: 'Prelude 2',
  turmoil: 'Turmoil',
  promo: 'Promo',
};

export const TYPE_NAMES: Record<CardType, string> = {
  automated: 'Automated',
  active: 'Active',
  event: 'Event',
  corporation: 'Corporation',
  prelude: 'Prelude',
  standard_project: 'Standard project',
  standard_action: 'Standard action',
};

/** A color per card type, for the edge of a card and the dot in the list. */
export const TYPE_COLORS: Record<CardType, string> = {
  automated: '#3f8f3a',
  active: '#2f6fb5',
  event: '#c62828',
  corporation: '#002657',
  prelude: '#b8507a',
  standard_project: '#6b7280',
  standard_action: '#6b7280',
};

/** Words for the expansions a card can need (the repository's module ids). */
export const EXPANSION_NAMES: Record<string, string> = { ...MODULE_NAMES };
