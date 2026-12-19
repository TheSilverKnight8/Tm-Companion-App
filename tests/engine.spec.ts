import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { COLONIES, GLOBAL_EVENTS, setCards } from '../src/game/data';
import { apply, newGame } from '../src/game/engine';
import { upgradeGame } from '../src/game/store';
import { expansionsUsed, inDeck, type Expansion } from '../src/cards/expansions';
import { victoryPoints } from '../src/game/scoring';
import type { Action, ActionKind, Answer, GameState, Prompt } from '../src/game/types';
import type { CardData } from '../src/cards/types';

// The rules engine on its own (no browser): every card is played, and every card action
// and first action used, in a three-player game with every expansion, answering each
// question with its first choice. Nothing may fail. It checks that the rules run, not
// that every result is right; that is for playtesting.

const cards = (JSON.parse(readFileSync(new URL('../src/data/cards.json', import.meta.url), 'utf8')) as { cards: CardData[] }).cards;
setCards(cards);

function auto(p: Prompt): Answer {
  switch (p.kind) {
    case 'player':
      return p.players[0] ?? null;
    case 'option':
      return 0;
    case 'number':
      return p.initial ?? p.min;
    case 'card':
      return p.cards[0] ? `${p.cards[0].owner}:${p.cards[0].name}` : null;
    case 'space':
      return p.spaces[0] ?? p.any?.[0] ?? '';
    case 'cardNames':
      return p.exact ? [p.pool === 'prelude' ? 'Donation' : p.pool === 'corporation' ? 'CrediCor' : 'Adapted Lichen'] : [];
    case 'payment':
      return { megacredits: p.cost };
    case 'colony':
      return p.colonies[0];
    case 'party':
      return p.parties[0];
    case 'event':
      return GLOBAL_EVENTS[0].name;
    case 'confirm':
      return true;
  }
}

function run(s: GameState, p: number, kind: ActionKind): { s: GameState; err?: string } {
  const a = { ...kind, p, choices: [] as Answer[] } as Action;
  for (let k = 0; k < 60; k++) {
    const r = apply(s, a, 0);
    if (!r.prompt) return { s: r.state, err: r.error };
    a.choices.push(auto(r.prompt));
  }
  return { s, err: 'too many questions' };
}

const config = {
  players: [
    { name: 'A', color: 'red' },
    { name: 'B', color: 'blue' },
    { name: 'C', color: 'green' },
  ],
  me: 0,
  first: 0,
  map: 'tharsis' as const,
  modules: { corpera: true, venus: true, colonies: true, prelude: true, prelude2: true, turmoil: true, promo: true },
  draft: false,
  colonies: COLONIES.slice(0, 5).map((c) => c.name),
};

function midGame() {
  let s = newGame(config);
  s = run(s, -1, { t: 'turmoilSetup' }).s;
  ['Ecoline', 'Helion', 'Teractor'].forEach((card, i) => {
    s = run(s, i, { t: 'corp', card, kept: 5 }).s;
    s.players[i].res = { megacredits: 200, steel: 20, titanium: 20, plants: 30, energy: 20, heat: 40 };
    s.players[i].prod = { megacredits: 5, steel: 3, titanium: 3, plants: 3, energy: 3, heat: 3 };
    s.players[i].handCount = 30;
  });
  s.phase = 'action';
  // A few tiles, so cards that depend on the board have something to work with.
  s = run(s, 0, { t: 'sp', name: 'City' }).s;
  s = run(s, 1, { t: 'sp', name: 'Greenery' }).s;
  s = run(s, 2, { t: 'sp', name: 'Aquifer' }).s;
  return s;
}

test('every card plays, and its actions run, without an error', () => {
  const base = midGame();
  const errors: string[] = [];
  let played = 0;
  for (const c of cards) {
    if (c.type === 'standard_project' || c.type === 'standard_action') continue;
    const kind: ActionKind = c.type === 'corporation' ? { t: 'corp', card: c.name, kept: 0 } : c.type === 'prelude' ? { t: 'prelude', card: c.name } : { t: 'play', card: c.name };
    const r = run(base, 0, kind);
    played++;
    if (r.err) errors.push(`${c.name}: ${r.err}`);
    if (c.action || c.type === 'active' || c.type === 'corporation' || c.type === 'prelude') {
      const r2 = run(r.s, 0, { t: 'cardAction', card: c.name });
      if (r2.err) errors.push(`${c.name} (action): ${r2.err}`);
      victoryPoints(r2.s, 0);
    }
    if (c.firstAction || c.initialActionText) {
      const r3 = run(r.s, 0, { t: 'firstAction' });
      if (r3.err) errors.push(`${c.name} (first action): ${r3.err}`);
    }
  }
  expect(played).toBe(546);
  expect(errors).toEqual([]);
});

test('standard projects, milestones, awards, trade, lobby and the end of a generation run', () => {
  let s = midGame();
  const errors: string[] = [];
  const steps: ActionKind[] = [
    { t: 'sp', name: 'Power Plant:SP' },
    { t: 'sp', name: 'Asteroid:SP' },
    { t: 'sp', name: 'Air Scrapping' },
    { t: 'sp', name: 'Build Colony' },
    { t: 'sp', name: 'Sell Patents' },
    { t: 'convert', what: 'plants' },
    { t: 'convert', what: 'heat' },
    { t: 'milestone', name: 'Mayor' },
    { t: 'award', name: 'Banker' },
    { t: 'trade', colony: config.colonies[0] },
    { t: 'lobby' },
    { t: 'partyAction' },
    { t: 'pass' },
  ];
  for (const k of steps) {
    const r = run(s, 0, k);
    if (r.err) errors.push(`${k.t}: ${r.err}`);
    s = r.s;
  }
  // Each global event, resolved in a Turmoil phase.
  for (const ev of GLOBAL_EVENTS) {
    const t = structuredClone(s);
    t.turmoil!.current = ev.name;
    const r = run(t, -1, { t: 'production' });
    if (r.err) errors.push(`${ev.name}: ${r.err}`);
  }
  const r = run(s, -1, { t: 'production' });
  expect(errors).toEqual([]);
  expect(r.s.generation).toBe(2);
  expect(r.s.phase).toBe('research');
  // Turmoil: everyone loses 1 TR at the end of the generation.
  expect(r.s.players.map((x) => x.tr)).toEqual(s.players.map((x) => x.tr - 1));
});

