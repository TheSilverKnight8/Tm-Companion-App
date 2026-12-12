import type { Ctx } from './ctx';
import { GLOBAL_EVENTS, PARTY_NAMES } from './data';
import {
  addRes, addToAnyCard, adjacent, askOption, citiesCount, coloniesCount, discard, distinctTags, draw, everyone, gain,
  gainStandardResource, has, isSolo, lose, lowerTR, nameOf, pay, pl, placeOcean, prod, raise, raiseTR, resourceCards, setSendDelegate, tags,
  tilesOf, limits,
} from './rules';
import { maybeCard } from './data';
import { NEUTRAL, type GameState, type TurmoilState, type Who } from './types';

// Turmoil: parties, delegates, the chairman, ruling party bonuses and policies, influence and
// global events (rule numbers from the card repository: 7 delegates a player, 5 M€ to lobby
// after the free delegate, Reds policy 3 M€ a TR step).

export const DELEGATES_PER_PLAYER = 7;
export const LOBBY_COST = 5;

export function newTurmoil(players: number): TurmoilState {
  return {
    ruling: 'Greens',
    dominant: 'Greens',
    chairman: NEUTRAL,
    parties: Object.fromEntries(PARTY_NAMES.map((n) => [n, { delegates: {} }])),
    reserve: Array.from({ length: players }, () => DELEGATES_PER_PLAYER),
    lobbyUsed: [],
  };
}

const countIn = (t: TurmoilState, party: string, who: Who) => t.parties[party].delegates[who] ?? 0;
const sizeOf = (t: TurmoilState, party: string) => Object.values(t.parties[party].delegates).reduce((a, b) => a + b, 0);

/** Delegates a player has out of reserve (in parties, as leader, as chairman). */
export function delegatesInPlay(t: TurmoilState, p: Who) {
  return PARTY_NAMES.reduce((n, party) => n + countIn(t, party, p), 0) + (t.chairman === p ? 1 : 0);
}

function addDelegate(ctx: Ctx | null, s: GameState, party: string, who: Who) {
  const t = s.turmoil!;
  const q = t.parties[party];
  q.delegates[who] = (q.delegates[who] ?? 0) + 1;
  if (who >= 0) t.reserve[who] -= 1;
  if (q.leader === undefined || countIn(t, party, who) > countIn(t, party, q.leader)) {
    if (q.leader !== who) {
      q.leader = who;
      if (ctx && who >= 0) {
        ctx.log(`becomes ${party} party leader`, who);
        if (has(s, who, 'Corridors of Power')) draw(ctx, who, 1);
      }
    }
  }
  if (party !== t.dominant && sizeOf(t, party) > sizeOf(t, t.dominant)) t.dominant = party;
}

/** Remove one delegate (Banned Delegate, Recruitment). */
export function removeDelegate(s: GameState, party: string, who: Who) {
  const t = s.turmoil!;
  const q = t.parties[party];
  if (!q.delegates[who]) return;
  q.delegates[who] -= 1;
  if (q.delegates[who] === 0) delete q.delegates[who];
  if (who >= 0) t.reserve[who] += 1;
  if (q.leader === who && !q.delegates[who]) q.leader = undefined;
  const max = Math.max(0, ...Object.values(q.delegates));
  if (q.leader === undefined || countIn(t, party, q.leader) < max) {
    const top = Object.entries(q.delegates).find(([, n]) => n === max);
    q.leader = top ? Number(top[0]) : undefined;
  }
  checkDominant(t);
}

function checkDominant(t: TurmoilState, after = t.dominant) {
  const max = Math.max(...PARTY_NAMES.map((p) => sizeOf(t, p)));
  if (sizeOf(t, t.dominant) === max) return;
  const start = PARTY_NAMES.indexOf(after);
  for (let k = 1; k <= PARTY_NAMES.length; k++) {
    const party = PARTY_NAMES[(start + k) % PARTY_NAMES.length];
    if (sizeOf(t, party) === max) {
      t.dominant = party;
      return;
    }
  }
}

