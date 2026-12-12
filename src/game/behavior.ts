import type { AddToAny, Behavior, Countable } from '../cards/types';
import type { Ctx } from './ctx';
import { maybeCard } from './data';
import {
  addRes, addToAnyCard, askCard, askOption, askPlayer, citiesCount, coloniesCount, discard, draw, drawKeep, gain, gainStandardResource,
  greeneriesCount, has, isSolo, lose, lowerTR, nameOf, opponents, pay, pl, placeOcean, placeTile, prod, raise, raiseTR, removeRes,
  RES_NAMES, resourceCards, sendDelegateHook, spend, spendHeat, tags, buildColonyHook, type CardRef,
} from './rules';
import type { GameState, Res, Who } from './types';

// Runs a card's effect data (the repository's "behavior" format): production, resources,
// TR, global parameters, tiles, card resources, cards, colonies and delegates.

export function count(s: GameState, p: Who, cardName: string, c: Countable | undefined, extraTags: string[] = []): number {
  if (c === undefined) return 0;
  if (typeof c === 'number') return c;
  let sum = 0;
  if (c.cities) sum += citiesCount(s, c.all === false ? p : undefined, c.cities.where ?? 'everywhere');
  if (c.oceans) sum += s.oceans;
  if (c.floaters) sum += resourceCards(s, 'Floater', { owner: p }).reduce((t, x) => t + (pl(s, p).cardRes[x.name] ?? 0), 0);
  if (c.greeneries) sum += greeneriesCount(s, c.all === false ? p : undefined);
  if (c.tag !== undefined) {
    const list = Array.isArray(c.tag) ? c.tag : [c.tag];
    for (const t of list) {
      if (c.others !== true) sum += tags(s, p, t) + extraTags.filter((x) => x === t).length;
      if (c.all === true || c.others === true) for (const o of opponents(s, p)) sum += tags(s, o, t, true);
    }
  }
  if (c.resourcesHere !== undefined) sum += pl(s, p).cardRes[cardName] ?? 0;
  if (c.colonies) sum += coloniesCount(s, c.all ? undefined : p);
  if (c.eventsPlayed) sum += c.all ? s.players.reduce((t, x) => t + x.events.length, 0) : pl(s, p).events.length;
  if (c.each !== undefined) sum *= c.each;
  if (c.per !== undefined) sum = Math.floor(sum / c.per);
  return sum;
}

/** Cards whose resources other players may not remove. */
function protectedFrom(s: GameState, owner: Who, name: string, by: Who) {
  if (owner === by) return false;
  if (name === 'Pets') return true;
  const type = maybeCard(name)?.resource;
  if (has(s, owner, 'Protected Habitats') && (type === 'Animal' || type === 'Microbe')) return true;
  return false;
}

export function plantsProtected(s: GameState, owner: Who, by: Who) {
  return owner !== by && (has(s, owner, 'Protected Habitats') || has(s, owner, 'Asteroid Deflection System'));
}

export interface RunOptions {
  /** Tags of an event being played (events are not in play, but count themselves). */
  extraTags?: string[];
  /** Effects that change the player's rules apply once, when played, not on every action. */
  isAction?: boolean;
}

