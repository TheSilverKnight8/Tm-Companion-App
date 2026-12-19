import type { CardData } from '../cards/types';
import { runBehavior } from './behavior';
import { HANDLERS } from './cards/registry';
import './cards';
import { buildColony, endGenerationColonies, trade } from './colonies';
import { Ctx, NeedChoice } from './ctx';
import { baseName, card, displayName, mapOf, maybeCard, newCopyKey } from './data';
import {
  askNumber, askOption, buyCost, discard, draw, eachHandler, gain, has, isSolo, limits, marsTerraformed, nameOf, pay, pl, placeOcean,
  placeTile, prod, raise, raiseTR, RES_NAMES, spend, spendHeat, unmet, zero, costOf,
} from './rules';
import { milestoneMet, awardCost } from './scoring';
import { addNeutral, lobby, newTurmoil, partyAction, turmoilPhase } from './turmoil';
import { GLOBAL_EVENTS } from './data';
import { NEUTRAL, RES, type Action, type GameConfig, type GameState, type PlayerState, type Prompt, type Res, type Who } from './types';

// Works out the game from the actions entered. apply() runs one action on a copy of the
// state; when the action needs an answer it returns the prompt instead, and the action is
// run again with the answer added (see ctx.ts).

export const STANDARD_PROJECTS = ['Sell Patents', 'Power Plant:SP', 'Asteroid:SP', 'Aquifer', 'Greenery', 'City', 'Air Scrapping', 'Build Colony', 'Buffer Gas'] as const;
export const MILESTONE_COST = 8;
export const MAX_MILESTONES = 3;
export const MAX_AWARDS = 3;

function newPlayer(config: GameConfig, i: number): PlayerState {
  const solo = config.players.length === 1;
  const prodStart = config.modules.corpera ? zero() : { megacredits: 1, steel: 1, titanium: 1, plants: 1, energy: 1, heat: 1 };
  if (solo && config.modules.colonies) prodStart.megacredits -= 2;
  return {
    name: config.players[i].name,
    color: config.players[i].color,
    corps: [],
    tableau: [],
    events: [],
    hand: [],
    handCount: 0,
    res: zero(),
    prod: prodStart,
    tr: solo ? 14 : 20,
    cardRes: {},
    used: [],
    passed: false,
    trRaisedThisGen: false,
    fleets: config.modules.colonies ? 1 : 0,
    fleetsUsed: 0,
    mods: { steel: 0, titanium: 0, greeneryCost: 8, tradeDiscount: 0, tradeOffset: 0, influence: 0, nextCardDiscount: 0 },
    memo: {},
  };
}

export function newGame(config: GameConfig): GameState {
  return {
    config,
    generation: 1,
    phase: 'start',
    first: config.first,
    players: config.players.map((_, i) => newPlayer(config, i)),
    temperature: -30,
    oxygen: 0,
    oceans: 0,
    venus: 0,
    board: {},
    claims: {},
    cathedrals: [],
    milestones: [],
    awards: [],
    colonies: config.modules.colonies ? config.colonies.map((name) => ({ name, track: 1, colonies: [], traded: [] })) : [],
    turmoil: config.modules.turmoil ? newTurmoil(config.players.length) : undefined,
    log: [],
    plantsRemoved: false,
    harmedBy: {},
    streak: 0,
  };
}

export function lastSoloGeneration(s: GameState) {
  return 14 - (s.config.modules.prelude ? 2 : 0) + (s.config.map === 'amazonis-planitia' ? 1 : 0);
}

export interface Result {
  state: GameState;
  prompt?: Prompt;
  error?: string;
}

const TURN_ACTIONS = new Set<Action['t']>(['play', 'cardAction', 'firstAction', 'sp', 'convert', 'milestone', 'award', 'trade', 'lobby', 'partyAction', 'pass']);

/** Run one action. On a prompt the state returned is the one before the action. */
export function apply(s: GameState, action: Action, index: number): Result {
  const next = structuredClone(s);
  const ctx = new Ctx(next, action.choices, index);
  try {
    run(ctx, action);
  } catch (e) {
    if (e instanceof NeedChoice) return { state: s, prompt: e.prompt };
    // A rule the app gets wrong must not lose the record: keep what was done and say so.
    const msg = e instanceof Error ? e.message : String(e);
    ctx.log(`⚠ The app could not finish this step (${msg}). Fix the numbers with Adjust.`);
    return { state: next, error: msg };
  }
  // Turns taken in the action phase, for the "who acts next" guess.
  if (action.p >= 0 && s.phase === 'action' && TURN_ACTIONS.has(action.t)) {
    next.streak = next.lastActor === action.p && action.t !== 'pass' ? next.streak + 1 : action.t === 'pass' ? 2 : 1;
    next.lastActor = action.p;
  }
  return { state: next };
}

