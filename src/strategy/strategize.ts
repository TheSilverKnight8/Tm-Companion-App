import type { Behavior, CardData, Countable } from '../cards/types';
import { count } from '../game/behavior';
import { HANDLERS } from '../game/cards';
import { colonyActive, colonyData, tradeCost } from '../game/colonies';
import { baseName, displayName, maybeCard } from '../game/data';
import { lastSoloGeneration, MAX_AWARDS, MAX_MILESTONES, MILESTONE_COST, spCost } from '../game/engine';
import { active, cardVp, costOf, has, isSolo, limits, pl, steelValue, titaniumValue, unmet } from '../game/rules';
import { awardCost, awardScore, awardsInPlay, milestoneMet, milestonesInPlay } from '../game/scoring';
import type { ActionKind, GameState, Who } from '../game/types';

// The strategizer (SPEC: suggestions only). Two steps:
//  1. Win con: which way of scoring the player's position leans to, worked out from the
//     corporation, the preludes and the board state (cards in play, production, tiles).
//  2. Moves: every move the player can make now is given a value in M€ from the card data
//     and the estimated generations left, nudged toward the win con, and ranked.
// The numbers are rough rules of thumb, written down here so they can be tuned.

export type WinConId = 'terraform' | 'greenery' | 'heat' | 'cities' | 'space' | 'science' | 'bio' | 'venus' | 'colonies' | 'economy' | 'politics';

export const WIN_CONS: Record<WinConId, { label: string; tags: string[]; res: string[]; words: string[]; module?: 'venus' | 'colonies' | 'turmoil' }> = {
  terraform: { label: 'Terraforming (TR)', tags: [], res: [], words: ['terraform rating', 'raise temperature', 'raise oxygen', 'place an ocean', 'ocean tile'] },
  greenery: { label: 'Plants and greeneries', tags: ['plant'], res: ['plants'], words: ['greenery', 'plant'] },
  heat: { label: 'Heat and temperature', tags: ['power'], res: ['heat', 'energy'], words: ['heat', 'temperature'] },
  cities: { label: 'Cities and building', tags: ['city', 'building'], res: ['steel'], words: ['city', 'steel'] },
  space: { label: 'Space and Jovian', tags: ['space', 'jovian'], res: ['titanium'], words: ['jovian', 'titanium', 'space'] },
  science: { label: 'Science and card draw', tags: ['science'], res: [], words: ['draw', 'science'] },
  bio: { label: 'Animals and microbes (VP on cards)', tags: ['animal', 'microbe'], res: [], words: ['animal', 'microbe'] },
  venus: { label: 'Venus', tags: ['venus'], res: [], words: ['venus', 'floater'], module: 'venus' },
  colonies: { label: 'Colonies and trade', tags: [], res: [], words: ['colony', 'colonies', 'trade'], module: 'colonies' },
  economy: { label: 'Earth and M€ economy', tags: ['earth'], res: ['megacredits'], words: ['m€ production'] },
  politics: { label: 'Turmoil politics', tags: [], res: [], words: ['delegate', 'party', 'influence', 'chairman'], module: 'turmoil' },
};

const RESOURCE_WINCON: Record<string, WinConId> = { Animal: 'bio', Microbe: 'bio', Floater: 'venus', Science: 'science', Fighter: 'space', Asteroid: 'space' };

type Affinity = Partial<Record<WinConId, number>>;

function inGame(s: GameState, id: WinConId) {
  const m = WIN_CONS[id].module;
  return !m || s.config.modules[m];
}

