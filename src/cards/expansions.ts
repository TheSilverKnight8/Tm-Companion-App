import type { ModuleId } from '../setup/setup';
import type { CardData } from './types';

// Which cards are in a game's deck, by Caleb's table rule (docs/decisions.md): with an
// expansion off, the cards that use it are taken out; cards that came in its box but work
// without it stay. "Use" is read from the card's data: its tags, symbols, effects,
// requirements and wording.
//   Venus Next: a Venus tag, or the Venus track.
//   Colonies:   colonies or trading.
//   Turmoil:    delegates, parties, influence, the chairman, global events.
//   Prelude:    the prelude cards themselves, and cards that refer to preludes.
// Promos are left out only when Promos is off. Corporate Era has no rules of its own, so its
// cards stay either way.

export type Expansion = 'venus' | 'colonies' | 'turmoil' | 'prelude';

interface Rule {
  tag?: string;
  symbols: string[];
  keys: string[];
  requirements: string[];
  words: RegExp;
}

const RULES: Record<Expansion, Rule> = {
  venus: {
    tag: 'venus',
    symbols: ['venus', 'tag:venus'],
    keys: ['venus', 'tag:venus'],
    requirements: ['venus', 'tag:venus'],
    words: /\bvenus\b/i,
  },
  colonies: {
    symbols: ['colonies', 'colony_tile', 'trade', 'trade_discount', 'trade_fleet'],
    keys: ['colonies', 'buildColony', 'addTradeFleet', 'tradeDiscount', 'tradeOffset'],
    requirements: ['colonies'],
    words: /\bcolon(y|ies)\b|\btrad(e|es|ing)\b/i,
  },
  turmoil: {
    symbols: ['chairman', 'delegates', 'influence', 'party_leaders'],
    keys: ['turmoil', 'sendDelegates', 'influenceBonus', 'manyParties'],
    requirements: ['party', 'chairman', 'partyLeader'],
    words: /\bdelegates?\b|\bpart(y|ies)\b|\binfluence\b|\bchairman\b|\bruling\b|\bglobal event/i,
  },
  prelude: {
    symbols: ['prelude'],
    keys: [],
    requirements: [],
    words: /\bpreludes?\b/i,
  },
};

const EXPANSIONS = Object.keys(RULES) as Expansion[];

/** Walks a card's nested data, calling `f` on each object. */
function walk(o: unknown, f: (x: Record<string, unknown>) => void) {
  if (Array.isArray(o)) o.forEach((v) => walk(v, f));
  else if (o && typeof o === 'object') {
    f(o as Record<string, unknown>);
    Object.values(o).forEach((v) => walk(v, f));
  }
}

const tagList = (t: unknown) => (typeof t === 'string' ? [t] : Array.isArray(t) ? t.filter((x): x is string => typeof x === 'string') : []);

const cache = new Map<string, Expansion[]>();

/** The expansions a card uses (not the box it came in). */
export function expansionsUsed(c: CardData): Expansion[] {
  const hit = cache.get(c.name);
  if (hit) return hit;
  const symbols = new Set<string>();
  const texts: string[] = [c.description ?? '', c.initialActionText ?? ''];
  walk([c.render, (c as { vpRender?: unknown }).vpRender], (o) => {
    if (typeof o.type === 'string') symbols.add(o.type);
    if (o.type === 'text' && typeof o.text === 'string') texts.push(o.text);
    if (o.type === 'tag') tagList(o.tag).forEach((t) => symbols.add(`tag:${t}`));
  });
  const keys = new Set<string>();
  walk([c.behavior, c.action, c.firstAction, c.vp, c.cardDiscount], (o) => {
    Object.keys(o).forEach((k) => keys.add(k));
    tagList(o.tag).forEach((t) => keys.add(`tag:${t}`));
  });
  const reqs = new Set<string>();
  for (const q of (c.requirements ?? []) as Record<string, unknown>[]) {
    Object.keys(q).forEach((k) => reqs.add(k));
    tagList(q.tag).forEach((t) => reqs.add(`tag:${t}`));
  }
  const text = texts.join(' ');
  const out = EXPANSIONS.filter((x) => {
    const r = RULES[x];
    if (x === 'prelude' && c.type === 'prelude') return true;
    if (r.tag && (c.tags ?? []).includes(r.tag)) return true;
    if (r.symbols.some((k) => symbols.has(k)) || r.keys.some((k) => keys.has(k)) || r.requirements.some((k) => reqs.has(k))) return true;
    if (r.words.test(text)) return true;
    return (c.needs ?? []).includes(x);
  });
  cache.set(c.name, out);
  return out;
}

/** Whether a card is in the deck of a game with these modules. */
export function inDeck(c: CardData, modules: Record<ModuleId, boolean>): boolean {
  if (c.module === 'promo' && !modules.promo) return false;
  // Each prelude set's prelude cards come with that set.
  if (c.type === 'prelude' && (c.module === 'prelude' || c.module === 'prelude2') && !modules[c.module]) return false;
  return expansionsUsed(c).every((x) => (x === 'prelude' ? modules.prelude || modules.prelude2 : modules[x]));
}
