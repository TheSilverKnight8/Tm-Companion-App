import type { CardData, Requirement } from '../cards/types';
import { HANDLERS, type Handler } from './cards/registry';
import type { Ctx } from './ctx';
import { baseName, card, displayName, mapOf, maybeCard, OFF_MARS_NAMES, type Space } from './data';
import { NEUTRAL, type Amounts, type GameState, type Param, type PayMeans, type Payment, type PlayerState, type Res, type Tile, type Who } from './types';

// The rules the cards build on: resources, production, TR, global parameters, tiles, card
// resources, cards in hand, payments and requirements. Rule numbers come from the card
// repository's constants (see docs/decisions.md); the engine is the app's own.

export const RES_NAMES: Record<Res, string> = { megacredits: 'M€', steel: 'steel', titanium: 'titanium', plants: 'plants', energy: 'energy', heat: 'heat' };
export const PARAM_NAMES: Record<Param, string> = { temperature: 'temperature', oxygen: 'oxygen', oceans: 'oceans', venus: 'Venus' };

export const zero = (): Amounts => ({ megacredits: 0, steel: 0, titanium: 0, plants: 0, energy: 0, heat: 0 });

export const pl = (s: GameState, p: Who): PlayerState => s.players[p];
export const nameOf = (s: GameState, p: Who) => (p === NEUTRAL ? 'Neutral' : (s.players[p]?.name ?? '?'));
export const opponents = (s: GameState, p: Who) => s.players.map((_, i) => i).filter((i) => i !== p);
export const everyone = (s: GameState) => s.players.map((_, i) => i);
export const isSolo = (s: GameState) => s.players.length === 1;
export const has = (s: GameState, p: Who, name: string) => p >= 0 && active(s, p).includes(name);
/** Cards in play that count: Pharmacy Union turned face down does not. */
export function active(s: GameState, p: Who): string[] {
  const x = s.players[p];
  return x.memo['Pharmacy Union:down'] ? x.tableau.filter((n) => n !== 'Pharmacy Union') : x.tableau;
}
export const ownerOf = (s: GameState, name: string): Who | undefined => {
  const i = s.players.findIndex((x) => x.tableau.includes(name));
  return i < 0 ? undefined : i;
};

// ---- Limits ----

export function limits(s: GameState) {
  const amazonis = s.config.map === 'amazonis-planitia';
  return {
    temperature: { min: -30, max: amazonis ? 14 : 8 },
    oxygen: { min: 0, max: amazonis ? 18 : 14 },
    oceans: { min: 0, max: amazonis ? 11 : 9 },
    venus: { min: 0, max: amazonis ? 33 : 30 },
  };
}

export function marsTerraformed(s: GameState) {
  const l = limits(s);
  return s.temperature >= l.temperature.max && s.oxygen >= l.oxygen.max && s.oceans >= l.oceans.max;
}

// ---- Prompts ----

export function askPlayer(ctx: Ctx, title: string, players: Who[], optional = false): Who | undefined {
  if (players.length === 0) return undefined;
  if (players.length === 1 && !optional) return players[0];
  const a = ctx.ask<number | null>({ kind: 'player', title, players, optional });
  return a ?? undefined;
}

export function askOption(ctx: Ctx, title: string, options: string[], detail?: string): number {
  if (options.length <= 1) return 0;
  return ctx.ask<number>({ kind: 'option', title, options, detail });
}

export function askYes(ctx: Ctx, title: string, yes = 'Yes', no = 'No'): boolean {
  return askOption(ctx, title, [yes, no]) === 0;
}

export function askNumber(ctx: Ctx, title: string, min: number, max: number, initial?: number): number {
  if (max <= min) return Math.max(0, max);
  return ctx.ask<number>({ kind: 'number', title, min, max, initial });
}

export type CardRef = { name: string; owner: Who };

export function askCard(ctx: Ctx, title: string, cards: CardRef[], optional = false): CardRef | undefined {
  if (cards.length === 0) return undefined;
  if (cards.length === 1 && !optional) return cards[0];
  const a = ctx.ask<string | null>({ kind: 'card', title, cards, optional });
  if (a == null) return undefined;
  const i = a.indexOf(':');
  return { owner: Number(a.slice(0, i)), name: a.slice(i + 1) };
}

/** Cards in play holding a kind of resource (all players unless `owner`), optionally with a tag. */
export function resourceCards(s: GameState, type: string | undefined, opts: { owner?: Who; tag?: string; except?: string; withResources?: boolean } = {}): CardRef[] {
  const out: CardRef[] = [];
  s.players.forEach((_, owner) => {
    if (opts.owner !== undefined && opts.owner !== owner) return;
    for (const name of active(s, owner)) {
      const c = maybeCard(name);
      if (!c?.resource || name === opts.except) continue;
      if (type && c.resource !== type) continue;
      if (opts.tag && !(c.tags ?? []).includes(opts.tag)) continue;
      if (opts.withResources && !(s.players[owner].cardRes[name] > 0)) continue;
      out.push({ name, owner });
    }
  });
  return out;
}

// ---- Effects of cards in play ----

