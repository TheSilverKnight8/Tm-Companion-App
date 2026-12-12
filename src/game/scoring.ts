import { mapOf, maybeCard, rowsOf } from './data';
import { adjacent, cardVp, citiesCount, coloniesCount, distinctTags, greeneriesCount, has, isSolo, onMars, pl, resourceCards, tags, tilesOf } from './rules';
import { delegatesInPlay } from './turmoil';
import { RES, type GameState, type Tile, type Who } from './types';

// Milestones, awards and victory points.

export const AWARD_COSTS = [8, 14, 20];

export function awardCost(s: GameState, p: Who) {
  if (has(s, p, 'Nirgal Enterprises')) return 0;
  return AWARD_COSTS[Math.min(s.awards.length, AWARD_COSTS.length - 1)];
}

const isSpecial = (t: Tile) => t.kind === 'special' || (t.kind === 'city' && t.name === 'Capital');
const projectCards = (s: GameState, p: Who) => pl(s, p).tableau.filter((n) => {
  const type = maybeCard(n)?.type;
  return type === 'automated' || type === 'active';
});
const ownTiles = (s: GameState, p: Who) => tilesOf(s, p).filter(([, t]) => t.kind !== 'ocean');
const nextToOcean = (s: GameState, id: string) => adjacent(s, id).some((a) => s.board[a]?.kind === 'ocean');
const cardResources = (s: GameState, p: Who, types?: string[]) =>
  resourceCards(s, undefined, { owner: p }).filter((c) => !types || types.includes(maybeCard(c.name)?.resource ?? '')).reduce((n, c) => n + (pl(s, p).cardRes[c.name] ?? 0), 0);

function rowOf(s: GameState, id: string) {
  return mapOf(s.config.map).byId.get(id)?.y ?? -1;
}

function edgeSpace(s: GameState, id: string) {
  const { map, byId } = mapOf(s.config.map);
  const sp = byId.get(id);
  if (!sp || sp.type === 'colony') return false;
  const rows = rowsOf(map);
  if (sp.y === 0 || sp.y === rows - 1) return true;
  const row = map.spaces.filter((x) => x.y === sp.y && x.type !== 'colony').map((x) => x.x);
  return sp.x === Math.min(...row) || sp.x === Math.max(...row);
}

function largestGroup(s: GameState, p: Who) {
  const mine = new Set(ownTiles(s, p).map(([id]) => id).filter(onMars));
  let best = 0;
  const seen = new Set<string>();
  for (const id of mine) {
    if (seen.has(id)) continue;
    let size = 0;
    const stack = [id];
    seen.add(id);
    while (stack.length) {
      const cur = stack.pop()!;
      size++;
      for (const a of adjacent(s, cur)) if (mine.has(a) && !seen.has(a)) {
        seen.add(a);
        stack.push(a);
      }
    }
    best = Math.max(best, size);
  }
  return best;
}

