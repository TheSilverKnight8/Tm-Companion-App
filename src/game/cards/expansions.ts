import type { Ctx } from '../ctx';
import { AWARDS, COLONIES, mapOf, maybeCard } from '../data';
import { buildColony, MAX_TRACK, trade } from '../colonies';
import {
  addRes, addToAnyCard, adjacent, askNumber, askOption, askPlayer, askYes, coloniesCount, discard, draw, gain, gainStandardResource,
  limits, nameOf, opponents, pay, pl, placeOcean, placeTile, prod, raise, raiseTR, removeRes, resourceCards, RES_NAMES, spend, tags, lose,
} from '../rules';
import { PARTY_NAMES } from '../data';
import { removeDelegate, sendDelegates } from '../turmoil';
import { NEUTRAL, RES, type Res, type Who } from '../types';
import { addToOwn, nameOne, ownResourceCard, pickOpponent, STANDARD, takeFrom, whenYouPlayTag } from './helpers';
import { playNamed, useAction } from './promo';
import { register } from './registry';

// Venus Next, Colonies, Prelude, Prelude 2 and Turmoil cards with rules beyond their data.

const spendFloater = (ctx: Ctx, p: Who) => {
  const c = ownResourceCard(ctx, p, ['Floater'], { withResources: true, title: 'Spend a floater from which card?' });
  if (c) removeRes(ctx, c.owner, c.name, 1);
  else ctx.warn('No floater in the app to spend.');
};

const emptyNextToOwn = (ctx: Ctx, p: Who) => {
  const s = ctx.s;
  const set = new Set<string>();
  for (const [id, t] of Object.entries(s.board)) {
    if (t.owner !== p) continue;
    for (const a of adjacent(s, id)) if (!s.board[a] && mapOf(s.config.map).byId.get(a)?.type !== 'colony') set.add(a);
  }
  return set.size;
};

function addMicrobeOrAnimal(ctx: Ctx, p: Who, n: number, o: { tag?: string; except?: string }) {
  const c = ownResourceCard(ctx, p, ['Microbe', 'Animal'], { ...o, title: `Add ${n} microbe${n > 1 ? 's' : ''} or animal${n > 1 ? 's' : ''} to which card?` });
  if (c) addRes(ctx, c.owner, c.name, n);
}