/** Who most likely acts next: the same player after one action, the next player after two or a pass. */
export function nextActor(s: GameState): Who {
  const n = s.players.length;
  const last = s.lastActor;
  if (last === undefined) return s.first;
  if (s.streak < 2 && !pl(s, last).passed) return last;
  for (let k = 1; k <= n; k++) {
    const i = (last + k) % n;
    if (!s.players[i].passed) return i;
  }
  return last;
}

export const allPassed = (s: GameState) => s.players.every((x) => x.passed);

function startDone(s: GameState) {
  const preludes = s.config.modules.prelude || s.config.modules.prelude2 ? 2 : 0;
  return s.players.every((x) => x.corps.length > 0 && x.tableau.filter((n) => maybeCard(n)?.type === 'prelude').length >= preludes);
}

function run(ctx: Ctx, a: Action) {
  const s = ctx.s;
  const p = a.p;
  const x = p >= 0 ? s.players[p] : undefined;
  switch (a.t) {
    case 'corp':
      return playCorp(ctx, p, a.card, a.kept, a.names ?? []);
    case 'prelude':
      ctx.log(`plays prelude ${displayName(a.card)}`, p);
      playCard(ctx, p, card(a.card), { free: true });
      if (s.phase === 'start' && startDone(s)) s.phase = 'action';
      return;
    case 'begin':
      s.phase = 'action';
      ctx.log('Action phase');
      return;
    case 'turmoilSetup': {
      const t = s.turmoil;
      if (!t) return;
      t.coming = ctx.ask<string>({ kind: 'event', title: 'Which global event is the coming event?' });
      addNeutral(s, GLOBAL_EVENTS.find((e) => e.name === t.coming)?.revealed);
      t.distant = ctx.ask<string>({ kind: 'event', title: 'Which global event is the distant event?' });
      addNeutral(s, GLOBAL_EVENTS.find((e) => e.name === t.distant)?.revealed);
      ctx.log(`Global events: coming ${t.coming}, distant ${t.distant}`);
      return;
    }
    case 'soloSetup':
      return soloSetup(ctx);
    case 'research': {
      a.counts.forEach((n, i) => {
        if (n > 0) {
          spend(ctx, i, 'megacredits', n * buyCost(s, i));
          s.players[i].handCount += n;
          ctx.log(`buys ${n} card${n > 1 ? 's' : ''}`, i);
        } else ctx.log('buys no cards', i);
      });
      if (a.names) s.players[s.config.me].hand.push(...a.names);
      s.phase = 'action';
      ctx.log(`Generation ${s.generation}: action phase`);
      return;
    }
    case 'play': {
      const c = card(a.card);
      ctx.log(`plays ${displayName(c.name)}`, p);
      return playCard(ctx, p, c);
    }
    case 'cardAction':
      return cardAction(ctx, p, a.card);
    case 'firstAction': {
      const corp = x!.corps[0];
      const c = maybeCard(corp);
      ctx.log(`first action (${corp})`, p);
      const h = HANDLERS[corp];
      if (h?.firstAction) h.firstAction(ctx, p);
      else if (c?.firstAction) runBehavior(ctx, p, c.firstAction, corp, { isAction: true });
      x!.memo['firstAction'] = true;
      return;
    }
    case 'sp':
      return standardProject(ctx, p, a.name);
    case 'convert':
      if (a.what === 'plants') {
        const cost = x!.mods.greeneryCost;
        ctx.log(`converts ${cost} plants into a greenery`, p);
        spend(ctx, p, 'plants', cost);
        placeTile(ctx, p, 'greenery');
      } else {
        ctx.log('converts 8 heat into temperature', p);
        spendHeat(ctx, p, 8);
        raise(ctx, p, 'temperature', 1);
      }
      return;
    case 'milestone': {
      if (s.milestones.length >= MAX_MILESTONES) ctx.warn('Three milestones are claimed already.');
      if (!milestoneMet(s, p, a.name)) ctx.warn(`${a.name}: the app does not count it as reached.`);
      if (!has(s, p, 'Nirgal Enterprises')) pay(ctx, p, MILESTONE_COST, { title: `Pay ${MILESTONE_COST} M€ for ${a.name}` });
      s.milestones.push({ name: a.name, player: p });
      ctx.log(`claims ${a.name}`, p);
      return;
    }
    case 'award': {
      if (s.awards.length >= MAX_AWARDS) ctx.warn('Three awards are funded already.');
      const cost = awardCost(s, p);
      if (cost > 0) pay(ctx, p, cost, { title: `Pay ${cost} M€ to fund ${a.name}` });
      s.awards.push({ name: a.name, player: p });
      ctx.log(`funds ${a.name}`, p);
      return;
    }
    case 'trade':
      return trade(ctx, p, a.colony);
    case 'lobby':
      return lobby(ctx, p);
    case 'partyAction':
      return partyAction(ctx, p);
    case 'pass':
      x!.passed = true;
      ctx.log('passes', p);
      return;
    case 'draw':
      return draw(ctx, p, a.count);
    case 'discard':
      return void discard(ctx, p, a.count);
    case 'adjust': {
      const c = a.changes;
      const parts: string[] = [];
      if (x) {
        for (const r of RES) {
          if (c.res?.[r]) {
            x.res[r] += c.res[r]!;
            parts.push(`${signed(c.res[r]!)} ${RES_NAMES[r]}`);
          }
          if (c.prod?.[r]) {
            x.prod[r] += c.prod[r]!;
            parts.push(`${signed(c.prod[r]!)} ${RES_NAMES[r]} production`);
          }
        }
        if (c.tr) {
          x.tr += c.tr;
          parts.push(`${signed(c.tr)} TR`);
        }
        if (c.handCount) {
          x.handCount = Math.max(0, x.handCount + c.handCount);
          parts.push(`${signed(c.handCount)} cards in hand`);
        }
        for (const [name, n] of Object.entries(c.cardRes ?? {})) {
          x.cardRes[name] = Math.max(0, (x.cardRes[name] ?? 0) + n);
          parts.push(`${signed(n)} on ${displayName(name)}`);
        }
      }
      for (const k of ['temperature', 'oxygen', 'oceans', 'venus'] as const) {
        if (c[k]) {
          const step = k === 'temperature' || k === 'venus' ? 2 : 1;
          const l = limits(s)[k];
          s[k] = Math.min(l.max, Math.max(l.min, s[k] + c[k]! * step));
          parts.push(`${k} ${signed(c[k]!)}`);
        }
      }
      ctx.log(`Adjusted: ${parts.join(', ') || 'nothing'}${c.note ? ` (${c.note})` : ''}`, p >= 0 ? p : undefined);
      return;
    }
    case 'production':
      return endGeneration(ctx, !!a.allEnergyToHeat);
    case 'finish':
      s.phase = 'end';
      ctx.log('Game over');
      return;
  }
}

