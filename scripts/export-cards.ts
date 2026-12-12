// Copies the in-scope card data out of a clone of the terraforming-mars repository
// (github.com/terraforming-mars/terraforming-mars, GPL-3.0) into src/data/cards.json.
//
// It runs inside that clone, so the clone's own path aliases ('@/...') resolve: use
// `npm run cards -- <path to the clone>` (scripts/export-cards.mjs), not this file directly.
// Only card data is taken: names, costs, tags, requirements, victory points, card
// numbers, rules text and the render data that lays out the effect icons. No art, no
// flavor text, none of the repository's game engine.
import '@/server/init';
import fs from 'fs';
import {execSync} from 'child_process';
import {ALL_MODULE_MANIFESTS} from '@/server/cards/AllManifests';
import {CardManifest} from '@/server/cards/ModuleManifest';
import {CardType} from '@/common/cards/CardType';
import {tileTypeToString} from '@/common/TileType';

const IN_SCOPE = ['base', 'corpera', 'venus', 'colonies', 'prelude', 'prelude2', 'turmoil', 'promo'];
const DECKS = ['projectCards', 'corporationCards', 'preludeCards', 'standardProjects', 'standardActions'] as const;

// Base classes whose methods every card of that kind shares. A card that adds methods of
// its own beyond these has rules in code, not only in data (see `impl` below).
const BASES = new Set(['Card', 'ActionCard', 'CorporationCard', 'PreludeCard', 'StandardProjectCard', 'StandardActionCard', 'Object', 'ProxyCard']);
const TRIGGER = /^on[A-Z]|^gainsFromTilePlacement$|^getCardDiscount$|^getStandardProjectDiscount$|^getGlobalParameterRequirementBonus$|^produce$/;

/** Drops empty and false fields, and names tiles, so the file stays small and readable. */
function clean(x: any): any {
  if (Array.isArray(x)) return x.map(clean);
  if (x && typeof x === 'object') {
    const out: any = {};
    for (const [k, v] of Object.entries(x)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'isAres') continue;
      out[k] = k === 'tile' && typeof v === 'number' ? tileTypeToString[v as keyof typeof tileTypeToString] : clean(v);
    }
    return out;
  }
  return x;
}

function impl(card: object): 'data' | 'triggered' | 'custom' {
  const methods: string[] = [];
  let p = Object.getPrototypeOf(card);
  while (p && !BASES.has(p.constructor.name)) {
    for (const k of Object.getOwnPropertyNames(p)) if (k !== 'constructor') methods.push(k);
    p = Object.getPrototypeOf(p);
  }
  if (methods.some((m) => TRIGGER.test(m))) return 'triggered';
  return methods.length > 0 ? 'custom' : 'data';
}

const out: any[] = [];
const seen = new Set<string>();
for (const manifest of ALL_MODULE_MANIFESTS) {
  if (!IN_SCOPE.includes(manifest.module)) continue;
  for (const deck of DECKS) {
    const cards = (manifest as any)[deck];
    if (!cards) continue;
    for (const factory of CardManifest.values(cards)) {
      const c: any = new (factory as any).Factory();
      if (c.type === CardType.PROXY) continue;
      if (seen.has(c.name)) throw new Error(`Card listed twice: ${c.name}`);
      seen.add(c.name);
      const compat = (factory as any).compatibility;
      out.push(clean({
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
        impl: impl(c),
      }));
    }
  }
}

const repo = process.cwd();
const commit = execSync('git rev-parse HEAD', {cwd: repo}).toString().trim();
const commitDate = execSync('git log -1 --format=%cI', {cwd: repo}).toString().trim();
const file = {
  source: {repo: 'https://github.com/terraforming-mars/terraforming-mars', license: 'GPL-3.0', commit, commitDate},
  cards: out,
};
fs.writeFileSync(process.argv[2], JSON.stringify(file) + '\n');
console.log(`Wrote ${out.length} cards from ${commit.slice(0, 7)} to ${process.argv[2]}`);
