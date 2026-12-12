import type { CardData } from '../../cards/types';
import type { Ctx } from '../ctx';
import { maybeCard } from '../data';
import { addRes, askCard, askOption, askPlayer, gain, lose, nameOf, opponents, pl, prod, resourceCards, RES_NAMES, type CardRef } from '../rules';
import type { Res, Who } from '../types';
import type { Handler } from './registry';

export const tagsOn = (c: CardData, list: string[]) => (c.tags ?? []).filter((t) => list.includes(t)).length;

/** "When you play a <tag> tag": fn gets the number of matching tags on the card. */
export function whenYouPlayTag(list: string[], fn: (ctx: Ctx, owner: Who, n: number, c: CardData) => void): Handler['onCardPlayed'] {
  return (ctx, owner, actor, c) => {
    if (owner !== actor) return;
    const n = tagsOn(c, list);
    if (n > 0) fn(ctx, owner, n, c);
  };
}

/** Pick one of the player's cards that holds one of these resource kinds. */
export function ownResourceCard(ctx: Ctx, p: Who, types: string[], o: { except?: string; tag?: string; withResources?: boolean; title?: string } = {}): CardRef | undefined {
  const cards = types.flatMap((t) => resourceCards(ctx.s, t, { owner: p, except: o.except, tag: o.tag, withResources: o.withResources }));
  if (cards.length === 0) return undefined;
  return askCard(ctx, o.title ?? `${nameOf(ctx.s, p)}: which card?`, cards);
}

/** Add n resources to another of the player's cards of a kind; says so when there is none. */
export function addToOwn(ctx: Ctx, p: Who, type: string, n: number, o: { except?: string; tag?: string } = {}) {
  const c = ownResourceCard(ctx, p, [type], { ...o, title: `${nameOf(ctx.s, p)}: add ${n} ${type.toLowerCase()}${n > 1 ? 's' : ''} to which card?` });
  if (c) addRes(ctx, c.owner, c.name, n);
  else ctx.log(`no card to take ${type.toLowerCase()}s`, p);
}

/** Take up to n of a resource from a player (other than p), giving it to p when `steal`. */
export function takeFrom(ctx: Ctx, p: Who, target: Who, res: Res, n: number, steal: boolean) {
  const got = lose(ctx, target, res, n, p);
  if (steal) gain(ctx, p, res, got);
  ctx.log(`${steal ? 'takes' : 'removes'} ${got} ${RES_NAMES[res]} from ${nameOf(ctx.s, target)}`, p);
}

export function pickOpponent(ctx: Ctx, p: Who, title: string, filter: (i: Who) => boolean = () => true) {
  return askPlayer(ctx, title, opponents(ctx.s, p).filter(filter), true);
}

/** Decrease any player's production n steps (the player chooses; themselves only if nobody else can). */
export function decreaseAny(ctx: Ctx, p: Who, res: Res, n: number) {
  const s = ctx.s;
  if (s.players.length === 1) {
    ctx.log(`Solo: the neutral player loses ${n} ${RES_NAMES[res]} production`);
    return;
  }
  const who = askPlayer(ctx, `${nameOf(s, p)}: whose ${RES_NAMES[res]} production goes down ${n}?`, s.players.map((_, i) => i).filter((i) => pl(s, i).prod[res] >= n || i === p));
  if (who !== undefined) prod(ctx, who, res, -n, p);
}

/** Choose and copy the production effects of building cards (Robotic Workforce, Cyberia Systems). */
export function copyProduction(ctx: Ctx, p: Who, times: number, except: string) {
  const options = pl(ctx.s, p).tableau.filter((n) => {
    const c = maybeCard(n);
    return n !== except && (c?.tags ?? []).includes('building') && c?.behavior?.production;
  });
  const chosen: string[] = [];
  for (let k = 0; k < times; k++) {
    const left = options.filter((n) => !chosen.includes(n));
    if (left.length === 0) {
      ctx.log('no building card with a production box the app can copy; use Adjust', p);
      return;
    }
    const i = askOption(ctx, `${nameOf(ctx.s, p)}: copy the production of which card?`, left);
    chosen.push(left[i]);
    const b = maybeCard(left[i])!.behavior!.production!;
    for (const [r, v] of Object.entries(b)) if (typeof v === 'number') prod(ctx, p, r as Res, v, p);
    ctx.log(`copies the production of ${left[i]}`, p);
  }
}

/** Name a card (a prelude or corporation drawn by an effect, a card from hand...). */
export function nameOne(ctx: Ctx, title: string, pool: 'hand' | 'all' | 'corporation' | 'prelude', filter?: { tag?: string; type?: string }) {
  const names = ctx.ask<string[]>({ kind: 'cardNames', title, count: 1, exact: true, pool, filter });
  return names[0];
}

export const STANDARD: Res[] = ['megacredits', 'steel', 'titanium', 'plants', 'energy', 'heat'];