const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

function playCorp(ctx: Ctx, p: Who, name: string, kept: number, names: string[]) {
  const s = ctx.s;
  const x = pl(s, p);
  const c = card(name);
  ctx.log(`starts with ${displayName(name)}`, p);
  x.corps.push(name);
  x.tableau.unshift(name);
  gain(ctx, p, 'megacredits', c.startingMegaCredits ?? 0);
  ctx.playing = name;
  if (c.behavior) runBehavior(ctx, p, c.behavior, name);
  HANDLERS[name]?.play?.(ctx, p);
  HANDLERS[name]?.onCardPlayed?.(ctx, p, p, c);
  ctx.playing = undefined;
  if (kept > 0) {
    spend(ctx, p, 'megacredits', kept * buyCost(s, p));
    x.handCount += kept;
    if (p === s.config.me) x.hand.push(...names);
    ctx.log(`keeps ${kept} card${kept > 1 ? 's' : ''}`, p);
  }
  if (s.phase === 'start' && startDone(s)) s.phase = 'action';
}

/** Play a card from hand: requirements, payment, then its effects and everyone's reactions. */
export function playCard(ctx: Ctx, p: Who, c: CardData, o: { free?: boolean; discount?: number; ignoreRequirements?: boolean } = {}) {
  const s = ctx.s;
  const x = pl(s, p);
  const handIdx = x.hand.indexOf(c.name);
  if (handIdx >= 0) x.hand.splice(handIdx, 1);
  const hosted = (x.memo['SRR'] as Record<string, number> | undefined)?.[c.name] !== undefined;
  if (c.type !== 'corporation' && c.type !== 'prelude' && !hosted) {
    if (x.handCount > 0) x.handCount -= 1;
    else if (p === s.config.me || s.phase === 'action') ctx.log(`(the app had no cards in ${x.name}'s hand)`);
  }
  if (!o.free && !o.ignoreRequirements) {
    const missing = unmet(s, p, c);
    if (missing.length) {
      ctx.ask<boolean>({ kind: 'confirm', title: 'Requirements not met by the app’s count', detail: missing.join('\n') });
      ctx.log(`(requirements not met in the app: ${missing.join('; ')})`, p);
    }
  }
  if (!o.free) {
    const cost = Math.max(0, costOf(s, p, c) - (o.discount ?? 0));
    pay(ctx, p, cost, { tags: c.tags, title: `${x.name}: pay ${cost} M€ for ${displayName(c.name)}` });
    x.mods.nextCardDiscount = 0;
    if (c.name !== 'Special Design') delete x.memo['Special Design'];
  }
  if (c.type === 'prelude' && (c.startingMegaCredits ?? 0) < 0) spend(ctx, p, 'megacredits', -c.startingMegaCredits!);
  // A second copy of a card already in play is kept apart ("Name#2"), with its own resources.
  const key = c.type === 'event' ? c.name : newCopyKey(x.tableau, c.name);
  if (c.type === 'event') x.events.push(c.name);
  else x.tableau.push(key);
  const prev = ctx.playing;
  ctx.playing = key;
  if (c.behavior) runBehavior(ctx, p, c.behavior, key, { extraTags: c.type === 'event' ? c.tags : undefined });
  HANDLERS[c.name]?.play?.(ctx, p);
  eachHandler(ctx, 'onCardPlayed', (owner, _n, h) => h.onCardPlayed!(ctx, owner, p, c));
  ctx.playing = prev;
}