export function eachHandler(ctx: Ctx, hook: keyof Handler, fn: (owner: Who, name: string, h: Handler) => void) {
  if (ctx.solar) return;
  ctx.s.players.forEach((_, owner) => {
    for (const name of [...active(ctx.s, owner)]) {
      const h = HANDLERS[baseName(name)];
      if (h?.[hook]) fn(owner, name, h);
    }
  });
}

export const ruling = (s: GameState, party: string) => s.turmoil?.ruling === party;

// ---- Resources and production ----

export function gain(ctx: Ctx, p: Who, res: Res, n: number) {
  if (p < 0 || !n) return;
  pl(ctx.s, p).res[res] += n;
}

/** Paying: the amount comes off even when the app counts less (the table is right; the app warns). */
export function spend(ctx: Ctx, p: Who, res: Res, n: number) {
  if (p < 0 || n <= 0) return;
  const x = pl(ctx.s, p);
  x.res[res] -= n;
  if (x.res[res] < 0) ctx.warn(`${x.name}: ${RES_NAMES[res]} below zero in the app (${x.res[res]}). Fix it with Adjust if the table differs.`);
}

/** Losing "up to": only what is there. Returns the amount lost. */
export function lose(ctx: Ctx, p: Who, res: Res, n: number, by?: Who) {
  if (p < 0 || n <= 0) return 0;
  const x = pl(ctx.s, p);
  const lost = Math.min(n, Math.max(0, x.res[res]));
  x.res[res] -= lost;
  if (by !== undefined && by !== p && lost > 0) {
    if (res === 'plants') ctx.s.plantsRemoved = true;
    harm(ctx, p, by);
  }
  return lost;
}

/** Another player removed resources or production (Law Suit, Mons Insurance). */
export function harm(ctx: Ctx, victim: Who, by: Who) {
  if (victim < 0 || by === victim) return;
  const list = (ctx.s.harmedBy[victim] ??= []);
  if (by >= 0 && !list.includes(by)) list.push(by);
  const mons = ctx.s.players.findIndex((_, i) => has(ctx.s, i, 'Mons Insurance'));
  if (mons >= 0 && mons !== victim) {
    const pay = Math.min(3, Math.max(0, pl(ctx.s, mons).res.megacredits));
    if (pay > 0) {
      pl(ctx.s, mons).res.megacredits -= pay;
      gain(ctx, victim, 'megacredits', pay);
      ctx.log(`Mons Insurance: ${nameOf(ctx.s, mons)} pays ${pay} M€ to ${nameOf(ctx.s, victim)}`);
    }
  }
}

export function prod(ctx: Ctx, p: Who, res: Res, n: number, by?: Who) {
  if (p < 0 || !n) return 0;
  const x = pl(ctx.s, p);
  const min = res === 'megacredits' ? -5 : 0;
  const before = x.prod[res];
  x.prod[res] = Math.max(min, before + n);
  const change = x.prod[res] - before;
  if (n < 0 && change > n && by === p) ctx.warn(`${x.name}: ${RES_NAMES[res]} production could not go that low.`);
  if (change < 0 && by !== undefined && by !== p) harm(ctx, p, by);
  if (change > 0) eachHandler(ctx, 'onProductionGain', (owner, _n, h) => owner === p && h.onProductionGain!(ctx, owner, res, change));
  return change;
}

export function prodAll(ctx: Ctx, p: Who, amounts: Partial<Amounts>) {
  for (const [r, n] of Object.entries(amounts)) prod(ctx, p, r as Res, n ?? 0, p);
}

// ---- Terraform rating ----

export function raiseTR(ctx: Ctx, p: Who, n: number) {
  if (p < 0 || n <= 0 || ctx.solar) return;
  const x = pl(ctx.s, p);
  if (has(ctx.s, p, 'Preservation Program') && !x.memo['Preservation Program:used'] && ctx.s.phase === 'action') {
    x.memo['Preservation Program:used'] = true;
    n -= 1;
    ctx.log(`Preservation Program: ${x.name} skips the first TR this generation`);
    if (n <= 0) return;
  }
  if (ruling(ctx.s, 'Reds') && ctx.s.phase === 'action') {
    spend(ctx, p, 'megacredits', 3 * n);
    ctx.log(`Reds policy: ${x.name} pays ${3 * n} M€`);
  }
  x.tr += n;
  x.trRaisedThisGen = true;
  eachHandler(ctx, 'onTR', (owner, _n, h) => h.onTR!(ctx, owner, p, n));
}

export function lowerTR(ctx: Ctx, p: Who, n: number) {
  if (p < 0 || n <= 0) return;
  pl(ctx.s, p).tr = Math.max(0, pl(ctx.s, p).tr - n);
}

// ---- Global parameters ----

