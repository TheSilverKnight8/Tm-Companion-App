import { mapOf } from '../data';
import {
  addRes, adjacent, askCard, askNumber, askOption, askYes, discard, draw, gain, has, nameOf, pay, pl, placeOcean,
  placeTile, prod, raiseTR, removeRes, resourceCards, spend, spendHeat, tags, isCityTile,
} from '../rules';
import type { Res } from '../types';
import { addToOwn, copyProduction, decreaseAny, pickOpponent, takeFrom, whenYouPlayTag } from './helpers';
import { register } from './registry';
import type { Ctx } from '../ctx';

// Base game and Corporate Era cards with rules beyond their data. Text: the card's own.

const bonusSteelTitanium = (sp: { bonus?: string[] }) => (sp.bonus ?? []).some((b) => b === 'steel' || b === 'titanium');

function miningTile(name: string, nextToOwn: boolean) {
  return {
    play(ctx: Ctx, p: number) {
      const s = ctx.s;
      const space = placeTile(ctx, p, 'special', {
        name,
        filter: (sp) => bonusSteelTitanium(sp) && (!nextToOwn || (sp.adjacent ?? []).some((a) => s.board[a]?.owner === p)),
      });
      if (!space) return;
      const bonus = (mapOf(s.config.map).byId.get(space)?.bonus ?? []).filter((b) => b === 'steel' || b === 'titanium');
      const kinds = [...new Set(bonus)] as Res[];
      const r = kinds.length > 1 ? kinds[askOption(ctx, 'Increase which production?', kinds)] : kinds[0];
      if (r) prod(ctx, p, r, 1);
    },
  };
}

