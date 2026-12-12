import { runBehavior } from '../behavior';
import type { Ctx } from '../ctx';
import { card, mapOf, maybeCard } from '../data';
import { playCard, standardProject, STANDARD_PROJECTS } from '../engine';
import {
  addRes, adjacent, askNumber, askOption, askYes, distinctTags, draw, drawKeep, gain, gainStandardResource,
  nameOf, opponents, pay, pl, placeTile, prod, raiseTR, removeRes, spaceBonuses, spend, isCityTile, lose,
} from '../rules';
import type { Who } from '../types';
import { addToOwn, copyProduction, nameOne, ownResourceCard, pickOpponent, takeFrom, whenYouPlayTag } from './helpers';
import { HANDLERS, register } from './registry';

// Promo cards with rules beyond their data.

const emptyNextToOwn = (ctx: Ctx, p: Who) => {
  const s = ctx.s;
  const set = new Set<string>();
  for (const [id, t] of Object.entries(s.board)) {
    if (t.owner !== p) continue;
    for (const a of adjacent(s, id)) if (!s.board[a] && mapOf(s.config.map).byId.get(a)?.type !== 'colony') set.add(a);
  }
  return set.size;
};

type Hosted = Record<string, number>;
const hosted = (ctx: Ctx, p: Who): Hosted => ((pl(ctx.s, p).memo['SRR'] as Hosted | undefined) ?? (pl(ctx.s, p).memo['SRR'] = {}) as Hosted);

