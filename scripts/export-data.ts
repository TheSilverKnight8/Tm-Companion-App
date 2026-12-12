// Copies the in-scope game data out of a clone of the terraforming-mars repository
// (github.com/terraforming-mars/terraforming-mars, GPL-3.0) into src/data/:
//   cards.json  the cards: names, costs, tags, requirements, victory points, numbers, rules
//               text, the render data that lays out the effect icons, and the data that
//               describes their effects (behavior, action, first action)
//   game.json   the seven in-scope maps (spaces, bonuses, adjacency, track bonuses), their
//               milestones and awards, the Colonies tiles, and Turmoil's parties and global events
//
// It runs inside that clone, so the clone's own path aliases ('@/...') resolve: use
// `npm run data -- <path to the clone>` (scripts/export-data.mjs), not this file directly.
// Only data is taken: no art, no flavor text, none of the repository's game engine.
import '@/server/init';
import fs from 'fs';
import path from 'path';
import {execSync} from 'child_process';
import {ALL_MODULE_MANIFESTS} from '@/server/cards/AllManifests';
import {CardManifest, GlobalEventManifest} from '@/server/cards/ModuleManifest';
import {CardType} from '@/common/cards/CardType';
import {tileTypeToString} from '@/common/TileType';
import {SpaceBonus} from '@/common/boards/SpaceBonus';
import {DEFAULT_GAME_OPTIONS} from '@/server/game/GameOptions';
import {SeededRandom} from '@/common/utils/Random';
import {TharsisBoard} from '@/server/boards/TharsisBoard';
import {HellasBoard} from '@/server/boards/HellasBoard';
import {ElysiumBoard} from '@/server/boards/ElysiumBoard';
import {UtopiaPlanitiaBoard} from '@/server/boards/UtopiaPlanitiaBoard';
import {TerraCimmeriaNovaBoard} from '@/server/boards/TerraCimmeriaNovaBoard';
import {AmazonisPlanitiaBoard} from '@/server/boards/AmazonisPlanitiaBoard';
import {VastitasBorealisNovaBoard} from '@/server/boards/VastitasBorealisNovaBoard';
import {BoardName} from '@/common/boards/BoardName';
import {getGlobalParameterTracks} from '@/server/boards/GlobalParameterTracks';
import {milestoneManifest} from '@/server/milestones/Milestones';
import {awardManifest} from '@/server/awards/Awards';
import {BASE_COLONIES_TILES} from '@/server/colonies/ColonyManifest';
import {ColonyBenefit} from '@/common/colonies/ColonyBenefit';
import {ALL_PARTIES} from '@/server/turmoil/Turmoil';

const IN_SCOPE = ['base', 'corpera', 'venus', 'colonies', 'prelude', 'prelude2', 'turmoil', 'promo'];
const DECKS = ['projectCards', 'corporationCards', 'preludeCards', 'standardProjects', 'standardActions'] as const;

// Base classes whose methods every card of that kind shares. A card that adds methods of
// its own beyond these has rules in code, not only in data (see `impl` below).
const BASES = new Set(['Card', 'ActionCard', 'CorporationCard', 'PreludeCard', 'StandardProjectCard', 'StandardActionCard', 'Object', 'ProxyCard']);
const TRIGGER = /^on[A-Z]|^gainsFromTilePlacement$|^getCardDiscount$|^getStandardProjectDiscount$|^getGlobalParameterRequirementBonus$|^produce$/;

/** Drops empty and false fields, and names tiles, so the files stay small and readable. */
function clean(x: any): any {
  if (Array.isArray(x)) return x.map(clean);
  if (x instanceof Set) return [...x].map(clean);
  if (x && typeof x === 'object') {
    const out: any = {};
    for (const [k, v] of Object.entries(x)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'isAres') continue;
      if ((k === 'tile' || k === 'type') && typeof v === 'number' && x.on !== undefined) out[k] = tileTypeToString[v as keyof typeof tileTypeToString];
      else out[k] = k === 'tile' && typeof v === 'number' ? tileTypeToString[v as keyof typeof tileTypeToString] : clean(v);
    }
    return out;
  }
  return x;
}