register({
  // ---- Venus Next ----
  'Air-Scrapping Expedition': { play: (ctx, p) => addToOwn(ctx, p, 'Floater', 3, { tag: 'venus' }) },
  Atmoscoop: {
    play: (ctx, p) => {
      if (askOption(ctx, 'Atmoscoop', ['Raise temperature 2 steps', 'Raise Venus 2 steps']) === 0) raise(ctx, p, 'temperature', 2);
      else raise(ctx, p, 'venus', 2);
    },
  },
  'Comet for Venus': {
    play: (ctx, p) => {
      const who = pickOpponent(ctx, p, 'Remove up to 4 M€ from whom (Venus tag in play)?', (i) => tags(ctx.s, i, 'venus', true) > 0);
      if (who !== undefined) takeFrom(ctx, p, who, 'megacredits', 4, false);
    },
  },
  'Freyja Biodomes': { play: (ctx, p) => addMicrobeOrAnimal(ctx, p, 2, { tag: 'venus', except: 'Freyja Biodomes' }) },
  'Io Sulphur Research': { play: (ctx, p) => draw(ctx, p, tags(ctx.s, p, 'venus') >= 3 ? 3 : 1) },
  'Sponsored Academies': {
    play: (ctx, p) => {
      discard(ctx, p, 1);
      draw(ctx, p, 3);
      for (const o of opponents(ctx.s, p)) draw(ctx, o, 1);
    },
  },
  'Stratospheric Birds': { play: (ctx, p) => spendFloater(ctx, p) },
  'Sulphur-Eating Bacteria': {
    action: (ctx, p) => {
      const have = pl(ctx.s, p).cardRes['Sulphur-Eating Bacteria'] ?? 0;
      if (have === 0 || askOption(ctx, 'Sulphur-Eating Bacteria', ['Add a microbe', 'Spend microbes for 3 M€ each']) === 0) addRes(ctx, p, 'Sulphur-Eating Bacteria', 1);
      else {
        const n = askNumber(ctx, 'Spend how many microbes?', 1, have, have);
        removeRes(ctx, p, 'Sulphur-Eating Bacteria', n);
        gain(ctx, p, 'megacredits', 3 * n);
      }
    },
  },
  'Venusian Animals': { onCardPlayed: whenYouPlayTag(['science'], (ctx, o, n) => addRes(ctx, o, 'Venusian Animals', n)) },
  'Venusian Plants': { play: (ctx, p) => addMicrobeOrAnimal(ctx, p, 1, { tag: 'venus', except: 'Venusian Plants' }) },
  'Luxury Foods': {},
  Celestic: { firstAction: (ctx, p) => draw(ctx, p, 2, { title: 'Name the 2 floater cards you took' }) },
  Manutech: { onProductionGain: (ctx, o, r, n) => gain(ctx, o, r, n) },
  Viron: {
    action: (ctx, p) => {
      const used = pl(ctx.s, p).used.filter((n) => n !== 'Viron' && maybeCard(n)?.type !== 'corporation' && maybeCard(n));
      if (used.length === 0) return ctx.warn('No blue card action was used this generation in the app.');
      const name = used[askOption(ctx, 'Use which action again?', used)];
      ctx.log(`uses ${name} again`, p);
      useAction(ctx, p, name);
    },
  },
  // ---- Colonies ----
  'Air Raid': {
    play: (ctx, p) => {
      spendFloater(ctx, p);
      const who = pickOpponent(ctx, p, 'Air Raid: steal 5 M€ from whom?');
      if (who !== undefined) takeFrom(ctx, p, who, 'megacredits', 5, true);
    },
  },
  'Community Services': {
    play: (ctx, p) => void prod(ctx, p, 'megacredits', pl(ctx.s, p).tableau.filter((n) => (maybeCard(n)?.tags ?? []).length === 0).length),
  },
  Conscription: { play: (ctx, p) => void (pl(ctx.s, p).mods.nextCardDiscount += 16) },
  'Ecology Research': {
    play: (ctx, p) => {
      addToOwn(ctx, p, 'Animal', 1, { except: 'Ecology Research' });
      addToOwn(ctx, p, 'Microbe', 2, { except: 'Ecology Research' });
    },
  },
  'Jupiter Floating Station': {
    action: (ctx, p) => {
      if (askOption(ctx, 'Jupiter Floating Station', ['Add a floater to a Jovian card', 'Gain 1 M€ per floater here (max 4)']) === 0) addToOwn(ctx, p, 'Floater', 1, { tag: 'jovian' });
      else gain(ctx, p, 'megacredits', Math.min(4, pl(ctx.s, p).cardRes['Jupiter Floating Station'] ?? 0));
    },
  },
  'Martian Zoo': {
    onCardPlayed: whenYouPlayTag(['earth'], (ctx, o, n) => addRes(ctx, o, 'Martian Zoo', n)),
    action: (ctx, p) => gain(ctx, p, 'megacredits', pl(ctx.s, p).cardRes['Martian Zoo'] ?? 0),
  },
  'Market Manipulation': {
    play: (ctx, p) => {
      const s = ctx.s;
      const up = s.colonies.filter((c) => c.track < MAX_TRACK);
      if (up.length) {
        const a = ctx.ask<string>({ kind: 'colony', title: 'Raise which colony track?', colonies: up.map((c) => c.name) });
        s.colonies.find((c) => c.name === a)!.track += 1;
        const down = s.colonies.filter((c) => c.name !== a && c.track > c.colonies.length);
        if (down.length) {
          const b = ctx.ask<string>({ kind: 'colony', title: 'Lower which colony track?', colonies: down.map((c) => c.name) });
          s.colonies.find((c) => c.name === b)!.track -= 1;
        }
      }
      ctx.log('moves colony tracks', p);
    },
  },
  'Minority Refuge': { play: (ctx, p) => { prod(ctx, p, 'megacredits', -2, p); buildColony(ctx, p); } },
  'Pioneer Settlement': { play: (ctx, p) => { prod(ctx, p, 'megacredits', -2, p); buildColony(ctx, p); } },
  'Productive Outpost': {
    play: (ctx, p) => {
      for (const c of ctx.s.colonies) for (const o of c.colonies) if (o === p) colonyBonus(ctx, p, c.name);
    },
  },
  'Quantum Communications': { play: (ctx, p) => void prod(ctx, p, 'megacredits', coloniesCount(ctx.s)) },
  'Spin-off Department': { onCardPlayed: (ctx, o, a, c) => o === a && (c.cost ?? 0) >= 20 && c.name !== 'Spin-off Department' && draw(ctx, o, 1) },
  'Titan Floating Launch-pad': {
    action: (ctx, p) => {
      const have = pl(ctx.s, p).cardRes['Titan Floating Launch-pad'] ?? 0;
      if (have === 0 || askOption(ctx, 'Titan Floating Launch-pad', ['Add a floater to a Jovian card', 'Spend a floater here to trade for free']) === 0) addToOwn(ctx, p, 'Floater', 1, { tag: 'jovian' });
      else {
        removeRes(ctx, p, 'Titan Floating Launch-pad', 1);
        const name = ctx.ask<string>({ kind: 'colony', title: 'Trade with which colony?', colonies: ctx.s.colonies.filter((c) => c.traded.length === 0).map((c) => c.name) });
        trade(ctx, p, name, { free: true });
      }
    },
  },
  'Titan Shuttles': {
    action: (ctx, p) => {
      const have = pl(ctx.s, p).cardRes['Titan Shuttles'] ?? 0;
      if (have === 0 || askOption(ctx, 'Titan Shuttles', ['Add 2 floaters to a Jovian card', 'Spend floaters here for titanium']) === 0) addToOwn(ctx, p, 'Floater', 2, { tag: 'jovian' });
      else {
        const n = askNumber(ctx, 'Spend how many floaters?', 1, have, have);
        removeRes(ctx, p, 'Titan Shuttles', n);
        gain(ctx, p, 'titanium', n);
      }
    },
  },
  Aridor: {
    firstAction: (ctx, p) => {
      const s = ctx.s;
      const out = COLONIES.filter((c) => !s.colonies.some((x) => x.name === c.name)).map((c) => c.name);
      if (out.length === 0) return;
      const name = ctx.ask<string>({ kind: 'colony', title: 'Aridor: which colony tile goes into play?', colonies: out });
      s.colonies.push({ name, track: 1, colonies: [], traded: [] });
      ctx.log(`adds the ${name} colony tile`, p);
    },
    onCardPlayed: (ctx, o, a, c) => {
      if (o !== a || c.type === 'event') return;
      const x = pl(ctx.s, o);
      const seen = new Set((x.memo['Aridor:tags'] as string[] | undefined) ?? []);
      for (const t of c.tags ?? []) {
        if (t === 'wild' || t === 'event' || seen.has(t)) continue;
        seen.add(t);
        if (c.name !== 'Aridor') prod(ctx, o, 'megacredits', 1);
      }
      x.memo['Aridor:tags'] = [...seen];
    },
  },
  Arklight: { onCardPlayed: whenYouPlayTag(['animal', 'plant'], (ctx, o, n) => addRes(ctx, o, 'Arklight', n)) },
  Poseidon: { onColony: (ctx, o) => void prod(ctx, o, 'megacredits', 1) },
  'Stormcraft Incorporated': {},
  // ---- Prelude ----
  'Lava Tube Settlement': { play: (ctx, p) => void placeTile(ctx, p, 'city', { on: 'volcanic' }) },
  'Point Luna': { onCardPlayed: whenYouPlayTag(['earth'], (ctx, o, n) => draw(ctx, o, n)) },
  'Robinson Industries': {
    action: (ctx, p) => {
      pay(ctx, p, 4);
      const x = pl(ctx.s, p);
      const low = Math.min(...RES.map((r) => x.prod[r]));
      const options = RES.filter((r) => x.prod[r] === low);
      const r = options[askOption(ctx, 'Increase which of the lowest productions?', options.map((o) => RES_NAMES[o]))];
      prod(ctx, p, r, 1);
    },
  },
  'Valley Trust': { firstAction: (ctx, p) => playNamed(ctx, p, nameOne(ctx, 'Which prelude was played (Valley Trust)?', 'prelude'), { free: true }) },
  Vitor: {
    onCardPlayed: (ctx, o, a, c) => {
      if (o !== a || c.vp === undefined) return;
      if (typeof c.vp === 'number' && c.vp < 0) return;
      gain(ctx, o, 'megacredits', 3);
    },
    firstAction: (ctx, p) => {
      const s = ctx.s;
      const names = [...mapOf(s.config.map).map.awards, ...(s.config.modules.venus ? ['Venuphile'] : [])].filter((n) => !s.awards.some((a) => a.name === n) && AWARDS.some((x) => x.name === n));
      const name = names[askOption(ctx, 'Vitor funds which award for free?', names)];
      s.awards.push({ name, player: p });
      ctx.log(`funds ${name}`, p);
    },
  },
  'Aquifer Turbines': { play: (ctx, p) => void placeOcean(ctx, p) },
  'Eccentric Sponsor': { play: (ctx, p) => playNamed(ctx, p, nameOne(ctx, 'Which card was played (25 M€ off)?', p === ctx.me ? 'hand' : 'all'), { discount: 25 }) },
  'Ecology Experts': {
    play: (ctx, p) => {
      const x = pl(ctx.s, p);
      x.memo['Ecology Experts'] = true;
      playNamed(ctx, p, nameOne(ctx, 'Which card was played (ignoring global requirements)?', p === ctx.me ? 'hand' : 'all'));
      delete x.memo['Ecology Experts'];
    },
  },
  // ---- Prelude 2 ----
  'Ceres Tech Market': {
    action: (ctx, p) => {
      const n = askNumber(ctx, 'Discard how many cards (2 M€ each)?', 0, pl(ctx.s, p).handCount, 0);
      discard(ctx, p, n);
      gain(ctx, p, 'megacredits', 2 * n);
    },
  },
  'Red Appeasement': {
    play: (ctx, p) => {
      pl(ctx.s, p).passed = true;
      ctx.log('passes (Red Appeasement)', p);
    },
  },
  'L1 Trade Terminal': {
    play: (ctx, p) => {
      const cards = resourceCards(ctx.s, undefined, { owner: p, withResources: true });
      const chosen: string[] = [];
      for (let k = 0; k < 3; k++) {
        const left = cards.filter((c) => !chosen.includes(c.name));
        if (left.length === 0) return;
        const c = left[askOption(ctx, `Add a resource to which card (${k + 1} of 3)?`, left.map((x) => x.name))];
        chosen.push(c.name);
        addRes(ctx, p, c.name, 1);
      }
    },
  },
  'Cloud Tourism': { play: (ctx, p) => void prod(ctx, p, 'megacredits', Math.min(tags(ctx.s, p, 'earth'), tags(ctx.s, p, 'venus'))) },
  'Special Permit': {
    play: (ctx, p) => {
      const who = pickOpponent(ctx, p, 'Special Permit: steal 4 plants from whom?');
      if (who !== undefined) takeFrom(ctx, p, who, 'plants', 4, true);
    },
  },
  'Frontier Town': {
    play: (ctx, p) => {
      prod(ctx, p, 'energy', -1, p);
      placeTile(ctx, p, 'city', { bonusTimes: 3 });
    },
  },
  'Venus Orbital Survey': {
    action: (ctx, p) => {
      const venus = askNumber(ctx, 'How many of the 2 revealed cards were Venus cards (taken free)?', 0, 2, 0);
      const bought = venus < 2 ? askNumber(ctx, 'How many of the others were bought (3 M€ each)?', 0, 2 - venus, 0) : 0;
      if (bought) pay(ctx, p, 3 * bought);
      if (venus + bought > 0) draw(ctx, p, venus + bought);
    },
  },
  'Venus Shuttles': {
    action: (ctx, p) => {
      pay(ctx, p, Math.max(0, 12 - tags(ctx.s, p, 'venus')));
      raise(ctx, p, 'venus', 1);
    },
  },
  'WG Project': { play: (ctx, p) => playNamed(ctx, p, nameOne(ctx, 'Which prelude was played (WG Project)?', 'prelude'), { free: true }) },
  'Palladin Shipping': { onCardPlayed: (ctx, o, a, c) => o === a && c.type === 'event' && (c.tags ?? []).includes('space') && gain(ctx, o, 'titanium', 1) },
  'Sagitta Frontier Services': {
    play: (ctx, p) => draw(ctx, p, 1, { title: 'Name the card with no tag you drew' }),
    onCardPlayed: (ctx, o, a, c) => {
      if (o !== a) return;
      const n = (c.tags ?? []).length;
      if (n === 0) gain(ctx, o, 'megacredits', 4);
      else if (n === 1) gain(ctx, o, 'megacredits', 1);
    },
  },
  EcoTec: {
    onCardPlayed: whenYouPlayTag(['plant', 'microbe', 'animal'], (ctx, o, n) => {
      for (let k = 0; k < n; k++) {
        const cards = resourceCards(ctx.s, 'Microbe', { owner: o });
        if (cards.length && askOption(ctx, 'EcoTec', ['Gain 1 plant', 'Add a microbe to a card']) === 1) addToAnyCard(ctx, o, 'Microbe', 1);
        else gain(ctx, o, 'plants', 1);
      }
    }),
  },
  Spire: {
    onCardPlayed: (ctx, o, a, c) => o === a && (c.tags ?? []).length >= 2 && addRes(ctx, o, 'Spire', 1),
    firstAction: (ctx, p) => {
      draw(ctx, p, 4);
      discard(ctx, p, 3);
    },
  },
  'Atmospheric Enhancers': { play: (ctx, p) => draw(ctx, p, 2, { title: 'Name the 2 floater cards you drew' }) },
  'Board of Directors': {
    action: (ctx, p) => {
      if (!askYes(ctx, 'Was the drawn prelude played (12 M€ and a director)?', 'Played', 'Discarded')) return;
      pay(ctx, p, 12);
      removeRes(ctx, p, 'Board of Directors', 1);
      playNamed(ctx, p, nameOne(ctx, 'Which prelude?', 'prelude'), { free: true });
    },
  },
  'Colony Trade Hub': { onColony: (ctx, o) => gain(ctx, o, 'megacredits', 2) },
  'Early Colonization': {
    play: (ctx) => {
      for (const c of ctx.s.colonies) c.track = Math.min(MAX_TRACK, c.track + 2);
    },
  },
  'Floating Trade Hub': {
    action: (ctx, p) => {
      const have = pl(ctx.s, p).cardRes['Floating Trade Hub'] ?? 0;
      if (have === 0 || askOption(ctx, 'Floating Trade Hub', ['Add 2 floaters to a card', 'Remove floaters here for a standard resource']) === 0) addToOwn(ctx, p, 'Floater', 2);
      else {
        const n = askNumber(ctx, 'Remove how many floaters?', 1, have, have);
        removeRes(ctx, p, 'Floating Trade Hub', n);
        const r = STANDARD[askOption(ctx, `Gain ${n} of which resource?`, STANDARD.map((x) => RES_NAMES[x]))];
        gain(ctx, p, r, n);
      }
    },
  },
  'Focused Organization': {
    action: (ctx, p) => {
      discard(ctx, p, 1);
      const r: Res = STANDARD[askOption(ctx, 'Spend which standard resource?', STANDARD.map((x) => RES_NAMES[x]))];
      spend(ctx, p, r, 1);
      draw(ctx, p, 1);
      gainStandardResource(ctx, p, 1);
    },
  },
  'High Circles': { play: (ctx, p) => draw(ctx, p, 1, { title: 'Name the card with a party requirement you drew' }) },
  'Industrial Complex': {
    play: (ctx, p) => {
      const x = pl(ctx.s, p);
      for (const r of RES) if (x.prod[r] < 1) prod(ctx, p, r, 1 - x.prod[r]);
    },
  },
  'Main Belt Asteroids': { onCardResource: (ctx, o, name, _t, n) => name === 'Main Belt Asteroids' && pl(ctx.s, o).tableau.includes(name) && gain(ctx, o, 'titanium', n) },
  'Nobel Prize': { play: (ctx, p) => draw(ctx, p, 2, { title: 'Name the 2 cards with requirements you drew' }) },
  'Old Mining Colony': { play: (ctx, p) => void discard(ctx, p, 1) },
  'Planetary Alliance': { play: (ctx, p) => draw(ctx, p, 2, { title: 'Name the Jovian and the Venus card you drew' }) },
  'Preservation Program': { play: (ctx, p) => raiseTR(ctx, p, 5) },
  'Project Eden': {
    play: (ctx, p) => {
      placeOcean(ctx, p);
      placeTile(ctx, p, 'city');
      placeTile(ctx, p, 'greenery');
      discard(ctx, p, 3);
    },
  },
  Recession: {
    play: (ctx, p) => {
      for (const o of opponents(ctx.s, p)) {
        lose(ctx, o, 'megacredits', 5, p);
        prod(ctx, o, 'megacredits', -1, p);
      }
    },
  },
  'Soil Bacteria': { onCardPlayed: whenYouPlayTag(['plant', 'microbe'], (ctx, o, n) => gain(ctx, o, 'plants', n)) },
  'Suitable Infrastructure': {
    onProductionGain: (ctx, o) => {
      if (ctx.prodRaised.has(o)) return;
      ctx.prodRaised.add(o);
      gain(ctx, o, 'megacredits', 2);
    },
  },
  'Terraforming Deal': { onTR: (ctx, o, a, steps) => o === a && gain(ctx, o, 'megacredits', 2 * steps) },
  'Venus Contract': { onRaise: (ctx, o, a, param, steps) => o === a && param === 'venus' && gain(ctx, o, 'megacredits', 3 * steps) },
  'World Government Advisor': {
    action: (ctx, p) => {
      const s = ctx.s;
      const l = limits(s);
      const opts = (['temperature', 'oxygen', 'oceans', 'venus'] as const).filter((k) => s[k] < l[k].max && (k !== 'venus' || s.config.modules.venus));
      const k = opts[askOption(ctx, 'Raise which global parameter (no TR or bonuses)?', opts)];
      ctx.solar = true;
      if (k === 'oceans') placeOcean(ctx, p, { noBonus: true });
      else raise(ctx, p, k, 1);
      ctx.solar = false;
    },
  },
  'Applied Science': {},
  'Strategic Base Planning': {},
  // ---- Turmoil ----
  'Banned Delegate': {
    play: (ctx, p) => {
      const t = ctx.s.turmoil;
      if (!t) return;
      const parties = PARTY_NAMES.filter((n) => Object.entries(t.parties[n].delegates).some(([w, k]) => k > (Number(w) === t.parties[n].leader ? 1 : 0)));
      if (parties.length === 0) return;
      const party = ctx.ask<string>({ kind: 'party', title: 'Remove a delegate from which party?', parties });
      const q = t.parties[party];
      const whos = Object.entries(q.delegates).filter(([w, k]) => k > (Number(w) === q.leader ? 1 : 0)).map(([w]) => Number(w));
      const who = askPlayer(ctx, 'Whose delegate?', whos) ?? NEUTRAL;
      removeDelegate(ctx.s, party, who);
      ctx.log(`removes a ${who === NEUTRAL ? 'neutral' : nameOf(ctx.s, who)} delegate from ${party}`, p);
    },
  },
  'Cultural Metropolis': {},
  'GMO Contract': { onCardPlayed: whenYouPlayTag(['plant', 'animal', 'microbe'], (ctx, o, n) => gain(ctx, o, 'megacredits', 2 * n)) },
  Recruitment: {
    play: (ctx, p) => {
      const t = ctx.s.turmoil;
      if (!t) return;
      const parties = PARTY_NAMES.filter((n) => (t.parties[n].delegates[NEUTRAL] ?? 0) > (t.parties[n].leader === NEUTRAL ? 1 : 0));
      if (parties.length === 0) return ctx.warn('No neutral non-leader delegate in the app.');
      const party = ctx.ask<string>({ kind: 'party', title: 'Exchange a neutral delegate in which party?', parties });
      removeDelegate(ctx.s, party, NEUTRAL);
      sendDelegates(ctx, p, 1, { party });
    },
  },
  'Red Tourism Wave': { play: (ctx, p) => gain(ctx, p, 'megacredits', emptyNextToOwn(ctx, p)) },
  'Vote Of No Confidence': {
    play: (ctx, p) => {
      const t = ctx.s.turmoil;
      if (!t) return;
      if (t.chairman !== NEUTRAL) ctx.warn('The chairman is not neutral in the app.');
      t.chairman = p;
      t.reserve[p] -= 1;
      raiseTR(ctx, p, 1);
      ctx.log('becomes chairman', p);
    },
  },
  'Lakefront Resorts': { onTilePlaced: (ctx, owner, _a, tile) => tile.kind === 'ocean' && prod(ctx, owner, 'megacredits', 1) },
  Pristar: {
    onProduction: (ctx, o) => {
      if (pl(ctx.s, o).trRaisedThisGen) return;
      addRes(ctx, o, 'Pristar', 1);
      gain(ctx, o, 'megacredits', 6);
    },
  },
  'Septem Tribus': {
    action: (ctx, p) => {
      const t = ctx.s.turmoil;
      if (!t) return;
      gain(ctx, p, 'megacredits', 2 * PARTY_NAMES.filter((n) => (t.parties[n].delegates[p] ?? 0) > 0).length);
    },
  },
  'Utopia Invest': {},
  // Covered by their data alone:
  'Outdoor Sports': {},
  'Aqueduct Systems': {},
  'Ice Moon Colony': {},
  'Urban Decomposers': {},
  'Business Empire': {},
  'Galilean Mining': {},
  'Huge Asteroid': {},
});

function colonyBonus(ctx: Ctx, p: Who, name: string) {
  const d = COLONIES.find((c) => c.name === name)!;
  const b = d.colony;
  const n = Array.isArray(b.quantity) ? b.quantity[0] : b.quantity;
  const r = (Array.isArray(b.resource) ? b.resource[0] : b.resource) as Res | undefined;
  if (b.type === 'gain_resources' && r) gain(ctx, p, r, n);
  else if (b.type === 'add_resources_to_card') addToOwn(ctx, p, d.cardResource ?? '', n);
  else if (b.type === 'draw_cards') draw(ctx, p, n);
  else if (b.type === 'draw_cards_and_discard_one') {
    draw(ctx, p, n);
    discard(ctx, p, 1);
  }
}