register({
  'Self-replicating Robots': {
    action: (ctx, p) => {
      const h = hosted(ctx, p);
      const names = Object.keys(h);
      if (names.length === 0 || askOption(ctx, 'Self-replicating Robots', ['Host a space or building card from hand (2 resources)', 'Double the resources on a hosted card']) === 0) {
        const name = nameOne(ctx, 'Which card goes on Self-replicating Robots?', p === ctx.me ? 'hand' : 'all');
        h[name] = 2;
        const x = pl(ctx.s, p);
        const i = x.hand.indexOf(name);
        if (i >= 0) x.hand.splice(i, 1);
        if (x.handCount > 0) x.handCount -= 1;
      } else {
        const i = askOption(ctx, 'Double the resources on which card?', names);
        h[names[i]] *= 2;
      }
    },
    discount: (s, p, c) => ((pl(s, p).memo['SRR'] as Hosted | undefined)?.[c.name] ?? 0),
    onCardPlayed: (ctx, o, a, c) => {
      const h = pl(ctx.s, o).memo['SRR'] as Hosted | undefined;
      if (o === a && h && h[c.name] !== undefined) delete h[c.name];
    },
  },
  'Interplanetary Trade': { play: (ctx, p) => void prod(ctx, p, 'megacredits', distinctTags(ctx.s, p)) },
  'Project Inspection': {
    play: (ctx, p) => {
      const used = pl(ctx.s, p).used.filter((n) => maybeCard(n));
      if (used.length === 0) return ctx.warn('No card action was used this generation in the app.');
      const name = used[askOption(ctx, 'Use which card action again?', used)];
      ctx.log(`uses ${name} again`, p);
      useAction(ctx, p, name);
    },
  },
  'Hi-Tech Lab': {
    action: (ctx, p) => {
      const n = askNumber(ctx, 'Spend how much energy (cards to look at)?', 1, Math.max(1, pl(ctx.s, p).res.energy), 1);
      spend(ctx, p, 'energy', n);
      drawKeep(ctx, p, n, 1);
    },
  },
  'Energy Market': {
    action: (ctx, p) => {
      if (askOption(ctx, 'Energy Market', ['Spend 2X M€ for X energy', '−1 energy production for 8 M€']) === 0) {
        const x = askNumber(ctx, 'How much energy (X)?', 1, Math.max(1, Math.floor(pl(ctx.s, p).res.megacredits / 2)), 1);
        pay(ctx, p, 2 * x);
        gain(ctx, p, 'energy', x);
      } else {
        prod(ctx, p, 'energy', -1, p);
        gain(ctx, p, 'megacredits', 8);
      }
    },
  },
  'Law Suit': {
    play: (ctx, p) => {
      const s = ctx.s;
      const who = pickOpponent(ctx, p, 'Law Suit: against whom?', () => true);
      if (who === undefined) return;
      takeFrom(ctx, p, who, 'megacredits', 3, true);
      const ev = pl(s, p).events;
      ev.splice(ev.lastIndexOf('Law Suit'), 1);
      pl(s, who).events.push('Law Suit');
    },
    vp: () => -1,
  },
  'Asteroid Rights': {
    action: (ctx, p) => {
      const have = pl(ctx.s, p).cardRes['Asteroid Rights'] ?? 0;
      const opts = ['Pay 1 M€: add 1 asteroid to a card', ...(have > 0 ? ['Spend 1 asteroid: +1 M€ production', 'Spend 1 asteroid: gain 2 titanium'] : [])];
      const i = askOption(ctx, 'Asteroid Rights', opts);
      if (i === 0) {
        pay(ctx, p, 1);
        addToOwn(ctx, p, 'Asteroid', 1);
      } else {
        removeRes(ctx, p, 'Asteroid Rights', 1);
        if (i === 1) prod(ctx, p, 'megacredits', 1);
        else gain(ctx, p, 'titanium', 2);
      }
    },
  },
  'Cutting Edge Technology': { discount: (_s, _p, c) => ((c.requirements?.length ?? 0) > 0 ? 2 : 0) },
  'Crash Site Cleanup': {
    play: (ctx, p) => {
      if (askOption(ctx, 'Crash Site Cleanup', ['Gain 1 titanium', 'Gain 2 steel']) === 0) gain(ctx, p, 'titanium', 1);
      else gain(ctx, p, 'steel', 2);
    },
  },
  'Mohole Lake': {
    action: (ctx, p) => {
      const c = ownResourceCard(ctx, p, ['Microbe', 'Animal'], { title: 'Add a microbe or animal to which card?' });
      if (c) addRes(ctx, c.owner, c.name, 1);
    },
  },
  'Topsoil Contract': { onCardResource: (ctx, o, name, type, n) => type === 'Microbe' && pl(ctx.s, o).tableau.includes(name) && gain(ctx, o, 'megacredits', n) },
  'Meat Industry': { onCardResource: (ctx, o, name, type, n) => type === 'Animal' && pl(ctx.s, o).tableau.includes(name) && gain(ctx, o, 'megacredits', 2 * n) },
  'Asteroid Deflection System': {
    action: (ctx, p) => {
      if (askYes(ctx, 'Did the revealed card have a space tag?')) addRes(ctx, p, 'Asteroid Deflection System', 1);
    },
  },
  Potatoes: { play: (ctx, p) => spend(ctx, p, 'plants', 2) },
  Advertising: { onCardPlayed: (ctx, o, a, c) => o === a && (c.cost ?? 0) >= 20 && prod(ctx, o, 'megacredits', 1) },
  'Great Dam:promo': {
    play: (ctx, p) => void placeTile(ctx, p, 'special', { name: 'Great Dam', filter: (sp) => (sp.adjacent ?? []).some((a) => ctx.s.board[a]?.kind === 'ocean') }),
  },
  'Saturn Surfing': {
    action: (ctx, p) => {
      const n = pl(ctx.s, p).cardRes['Saturn Surfing'] ?? 0;
      gain(ctx, p, 'megacredits', Math.min(5, n));
      removeRes(ctx, p, 'Saturn Surfing', 1);
    },
  },
  'Astra Mechanica': {
    play: (ctx, p) => {
      const x = pl(ctx.s, p);
      for (let k = 0; k < 2; k++) {
        const options = x.events.filter((n) => n !== 'Astra Mechanica');
        if (options.length === 0) return;
        const name = options[askOption(ctx, 'Take which event back to hand?', options)];
        x.events.splice(x.events.indexOf(name), 1);
        x.handCount += 1;
        if (p === ctx.me) x.hand.push(name);
      }
    },
  },
  'St. Joseph of Cupertino Mission': {
    action: (ctx, p) => {
      const s = ctx.s;
      pay(ctx, p, 5, { steel: true });
      const cities = Object.entries(s.board).filter(([id, t]) => isCityTile(t) && !id.startsWith('c') && !s.cathedrals.includes(id)).map(([id]) => id);
      if (cities.length === 0) return;
      const id = ctx.ask<string>({ kind: 'space', title: 'Build a cathedral in which city?', spaces: cities, tile: 'city' });
      s.cathedrals.push(id);
      const owner = s.board[id].owner;
      if (owner !== undefined && owner >= 0 && askYes(ctx, `Does ${nameOf(s, owner)} pay 2 M€ to draw a card?`)) {
        pay(ctx, owner, 2);
        draw(ctx, owner, 1);
      }
    },
    vp: (s) => s.cathedrals.length,
  },
  'Carbon Nanosystems': { onCardPlayed: whenYouPlayTag(['science'], (ctx, o, n) => addRes(ctx, o, 'Carbon Nanosystems', n)) },
  'Cyberia Systems': { play: (ctx, p) => copyProduction(ctx, p, 2, 'Cyberia Systems') },
  'Hermetic Order of Mars': { play: (ctx, p) => gain(ctx, p, 'megacredits', emptyNextToOwn(ctx, p)) },
  'Homeostasis Bureau': { onRaise: (ctx, o, a, param, steps) => o === a && param === 'temperature' && gain(ctx, o, 'megacredits', 3 * steps) },
  'Kaguya Tech': {
    play: (ctx, p) => {
      const s = ctx.s;
      const mine = Object.entries(s.board).filter(([, t]) => t.owner === p && t.kind === 'greenery').map(([id]) => id);
      if (mine.length === 0) return ctx.warn('No greenery of this player in the app.');
      const id = ctx.ask<string>({ kind: 'space', title: 'Replace which of your greeneries with a city?', spaces: mine, tile: 'city' });
      delete s.board[id];
      placeTile(ctx, p, 'city', { space: id });
    },
  },
  'Mars Nomads': {
    play: (ctx, p) => {
      const s = ctx.s;
      const free = mapOf(s.config.map).map.spaces.filter((sp) => sp.type === 'land' && !s.board[sp.id] && s.claims[sp.id] === undefined).map((sp) => sp.id);
      s.nomads = ctx.ask<string>({ kind: 'space', title: 'Place the Nomads on which space?', spaces: free, tile: 'special' });
      ctx.log(`Nomads on space ${s.nomads}`, p);
    },
    action: (ctx, p) => {
      const s = ctx.s;
      if (!s.nomads) return;
      const next = adjacent(s, s.nomads).filter((a) => !s.board[a] && s.claims[a] === undefined && mapOf(s.config.map).byId.get(a)?.type === 'land');
      if (next.length === 0) return ctx.warn('The Nomads cannot move.');
      s.nomads = ctx.ask<string>({ kind: 'space', title: 'Move the Nomads to which space?', spaces: next, tile: 'special' });
      spaceBonuses(ctx, p, s.nomads);
    },
  },
  'Neptunian Power Consultants': {
    onTilePlaced: (ctx, owner, _a, tile) => {
      if (tile.kind !== 'ocean') return;
      if (askYes(ctx, `Neptunian Power Consultants: does ${nameOf(ctx.s, owner)} pay 5 M€ for +1 energy production?`)) {
        pay(ctx, owner, 5, { steel: true });
        prod(ctx, owner, 'energy', 1);
        addRes(ctx, owner, 'Neptunian Power Consultants', 1);
      }
    },
  },
  'Martian Lumber Corp': {},
  'Red Ships': {
    action: (ctx, p) => {
      const s = ctx.s;
      const n = Object.entries(s.board).filter(([id, t]) => (t.kind === 'city' || t.kind === 'special') && adjacent(s, id).some((a) => s.board[a]?.kind === 'ocean')).length;
      gain(ctx, p, 'megacredits', n);
    },
  },
  'Solar Logistics': { onCardPlayed: (ctx, o, _a, c) => c.type === 'event' && (c.tags ?? []).includes('space') && draw(ctx, o, 1) },
  Teslaract: { action: (ctx, p) => { prod(ctx, p, 'energy', -1, p); prod(ctx, p, 'plants', 1); } },
  'Soil Enrichment': {
    play: (ctx, p) => {
      const c = ownResourceCard(ctx, p, ['Microbe'], { withResources: true, title: 'Spend a microbe from which card?' });
      if (c) removeRes(ctx, c.owner, c.name, 1);
      gain(ctx, p, 'plants', 5);
    },
  },
  Hospitals: { onTilePlaced: (ctx, owner, _a, tile) => isCityTile(tile) && addRes(ctx, owner, 'Hospitals', 1) },
  Vermin: { onTilePlaced: (ctx, owner, _a, tile) => isCityTile(tile) && addRes(ctx, owner, 'Vermin', 1) },
  'Public Plans': { play: (ctx, p) => gain(ctx, p, 'megacredits', askNumber(ctx, 'How many cards were revealed?', 0, pl(ctx.s, p).handCount, 0)) },
  'Shipment to Earth': { play: (ctx, p) => { lose(ctx, p, 'plants', 3); lose(ctx, p, 'steel', 3); } },
  'Arcadian Communities': {
    firstAction: (ctx, p) => claim(ctx, p, false),
    action: (ctx, p) => claim(ctx, p, true),
  },
  AstroDrill: {
    action: (ctx, p) => {
      const have = pl(ctx.s, p).cardRes['AstroDrill'] ?? 0;
      const opts = ['Add an asteroid to a card', 'Gain a standard resource', ...(have > 0 ? ['Remove an asteroid here: gain 3 titanium'] : [])];
      const i = askOption(ctx, 'AstroDrill', opts);
      if (i === 0) addToOwn(ctx, p, 'Asteroid', 1);
      else if (i === 1) gainStandardResource(ctx, p, 1);
      else {
        removeRes(ctx, p, 'AstroDrill', 1);
        gain(ctx, p, 'titanium', 3);
      }
    },
  },
  Factorum: {
    action: (ctx, p) => {
      if (askOption(ctx, 'Factorum', ['+1 energy production (no energy)', 'Pay 3 M€ to draw a building card']) === 0) prod(ctx, p, 'energy', 1);
      else {
        pay(ctx, p, 3);
        draw(ctx, p, 1, { tag: 'building' });
      }
    },
  },
  'Pharmacy Union': {
    onCardPlayed: (ctx, o, a, c) => {
      const x = pl(ctx.s, o);
      if (x.memo['Pharmacy Union:down']) return;
      const microbes = (c.tags ?? []).filter((t) => t === 'microbe').length;
      for (let k = 0; k < microbes; k++) {
        addRes(ctx, o, 'Pharmacy Union', 1);
        lose(ctx, o, 'megacredits', 4);
      }
      if (o !== a) return;
      const science = (c.tags ?? []).filter((t) => t === 'science').length;
      for (let k = 0; k < science && !x.memo['Pharmacy Union:down']; k++) {
        if ((x.cardRes['Pharmacy Union'] ?? 0) > 0) {
          removeRes(ctx, o, 'Pharmacy Union', 1);
          raiseTR(ctx, o, 1);
        } else if (askYes(ctx, 'Pharmacy Union: turn it face down for 3 TR?')) {
          x.memo['Pharmacy Union:down'] = true;
          raiseTR(ctx, o, 3);
        }
      }
    },
  },
  Philares: {},
  'Mons Insurance': {
    play: (ctx, p) => {
      for (const o of opponents(ctx.s, p)) prod(ctx, o, 'megacredits', -2);
    },
  },
  Recyclon: {
    onCardPlayed: (ctx, o, a, c) => {
      if (o !== a || !(c.tags ?? []).includes('building')) return;
      const have = pl(ctx.s, o).cardRes['Recyclon'] ?? 0;
      if (have >= 2 && askOption(ctx, 'Recyclon', ['Add a microbe', 'Remove 2 microbes: +1 plant production']) === 1) {
        removeRes(ctx, o, 'Recyclon', 2);
        prod(ctx, o, 'plants', 1);
      } else addRes(ctx, o, 'Recyclon', 1);
    },
  },
  Splice: {
    onCardPlayed: (ctx, o, a, c) => {
      const n = (c.tags ?? []).filter((t) => t === 'microbe').length;
      for (let k = 0; k < n; k++) {
        const holds = c.resource === 'Microbe' && pl(ctx.s, a).tableau.includes(c.name);
        if (holds && askOption(ctx, `Splice: ${nameOf(ctx.s, a)} takes`, ['2 M€', `A microbe on ${c.name}`]) === 1) addRes(ctx, a, c.name, 1);
        else gain(ctx, a, 'megacredits', 2);
        gain(ctx, o, 'megacredits', 2);
      }
    },
  },
  'Tycho Magnetics': {
    action: (ctx, p) => {
      const n = askNumber(ctx, 'Spend how much energy (cards to look at)?', 1, Math.max(1, pl(ctx.s, p).res.energy), 1);
      spend(ctx, p, 'energy', n);
      drawKeep(ctx, p, n, 1);
    },
  },
  'Kuiper Cooperative': {},
  'New Partner': { play: (ctx, p) => playNamed(ctx, p, nameOne(ctx, 'Which prelude was played (New Partner)?', 'prelude'), { free: true }) },
  Merger: {
    play: (ctx, p) => {
      const name = nameOne(ctx, 'Which corporation was played (Merger)?', 'corporation');
      const x = pl(ctx.s, p);
      const c = card(name);
      x.corps.push(name);
      x.tableau.push(name);
      gain(ctx, p, 'megacredits', c.startingMegaCredits ?? 0);
      if (c.behavior) runBehavior(ctx, p, c.behavior, name);
      HANDLERS[name]?.play?.(ctx, p);
      HANDLERS[name]?.onCardPlayed?.(ctx, p, p, c);
      spend(ctx, p, 'megacredits', 42);
    },
  },
  'Double Down': {
    play: (ctx, p) => {
      const others = pl(ctx.s, p).tableau.filter((n) => maybeCard(n)?.type === 'prelude' && n !== 'Double Down');
      if (others.length === 0) return ctx.warn('No other prelude in play in the app.');
      const name = others[askOption(ctx, 'Copy which prelude?', others)];
      const c = card(name);
      if (c.behavior) runBehavior(ctx, p, c.behavior, name);
      HANDLERS[name]?.play?.(ctx, p);
    },
  },
  'Head Start': { play: (ctx, p) => gain(ctx, p, 'megacredits', 2 * pl(ctx.s, p).handCount) },
  'Established Methods': {
    play: (ctx, p) => {
      const list = STANDARD_PROJECTS.filter((n) => n !== 'Sell Patents' && n !== 'Buffer Gas');
      for (let k = 0; k < 2; k++) standardProject(ctx, p, list[askOption(ctx, `Standard project ${k + 1} of 2`, list.map((n) => n.replace(':SP', '')))]);
    },
  },
  'Albedo Plants': { onCardPlayed: whenYouPlayTag(['plant'], (ctx, o, n) => gain(ctx, o, 'heat', 3 * n)) },
  'Boom Town': {
    play: (ctx, p) => void placeTile(ctx, p, 'city', { filter: (sp) => (sp.bonus ?? []).some((b) => b === 'steel' || b === 'titanium') }),
  },
  'Strategic Base Planning': {},
});