function methodsOf(card: object): string[] {
  const methods: string[] = [];
  let p = Object.getPrototypeOf(card);
  while (p && !BASES.has(p.constructor.name)) {
    for (const k of Object.getOwnPropertyNames(p)) if (k !== 'constructor') methods.push(k);
    p = Object.getPrototypeOf(p);
  }
  return methods;
}

function impl(methods: string[]): 'data' | 'triggered' | 'custom' {
  if (methods.some((m) => TRIGGER.test(m))) return 'triggered';
  return methods.length > 0 ? 'custom' : 'data';
}

// ---- Cards ----
const cards: any[] = [];
const seen = new Set<string>();
for (const manifest of ALL_MODULE_MANIFESTS) {
  if (!IN_SCOPE.includes(manifest.module)) continue;
  for (const deck of DECKS) {
    const list = (manifest as any)[deck];
    if (!list) continue;
    for (const factory of CardManifest.values(list)) {
      const c: any = new (factory as any).Factory();
      if (c.type === CardType.PROXY) continue;
      if (seen.has(c.name)) throw new Error(`Card listed twice: ${c.name}`);
      seen.add(c.name);
      const compat = (factory as any).compatibility;
      const props = c.properties ?? {};
      const methods = methodsOf(c);
      cards.push(clean({
        name: c.name,
        module: manifest.module,
        type: c.type,
        cost: c.type === CardType.CORPORATION ? undefined : c.cost,
        tags: c.tags.length > 0 ? c.tags : undefined,
        requirements: c.requirements?.length ? c.requirements : undefined,
        vp: c.victoryPoints,
        resource: c.resourceType,
        startingMegaCredits: c.type === CardType.CORPORATION || c.type === CardType.PRELUDE ? c.startingMegaCredits || undefined : undefined,
        cardCost: c.type === CardType.CORPORATION ? c.cardCost : undefined,
        number: c.metadata.cardNumber,
        description: typeof c.metadata.description === 'string' ? c.metadata.description : c.metadata.description?.text,
        render: c.metadata.renderData,
        vpRender: c.metadata.victoryPoints,
        needs: compat === undefined ? undefined : [compat].flat(),
        impl: impl(methods),
        // Effect data, interpreted by the app's own rules (src/game/behavior.ts).
        behavior: props.behavior,
        action: props.action,
        firstAction: props.firstAction,
        initialActionText: c.initialActionText,
        cardDiscount: c.cardDiscount,
        tilesBuilt: undefined,
        protectedResources: c.protectedResources,
        hooks: methods.filter((m) => TRIGGER.test(m)).length > 0 ? methods.filter((m) => TRIGGER.test(m)) : undefined,
      }));
    }
  }
}

// ---- Maps ----
const BONUS = Object.fromEntries(Object.entries(SpaceBonus).filter(([, v]) => typeof v === 'number').map(([k, v]) => [v, k.toLowerCase()]));
const BOARDS: Array<[string, BoardName, any]> = [
  ['tharsis', BoardName.THARSIS, TharsisBoard],
  ['hellas', BoardName.HELLAS, HellasBoard],
  ['elysium', BoardName.ELYSIUM, ElysiumBoard],
  ['utopia-planitia', BoardName.UTOPIA_PLANITIA, UtopiaPlanitiaBoard],
  ['terra-cimmeria', BoardName.TERRA_CIMMERIA_NOVA, TerraCimmeriaNovaBoard],
  ['amazonis-planitia', BoardName.AMAZONIS_PLANITIA, AmazonisPlanitiaBoard],
  ['vastitas-borealis', BoardName.VASTITAS_BOREALIS_NOVA, VastitasBorealisNovaBoard],
];
const allIn = {...DEFAULT_GAME_OPTIONS.expansions, corpera: true, venus: true, colonies: true, prelude: true, prelude2: true, turmoil: true, promo: true};
const maps: any[] = [];
for (const [id, boardName, Board] of BOARDS) {
  const options = {...DEFAULT_GAME_OPTIONS, boardName, expansions: allIn, shuffleMapOption: false};
  const board = Board.newInstance(options, new SeededRandom(1));
  const spaces = board.spaces.map((s: any) => clean({
    id: s.id,
    type: s.spaceType,
    x: s.x,
    y: s.y,
    bonus: s.bonus.length ? s.bonus.map((b: number) => BONUS[b]) : undefined,
    volcanic: s.volcanic,
    adjacent: s.x >= 0 ? board.getAdjacentSpaces(s).map((a: any) => a.id) : undefined,
  }));
  maps.push({
    id,
    noctisCity: board.noctisCitySpaceId,
    spaces,
    tracks: getGlobalParameterTracks(boardName),
    milestones: milestoneManifest.boards[boardName],
    awards: awardManifest.boards[boardName],
  });
}