/** Raise temperature, oxygen or Venus by steps (temperature steps are 2 °C). Returns steps taken. */
export function raise(ctx: Ctx, p: Who, param: 'temperature' | 'oxygen' | 'venus', steps: number): number {
  const s = ctx.s;
  const l = limits(s)[param];
  const per = param === 'temperature' || param === 'venus' ? 2 : 1;
  const before = s[param];
  const can = Math.max(0, Math.floor((l.max - before) / per));
  const n = Math.min(steps, can);
  if (n <= 0) {
    if (steps > 0) ctx.log(`${PARAM_NAMES[param]} is already at its maximum`);
    return 0;
  }
  s[param] = before + n * per;
  ctx.log(`${PARAM_NAMES[param]} ${fmtParam(param, before)} → ${fmtParam(param, s[param])}`, p);
  if (!ctx.solar) {
    raiseTR(ctx, p, n);
    eachHandler(ctx, 'onRaise', (owner, _n, h) => h.onRaise!(ctx, owner, p, param, n));
    if (param === 'venus') {
      s.players.forEach((_, i) => {
        if (has(s, i, 'Aphrodite')) gain(ctx, i, 'megacredits', 2 * n);
      });
    }
  }
  trackBonuses(ctx, p, param, before, s[param]);
  return n;
}

export function fmtParam(param: Param, v: number) {
  return param === 'temperature' ? `${v} °C` : param === 'oceans' ? `${v}` : `${v}%`;
}

function trackBonuses(ctx: Ctx, p: Who, param: 'temperature' | 'oxygen' | 'venus', from: number, to: number) {
  if (p < 0) return;
  const { map } = mapOf(ctx.s.config.map);
  for (const b of map.tracks[param]) {
    if (b.value > from && b.value <= to) {
      switch (b.bonus) {
        case 'heatproduction':
          prod(ctx, p, 'heat', 1);
          ctx.log(`Track bonus: +1 heat production`, p);
          break;
        case 'plant':
          prod(ctx, p, 'plants', 1);
          ctx.log(`Track bonus: +1 plant production`, p);
          break;
        case 'ocean':
          ctx.log(`Track bonus: place an ocean`, p);
          placeOcean(ctx, p);
          break;
        case 'temperature':
          ctx.log(`Track bonus: raise the temperature`, p);
          raise(ctx, p, 'temperature', 1);
          break;
        case 'drawcard':
          ctx.log(`Track bonus: draw a card`, p);
          draw(ctx, p, 1);
          break;
        case 'tr':
          ctx.log(`Track bonus: +1 TR`, p);
          raiseTR(ctx, p, 1);
          break;
        case 'colony':
          ctx.log(`Track bonus: build a colony`, p);
          buildColonyHook(ctx, p, {});
          break;
      }
    }
  }
}

// colonies.ts registers this to avoid an import cycle at load time.
export let buildColonyHook: (ctx: Ctx, p: Who, o: { allowDuplicates?: boolean; title?: string }) => void = () => {};
export function setBuildColony(f: typeof buildColonyHook) {
  buildColonyHook = f;
}
export let sendDelegateHook: (ctx: Ctx, p: Who, count: number, o?: { manyParties?: boolean; fromLobby?: boolean }) => void = () => {};
export function setSendDelegate(f: typeof sendDelegateHook) {
  sendDelegateHook = f;
}

// ---- Board ----

export const onMars = (id: string) => !id.startsWith('c');
export const isCityTile = (t?: Tile) => t?.kind === 'city';
export const tilesOf = (s: GameState, p?: Who) => Object.entries(s.board).filter(([, t]) => p === undefined || t.owner === p);

export function citiesCount(s: GameState, p?: Who, where: 'onmars' | 'offmars' | 'everywhere' = 'everywhere') {
  return tilesOf(s, p).filter(([id, t]) => t.kind === 'city' && (where === 'everywhere' || (where === 'onmars') === onMars(id))).length;
}
export const greeneriesCount = (s: GameState, p?: Who) => tilesOf(s, p).filter(([, t]) => t.kind === 'greenery').length;
export const coloniesCount = (s: GameState, p?: Who) => s.colonies.reduce((n, c) => n + c.colonies.filter((o) => p === undefined || o === p).length, 0);

export function adjacent(s: GameState, id: string): string[] {
  return mapOf(s.config.map).byId.get(id)?.adjacent ?? [];
}

function spaceFree(s: GameState, sp: Space, p: Who) {
  if (sp.type === 'colony' || s.board[sp.id] || s.nomads === sp.id) return false;
  const claim = s.claims[sp.id];
  return claim === undefined || claim === p;
}

export type PlaceOn = 'land' | 'ocean' | 'isolated' | 'volcanic' | 'noctis' | 'city' | 'away-from-cities' | 'any';