function cardAction(ctx: Ctx, p: Who, name: string) {
  const s = ctx.s;
  const x = pl(s, p);
  if (x.used.includes(name)) ctx.warn(`${displayName(name)}: its action was used this generation.`);
  ctx.log(`uses ${displayName(name)}`, p);
  const h = HANDLERS[baseName(name)];
  const c = maybeCard(name);
  if (h?.action) h.action(ctx, p);
  else if (c?.action) runBehavior(ctx, p, c.action, name, { isAction: true });
  else ctx.warn(`${displayName(name)} has no action the app knows. Use Adjust.`);
  x.used.push(name);
}

export function spCost(s: GameState, p: Who, name: string): number {
  switch (name) {
    case 'Sell Patents':
      return 0;
    case 'Power Plant:SP':
      return has(s, p, 'ThorGate') ? 8 : 11;
    case 'Asteroid:SP':
      return 14;
    case 'Aquifer':
      return 18;
    case 'Greenery':
      return 23;
    case 'City':
      return 25;
    case 'Air Scrapping':
      return 15;
    case 'Build Colony':
      return 17;
    case 'Buffer Gas':
      return 16;
  }
  return maybeCard(name)?.cost ?? 0;
}

export function standardProject(ctx: Ctx, p: Who, name: string) {
  const s = ctx.s;
  ctx.log(`standard project: ${displayName(name)}`, p);
  if (name === 'Sell Patents') {
    const n = askNumber(ctx, `${nameOf(s, p)}: sell how many cards?`, 1, Math.max(1, pl(s, p).handCount), 1);
    discard(ctx, p, n, 'Which cards were sold?');
    gain(ctx, p, 'megacredits', n);
    return;
  }
  pay(ctx, p, spCost(s, p, name), { project: name, title: `${nameOf(s, p)}: pay for ${displayName(name)}` });
  switch (name) {
    case 'Power Plant:SP':
      prod(ctx, p, 'energy', 1);
      break;
    case 'Asteroid:SP':
      raise(ctx, p, 'temperature', 1);
      break;
    case 'Aquifer':
      placeOcean(ctx, p);
      break;
    case 'Greenery':
      placeTile(ctx, p, 'greenery');
      break;
    case 'City':
      placeTile(ctx, p, 'city');
      prod(ctx, p, 'megacredits', 1);
      break;
    case 'Air Scrapping':
      raise(ctx, p, 'venus', 1);
      break;
    case 'Build Colony':
      buildColony(ctx, p);
      break;
    case 'Buffer Gas':
      raiseTR(ctx, p, 1);
      break;
  }
  eachHandler(ctx, 'onStandardProject', (owner, _n, h) => h.onStandardProject!(ctx, owner, p, name));
}