// ---- Milestones and awards ----
const maNames = new Set<string>();
for (const m of maps) for (const n of [...m.milestones, ...m.awards]) maNames.add(n);
const venusMilestones = milestoneManifest.expansions['venus'];
const venusAwards = awardManifest.expansions['venus'];
const milestones: any[] = [];
const awards: any[] = [];
for (const name of [...new Set([...maps.flatMap((m) => m.milestones), ...venusMilestones])]) {
  const f = (milestoneManifest.all as any)[name];
  const m = new f.Factory();
  milestones.push(clean({name: m.name, description: m.description, threshold: m.threshold}));
}
for (const name of [...new Set([...maps.flatMap((m) => m.awards), ...venusAwards])]) {
  const f = (awardManifest.all as any)[name];
  const a = new f.Factory();
  awards.push(clean({name: a.name, description: a.description}));
}

// ---- Colonies ----
const BENEFIT = Object.fromEntries(Object.entries(ColonyBenefit).filter(([, v]) => typeof v === 'number').map(([k, v]) => [v, k.toLowerCase()]));
const colonies = BASE_COLONIES_TILES.map((f) => {
  const c: any = new f.Factory();
  const md = c.metadata;
  const benefit = (b: any) => clean({description: b.description, type: BENEFIT[b.type], quantity: b.quantity, resource: b.resource});
  return clean({name: md.name, build: benefit(md.build), trade: benefit(md.trade), colony: benefit(md.colony), cardResource: md.cardResource, needs: md.expansion, increaseTrack: md.shouldIncreaseTrack});
});

// ---- Turmoil ----
const parties = Object.values(ALL_PARTIES).map((P: any) => {
  const p = new P();
  // Some descriptions are functions of the player (for card-based discounts); called with no player they give the base text.
  const text = (d: any) => typeof d === 'function' ? d.call(undefined, undefined) : d;
  return {name: p.name, bonus: {id: p.bonuses[0].id, description: text(p.bonuses[0].description)}, policy: {id: p.policies[0].id, description: text(p.policies[0].description)}};
});
const turmoil = ALL_MODULE_MANIFESTS.find((m) => m.module === 'turmoil')!;
const globalEvents: any[] = [];
for (const [name, f] of Object.entries(turmoil.globalEvents ?? {})) {
  const e: any = new (f as any).Factory();
  globalEvents.push(clean({name, description: e.description, revealed: e.revealedDelegate, current: e.currentDelegate, render: e.renderData, needs: (f as any).compatibility === undefined ? undefined : [(f as any).compatibility].flat(), negative: (f as any).negative}));
}

const repo = process.cwd();
const source = {
  repo: 'https://github.com/terraforming-mars/terraforming-mars',
  license: 'GPL-3.0',
  commit: execSync('git rev-parse HEAD', {cwd: repo}).toString().trim(),
  commitDate: execSync('git log -1 --format=%cI', {cwd: repo}).toString().trim(),
};
const outDir = process.argv[2];
fs.writeFileSync(path.join(outDir, 'cards.json'), JSON.stringify({source, cards}) + '\n');
fs.writeFileSync(path.join(outDir, 'game.json'), JSON.stringify({source, maps, milestones, awards, colonies, parties, globalEvents}) + '\n');
console.log(`Wrote ${cards.length} cards, ${maps.length} maps, ${milestones.length} milestones, ${awards.length} awards, ${colonies.length} colonies, ${parties.length} parties, ${globalEvents.length} global events from ${source.commit.slice(0, 7)}`);