/** Legal spaces for a tile, by the usual placement rules. */
export function legalSpaces(s: GameState, p: Who, kind: Tile['kind'], on?: string): string[] {
  const { map } = mapOf(s.config.map);
  const noctis = s.config.map === 'tharsis' ? map.noctisCity : undefined;
  const free = map.spaces.filter((sp) => spaceFree(s, sp, p) && (sp.id !== noctis || on === 'noctis'));
  const land = free.filter((sp) => sp.type === 'land');
  const oceanSpaces = free.filter((sp) => sp.type === 'ocean');
  const noCityNext = (sp: Space) => !(sp.adjacent ?? []).some((a) => isCityTile(s.board[a]));
  const ids = (l: Space[]) => l.map((x) => x.id);
  if (on === 'any') return ids(free);
  switch (kind) {
    case 'ocean':
      return ids(on === 'land' ? land : oceanSpaces);
    case 'greenery': {
      const base = on === 'ocean' ? oceanSpaces : land;
      const mine = base.filter((sp) => (sp.adjacent ?? []).some((a) => s.board[a] && s.board[a].owner === p && s.board[a].kind !== 'ocean'));
      return ids(mine.length > 0 ? mine : base);
    }
    case 'city':
    case 'special': {
      if (on === 'noctis') return noctis ? (s.board[noctis] ? [] : [noctis]) : ids(land.filter(noCityNext));
      if (on === 'ocean') return ids(oceanSpaces);
      if (on === 'isolated') return ids(land.filter((sp) => !(sp.adjacent ?? []).some((a) => s.board[a])));
      if (on === 'volcanic') {
        const v = land.filter((sp) => sp.volcanic);
        return ids(v.length > 0 ? v : land);
      }
      if (on === 'away-from-cities') return ids(land.filter(noCityNext));
      if (kind === 'city' || on === 'city') return ids(land.filter(noCityNext));
      return ids(land);
    }
  }
}

export interface PlaceOptions {
  on?: string;
  /** A fixed space (off-Mars cities). */
  space?: string;
  /** Narrow the legal spaces (cards with their own placement rules). */
  filter?: (sp: Space) => boolean;
  name?: string;
  title?: string;
  /** Extra copies of the placement bonus (Frontier Town). */
  bonusTimes?: number;
  /** No placement bonuses (World Government). */
  noBonus?: boolean;
  owner?: Who;
}

const TILE_WORDS: Record<Tile['kind'], string> = { city: 'city', greenery: 'greenery', ocean: 'ocean', special: 'special tile' };

/** Place a tile: the user taps the space. Returns the space, or undefined if there is none. */
export function placeTile(ctx: Ctx, p: Who, kind: Tile['kind'], o: PlaceOptions = {}): string | undefined {
  const s = ctx.s;
  let space = o.space;
  if (!space) {
    const { byId } = mapOf(s.config.map);
    let spaces = legalSpaces(s, p, kind, o.on);
    if (o.filter) spaces = spaces.filter((id) => o.filter!(byId.get(id)!));
    const anySpaces = legalSpaces(s, p, kind, 'any');
    if (spaces.length === 0 && anySpaces.length === 0) {
      ctx.warn(`No free space for the ${TILE_WORDS[kind]}.`);
      return undefined;
    }
    const title = o.title ?? `${nameOf(s, p)}: place ${kind === 'special' && o.name ? displayName(o.name) : `${kind === 'ocean' ? 'an' : 'a'} ${TILE_WORDS[kind]}`}`;
    space = ctx.ask<string>({ kind: 'space', title, spaces, tile: kind, any: anySpaces });
  }
  const owner = kind === 'ocean' ? undefined : (o.owner ?? p);
  const tile: Tile = { kind, owner, name: o.name };
  s.board[space] = tile;
  const where = OFF_MARS_NAMES[space] ?? `space ${space}`;
  ctx.log(`${kind === 'special' && o.name ? displayName(o.name) : TILE_WORDS[kind]} on ${where}`, p);
  if (kind === 'ocean') {
    s.oceans += 1;
    raiseTR(ctx, p, 1);
  }
  if (!o.noBonus && !ctx.solar && p >= 0) placementBonuses(ctx, p, space, tile, o.bonusTimes ?? 1);
  if (kind === 'greenery') raise(ctx, p, 'oxygen', 1);
  if (!ctx.solar) eachHandler(ctx, 'onTilePlaced', (h_owner, _n, h) => h.onTilePlaced!(ctx, h_owner, p, tile, space!));
  return space;
}

export function placeOcean(ctx: Ctx, p: Who, o: PlaceOptions = {}) {
  if (ctx.s.oceans >= limits(ctx.s).oceans.max) {
    ctx.log('All oceans are placed');
    return undefined;
  }
  return placeTile(ctx, p, 'ocean', o);
}

function placementBonuses(ctx: Ctx, p: Who, space: string, tile: Tile, times: number) {
  const s = ctx.s;
  const sp = mapOf(s.config.map).byId.get(space);
  if (!sp) return;
  spaceBonuses(ctx, p, space, times);
  placementExtras(ctx, p, space, tile, sp);
}