/** How strongly a card points to each win con, from its own data. */
export function affinity(c: CardData): Affinity {
  const a: Affinity = {};
  const add = (id: WinConId, n: number) => (a[id] = (a[id] ?? 0) + n);
  const ids = Object.keys(WIN_CONS) as WinConId[];
  for (const t of c.tags ?? []) for (const id of ids) if (WIN_CONS[id].tags.includes(t)) add(id, 1);
  const b = c.behavior;
  for (const part of [b?.production, b?.stock]) {
    for (const [r, v] of Object.entries(part ?? {})) {
      const n = typeof v === 'number' ? Math.abs(v) : 1;
      for (const id of ids) if (WIN_CONS[id].res.includes(r)) add(id, 0.5 * Math.min(n, 4));
    }
  }
  if (b?.greenery) add('greenery', 1);
  if (b?.city) add('cities', 1);
  if (b?.ocean || b?.global || b?.tr) add('terraform', 1);
  if (b?.colonies) add('colonies', 1);
  if (b?.turmoil) add('politics', 1);
  if (c.resource && RESOURCE_WINCON[c.resource]) add(RESOURCE_WINCON[c.resource], 1);
  const text = (c.description ?? '').toLowerCase();
  for (const id of ids) {
    const hits = WIN_CONS[id].words.filter((w) => text.includes(w)).length;
    if (hits) add(id, 0.5 * Math.min(hits, 2));
  }
  return a;
}

export interface WinCon {
  id: WinConId;
  label: string;
  score: number;
  why: string[];
}

/** The win cons, strongest first, with what points to each. */
export function winCons(s: GameState, p: Who): WinCon[] {
  const x = pl(s, p);
  const score: Partial<Record<WinConId, number>> = {};
  const why: Partial<Record<WinConId, string[]>> = {};
  const note = (id: WinConId, n: number, text: string) => {
    if (!inGame(s, id) || n <= 0) return;
    score[id] = (score[id] ?? 0) + n;
    (why[id] ??= []).push(text);
  };
  const fromCard = (name: string, weight: number, what: string) => {
    const c = maybeCard(name);
    if (!c) return;
    for (const [id, n] of Object.entries(affinity(c)) as [WinConId, number][]) note(id, n * weight, `${what} ${displayName(name)}`);
  };
  for (const name of x.corps) fromCard(name, 3, 'Corporation');
  for (const name of x.tableau) {
    const c = maybeCard(name);
    if (c?.type === 'prelude') fromCard(name, 1.5, 'Prelude');
    else if (c && c.type !== 'corporation') fromCard(name, 0.5, 'Card');
  }
  // Board state: production, tiles, colonies, resources on cards, delegates.
  const prodWin: [string, WinConId][] = [['plants', 'greenery'], ['heat', 'heat'], ['energy', 'heat'], ['steel', 'cities'], ['titanium', 'space'], ['megacredits', 'economy']];
  for (const [r, id] of prodWin) {
    const n = x.prod[r as keyof typeof x.prod];
    if (n > 0) note(id, 0.4 * n, `${n} ${r === 'megacredits' ? 'M€' : r} production`);
  }
  const owned = Object.values(s.board).filter((t) => t.owner === p);
  const g = owned.filter((t) => t.kind === 'greenery').length;
  const cities = owned.filter((t) => t.kind === 'city').length;
  if (g) note('greenery', 0.6 * g, `${g} greener${g === 1 ? 'y' : 'ies'}`);
  if (cities) note('cities', 0.8 * cities, `${cities} cit${cities === 1 ? 'y' : 'ies'}`);
  const cols = s.colonies.reduce((n, c) => n + c.colonies.filter((o) => o === p).length, 0);
  if (cols) note('colonies', 0.8 * cols, `${cols} colon${cols === 1 ? 'y' : 'ies'}`);
  const onCards = Object.entries(x.cardRes).filter(([n, k]) => k > 0 && typeof maybeCard(n)?.vp === 'object');
  for (const [n, k] of onCards) {
    const id = RESOURCE_WINCON[maybeCard(n)?.resource ?? ''];
    if (id) note(id, 0.3 * k, `${k} on ${displayName(n)}`);
  }
  // Parameters that are maxed out leave less to gain from their win con.
  const l = limits(s);
  if (s.temperature >= l.temperature.max && score.heat) score.heat *= 0.5;
  if (s.config.modules.venus && s.venus >= l.venus.max && score.venus) score.venus *= 0.6;
  const leftShare = 1 - (s.temperature - l.temperature.min) / (l.temperature.max - l.temperature.min);
  note('terraform', 1.5 * leftShare, 'global parameters still open');
  return (Object.keys(score) as WinConId[])
    .map((id) => ({ id, label: WIN_CONS[id].label, score: Math.round((score[id] ?? 0) * 10) / 10, why: why[id] ?? [] }))
    .sort((a, b) => b.score - a.score);
}