/** Progress towards a milestone: [have, need]. */
export function milestoneProgress(s: GameState, p: Who, name: string): [number, number] {
  const x = pl(s, p);
  const t = (tag: string) => tags(s, p, tag);
  switch (name) {
    case 'Terraformer': return [x.tr, s.turmoil ? 26 : 35];
    case 'Mayor': return [citiesCount(s, p), 3];
    case 'Gardener': return [greeneriesCount(s, p), 3];
    case 'Builder': return [t('building'), 8];
    case 'Planner': return [x.handCount, 16];
    case 'Diversifier': return [distinctTags(s, p), 8];
    case 'Tactician': return [x.tableau.filter((n) => (maybeCard(n)?.requirements?.length ?? 0) > 0).length, 5];
    case 'Polar Explorer': return [ownTiles(s, p).filter(([id]) => rowOf(s, id) >= rowsOf(mapOf(s.config.map).map) - 2).length, 3];
    case 'Energizer': return [x.prod.energy, 6];
    case 'Rim Settler': return [t('jovian'), 3];
    case 'Generalist': return [RES.filter((r) => x.prod[r] >= 1).length, 6];
    case 'Specialist': return [Math.max(...RES.map((r) => x.prod[r])), 10];
    case 'Ecologist': return [tags(s, p, 'plant', true) + tags(s, p, 'microbe', true) + tags(s, p, 'animal', true) + tags(s, p, 'wild', true), 4];
    case 'Tycoon': return [projectCards(s, p).length, 15];
    case 'Legend': return [x.events.length, 5];
    case 'Land Specialist': return [ownTiles(s, p).filter(([, tl]) => isSpecial(tl)).length, 3];
    case 'Pioneer': return [coloniesCount(s, p), 4];
    case 'Tradesman': return [new Set(resourceCards(s, undefined, { owner: p, withResources: true }).map((c) => maybeCard(c.name)?.resource)).size, 3];
    case 'Smith': return [x.prod.steel + x.prod.titanium, 6];
    case 'Researcher': return [t('science'), 4];
    case 'Planetologist': return [Math.min(2, t('earth')) + Math.min(2, t('venus')) + Math.min(2, t('jovian')), 6];
    case 'Architect': return [t('city'), 3];
    case 'Coastguard': return [ownTiles(s, p).filter(([id]) => nextToOcean(s, id)).length, 3];
    case 'C. Forester': return [x.prod.plants, 3];
    case 'Fundraiser': return [x.prod.megacredits, 12];
    case 'Terran': return [t('earth'), 5];
    case 'Landshaper': {
      const own = ownTiles(s, p).map(([, tl]) => tl);
      return [(own.some((tl) => tl.kind === 'city') ? 1 : 0) + (own.some((tl) => tl.kind === 'greenery') ? 1 : 0) + (own.some(isSpecial) ? 1 : 0), 3];
    }
    case 'Merchant3':
    case 'Merchant': return [Math.min(x.res.megacredits - 8, ...RES.filter((r) => r !== 'megacredits').map((r) => x.res[r])), 3];
    case 'Sponsor': return [x.tableau.filter((n) => (maybeCard(n)?.cost ?? 0) >= 20).length, 3];
    case 'Lobbyist': return [s.turmoil ? delegatesInPlay(s.turmoil, p) : 0, 7];
    case 'Agronomist': return [t('plant'), 4];
    case 'V. Spacefarer': return [t('space'), 4];
    case 'Geologist': {
      const { byId } = mapOf(s.config.map);
      return [ownTiles(s, p).filter(([id]) => byId.get(id)?.volcanic || adjacent(s, id).some((a) => byId.get(a)?.volcanic)).length, 3];
    }
    case 'Engineer': return [x.prod.energy + x.prod.heat, 10];
    case 'Farmer': return [cardResources(s, p, ['Animal', 'Microbe']), 5];
    case 'Hoverlord': return [cardResources(s, p, ['Floater']), 7];
  }
  return [0, 1];
}

export function milestoneMet(s: GameState, p: Who, name: string) {
  const [have, need] = milestoneProgress(s, p, name);
  return have >= need;
}