export function runBehavior(ctx: Ctx, p: Who, b: Behavior, cardName: string, o: RunOptions = {}) {
  const s = ctx.s;
  const n = (c: Countable | undefined) => count(s, p, cardName, c, o.extraTags);

  if (b.or) {
    const i = askOption(ctx, b.or.title ?? `${nameOf(s, p)}: choose one`, b.or.behaviors.map((x, k) => x.title ?? `Option ${k + 1}`));
    runBehavior(ctx, p, b.or.behaviors[i], cardName, o);
  }

  if (b.spend) {
    const sp = b.spend;
    if (sp.megacredits) pay(ctx, p, sp.megacredits, { steel: sp.canUseSteel, titanium: sp.canUseTitanium, title: `${nameOf(s, p)}: pay ${sp.megacredits} M€` });
    for (const r of ['steel', 'titanium', 'plants', 'energy'] as Res[]) if (sp[r as keyof typeof sp]) spend(ctx, p, r, sp[r as keyof typeof sp] as number);
    if (sp.heat) spendHeat(ctx, p, sp.heat);
    if (sp.resourcesHere) {
      if ((pl(s, p).cardRes[cardName] ?? 0) < sp.resourcesHere) ctx.warn(`${maybeCard(cardName)?.name ?? cardName} has fewer resources than needed in the app.`);
      removeRes(ctx, p, cardName, sp.resourcesHere);
    }
    if (sp.resourceFromAnyCard) {
      const c = askCard(ctx, `Remove a ${sp.resourceFromAnyCard.type.toLowerCase()} from which card?`, resourceCards(s, sp.resourceFromAnyCard.type, { owner: p, withResources: true }));
      if (c) removeRes(ctx, c.owner, c.name, 1);
    }
    if (sp.cards) discard(ctx, p, sp.cards);
  }

  if (b.production) for (const [r, c] of Object.entries(b.production)) prod(ctx, p, r as Res, n(c), p);
  if (b.stock) for (const [r, c] of Object.entries(b.stock)) gain(ctx, p, r as Res, n(c));
  if (b.standardResource) gainStandardResource(ctx, p, b.standardResource);

  if (!o.isAction) {
    if (b.titaniumValue) pl(s, p).mods.titanium += b.titaniumValue;
    if (b.steelValue) pl(s, p).mods.steel += b.steelValue;
    if (b.greeneryDiscount) pl(s, p).mods.greeneryCost -= b.greeneryDiscount;
  }

  if (b.drawCard !== undefined) {
    const d = typeof b.drawCard === 'number' ? { count: b.drawCard } : b.drawCard;
    const k = n(d.count);
    if (d.pay) drawKeep(ctx, p, k, 0, { buy: true, tag: d.tag });
    else if (d.keep !== undefined) drawKeep(ctx, p, k, d.keep, { tag: d.tag });
    else draw(ctx, p, k, { tag: d.tag });
  }

  if (b.global) for (const [param, steps] of Object.entries(b.global)) raise(ctx, p, param as 'temperature' | 'oxygen' | 'venus', steps ?? 0);

  if (b.tr !== undefined) {
    const t = n(b.tr);
    if (t > 0) raiseTR(ctx, p, t);
    else if (t < 0) lowerTR(ctx, p, -t);
  }

  if (b.addResources !== undefined) addRes(ctx, p, cardName, n(b.addResources));

  if (b.addResourcesToAnyCard) {
    const list: AddToAny[] = Array.isArray(b.addResourcesToAnyCard) ? b.addResourcesToAnyCard : [b.addResourcesToAnyCard];
    for (const a of list) {
      const k = n(a.count);
      if (a.min) {
        const cards = resourceCards(s, a.type, { owner: p, withResources: true });
        const c = askCard(ctx, `Add ${k} resource${k > 1 ? 's' : ''} to which card?`, cards);
        if (c) addRes(ctx, c.owner, c.name, k);
      } else addToAnyCard(ctx, p, a.type, k, { tag: a.tag });
    }
  }

  if (b.removeResourcesFromAnyCard) {
    const r = b.removeResourcesFromAnyCard;
    const cards = resourceCards(s, r.type, { withResources: true }).filter((c) => !protectedFrom(s, c.owner, c.name, p));
    const c = askCard(ctx, `${nameOf(s, p)}: remove ${r.count ?? 1} ${(r.type ?? 'resource').toLowerCase()} from which card?`, cards, true);
    if (c) removeRes(ctx, c.owner, c.name, r.count ?? 1, p);
  }

  if (b.decreaseAnyProduction) {
    const { type, count: k } = b.decreaseAnyProduction;
    const r = type as Res;
    if (isSolo(s)) ctx.log(`Solo: the neutral player loses ${k} ${RES_NAMES[r]} production`);
    else {
      const who = askPlayer(ctx, `${nameOf(s, p)}: whose ${RES_NAMES[r]} production goes down ${k}?`, s.players.map((_, i) => i).filter((i) => pl(s, i).prod[r] >= k || i === p));
      if (who !== undefined) prod(ctx, who, r, -k, p);
    }
  }

  if (b.removeAnyPlants) removeAnyPlants(ctx, p, b.removeAnyPlants);

  if (b.colonies) {
    const c = b.colonies;
    if (c.buildColony) buildColonyHook(ctx, p, { allowDuplicates: c.buildColony.allowDuplicates });
    if (!o.isAction) {
      if (c.addTradeFleet) pl(s, p).fleets += c.addTradeFleet;
      if (c.tradeDiscount) pl(s, p).mods.tradeDiscount += c.tradeDiscount;
      if (c.tradeOffset) pl(s, p).mods.tradeOffset += c.tradeOffset;
    }
  }

  if (b.turmoil) {
    if (b.turmoil.influenceBonus && !o.isAction) pl(s, p).mods.influence += b.turmoil.influenceBonus;
    if (b.turmoil.sendDelegates && s.turmoil) sendDelegateHook(ctx, p, b.turmoil.sendDelegates.count, { manyParties: b.turmoil.sendDelegates.manyParties });
  }

  if (b.city) placeTile(ctx, p, 'city', { space: b.city.space, on: b.city.on, name: b.city.space ? cardName : undefined });
  if (b.greenery) placeTile(ctx, p, 'greenery', { on: b.greenery.on });
  if (b.ocean) for (let i = 0; i < (b.ocean.count ?? 1); i++) placeOcean(ctx, p, { on: b.ocean.on });
  if (b.tile) placeTile(ctx, p, b.tile.on === 'city' ? 'city' : 'special', { on: b.tile.on, name: b.tile.type });
}

/** "Remove up to N plants from any player". The player may pick nobody. */
export function removeAnyPlants(ctx: Ctx, p: Who, k: number) {
  const s = ctx.s;
  if (isSolo(s)) {
    ctx.log(`Solo: the neutral player loses ${k} plants`);
    s.plantsRemoved = true;
    return;
  }
  const targets = opponents(s, p).filter((i) => pl(s, i).res.plants > 0 && !plantsProtected(s, i, p));
  const who = askPlayer(ctx, `${nameOf(s, p)}: remove up to ${k} plants from whom?`, targets, true);
  if (who !== undefined) {
    const lost = lose(ctx, who, 'plants', k, p);
    ctx.log(`${nameOf(s, who)} loses ${lost} plants`, p);
  }
}

export type { CardRef };