/** Generations left, estimated from the open global parameter steps and the pace so far. */
export function gensLeft(s: GameState): number {
  if (s.phase === 'final' || s.phase === 'end') return 0;
  if (isSolo(s)) return Math.max(0, lastSoloGeneration(s) - s.generation);
  const l = limits(s);
  const left = (l.temperature.max - s.temperature) / 2 + (l.oxygen.max - s.oxygen) + (l.oceans.max - s.oceans);
  const total = (l.temperature.max - l.temperature.min) / 2 + (l.oxygen.max - l.oxygen.min) + (l.oceans.max - l.oceans.min);
  const base = 2.8 + 0.6 * s.players.length;
  const done = total - left;
  const pace = s.generation > 2 ? 0.6 * (done / (s.generation - 1)) + 0.4 * base : base;
  return Math.max(0, Math.ceil(left / Math.max(1, pace)) - 1);
}

// ---- Values in M€ ----

interface Worth {
  g: number;
  vp: number;
  tr: number;
}

function worthOf(s: GameState): Worth {
  const g = gensLeft(s);
  const vp = 3 + 5 * (1 - Math.min(1, g / 10));
  return { g, vp, tr: vp + g };
}

const STOCK: Record<string, number> = { megacredits: 1, steel: 2, titanium: 3, plants: 1.5, energy: 1, heat: 1 };
const PROD: Record<string, number> = { megacredits: 1, steel: 1.6, titanium: 2.5, plants: 1.6, energy: 1.3, heat: 0.8 };

interface Est {
  value: number;
  parts: string[];
}

function val(s: GameState, p: Who, name: string, c: Countable | undefined) {
  try {
    return count(s, p, name, c);
  } catch {
    return 0;
  }
}

