import type { Ctx } from './ctx';
import { COLONIES, maybeCard, type Benefit, type ColonyData } from './data';
import {
  addToAnyCard, askOption, discard, draw, eachHandler, gain, has, nameOf, pl, placeOcean, prod, RES_NAMES, setBuildColony, spend,
} from './rules';
import type { ColonyState, GameState, Res, Who } from './types';

// Colonies: building colonies, trading, the colony tracks (rule numbers from the card
// repository: trade costs 9 M€, 3 energy or 3 titanium; tracks go to 6; 3 colonies a tile).

export const MAX_TRACK = 6;
export const MAX_COLONIES = 3;

export const colonyData = (name: string): ColonyData => COLONIES.find((c) => c.name === name)!;

/** Tiles whose resource is microbes, animals or floaters wait until a card that holds them is in play. */
export function colonyActive(s: GameState, c: ColonyState) {
  const need = colonyData(c.name).cardResource;
  if (!need) return true;
  return s.players.some((x) => x.tableau.some((n) => maybeCard(n)?.resource === need));
}

function at<T>(q: T | T[], i: number): T {
  return Array.isArray(q) ? q[Math.min(i, q.length - 1)] : q;
}

function benefit(ctx: Ctx, p: Who, colony: string, b: Benefit, index: number, kind: 'build' | 'trade' | 'colony') {
  const n = at(b.quantity, index);
  const res = (b.resource === undefined ? undefined : at(b.resource, index)) as Res | undefined;
  const d = colonyData(colony);
  switch (b.type) {
    case 'gain_production':
      if (res) prod(ctx, p, res, n);
      ctx.log(`${colony}: +${n} ${res ? RES_NAMES[res] : ''} production`, p);
      break;
    case 'gain_resources':
      if (res) gain(ctx, p, res, n);
      ctx.log(`${colony}: +${n} ${res ? RES_NAMES[res] : ''}`, p);
      break;
    case 'add_resources_to_card':
      addToAnyCard(ctx, p, d.cardResource, n);
      break;
    case 'place_ocean_tile':
      placeOcean(ctx, p);
      break;
    case 'draw_cards':
      draw(ctx, p, n);
      break;
    case 'draw_cards_and_discard_one':
      draw(ctx, p, n);
      discard(ctx, p, 1);
      break;
    default:
      ctx.log(`${colony} ${kind} bonus: ${b.description} (apply by hand)`, p);
  }
}

export function buildColony(ctx: Ctx, p: Who, o: { allowDuplicates?: boolean; title?: string } = {}) {
  const s = ctx.s;
  const options = s.colonies.filter((c) => colonyActive(s, c) && c.colonies.length < MAX_COLONIES && (o.allowDuplicates || !c.colonies.includes(p)));
  if (options.length === 0) {
    ctx.warn('No colony tile has room.');
    return;
  }
  const name = options.length === 1 ? options[0].name : ctx.ask<string>({ kind: 'colony', title: o.title ?? `${nameOf(s, p)}: build a colony where?`, colonies: options.map((c) => c.name) });
  const c = s.colonies.find((x) => x.name === name)!;
  ctx.log(`builds a colony on ${name}`, p);
  benefit(ctx, p, name, colonyData(name).build, c.colonies.length, 'build');
  c.colonies.push(p);
  c.track = Math.max(c.track, c.colonies.length);
  eachHandler(ctx, 'onColony', (owner, _n, h) => h.onColony!(ctx, owner, p, name));
}
setBuildColony(buildColony);

export function tradeCost(s: GameState, p: Who) {
  const d = pl(s, p).mods.tradeDiscount;
  return { megacredits: Math.max(0, 9 - d), energy: Math.max(0, 3 - d), titanium: Math.max(0, 3 - d) };
}

/** Trade with a colony. `free`: the fleet is paid for already (Titan Floating Launch-pad). */
export function trade(ctx: Ctx, p: Who, name: string, o: { free?: boolean } = {}) {
  const s = ctx.s;
  const c = s.colonies.find((x) => x.name === name);
  if (!c) return;
  const x = pl(s, p);
  if (x.fleetsUsed >= x.fleets) ctx.warn(`${x.name} has no free trade fleet in the app.`);
  if (c.traded.length > 0) ctx.warn(`${name} already has a trade fleet this generation.`);
  if (!o.free) {
    const cost = tradeCost(s, p);
    const i = askOption(ctx, `${x.name}: pay for the trade with`, [`${cost.megacredits} M€`, `${cost.energy} energy`, `${cost.titanium} titanium`]);
    const r: Res = (['megacredits', 'energy', 'titanium'] as const)[i];
    spend(ctx, p, r, cost[r as 'megacredits' | 'energy' | 'titanium']);
  }
  // Moving the marker up first (Trade Envoys, Trading Colony, L1 Trade Terminal).
  const d = colonyData(name);
  const room = Math.min(x.mods.tradeOffset, MAX_TRACK - c.track);
  if (room > 0 && d.increaseTrack !== 'no') {
    let steps = room;
    if (d.increaseTrack === 'ask') steps = askOption(ctx, `Move the ${name} marker up first?`, Array.from({ length: room + 1 }, (_, k) => (k === 0 ? 'No' : `${k} step${k > 1 ? 's' : ''}`)));
    c.track += steps;
  }
  ctx.log(`trades with ${name} (track ${c.track})`, p);
  benefit(ctx, p, name, d.trade, c.track, 'trade');
  for (const owner of c.colonies) benefit(ctx, owner, name, d.colony, 0, 'colony');
  c.track = c.colonies.length;
  c.traded.push(p);
  x.fleetsUsed += 1;
  if (has(s, p, 'Venus Trade Hub')) gain(ctx, p, 'megacredits', 3);
}

export function endGenerationColonies(s: GameState) {
  for (const c of s.colonies) {
    if (colonyActive(s, c)) c.track = Math.min(MAX_TRACK, c.track + 1);
    c.traded = [];
  }
  for (const x of s.players) x.fleetsUsed = 0;
}