/** Runs an action with the given answers first, then the first choice for any other question. */
function runWith(s: GameState, p: number, kind: ActionKind, answers: Answer[]) {
  const queue = [...answers];
  const a = { ...kind, p, choices: [] as Answer[] } as Action;
  for (let k = 0; k < 60; k++) {
    const r = apply(s, a, 0);
    if (!r.prompt) return r;
    a.choices.push(queue.length ? queue.shift()! : auto(r.prompt));
  }
  throw new Error('too many questions');
}

test('two copies of a card keep their own resources and their own action', () => {
  let s = midGame();
  s = runWith(s, 0, { t: 'play', card: 'Weather Balloons' }, []).state;
  s = runWith(s, 0, { t: 'play', card: 'Weather Balloons' }, []).state;
  expect(s.players[0].tableau.filter((n) => n.startsWith('Weather Balloons'))).toEqual(['Weather Balloons', 'Weather Balloons#2']);
  // The second copy: add 1 floater (the second option).
  s = runWith(s, 0, { t: 'cardAction', card: 'Weather Balloons#2' }, [1]).state;
  expect(s.players[0].cardRes['Weather Balloons#2']).toBe(1);
  expect(s.players[0].cardRes['Weather Balloons'] ?? 0).toBe(0);
  expect(s.players[0].used).toContain('Weather Balloons#2');
  expect(s.players[0].used).not.toContain('Weather Balloons');
  expect(s.log.at(-1)?.text).toContain('Weather Balloons (2)');
});

test('Supercapacitors: its owner chooses how much energy turns into heat', () => {
  let s = midGame();
  s = runWith(s, 0, { t: 'play', card: 'Supercapacitors' }, []).state;
  for (const x of s.players) x.res.energy = 5;
  const before = structuredClone(s.players.map((x) => ({ ...x.res, prodEnergy: x.prod.energy, prodHeat: x.prod.heat })));
  const a = { t: 'production', p: -1, choices: [] as Answer[] } as Action;
  let asked = 0;
  let r = apply(s, a, 0);
  while (r.prompt) {
    if (r.prompt.title.includes('Supercapacitors')) asked++;
    a.choices.push(r.prompt.title.includes('Supercapacitors') ? 2 : auto(r.prompt));
    r = apply(s, a, 0);
  }
  expect(asked).toBe(1);
  // Player 0 kept 3 energy; the others turned all 5 into heat.
  expect(r.state.players[0].res.energy).toBe(3 + before[0].prodEnergy);
  expect(r.state.players[0].res.heat).toBe(before[0].heat + 2 + before[0].prodHeat);
  expect(r.state.players[1].res.energy).toBe(before[1].prodEnergy);
});

test('a game saved before version 2 keeps turning all energy into heat', () => {
  const g = upgradeGame({ format: 'mars-companion-game', version: 1, config, actions: [{ t: 'production', p: -1, choices: [] }], data: '', started: '' });
  expect(g?.version).toBe(2);
  expect(g?.actions[0]).toMatchObject({ t: 'production', allEnergyToHeat: true });
});

test('cards that use an expansion that is off are left out of the deck (the table rule)', () => {
  const list = cards.filter((c) => c.type !== 'standard_project' && c.type !== 'standard_action');
  const using = (x: Expansion) => list.filter((c) => expansionsUsed(c).includes(x)).length;
  // The counts in the list Caleb checked.
  expect([using('venus'), using('colonies'), using('turmoil'), using('prelude')]).toEqual([66, 35, 32, 73]);
  const all = { corpera: true, venus: true, colonies: true, prelude: true, prelude2: true, turmoil: true, promo: true };
  const none = { ...all, venus: false, colonies: false, turmoil: false, prelude: false, prelude2: false };
  const ok = (name: string, m: typeof all) => inDeck(cards.find((c) => c.name === name)!, m);
  expect(ok('Dirigibles', none)).toBe(false); // Venus tag
  expect(ok('Luna Metropolis', none)).toBe(true); // Venus Next box, no Venus tag or track
  expect(ok('Titan Shuttles', none)).toBe(true); // floaters, no Venus tag
  expect(ok('Productive Outpost', none)).toBe(false); // colonies (by its wording)
  expect(ok('Warp Drive', none)).toBe(true);
  expect(ok('Banned Delegate', none)).toBe(false);
  expect(ok('Lakefront Resorts', none)).toBe(true);
  expect(ok('Donation', none)).toBe(false);
  expect(ok('Valley Trust', none)).toBe(false); // refers to preludes
  expect(ok('Valley Trust', { ...none, prelude2: true })).toBe(true);
  expect(ok('Donation', { ...none, prelude2: true })).toBe(false); // Prelude's own preludes need Prelude
  expect(ok('Supercapacitors', { ...all, promo: false })).toBe(false);
  expect(list.every((c) => inDeck(c, all))).toBe(true);
});