/** The worth of an effect, in M€, with a short list of what it does. */
export function behaviorWorth(s: GameState, p: Who, b: Behavior, name: string, w: Worth): Est {
  let value = 0;
  const parts: string[] = [];
  const l = limits(s);
  const plus = (n: number, text: string) => {
    value += n;
    if (text) parts.push(text);
  };
  if (b.or) {
    const best = b.or.behaviors.map((o) => behaviorWorth(s, p, o, name, w)).sort((a, c) => c.value - a.value)[0];
    if (best) plus(best.value, best.parts.join(', '));
  }
  for (const [r, n0] of Object.entries(b.spend ?? {})) {
    if (typeof n0 !== 'number') continue;
    const unit = r === 'cards' ? 3 : r === 'resourcesHere' ? 1.5 : (STOCK[r] ?? 1);
    plus(-n0 * unit, '');
  }
  for (const [r, c] of Object.entries(b.production ?? {})) {
    const n = val(s, p, name, c);
    if (!n) continue;
    plus(n * (PROD[r] ?? 1) * Math.max(0, w.g), `${n > 0 ? '+' : ''}${n} ${r === 'megacredits' ? 'M€' : r} production`);
  }
  for (const [r, c] of Object.entries(b.stock ?? {})) {
    const n = val(s, p, name, c);
    if (n) plus(n * (STOCK[r] ?? 1), `${n > 0 ? '+' : ''}${n} ${r === 'megacredits' ? 'M€' : r}`);
  }
  if (b.standardResource) plus(b.standardResource * 1.5, `${b.standardResource} resources`);
  if (b.tr !== undefined) {
    const n = val(s, p, name, b.tr);
    if (n) plus(n * w.tr, `+${n} TR`);
  }
  for (const [k, n] of Object.entries(b.global ?? {})) {
    const lim = l[k as 'temperature' | 'oxygen' | 'venus'];
    const cur = s[k as 'temperature' | 'oxygen' | 'venus'];
    const step = k === 'oxygen' ? 1 : 2;
    const room = Math.max(0, Math.round((lim.max - cur) / step));
    const steps = Math.min(n ?? 0, room);
    if (steps) plus(steps * w.tr, `${k} +${steps}`);
  }
  if (b.ocean) {
    const n = Math.min(b.ocean.count ?? 1, Math.max(0, l.oceans.max - s.oceans));
    if (n) plus(n * (w.tr + 2), `${n} ocean${n > 1 ? 's' : ''}`);
  }
  if (b.greenery) plus(w.vp + (s.oxygen < l.oxygen.max ? w.tr : 0) + w.vp * 0.5, 'greenery');
  if (b.city) plus(w.vp * Math.min(3, 1 + w.g * 0.3) + 2, 'city');
  if (b.tile) plus(3, 'special tile');
  if (b.addResources !== undefined) {
    const n = val(s, p, name, b.addResources);
    const c = maybeCard(name);
    const per = typeof c?.vp === 'object' ? ((c.vp as { per?: number }).per ?? 1) : 0;
    if (n) plus(n * (per ? w.vp / per : 1.5), `${n} ${c?.resource?.toLowerCase() ?? 'resource'}${n > 1 ? 's' : ''} here`);
  }
  for (const a of [b.addResourcesToAnyCard ?? []].flat()) {
    const n = val(s, p, name, a.count);
    if (n) plus(n * 1.5, `${n} ${a.type?.toLowerCase() ?? 'resource'}${n > 1 ? 's' : ''} to a card`);
  }
  if (b.removeAnyPlants) plus(1.5, `remove ${b.removeAnyPlants} plants`);
  if (b.decreaseAnyProduction) plus(2, `cut ${b.decreaseAnyProduction.type} production`);
  if (b.drawCard !== undefined) {
    const d = b.drawCard;
    const n = typeof d === 'number' ? d : (d.keep ?? val(s, p, name, d.count));
    if (n) plus(n * 3.5, `draw ${n}`);
  }
  if (b.colonies?.buildColony) plus(6 + w.g * 1.5, 'colony');
  if (b.colonies?.addTradeFleet) plus(w.g * 3, 'trade fleet');
  if (b.turmoil?.sendDelegates) plus(b.turmoil.sendDelegates.count * 2.5, `${b.turmoil.sendDelegates.count} delegate${b.turmoil.sendDelegates.count > 1 ? 's' : ''}`);
  return { value, parts };
}

/** Victory points a card is likely to be worth by the end. */
function cardVpEstimate(s: GameState, p: Who, c: CardData, w: Worth) {
  if (c.vp === undefined) return 0;
  if (typeof c.vp === 'number') return c.vp;
  const v = c.vp as { resourcesHere?: unknown; per?: number };
  if (typeof v === 'object' && v.resourcesHere !== undefined) {
    // An action that adds one resource a generation is the usual pattern.
    const adds = c.action?.addResources !== undefined || !!HANDLERS[c.name]?.action ? w.g : w.g * 0.5;
    return Math.floor(adds / (v.per ?? 1));
  }
  try {
    return cardVp(s, p, c.name);
  } catch {
    return 0;
  }
}

export interface Move {
  title: string;
  why: string;
  value: number;
  /** The action to record if the move is made. */
  act?: ActionKind;
  /** The app knows only part of what the move does (custom rules). */
  rough?: boolean;
}