function claim(ctx: Ctx, p: Who, nextToOwn: boolean) {
  const s = ctx.s;
  const mine = new Set(Object.entries(s.board).filter(([, t]) => t.owner === p).map(([id]) => id));
  for (const [id, o] of Object.entries(s.claims)) if (o === p) mine.add(id);
  const free = mapOf(s.config.map).map.spaces
    .filter((sp) => sp.type === 'land' && !s.board[sp.id] && s.claims[sp.id] === undefined)
    .filter((sp) => !nextToOwn || (sp.adjacent ?? []).some((a) => mine.has(a)))
    .map((sp) => sp.id);
  const space = ctx.ask<string>({ kind: 'space', title: 'Place a community marker on which space?', spaces: free, tile: 'special' });
  s.claims[space] = p;
  ctx.log(`marks space ${space}`, p);
}

/** Run a card's action without marking it used (Project Inspection, Viron). */
export function useAction(ctx: Ctx, p: Who, name: string) {
  const h = HANDLERS[name];
  const c = maybeCard(name);
  if (h?.action) h.action(ctx, p);
  else if (c?.action) runBehavior(ctx, p, c.action, name, { isAction: true });
}

export function playNamed(ctx: Ctx, p: Who, name: string, o: { free?: boolean; discount?: number; ignoreRequirements?: boolean } = {}) {
  const c = maybeCard(name);
  if (!c) return;
  ctx.log(`plays ${name}`, p);
  playCard(ctx, p, c, o);
}