/** The bonuses printed on a space (Mars Nomads collects these alone). */
export function spaceBonuses(ctx: Ctx, p: Who, space: string, times = 1) {
  const s = ctx.s;
  const sp = mapOf(s.config.map).byId.get(space);
  if (!sp) return;
  const gains: string[] = [];
  for (let t = 0; t < times; t++) {
    for (const b of sp.bonus ?? []) {
      switch (b) {
        case 'steel':
        case 'titanium':
        case 'heat':
        case 'energy':
          gain(ctx, p, b, 1);
          gains.push(b);
          break;
        case 'plant':
          gain(ctx, p, 'plants', 1);
          gains.push('plant');
          break;
        case 'draw_card':
          gains.push('card');
          draw(ctx, p, 1);
          break;
        case 'energy_production':
          prod(ctx, p, 'energy', 1);
          break;
        case 'ocean':
          if (s.oceans < limits(s).oceans.max) {
            ctx.log('Hellas south pole: pay 6 M€ to place an ocean', p);
            pay(ctx, p, 6, { title: 'Pay 6 M€ for the bonus ocean' });
            placeOcean(ctx, p);
          }
          break;
        case 'temperature':
          if (s.temperature < limits(s).temperature.max) {
            ctx.log('North pole: pay 4 M€ to raise the temperature', p);
            pay(ctx, p, 4, { title: 'Pay 4 M€ to raise the temperature' });
            raise(ctx, p, 'temperature', 1);
          }
          break;
        case 'colony':
          if (s.config.modules.colonies) {
            ctx.log('Pay 5 M€ to build a colony', p);
            pay(ctx, p, 5, { title: 'Pay 5 M€ to build a colony' });
            buildColonyHook(ctx, p, {});
          }
          break;
        case 'delegate':
          if (s.turmoil) sendDelegateHook(ctx, p, 1);
          break;
        case 'standard_resource':
          gainStandardResource(ctx, p, 1);
          break;
        case 'microbe':
        case 'animal':
        case 'science':
        case 'data':
        case 'asteroid':
          addToAnyCard(ctx, p, b[0].toUpperCase() + b.slice(1), 1, { own: true });
          break;
      }
    }
  }
  if (gains.length) ctx.log(`Placement bonus: ${gains.join(', ')}`, p);
}

function placementExtras(ctx: Ctx, p: Who, space: string, tile: Tile, sp: Space) {
  const s = ctx.s;
  // Adjacent oceans pay 2 M€ each (Lakefront Resorts: 3).
  const oceansNext = (sp.adjacent ?? []).filter((a) => s.board[a]?.kind === 'ocean').length;
  if (oceansNext > 0) {
    const each = has(s, p, 'Lakefront Resorts') ? 3 : 2;
    gain(ctx, p, 'megacredits', each * oceansNext);
    ctx.log(`${oceansNext} ocean${oceansNext > 1 ? 's' : ''} next to it: +${each * oceansNext} M€`, p);
  }
  if (onMars(space)) {
    if (ruling(s, 'Mars First')) gain(ctx, p, 'steel', 1);
    if (tile.kind === 'greenery' && ruling(s, 'Greens')) gain(ctx, p, 'megacredits', 4);
    if (s.claims[space] === p && has(s, p, 'Arcadian Communities')) {
      gain(ctx, p, 'megacredits', 3);
      ctx.log('Arcadian Communities: +3 M€', p);
    }
    if ((sp.bonus ?? []).some((b) => b === 'steel' || b === 'titanium')) {
      s.players.forEach((_, i) => {
        if (i === p && has(s, i, 'Mining Guild')) prod(ctx, i, 'steel', 1);
      });
    }
    // Philares: each new adjacency between the owner's tile and an opponent's tile.
    s.players.forEach((_, owner) => {
      if (!has(s, owner, 'Philares') || tile.owner === undefined) return;
      const adj = (sp.adjacent ?? []).map((a) => s.board[a]).filter((t) => t?.owner !== undefined && t.kind !== 'ocean');
      const n = tile.owner === owner ? adj.filter((t) => t!.owner !== owner).length : adj.filter((t) => t!.owner === owner).length;
      if (n > 0) {
        ctx.log(`Philares: ${nameOf(s, owner)} gains ${n} standard resource${n > 1 ? 's' : ''}`);
        gainStandardResource(ctx, owner, n);
      }
    });
  }
  delete s.claims[space];
}

export function gainStandardResource(ctx: Ctx, p: Who, n: number) {
  const opts: Res[] = ['megacredits', 'steel', 'titanium', 'plants', 'energy', 'heat'];
  const i = askOption(ctx, `${nameOf(ctx.s, p)}: gain ${n} of which resource?`, opts.map((r) => RES_NAMES[r]));
  gain(ctx, p, opts[i], n);
}

// ---- Card resources ----

export function addRes(ctx: Ctx, owner: Who, name: string, n: number) {
  if (owner < 0 || n <= 0) return;
  const x = pl(ctx.s, owner);
  x.cardRes[name] = (x.cardRes[name] ?? 0) + n;
  const type = maybeCard(name)?.resource ?? '';
  ctx.log(`+${n} ${type.toLowerCase()} on ${displayName(name)}`, owner);
  eachHandler(ctx, 'onCardResource', (h_owner, _n, h) => h.onCardResource!(ctx, h_owner, name, type, n));
}

export function removeRes(ctx: Ctx, owner: Who, name: string, n: number, by?: Who) {
  const x = pl(ctx.s, owner);
  const removed = Math.min(n, x.cardRes[name] ?? 0);
  x.cardRes[name] = (x.cardRes[name] ?? 0) - removed;
  if (removed > 0) {
    ctx.log(`−${removed} ${(maybeCard(name)?.resource ?? '').toLowerCase()} from ${displayName(name)}`, owner);
    if (by !== undefined && by !== owner) harm(ctx, owner, by);
  }
  return removed;
}