function canAfford(s: GameState, p: Who, cost: number, c?: CardData) {
  const x = pl(s, p);
  let budget = x.res.megacredits;
  const t = c?.tags ?? [];
  if (t.includes('building')) budget += x.res.steel * steelValue(s, p);
  if (t.includes('space')) budget += x.res.titanium * titaniumValue(s, p);
  if (has(s, p, 'Helion')) budget += x.res.heat;
  return budget >= cost;
}

function lean(top: WinCon[], c: CardData) {
  const a = affinity(c);
  return (a[top[0]?.id] ?? 0) * 2.5 + (a[top[1]?.id] ?? 0) * 1;
}

/** Moves the player can make now, best first. */
export function suggest(s: GameState, p: Who) {
  const x = pl(s, p);
  const w = worthOf(s);
  const top = winCons(s, p);
  const moves: Move[] = [];
  const l = limits(s);

  // Cards in hand (known for the player using this phone only).
  for (const name of new Set(x.hand)) {
    const c = maybeCard(name);
    if (!c) continue;
    const missing = unmet(s, p, c);
    const cost = costOf(s, p, c);
    if (missing.length || !canAfford(s, p, cost, c)) continue;
    const e = c.behavior ? behaviorWorth(s, p, c.behavior, name, w) : { value: 0, parts: [] };
    const vp = cardVpEstimate(s, p, c, w);
    let value = e.value + vp * w.vp - cost + lean(top, c);
    // Blue cards with an action: a few uses before the game ends.
    if (c.action) value += Math.max(0, behaviorWorth(s, p, c.action, name, w).value) * Math.min(w.g, 4) * 0.5;
    const rough = c.impl !== 'data';
    if (rough && !c.behavior) value += 4;
    const parts = [...e.parts, vp ? `≈${vp} VP` : '', c.action ? 'has an action' : ''].filter(Boolean);
    moves.push({ title: `Play ${displayName(name)}`, why: `${cost} M€: ${parts.join(', ') || 'effect the app can’t value'}`, value, act: { t: 'play', card: name }, rough });
  }

  // Unused card actions.
  for (const name of active(s, p)) {
    if (x.used.includes(name)) continue;
    const c = maybeCard(name);
    if (!c?.action && !HANDLERS[baseName(name)]?.action) continue;
    const e = c?.action ? behaviorWorth(s, p, c.action, name, w) : { value: 3, parts: ['custom action'] };
    if (e.value <= 0 && c?.action) continue;
    moves.push({ title: `Use ${displayName(name)}`, why: e.parts.join(', ') || 'card action', value: e.value + 1, act: { t: 'cardAction', card: name }, rough: !c?.action });
  }

  // Conversions.
  if (x.res.plants >= x.mods.greeneryCost) {
    moves.push({ title: 'Plants → greenery', why: `${x.mods.greeneryCost} plants: 1 VP${s.oxygen < l.oxygen.max ? ', +1 TR (oxygen)' : ''}`, value: w.vp * 1.5 + (s.oxygen < l.oxygen.max ? w.tr : 0), act: { t: 'convert', what: 'plants' } });
  }
  if (x.res.heat >= 8 && s.temperature < l.temperature.max) {
    moves.push({ title: 'Heat → temperature', why: '8 heat: +1 TR', value: w.tr, act: { t: 'convert', what: 'heat' } });
  }

  // Milestones and awards.
  if (!isSolo(s)) {
    if (s.milestones.length < MAX_MILESTONES && x.res.megacredits >= MILESTONE_COST) {
      for (const m of milestonesInPlay(s)) {
        if (s.milestones.some((c) => c.name === m) || !milestoneMet(s, p, m)) continue;
        moves.push({ title: `Claim ${m}`, why: `${MILESTONE_COST} M€ for 5 VP, before anyone else does`, value: 5 * w.vp - MILESTONE_COST + 6, act: { t: 'milestone', name: m } });
      }
    }
    const cost = awardCost(s, p);
    if (s.awards.length < MAX_AWARDS && x.res.megacredits >= cost) {
      for (const a of awardsInPlay(s)) {
        if (s.awards.some((c) => c.name === a)) continue;
        const mine = awardScore(s, p, a);
        const best = Math.max(...s.players.map((_, i) => (i === p ? -Infinity : awardScore(s, i, a))));
        const lead = mine - best;
        const chance = lead >= 3 ? 0.85 : lead > 0 ? 0.65 : lead === 0 ? 0.4 : 0.1;
        // Funding late is safer: less time for others to catch up.
        const value = chance * 5 * w.vp * (w.g <= 1 ? 1 : 0.8) - cost;
        if (value > 0) moves.push({ title: `Fund ${a}`, why: `${cost} M€; you ${mine}, best rival ${best}`, value, act: { t: 'award', name: a } });
      }
    }
  }

  // Standard projects.
  const sp = (name: string, value: number, why: string, ok = true) => {
    const cost = spCost(s, p, name);
    if (!ok || x.res.megacredits < cost) return;
    const v = value - cost;
    if (v > -3) moves.push({ title: name.replace(':SP', ''), why: `${cost} M€: ${why}`, value: v, act: { t: 'sp', name } });
  };
  sp('Asteroid:SP', w.tr, '+1 TR (temperature)', s.temperature < l.temperature.max);
  sp('Aquifer', w.tr + 2, '+1 TR (ocean)', s.oceans < l.oceans.max);
  sp('Greenery', w.vp * 1.5 + (s.oxygen < l.oxygen.max ? w.tr : 0), 'greenery, 1 VP');
  sp('City', w.vp * Math.min(3, 1 + w.g * 0.3) + w.g + 2, 'city, +1 M€ production');
  sp('Power Plant:SP', PROD.energy * w.g, '+1 energy production');
  if (s.config.modules.venus) sp('Air Scrapping', w.tr, '+1 TR (Venus)', s.venus < l.venus.max);
  if (s.config.modules.colonies) sp('Build Colony', 6 + w.g * 1.5, 'colony', s.colonies.some((c) => c.colonies.length < 3 && !c.colonies.includes(p)));

  // Trade.
  if (s.colonies.length && x.fleets - x.fleetsUsed > 0) {
    const tc = tradeCost(s, p);
    const canPay = x.res.megacredits >= tc.megacredits || x.res.energy >= tc.energy || x.res.titanium >= tc.titanium;
    if (canPay) {
      let best: Move | undefined;
      for (const c of s.colonies) {
        if (!colonyActive(s, c) || c.traded.length) continue;
        const d = colonyData(c.name);
        const q = Array.isArray(d.trade.quantity) ? d.trade.quantity[Math.min(c.track, d.trade.quantity.length - 1)] : d.trade.quantity;
        const r = Array.isArray(d.trade.resource) ? d.trade.resource[0] : d.trade.resource;
        const unit = d.trade.type === 'gain_production' ? (PROD[r ?? 'megacredits'] ?? 1) * w.g : d.trade.type === 'draw_cards' ? 3.5 : d.trade.type === 'place_ocean_tile' ? w.tr : (STOCK[r ?? ''] ?? 1.5);
        const payWith = x.res.energy >= tc.energy ? tc.energy * 1 : x.res.titanium >= tc.titanium ? tc.titanium * 3 : tc.megacredits;
        const value = q * unit - payWith;
        if (!best || value > best.value) best = { title: `Trade with ${c.name}`, why: `track ${c.track}: ${d.trade.description.replace('n', String(q))}`, value, act: { t: 'trade', colony: c.name } };
      }
      if (best && best.value > 0) moves.push(best);
    }
  }

  moves.sort((a, b) => b.value - a.value);
  if (!moves.some((m) => m.value > 0)) moves.push({ title: 'Pass', why: 'nothing worth its cost right now', value: 0, act: { t: 'pass' } });
  return { winCons: top, gensLeft: w.g, vpWorth: w.vp, moves: moves.slice(0, 10), handKnown: x.hand.length > 0 };
}