/** Send delegates from the player's reserve. `fromLobby`: the lobby action (free once a generation, else 5 M€). */
export function sendDelegates(ctx: Ctx, p: Who, count: number, o: { manyParties?: boolean; fromLobby?: boolean; party?: string } = {}) {
  const s = ctx.s;
  const t = s.turmoil;
  if (!t) return;
  let party = o.party;
  for (let i = 0; i < count; i++) {
    if (t.reserve[p] <= 0) {
      ctx.warn(`${nameOf(s, p)} has no delegates left in reserve.`);
      return;
    }
    if (!party || o.manyParties) party = ctx.ask<string>({ kind: 'party', title: `${nameOf(s, p)}: send a delegate to which party?${count > 1 ? ` (${i + 1} of ${count})` : ''}`, parties: PARTY_NAMES });
    addDelegate(ctx, s, party, p);
    ctx.log(`sends a delegate to ${party}`, p);
  }
}
setSendDelegate((ctx, p, count, o) => sendDelegates(ctx, p, count, o));

export function lobby(ctx: Ctx, p: Who) {
  const t = ctx.s.turmoil!;
  if (t.lobbyUsed.includes(p)) {
    pay(ctx, p, LOBBY_COST, { title: `${nameOf(ctx.s, p)}: pay ${LOBBY_COST} M€ for a delegate` });
  } else t.lobbyUsed.push(p);
  sendDelegates(ctx, p, 1);
}

export function influence(s: GameState, p: Who): number {
  const t = s.turmoil;
  if (!t) return 0;
  let n = 0;
  if (t.chairman === p) n++;
  const dom = t.parties[t.dominant];
  const mine = countIn(t, t.dominant, p);
  if (dom.leader === p) n += mine > 1 ? 2 : 1;
  else if (mine > 0) n++;
  return n + pl(s, p).mods.influence;
}

export function addNeutral(s: GameState, party: string | undefined) {
  if (party && s.turmoil) addDelegate(null, s, party, NEUTRAL);
}

/** The Turmoil phase at the end of a generation. */
export function turmoilPhase(ctx: Ctx) {
  const s = ctx.s;
  const t = s.turmoil!;
  // 1. Everyone loses 1 TR.
  for (const p of everyone(s)) lowerTR(ctx, p, 1);
  ctx.log('Turmoil: everyone loses 1 TR');
  // 2. The current global event.
  if (t.current) {
    ctx.log(`Global event: ${t.current}`);
    resolveEvent(ctx, t.current);
  }
  // 3. New government.
  const party = t.dominant;
  t.ruling = party;
  if (t.chairman >= 0) t.reserve[t.chairman] += 1;
  const q = t.parties[party];
  const chair = q.leader ?? NEUTRAL;
  for (const [who, n] of Object.entries(q.delegates)) {
    const w = Number(who);
    const back = w === chair ? n - 1 : n;
    if (w >= 0) t.reserve[w] += back;
  }
  q.delegates = {};
  q.leader = undefined;
  t.chairman = chair;
  ctx.log(`${party} rule. Chairman: ${nameOf(s, chair)}`);
  if (chair >= 0) {
    pl(s, chair).tr += 1;
    ctx.log('Chairman gains 1 TR', chair);
  }
  rulingBonus(ctx, party);
  checkDominant(t, party);
  t.lobbyUsed = [];
  // 4. Changing times: coming → current, distant → coming, a new distant event.
  t.current = t.coming;
  addNeutral(s, GLOBAL_EVENTS.find((e) => e.name === t.current)?.current);
  t.coming = t.distant;
  t.distant = ctx.ask<string>({ kind: 'event', title: 'Which global event was revealed as the new distant event?' });
  addNeutral(s, GLOBAL_EVENTS.find((e) => e.name === t.distant)?.revealed);
  // The emptied ruling party cannot stay dominant.
  if (t.dominant === party && sizeOf(t, party) === 0) {
    const max = Math.max(...PARTY_NAMES.map((x) => sizeOf(t, x)));
    const start = PARTY_NAMES.indexOf(party);
    for (let k = 1; k <= PARTY_NAMES.length; k++) {
      const x = PARTY_NAMES[(start + k) % PARTY_NAMES.length];
      if (sizeOf(t, x) === max) {
        t.dominant = x;
        break;
      }
    }
  }
}