/** Add resources to a card in play, chosen by the player (own cards only unless `any`). */
export function addToAnyCard(ctx: Ctx, p: Who, type: string | undefined, n: number, o: { own?: boolean; tag?: string; except?: string; title?: string } = {}) {
  if (n <= 0) return undefined;
  const cards = resourceCards(ctx.s, type, { owner: o.own === false ? undefined : p, tag: o.tag, except: o.except });
  if (cards.length === 0) {
    ctx.log(`No card to take ${n} ${(type ?? 'resource').toLowerCase()}${n > 1 ? 's' : ''}`, p);
    return undefined;
  }
  const c = askCard(ctx, o.title ?? `${nameOf(ctx.s, p)}: add ${n} ${(type ?? 'resource').toLowerCase()}${n > 1 ? 's' : ''} to which card?`, cards);
  if (c) addRes(ctx, c.owner, c.name, n);
  return c;
}

// ---- Cards in hand ----

/** Drawn cards: for the player using this phone the app asks which (they can skip naming). */
export function draw(ctx: Ctx, p: Who, n: number, o: { tag?: string; title?: string } = {}) {
  if (p < 0 || n <= 0) return;
  const x = pl(ctx.s, p);
  x.handCount += n;
  if (p === ctx.me) {
    const names = ctx.ask<string[]>({ kind: 'cardNames', title: o.title ?? `Name the ${n} card${n > 1 ? 's' : ''} you drew${o.tag ? ` (${o.tag})` : ''}`, count: n, exact: false, pool: 'all', filter: o.tag ? { tag: o.tag } : undefined });
    x.hand.push(...names.slice(0, n));
  }
  ctx.log(`draws ${n} card${n > 1 ? 's' : ''}`, p);
}

/** Look at n, keep some (paying 3 M€ each when `buy`). */
export function drawKeep(ctx: Ctx, p: Who, n: number, keep: number, o: { buy?: boolean; tag?: string } = {}) {
  if (p < 0) return;
  let kept = keep;
  if (o.buy) {
    kept = askNumber(ctx, `${nameOf(ctx.s, p)}: how many of the ${n} did they buy?`, 0, n, 0);
    if (kept > 0) spend(ctx, p, 'megacredits', kept * buyCost(ctx.s, p));
  }
  if (kept > 0) draw(ctx, p, kept, { title: `Name the ${kept} card${kept > 1 ? 's' : ''} you kept`, tag: o.tag });
}

export function buyCost(s: GameState, p: Who) {
  if (has(s, p, 'Polyphemos')) return 5;
  if (has(s, p, 'TerraLabs Research')) return 1;
  return 3;
}

export function discard(ctx: Ctx, p: Who, n: number, title?: string) {
  if (p < 0 || n <= 0) return [];
  const x = pl(ctx.s, p);
  const count = Math.min(n, x.handCount);
  x.handCount -= count;
  let names: string[] = [];
  if (p === ctx.me && x.hand.length > 0) {
    names = ctx.ask<string[]>({ kind: 'cardNames', title: title ?? `Which card${count > 1 ? 's' : ''} did you discard?`, count, exact: false, pool: 'hand' });
    for (const name of names) {
      const i = x.hand.indexOf(name);
      if (i >= 0) x.hand.splice(i, 1);
    }
  }
  ctx.log(`discards ${count} card${count !== 1 ? 's' : ''}`, p);
  return names;
}

// ---- Tags ----

/** Tags in play. Events' tags do not count; wild tags count for any tag unless `raw` (VP and awards). */
export function tags(s: GameState, p: Who, tag: string, raw = false): number {
  if (p < 0) return 0;
  if (tag === 'event') return pl(s, p).events.length;
  let n = 0;
  for (const name of active(s, p)) {
    for (const t of maybeCard(name)?.tags ?? []) {
      if (t === tag) n++;
      else if (t === 'wild' && !raw && tag !== 'wild') n++;
    }
  }
  return n;
}

export function distinctTags(s: GameState, p: Who) {
  const set = new Set<string>();
  let wild = 0;
  for (const name of active(s, p)) for (const t of maybeCard(name)?.tags ?? []) (t === 'wild' ? wild++ : set.add(t));
  return set.size + wild;
}

// ---- Requirements ----

const PARTY_REQ = (s: GameState, p: Who, party: string) => s.turmoil !== undefined && (s.turmoil.ruling === party || (s.turmoil.parties[party]?.delegates[p] ?? 0) >= 2);