/** A player's score for an award. */
export function awardScore(s: GameState, p: Who, name: string): number {
  const x = pl(s, p);
  const t = (tag: string) => tags(s, p, tag, true);
  const mid = (rowsOf(mapOf(s.config.map).map) - 1) / 2;
  switch (name) {
    case 'Landlord': return ownTiles(s, p).length;
    case 'Scientist': return t('science');
    case 'Banker': return x.prod.megacredits;
    case 'Thermalist': return x.res.heat;
    case 'Miner': return x.res.steel + x.res.titanium;
    case 'Cultivator': return greeneriesCount(s, p);
    case 'Magnate': return x.tableau.filter((n) => maybeCard(n)?.type === 'automated').length;
    case 'Space Baron': return t('space');
    case 'Excentric': return cardResources(s, p);
    case 'Contractor': return t('building');
    case 'Celebrity': return projectCards(s, p).filter((n) => (maybeCard(n)?.cost ?? 0) >= 20).length;
    case 'Industrialist': return x.res.steel + x.res.energy;
    case 'Desert Settler': return ownTiles(s, p).filter(([id]) => onMars(id) && rowOf(s, id) > mid).length;
    case 'Estate Dealer': return ownTiles(s, p).filter(([id]) => nextToOcean(s, id)).length;
    case 'Benefactor': return x.tr;
    case 'Suburbian': return ownTiles(s, p).filter(([id]) => edgeSpace(s, id)).length;
    case 'Investor': return t('earth');
    case 'Botanist': return x.prod.plants;
    case 'Incorporator': return projectCards(s, p).filter((n) => (maybeCard(n)?.cost ?? 99) <= 10).length;
    case 'Metropolist': return citiesCount(s, p);
    case 'Electrician': return t('power');
    case 'Founder': return ownTiles(s, p).filter(([id]) => adjacent(s, id).some((a) => s.board[a] && isSpecial(s.board[a]))).length;
    case 'Mogul': return x.prod.steel + x.prod.titanium + x.prod.plants + x.prod.energy + x.prod.heat;
    case 'A. Zoologist': return cardResources(s, p, ['Animal', 'Microbe']);
    case 'Forecaster': return x.tableau.filter((n) => (maybeCard(n)?.requirements?.length ?? 0) > 0).length;
    case 'Collector': return RES.filter((r) => x.res[r] > 0).length + new Set(resourceCards(s, undefined, { owner: p, withResources: true }).map((c) => maybeCard(c.name)?.resource)).size;
    case 'Innovator': return projectCards(s, p).length + x.events.length;
    case 'Constructor': return coloniesCount(s, p) + citiesCount(s, p);
    case 'Manufacturer': return x.prod.steel + x.prod.heat;
    case 'Physicist': return t('science') + t('space');
    case 'Traveller': return t('jovian') + t('earth');
    case 'Landscaper': return largestGroup(s, p);
    case 'Highlander': return ownTiles(s, p).filter(([id]) => onMars(id) && !nextToOcean(s, id)).length;
    case 'Promoter': return x.events.length;
    case 'Blacksmith': return x.prod.steel + x.prod.titanium;
    case 'Venuphile': return t('venus');
  }
  return 0;
}

/** VP each player gets from a funded award: 5 to first, 2 to second (no second place with two players). */
export function awardVp(s: GameState, name: string): number[] {
  const n = s.players.length;
  const out = Array<number>(n).fill(0);
  if (n < 2) return out;
  const score = s.players.map((_, i) => awardScore(s, i, name));
  const order = score.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]);
  const top = order[0][0];
  const firsts = order.filter(([v]) => v === top);
  firsts.forEach(([, i]) => (out[i] = 5));
  if (firsts.length === 1 && n > 2) {
    const sec = order[1][0];
    order.filter(([v], k) => k > 0 && v === sec).forEach(([, i]) => (out[i] = 2));
  }
  return out;
}

export interface VpBreakdown {
  tr: number;
  milestones: number;
  awards: number;
  greeneries: number;
  cities: number;
  cards: number;
  total: number;
}

export function victoryPoints(s: GameState, p: Who): VpBreakdown {
  const x = pl(s, p);
  const milestones = isSolo(s) ? 0 : s.milestones.filter((m) => m.player === p).length * 5;
  const awards = isSolo(s) ? 0 : s.awards.reduce((n, a) => n + awardVp(s, a.name)[p], 0);
  const greeneries = greeneriesCount(s, p);
  let cities = 0;
  for (const [id, t] of tilesOf(s, p)) if (t.kind === 'city' && onMars(id)) cities += adjacent(s, id).filter((a) => s.board[a]?.kind === 'greenery').length;
  let cards = 0;
  for (const name of [...x.tableau, ...x.events]) cards += cardVp(s, p, name);
  // Vermin (promo): with 10 or more animals on it, every player loses 1 VP per city they have.
  if (s.players.some((o) => o.tableau.includes('Vermin') && (o.cardRes['Vermin'] ?? 0) >= 10)) cards -= citiesCount(s, p);
  const tr = x.tr;
  return { tr, milestones, awards, greeneries, cities, cards, total: tr + milestones + awards + greeneries + cities + cards };
}

/** Milestones in this game: the map's five, plus Hoverlord with Venus Next. */
export function milestonesInPlay(s: GameState): string[] {
  const list = [...mapOf(s.config.map).map.milestones];
  if (s.config.modules.venus) list.push('Hoverlord');
  return list;
}

/** Awards in this game: the map's five, plus Venuphile with Venus Next. */
export function awardsInPlay(s: GameState): string[] {
  const list = [...mapOf(s.config.map).map.awards];
  if (s.config.modules.venus) list.push('Venuphile');
  return list;
}