function rulingBonus(ctx: Ctx, party: string) {
  const s = ctx.s;
  const per = (p: Who, list: string[]) => list.reduce((n, tag) => n + tags(s, p, tag, true), 0);
  for (const p of everyone(s)) {
    let mc = 0;
    if (party === 'Mars First') mc = per(p, ['building']);
    else if (party === 'Scientists') mc = per(p, ['science']);
    else if (party === 'Unity') mc = per(p, ['venus', 'earth', 'jovian']);
    else if (party === 'Greens') mc = per(p, ['plant', 'microbe', 'animal']);
    else if (party === 'Kelvinists') mc = pl(s, p).prod.heat;
    if (mc > 0) {
      gain(ctx, p, 'megacredits', mc);
      ctx.log(`${party} bonus: +${mc} M€`, p);
    }
  }
  if (party === 'Reds') {
    const low = Math.min(...s.players.map((x) => x.tr));
    for (const p of everyone(s)) if (pl(s, p).tr === low) {
      pl(s, p).tr += 1;
      ctx.log('Reds bonus: +1 TR (lowest TR)', p);
    }
  }
}

/** Party actions from ruling policies: Scientists (10 M€: draw 3, once a generation) and Kelvinists (10 M€: +1 energy and heat production). */
export function partyActionName(s: GameState): string | undefined {
  const r = s.turmoil?.ruling;
  if (r === 'Scientists') return 'Scientists: pay 10 M€ to draw 3 cards';
  if (r === 'Kelvinists') return 'Kelvinists: pay 10 M€ for +1 energy and heat production';
  return undefined;
}

export function partyAction(ctx: Ctx, p: Who) {
  const s = ctx.s;
  const r = s.turmoil?.ruling;
  if (r === 'Scientists') {
    if (pl(s, p).used.includes('party:Scientists')) ctx.warn('The Scientists action was used this generation.');
    pay(ctx, p, 10);
    draw(ctx, p, 3);
    pl(s, p).used.push('party:Scientists');
  } else if (r === 'Kelvinists') {
    pay(ctx, p, has(s, p, 'High Temp. Superconductors') ? 7 : 10);
    prod(ctx, p, 'energy', 1);
    prod(ctx, p, 'heat', 1);
  }
}

// ---- Global events ----

const capped = (n: number) => Math.min(5, n);

function forEach(ctx: Ctx, fn: (p: Who, inf: number) => void) {
  const s = ctx.s;
  const order = s.players.map((_, i) => (s.first + i) % s.players.length);
  for (const p of order) fn(p, influence(s, p));
}

function loseMC(ctx: Ctx, p: Who, n: number) {
  if (n > 0) {
    const lost = lose(ctx, p, 'megacredits', n);
    ctx.log(`loses ${lost} M€`, p);
  }
}

function gainMC(ctx: Ctx, p: Who, n: number) {
  if (n > 0) {
    gain(ctx, p, 'megacredits', n);
    ctx.log(`gains ${n} M€`, p);
  }
}

const tilesNextToOcean = (s: GameState, p: Who) => tilesOf(s, p).filter(([id, t]) => t.kind !== 'ocean' && adjacent(s, id).some((a) => s.board[a]?.kind === 'ocean')).length;
const blueCards = (s: GameState, p: Who) => pl(s, p).tableau.filter((n) => maybeCard(n)?.type === 'active').length;

function ranked(ctx: Ctx, score: (p: Who) => number, first: (p: Who) => void, second: (p: Who) => void) {
  const s = ctx.s;
  const list = everyone(s).sort((a, b) => score(b) - score(a));
  const top = score(list[0]);
  const firsts = list.filter((p) => score(p) === top);
  firsts.forEach(first);
  if (firsts.length === 1 && list.length > 1) {
    const rest = list.slice(1);
    const sec = score(rest[0]);
    rest.filter((p) => score(p) === sec).forEach(second);
  }
}