/** Requirements the app counts as not met (the table may differ: the user can record anyway). */
export function unmet(s: GameState, p: Who, c: CardData): string[] {
  const out: string[] = [];
  const x = pl(s, p);
  const tolerance = (has(s, p, 'Inventrix') || has(s, p, 'Adaptation Technology') || x.memo['Special Design'] ? 2 : 0) + (x.memo['Ecology Experts'] ? 99 : 0);
  for (const r of c.requirements ?? []) {
    const n = r.count ?? 1;
    const check = (now: number, need: number, label: string, unit: string, step = 1, venusExtra = 0) => {
      const tol = (tolerance + venusExtra) * step;
      const ok = r.max ? now <= need + tol : now >= need - tol;
      if (!ok) out.push(`${label} ${need}${unit} ${r.max ? 'or less' : 'or more'} (now ${now}${unit})`);
    };
    if (r.temperature !== undefined) check(s.temperature, r.temperature, 'Temperature', ' °C', 2);
    else if (r.oxygen !== undefined) check(s.oxygen, r.oxygen, 'Oxygen', '%');
    else if (r.oceans !== undefined) check(s.oceans, r.oceans, 'Oceans', '');
    else if (r.venus !== undefined) check(s.venus, r.venus, 'Venus', '%', 2, has(s, p, 'Morning Star Inc.') ? 2 : 0);
    else if (r.tag !== undefined) {
      const now = tags(s, p, r.tag) + (c.tags ?? []).filter((t) => t === r.tag).length;
      if (r.max ? now > n : now < n) out.push(`${n} ${r.tag} tag${n > 1 ? 's' : ''}${r.max ? ' at most' : ''} (has ${now})`);
    } else if (r.production !== undefined) {
      if (x.prod[r.production as Res] < n) out.push(`${n} ${RES_NAMES[r.production as Res]} production`);
    } else if (r.cities !== undefined) {
      if (r.nextTo) {
        const cities = tilesOf(s, r.all ? undefined : p).filter(([id, t]) => t.kind === 'city' && onMars(id));
        if (!cities.some(([id]) => adjacent(s, id).some((a) => s.board[a]?.kind === 'ocean'))) out.push(r.all ? 'A city next to an ocean' : 'Your city next to an ocean');
      } else {
        const now = citiesCount(s, r.all ? undefined : p);
        if (r.max ? now > n : now < n) out.push(`${n} cit${n > 1 ? 'ies' : 'y'}${r.all ? ' in play' : ''} (now ${now})`);
      }
    } else if (r.greeneries !== undefined) {
      const now = greeneriesCount(s, r.all ? undefined : p);
      if (r.max ? now > n : now < n) out.push(`${n} greener${n > 1 ? 'ies' : 'y'} (now ${now})`);
    } else if (r.colonies !== undefined) {
      const now = coloniesCount(s, r.all ? undefined : p);
      if (r.max ? now > n : now < n) out.push(`${r.max ? 'At most ' : ''}${n} colon${n > 1 ? 'ies' : 'y'} (now ${now})`);
    } else if (r.floaters !== undefined) {
      const now = resourceCards(s, 'Floater', { owner: p }).reduce((t, c2) => t + (x.cardRes[c2.name] ?? 0), 0);
      if (now < n) out.push(`${n} floaters (has ${now})`);
    } else if (r.party !== undefined) {
      if (!PARTY_REQ(s, p, r.party)) out.push(`${r.party} ruling, or 2 of your delegates there`);
    } else if (r.chairman !== undefined) {
      if (s.turmoil?.chairman !== p) out.push('You are chairman');
    } else if (r.partyLeader !== undefined) {
      const lead = s.turmoil ? Object.values(s.turmoil.parties).filter((q) => q.leader === p).length : 0;
      if (lead < n) out.push(`Party leader in ${n} part${n > 1 ? 'ies' : 'y'}`);
    } else if (r.plantsRemoved) {
      if (!s.plantsRemoved) out.push("A player removed another player's plants this generation");
    } else if (r.tr !== undefined) {
      if (r.max ? x.tr > n : x.tr < n) out.push(`TR ${n}`);
    } else if (r.resourceTypes !== undefined) {
      // Not used by in-scope cards beyond display.
    }
  }
  return out;
}

export function reqText(r: Requirement) {
  return JSON.stringify(r);
}

// ---- Costs and payment ----

/** A card's cost for a player after discounts. */
export function costOf(s: GameState, p: Who, c: CardData): number {
  let cost = c.cost ?? 0;
  const x = pl(s, p);
  const ctags = c.tags ?? [];
  for (const name of active(s, p)) {
    const pc = maybeCard(name);
    const ds = pc?.cardDiscount === undefined ? [] : Array.isArray(pc.cardDiscount) ? pc.cardDiscount : [pc.cardDiscount];
    for (const d of ds) {
      if (d.tag === undefined) cost -= d.amount;
      else {
        const k = ctags.filter((t) => t === d.tag).length;
        cost -= d.per === 'card' ? (k > 0 ? d.amount : 0) : d.amount * k;
      }
    }
    const h = HANDLERS[baseName(name)];
    if (h?.discount) cost -= h.discount(s, p, c);
  }
  cost -= x.mods.nextCardDiscount;
  return Math.max(0, cost);
}

export const steelValue = (s: GameState, p: Who) => 2 + pl(s, p).mods.steel;
export const titaniumValue = (s: GameState, p: Who) => 3 + pl(s, p).mods.titanium + (ruling(s, 'Unity') ? 1 : 0);

export interface PayOptions {
  title?: string;
  tags?: string[];
  steel?: boolean;
  titanium?: boolean;
  /** A standard project (Kuiper Cooperative, Spire). */
  project?: string;
}