register({
  'Arctic Algae': { onTilePlaced: (ctx, owner, _a, tile) => tile.kind === 'ocean' && gain(ctx, owner, 'plants', 2) },
  Decomposers: { onCardPlayed: whenYouPlayTag(['animal', 'plant', 'microbe'], (ctx, o, n) => addRes(ctx, o, 'Decomposers', n)) },
  'Ecological Zone': {
    play: (ctx, p) => void placeTile(ctx, p, 'special', { name: 'Ecological Zone', filter: (sp) => (sp.adjacent ?? []).some((a) => ctx.s.board[a]?.kind === 'greenery') }),
    onCardPlayed: whenYouPlayTag(['animal', 'plant'], (ctx, o, n) => addRes(ctx, o, 'Ecological Zone', n)),
  },
  'Extreme-Cold Fungus': {
    action: (ctx, p) => {
      if (askOption(ctx, 'Extreme-Cold Fungus', ['Gain 1 plant', 'Add 2 microbes to another card']) === 0) gain(ctx, p, 'plants', 1);
      else addToOwn(ctx, p, 'Microbe', 2);
    },
  },
  Flooding: {
    play: (ctx, p) => {
      const s = ctx.s;
      const space = placeOcean(ctx, p);
      if (!space) return;
      const owners = [...new Set(adjacent(s, space).map((a) => s.board[a]?.owner).filter((o): o is number => o !== undefined && o >= 0 && o !== p))];
      const who = pickOpponent(ctx, p, 'Remove 4 M€ from the owner of a tile next to the ocean?', (i) => owners.includes(i));
      if (who !== undefined) takeFrom(ctx, p, who, 'megacredits', 4, false);
    },
  },
  Herbivores: { onTilePlaced: (ctx, owner, actor, tile) => owner === actor && tile.kind === 'greenery' && addRes(ctx, owner, 'Herbivores', 1) },
  'Immigrant City': {
    play: (ctx, p) => {
      prod(ctx, p, 'energy', -1, p);
      prod(ctx, p, 'megacredits', -2, p);
      placeTile(ctx, p, 'city');
    },
    onTilePlaced: (ctx, owner, _a, tile) => isCityTile(tile) && prod(ctx, owner, 'megacredits', 1),
  },
  'Imported Hydrogen': {
    play: (ctx, p) => {
      const i = askOption(ctx, 'Imported Hydrogen', ['Gain 3 plants', 'Add 3 microbes to another card', 'Add 2 animals to another card']);
      if (i === 0) gain(ctx, p, 'plants', 3);
      else if (i === 1) addToOwn(ctx, p, 'Microbe', 3);
      else addToOwn(ctx, p, 'Animal', 2);
    },
  },
  Insulation: {
    play: (ctx, p) => {
      const n = askNumber(ctx, 'Move how many steps of heat production to M€ production?', 0, pl(ctx.s, p).prod.heat, pl(ctx.s, p).prod.heat);
      prod(ctx, p, 'heat', -n, p);
      prod(ctx, p, 'megacredits', n, p);
    },
  },
  'Large Convoy': {
    play: (ctx, p) => {
      if (askOption(ctx, 'Large Convoy', ['Gain 5 plants', 'Add 4 animals to another card']) === 0) gain(ctx, p, 'plants', 5);
      else addToOwn(ctx, p, 'Animal', 4);
    },
  },
  'Local Heat Trapping': {
    play: (ctx, p) => {
      spendHeat(ctx, p, 5);
      if (askOption(ctx, 'Local Heat Trapping', ['Gain 4 plants', 'Add 2 animals to another card']) === 0) gain(ctx, p, 'plants', 4);
      else addToOwn(ctx, p, 'Animal', 2);
    },
  },
  'Mining Rights': miningTile('Mining Rights', false),
  'Mining Area': miningTile('Mining Area', true),
  Moss: { play: (ctx, p) => spend(ctx, p, 'plants', 1) },
  'Nitrophilic Moss': { play: (ctx, p) => spend(ctx, p, 'plants', 2) },
  'Nitrogen-Rich Asteroid': { play: (ctx, p) => void prod(ctx, p, 'plants', tags(ctx.s, p, 'plant') >= 3 ? 4 : 1) },
  'Noctis City': {
    play: (ctx, p) => {
      prod(ctx, p, 'energy', -1, p);
      placeTile(ctx, p, 'city', { on: 'noctis', name: 'Noctis City' });
    },
  },
  'Optimal Aerobraking': {
    onCardPlayed: (ctx, o, a, c) => {
      if (o === a && c.type === 'event' && (c.tags ?? []).includes('space')) {
        gain(ctx, o, 'megacredits', 3);
        gain(ctx, o, 'heat', 3);
      }
    },
  },
  Pets: { onTilePlaced: (ctx, owner, _a, tile) => isCityTile(tile) && addRes(ctx, owner, 'Pets', 1) },
  'Rover Construction': { onTilePlaced: (ctx, owner, _a, tile) => isCityTile(tile) && gain(ctx, owner, 'megacredits', 2) },
  'Search For Life': {
    action: (ctx, p) => {
      pay(ctx, p, 1);
      if (askYes(ctx, 'Did the revealed card have a microbe tag?')) addRes(ctx, p, 'Search For Life', 1);
    },
    vp: (s, p) => ((pl(s, p).cardRes['Search For Life'] ?? 0) > 0 ? 3 : 0),
  },
  'Urbanized Area': {
    play: (ctx, p) => {
      prod(ctx, p, 'energy', -1, p);
      placeTile(ctx, p, 'city', { on: 'any', filter: (sp) => sp.type === 'land' && (sp.adjacent ?? []).filter((a) => isCityTile(ctx.s.board[a])).length >= 2 });
    },
  },
  CrediCor: {
    onCardPlayed: (ctx, o, a, c) => o === a && (c.cost ?? 0) >= 20 && gain(ctx, o, 'megacredits', 4),
    onStandardProject: (ctx, o, a, sp) => o === a && ['Greenery', 'City'].includes(sp) && gain(ctx, o, 'megacredits', 4),
  },
  'Interplanetary Cinematics': { onCardPlayed: (ctx, o, a, c) => o === a && c.type === 'event' && gain(ctx, o, 'megacredits', 2) },
  'Tharsis Republic': {
    onTilePlaced: (ctx, owner, actor, tile, space) => {
      if (!isCityTile(tile)) return;
      if (owner === actor) gain(ctx, owner, 'megacredits', 3);
      if (!space.startsWith('c')) prod(ctx, owner, 'megacredits', 1);
    },
  },
  'United Nations Mars Initiative': {
    action: (ctx, p) => {
      if (!pl(ctx.s, p).trRaisedThisGen) ctx.warn('The app has no TR raise for this player this generation.');
      pay(ctx, p, 3);
      raiseTR(ctx, p, 1);
    },
  },
  'Special Design': { play: (ctx, p) => void (pl(ctx.s, p).memo['Special Design'] = true) },
  // Corporate Era
  'Asteroid Mining Consortium': { play: (ctx, p) => { decreaseAny(ctx, p, 'titanium', 1); prod(ctx, p, 'titanium', 1); } },
  'Energy Tapping': { play: (ctx, p) => { decreaseAny(ctx, p, 'energy', 1); prod(ctx, p, 'energy', 1); } },
  'Great Escarpment Consortium': { play: (ctx, p) => { decreaseAny(ctx, p, 'steel', 1); prod(ctx, p, 'steel', 1); } },
  'Power Supply Consortium': { play: (ctx, p) => { decreaseAny(ctx, p, 'energy', 1); prod(ctx, p, 'energy', 1); } },
  Hackers: { play: (ctx, p) => decreaseAny(ctx, p, 'megacredits', 2) },
  'Hired Raiders': {
    play: (ctx, p) => {
      const who = pickOpponent(ctx, p, 'Hired Raiders: steal from whom?');
      if (who === undefined) return;
      if (askOption(ctx, 'Steal', ['Up to 2 steel', 'Up to 3 M€']) === 0) takeFrom(ctx, p, who, 'steel', 2, true);
      else takeFrom(ctx, p, who, 'megacredits', 3, true);
    },
  },
  'Indentured Workers': { play: (ctx, p) => void (pl(ctx.s, p).mods.nextCardDiscount += 8) },
  'Industrial Center': {
    play: (ctx, p) => void placeTile(ctx, p, 'special', { name: 'Industrial Center', filter: (sp) => (sp.adjacent ?? []).some((a) => isCityTile(ctx.s.board[a])) }),
  },
  'Land Claim': {
    play: (ctx, p) => {
      const s = ctx.s;
      const free = mapOf(s.config.map).map.spaces.filter((sp) => sp.type !== 'colony' && !s.board[sp.id] && s.claims[sp.id] === undefined).map((sp) => sp.id);
      const space = ctx.ask<string>({ kind: 'space', title: 'Land Claim: reserve which space?', spaces: free, tile: 'special' });
      s.claims[space] = p;
      ctx.log(`claims space ${space}`, p);
    },
  },
  'Mars University': {
    onCardPlayed: whenYouPlayTag(['science'], (ctx, o, n) => {
      for (let k = 0; k < n; k++) {
        if (pl(ctx.s, o).handCount > 0 && askYes(ctx, `Mars University: did ${nameOf(ctx.s, o)} discard a card to draw a card?`)) {
          discard(ctx, o, 1);
          draw(ctx, o, 1);
        }
      }
    }),
  },
  'Media Group': { onCardPlayed: (ctx, o, a, c) => o === a && c.type === 'event' && gain(ctx, o, 'megacredits', 3) },
  'Olympus Conference': {
    onCardPlayed: whenYouPlayTag(['science'], (ctx, o, n) => {
      for (let k = 0; k < n; k++) {
        const have = pl(ctx.s, o).cardRes['Olympus Conference'] ?? 0;
        if (have > 0 && askOption(ctx, 'Olympus Conference', ['Add a science resource', 'Remove one to draw a card']) === 1) {
          removeRes(ctx, o, 'Olympus Conference', 1);
          draw(ctx, o, 1);
        } else addRes(ctx, o, 'Olympus Conference', 1);
      }
    }),
  },
  'Power Infrastructure': {
    action: (ctx, p) => {
      const n = askNumber(ctx, 'Spend how much energy for M€?', 0, Math.max(0, pl(ctx.s, p).res.energy), pl(ctx.s, p).res.energy);
      spend(ctx, p, 'energy', n);
      gain(ctx, p, 'megacredits', n);
    },
  },
  'Robotic Workforce': { play: (ctx, p) => copyProduction(ctx, p, 1, 'Robotic Workforce') },
  Sabotage: {
    play: (ctx, p) => {
      const who = pickOpponent(ctx, p, 'Sabotage: whom?');
      if (who === undefined) return;
      const i = askOption(ctx, 'Remove', ['Up to 3 titanium', 'Up to 4 steel', 'Up to 7 M€']);
      const [r, n] = ([['titanium', 3], ['steel', 4], ['megacredits', 7]] as const)[i];
      takeFrom(ctx, p, who, r, n, false);
    },
  },
  'Standard Technology': { onStandardProject: (ctx, o, a, sp) => o === a && sp !== 'Sell Patents' && gain(ctx, o, 'megacredits', 3) },
  'Terraforming Ganymede': { play: (ctx, p) => raiseTR(ctx, p, tags(ctx.s, p, 'jovian')) },
  'Viral Enhancers': {
    onCardPlayed: whenYouPlayTag(['plant', 'microbe', 'animal'], (ctx, o, n, c) => {
      for (let k = 0; k < n; k++) {
        const holds = c.resource && c.type !== 'event' && pl(ctx.s, o).tableau.includes(c.name);
        if (holds && askOption(ctx, 'Viral Enhancers', ['Gain 1 plant', `Add 1 resource to ${c.name}`]) === 1) addRes(ctx, o, c.name, 1);
        else gain(ctx, o, 'plants', 1);
      }
    }),
  },
  Virus: {
    play: (ctx, p) => {
      const s = ctx.s;
      const i = askOption(ctx, 'Virus', ['Remove up to 2 animals', 'Remove up to 5 plants']);
      if (i === 0) {
        const cards = resourceCards(s, 'Animal', { withResources: true }).filter((c) => c.owner !== p && c.name !== 'Pets' && !has(s, c.owner, 'Protected Habitats'));
        const c = askCard(ctx, 'Remove animals from which card?', cards, true);
        if (c) removeRes(ctx, c.owner, c.name, 2, p);
      } else {
        const who = pickOpponent(ctx, p, 'Remove plants from whom?', (o) => !has(s, o, 'Protected Habitats') && !has(s, o, 'Asteroid Deflection System'));
        if (who !== undefined) takeFrom(ctx, p, who, 'plants', 5, false);
      }
    },
  },
  'Saturn Systems': {
    onCardPlayed: (ctx, o, _a, c) => {
      const n = (c.tags ?? []).filter((t) => t === 'jovian').length;
      if (n) prod(ctx, o, 'megacredits', n);
    },
  },
  'Mining Guild': {},
  'Artificial Lake': {},
  'Water Splitting Plant': {},
  Helion: {},
  ThorGate: {},
});