function endGeneration(ctx: Ctx, allEnergyToHeat = false) {
  const s = ctx.s;
  ctx.log(`Generation ${s.generation}: production`);
  eachHandler(ctx, 'onProduction', (owner, _n, h) => h.onProduction!(ctx, owner));
  // Energy turns into heat. Supercapacitors: its owner chooses how much (before production, as in the card repository).
  const toHeat = s.players.map((x, i) => {
    if (allEnergyToHeat || !has(s, i, 'Supercapacitors') || x.res.energy <= 0) return x.res.energy;
    const n = askNumber(ctx, `${x.name} (Supercapacitors): turn how much energy into heat?`, 0, x.res.energy, x.res.energy);
    if (n < x.res.energy) ctx.log(`keeps ${x.res.energy - n} energy (Supercapacitors)`, i);
    return n;
  });
  s.players.forEach((x, i) => {
    x.res.heat += toHeat[i];
    x.res.energy -= toHeat[i];
    const got: string[] = [];
    for (const r of RES) {
      const n = r === 'megacredits' ? x.prod.megacredits + x.tr : x.prod[r];
      x.res[r as Res] += n;
      if (n) got.push(`${n} ${RES_NAMES[r]}`);
    }
    ctx.log(`produces ${got.join(', ')}`, i);
  });
  const over = isSolo(s) ? s.generation >= lastSoloGeneration(s) : marsTerraformed(s);
  if (over) {
    s.phase = 'final';
    for (const x of s.players) x.passed = false;
    ctx.log('Last generation: each player may now turn plants into greeneries, then finish the game.');
    return;
  }
  // Solar phase: World Government Terraforming (Venus Next).
  if (s.config.modules.venus && !marsTerraformed(s)) {
    const l = limits(s);
    const opts: { label: string; go: () => void }[] = [];
    if (s.temperature < l.temperature.max) opts.push({ label: 'Temperature', go: () => raise(ctx, s.first, 'temperature', 1) });
    if (s.oxygen < l.oxygen.max) opts.push({ label: 'Oxygen', go: () => raise(ctx, s.first, 'oxygen', 1) });
    if (s.oceans < l.oceans.max) opts.push({ label: 'Ocean', go: () => placeOcean(ctx, s.first, { noBonus: true }) });
    if (s.venus < l.venus.max) opts.push({ label: 'Venus', go: () => raise(ctx, s.first, 'venus', 1) });
    if (opts.length) {
      const i = askOption(ctx, `World Government: ${nameOf(s, s.first)} raises which?`, opts.map((o) => o.label));
      ctx.solar = true;
      ctx.log(`World Government raises ${opts[i].label.toLowerCase()}`, s.first);
      opts[i].go();
      ctx.solar = false;
    }
  }
  if (s.config.modules.colonies) endGenerationColonies(s);
  if (s.turmoil) turmoilPhase(ctx);
  // New generation.
  s.generation += 1;
  s.first = (s.first + 1) % s.players.length;
  for (const x of s.players) {
    x.used = [];
    x.passed = false;
    x.trRaisedThisGen = false;
    x.mods.nextCardDiscount = 0;
    delete x.memo['Preservation Program:used'];
    delete x.memo['Special Design'];
  }
  s.plantsRemoved = false;
  s.harmedBy = {};
  s.lastActor = undefined;
  s.streak = 0;
  s.phase = 'research';
  ctx.log(`Generation ${s.generation}: research. First player: ${nameOf(s, s.first)}`);
}

function soloSetup(ctx: Ctx) {
  const s = ctx.s;
  const { map } = mapOf(s.config.map);
  for (let k = 0; k < 2; k++) {
    const free = map.spaces.filter((sp) => sp.type === 'land' && !s.board[sp.id] && !(sp.adjacent ?? []).some((a) => s.board[a]?.kind === 'city')).map((sp) => sp.id);
    const city = ctx.ask<string>({ kind: 'space', title: `Neutral city ${k + 1}: which space?`, spaces: free, tile: 'city' });
    s.board[city] = { kind: 'city', owner: NEUTRAL };
    const next = (map.spaces.find((sp) => sp.id === city)?.adjacent ?? []).filter((a) => !s.board[a] && map.spaces.find((sp) => sp.id === a)?.type === 'land');
    const g = ctx.ask<string>({ kind: 'space', title: `Neutral greenery next to city ${k + 1}`, spaces: next, tile: 'greenery' });
    s.board[g] = { kind: 'greenery', owner: NEUTRAL };
  }
  s.soloSetUp = true;
  ctx.log('Neutral cities and greeneries placed');
}

/** Work a whole game out from its actions. */
export function replay(config: GameConfig, actions: Action[]) {
  const states: GameState[] = [newGame(config)];
  let pending: Prompt | undefined;
  for (let i = 0; i < actions.length; i++) {
    const r = apply(states[states.length - 1], actions[i], i);
    if (r.prompt) {
      pending = r.prompt;
      break;
    }
    states.push(r.state);
  }
  return { states, pending };
}