export function payMeans(s: GameState, p: Who, o: PayOptions): PayMeans {
  const x = pl(s, p);
  const t = o.tags ?? [];
  const m: PayMeans = { megacredits: { have: x.res.megacredits, value: 1 } };
  if (o.steel || t.includes('building')) m.steel = { have: x.res.steel, value: steelValue(s, p) };
  if (o.titanium || t.includes('space')) m.titanium = { have: x.res.titanium, value: titaniumValue(s, p) };
  if (has(s, p, 'Helion')) m.heat = { have: x.res.heat, value: 1 };
  if (t.includes('building') && has(s, p, 'Martian Lumber Corp')) m.plants = { have: x.res.plants, value: 3 };
  if (t.includes('venus') && has(s, p, 'Dirigibles')) m.floaters = { have: x.cardRes['Dirigibles'] ?? 0, value: 3 };
  if (t.includes('plant') && has(s, p, 'Psychrophiles')) m.microbes = { have: x.cardRes['Psychrophiles'] ?? 0, value: 2 };
  if ((t.includes('space') || t.includes('city')) && has(s, p, 'Carbon Nanosystems')) m.graphene = { have: x.cardRes['Carbon Nanosystems'] ?? 0, value: 4 };
  if ((o.project === 'Aquifer' || o.project === 'Asteroid:SP') && has(s, p, 'Kuiper Cooperative')) m.asteroids = { have: x.cardRes['Kuiper Cooperative'] ?? 0, value: 1 };
  if (o.project && has(s, p, 'Spire')) m.science = { have: x.cardRes['Spire'] ?? 0, value: 2 };
  for (const k of Object.keys(m) as (keyof Payment)[]) if (k !== 'megacredits' && !(m[k]!.have > 0)) delete m[k];
  return m;
}

const PAY_CARD: Partial<Record<keyof Payment, string>> = { floaters: 'Dirigibles', microbes: 'Psychrophiles', graphene: 'Carbon Nanosystems', asteroids: 'Kuiper Cooperative', science: 'Spire' };

/** Pay a cost. Asks how only when the player has something besides M€ that may be used. */
export function pay(ctx: Ctx, p: Who, cost: number, o: PayOptions = {}): Payment {
  if (p < 0 || cost <= 0) return {};
  const means = payMeans(ctx.s, p, o);
  const payment: Payment = Object.keys(means).length > 1 ? ctx.ask<Payment>({ kind: 'payment', title: o.title ?? `${nameOf(ctx.s, p)}: pay ${cost} M€`, cost, player: p, means }) : { megacredits: cost };
  for (const [k, n] of Object.entries(payment) as [keyof Payment, number][]) {
    if (!n) continue;
    if (k === 'megacredits' || k === 'steel' || k === 'titanium' || k === 'heat' || k === 'plants') spend(ctx, p, k, n);
    else if (PAY_CARD[k]) removeRes(ctx, p, PAY_CARD[k]!, n);
  }
  return payment;
}

/** Spend heat, letting Stormcraft Incorporated use floaters as 2 heat each. */
export function spendHeat(ctx: Ctx, p: Who, n: number) {
  const floaters = has(ctx.s, p, 'Stormcraft Incorporated') ? (pl(ctx.s, p).cardRes['Stormcraft Incorporated'] ?? 0) : 0;
  let use = 0;
  if (floaters > 0) use = askNumber(ctx, `Use how many Stormcraft floaters (2 heat each)?`, 0, Math.min(floaters, Math.ceil(n / 2)), 0);
  if (use > 0) removeRes(ctx, p, 'Stormcraft Incorporated', use);
  spend(ctx, p, 'heat', Math.max(0, n - use * 2));
}

// ---- Victory points from a card's data ----

export function cardVp(s: GameState, p: Who, name: string): number {
  const c = maybeCard(name);
  if (!c || c.vp === undefined) return HANDLERS[baseName(name)]?.vp?.(s, p) ?? 0;
  if (typeof c.vp === 'number') return c.vp;
  if (c.vp === 'special') return HANDLERS[baseName(name)]?.vp?.(s, p) ?? 0;
  const v = c.vp as { resourcesHere?: unknown; tag?: string; per?: number; each?: number; cities?: object; colonies?: object; oceans?: object; nextToThis?: object };
  let n = 0;
  if (v.nextToThis) {
    // The tile this card placed (special tiles carry the card's tile name).
    const tileName = c.behavior?.tile?.type ?? name;
    const at = Object.entries(s.board).find(([, t]) => t.name === tileName && t.owner === p)?.[0];
    const next = at ? adjacent(s, at).map((a) => s.board[a]) : [];
    n = next.filter((t) => (v.cities ? t?.kind === 'city' : t?.kind === 'ocean')).length;
  } else if (v.resourcesHere !== undefined) n = pl(s, p).cardRes[name] ?? 0;
  else if (v.tag) n = tags(s, p, v.tag, true);
  else if (v.cities) n = citiesCount(s);
  else if (v.colonies) n = coloniesCount(s);
  else if (v.oceans) n = s.oceans;
  if (v.each) n *= v.each;
  if (v.per) n = Math.floor(n / v.per);
  return n;
}

export { card, NEUTRAL };