export function resolveEvent(ctx: Ctx, name: string) {
  const s = ctx.s;
  const firstPlayer = s.first;
  switch (name) {
    case 'Jovian Tax Rights':
      return forEach(ctx, (p, inf) => {
        prod(ctx, p, 'megacredits', coloniesCount(s, p));
        gain(ctx, p, 'titanium', inf);
      });
    case 'Microgravity Health Problems':
      return forEach(ctx, (p, inf) => loseMC(ctx, p, 3 * Math.max(0, capped(coloniesCount(s, p)) - inf)));
    case 'Cloud Societies':
      return forEach(ctx, (p, inf) => {
        for (const c of resourceCards(s, 'Floater', { owner: p })) addRes(ctx, p, c.name, 1);
        if (inf > 0) addToAnyCard(ctx, p, 'Floater', inf);
      });
    case 'Corrosive Rain':
      return forEach(ctx, (p, inf) => {
        const floaters = resourceCards(s, 'Floater', { owner: p }).filter((c) => (pl(s, p).cardRes[c.name] ?? 0) >= 2);
        const i = floaters.length ? askOption(ctx, `${nameOf(s, p)}: lose 2 floaters from a card or 10 M€?`, ['2 floaters', '10 M€']) : 1;
        if (i === 0) {
          const c = floaters.length === 1 ? floaters[0] : floaters[askOption(ctx, 'From which card?', floaters.map((f) => f.name))];
          pl(s, p).cardRes[c.name] -= 2;
        } else loseMC(ctx, p, 10);
        draw(ctx, p, inf);
      });
    case 'Venus Infrastructure':
      return forEach(ctx, (p, inf) => gainMC(ctx, p, 2 * (capped(tags(s, p, 'venus', true)) + inf)));
    case 'Sponsored Projects':
      return forEach(ctx, (p, inf) => {
        for (const c of resourceCards(s, undefined, { owner: p, withResources: true })) addRes(ctx, p, c.name, 1);
        draw(ctx, p, inf);
      });
    case 'Asteroid Mining':
      return forEach(ctx, (p, inf) => gain(ctx, p, 'titanium', capped(tags(s, p, 'jovian', true)) + inf));
    case 'Generous Funding':
      return forEach(ctx, (p, inf) => gainMC(ctx, p, 2 * (capped(Math.max(0, Math.floor((pl(s, p).tr - 15) / 5))) + inf)));
    case 'Successful Organisms':
      return forEach(ctx, (p, inf) => gain(ctx, p, 'plants', capped(pl(s, p).prod.plants) + inf));
    case 'Productivity':
      return forEach(ctx, (p, inf) => gain(ctx, p, 'steel', capped(pl(s, p).prod.steel) + inf));
    case 'Homeworld Support':
      return forEach(ctx, (p, inf) => gainMC(ctx, p, 2 * (capped(tags(s, p, 'earth', true)) + inf)));
    case 'Volcanic Eruptions':
      raise(ctx, firstPlayer, 'temperature', 2);
      return forEach(ctx, (p, inf) => prod(ctx, p, 'heat', inf));
    case 'Diversity':
      return forEach(ctx, (p, inf) => distinctTags(s, p) + inf >= 9 && gainMC(ctx, p, 10));
    case 'Improved Energy Templates':
      return forEach(ctx, (p, inf) => prod(ctx, p, 'energy', Math.floor((tags(s, p, 'power', true) + inf) / 2)));
    case 'Interplanetary Trade':
      return forEach(ctx, (p, inf) => gainMC(ctx, p, 2 * (capped(tags(s, p, 'space', true)) + inf)));
    case 'Celebrity Leaders':
      return forEach(ctx, (p, inf) => gainMC(ctx, p, 2 * (capped(pl(s, p).events.length) + inf)));
    case 'Spin-Off Products':
      return forEach(ctx, (p, inf) => gainMC(ctx, p, 2 * (capped(tags(s, p, 'science', true)) + inf)));
    case 'Election': {
      const score = (p: Who) => tags(s, p, 'building', true) + citiesCount(s, p, 'onmars') + influence(s, p);
      if (isSolo(s)) {
        const sc = score(0);
        if (sc >= 10) raiseTR(ctx, 0, 2);
        else if (sc >= 5) raiseTR(ctx, 0, 1);
        return;
      }
      return ranked(ctx, score, (p) => raiseTR(ctx, p, 2), (p) => raiseTR(ctx, p, 1));
    }
    case 'Aquifer Released by Public Council':
      placeOcean(ctx, firstPlayer);
      return forEach(ctx, (p, inf) => {
        gain(ctx, p, 'plants', inf);
        gain(ctx, p, 'steel', inf);
      });
    case 'Scientific Community':
      return forEach(ctx, (p, inf) => gainMC(ctx, p, pl(s, p).handCount + inf));
    case 'Strong Society':
      return forEach(ctx, (p, inf) => gainMC(ctx, p, 2 * (capped(citiesCount(s, p)) + inf)));
    case 'Global Dust Storm':
      return forEach(ctx, (p, inf) => {
        pl(s, p).res.heat = 0;
        loseMC(ctx, p, 2 * Math.max(0, capped(tags(s, p, 'building', true)) - inf));
      });
    case 'Eco Sabotage':
      return forEach(ctx, (p, inf) => {
        const x = pl(s, p);
        x.res.plants = Math.min(x.res.plants, 3 + inf);
      });
    case 'Miners On Strike':
      return forEach(ctx, (p, inf) => lose(ctx, p, 'titanium', Math.max(0, capped(tags(s, p, 'jovian', true)) - inf)));
    case 'Mud Slides':
      return forEach(ctx, (p, inf) => loseMC(ctx, p, 4 * Math.max(0, capped(tilesNextToOcean(s, p)) - inf)));
    case 'Revolution': {
      const score = (p: Who) => tags(s, p, 'earth', true) + influence(s, p);
      if (isSolo(s)) {
        if (score(0) >= 4) lowerTR(ctx, 0, 2);
        return;
      }
      return ranked(
        ctx,
        score,
        (p) => score(p) > 0 && lowerTR(ctx, p, 2),
        (p) => score(p) > 0 && lowerTR(ctx, p, 1),
      );
    }
    case 'Riots':
      return forEach(ctx, (p, inf) => loseMC(ctx, p, 4 * Math.max(0, capped(citiesCount(s, p)) - inf)));
    case 'Sabotage':
      return forEach(ctx, (p, inf) => {
        prod(ctx, p, 'steel', -1);
        prod(ctx, p, 'energy', -1);
        gain(ctx, p, 'steel', inf);
      });
    case 'Snow Cover': {
      const l = limits(s).temperature;
      s.temperature = Math.max(l.min, s.temperature - 4);
      return forEach(ctx, (p, inf) => draw(ctx, p, inf));
    }
    case 'Pandemic':
      return forEach(ctx, (p, inf) => loseMC(ctx, p, 3 * Math.max(0, capped(tags(s, p, 'building', true)) - inf)));
    case 'War on Earth':
      return forEach(ctx, (p, inf) => lowerTR(ctx, p, Math.max(0, 4 - inf)));
    case 'Paradigm Breakdown':
      return forEach(ctx, (p, inf) => {
        discard(ctx, p, 2);
        gainMC(ctx, p, 2 * inf);
      });
    case 'Dry Deserts': {
      const oceans = tilesOf(s).filter(([, t]) => t.kind === 'ocean').map(([id]) => id);
      if (oceans.length > 0 && s.oceans < limits(s).oceans.max) {
        const id = ctx.ask<string>({ kind: 'space', title: `${nameOf(s, firstPlayer)}: remove which ocean?`, spaces: oceans, tile: 'ocean' });
        delete s.board[id];
        s.oceans -= 1;
      }
      return forEach(ctx, (p, inf) => inf > 0 && gainStandardResource(ctx, p, inf));
    }
    case 'Red Influence':
      return forEach(ctx, (p, inf) => {
        loseMC(ctx, p, 3 * capped(Math.max(0, Math.floor((pl(s, p).tr - 10) / 5))));
        prod(ctx, p, 'megacredits', inf);
      });
    case 'Solarnet Shutdown':
      return forEach(ctx, (p, inf) => loseMC(ctx, p, 3 * Math.max(0, capped(blueCards(s, p)) - inf)));
    case 'Solar Flare':
      return forEach(ctx, (p, inf) => loseMC(ctx, p, 3 * Math.max(0, capped(tags(s, p, 'space', true)) - inf)));
    default:
      ctx.warn(`${name}: apply by hand.`);
  }
}

