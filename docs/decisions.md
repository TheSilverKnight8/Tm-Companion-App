# Decisions made by Claude Code

`SPEC.md` is Caleb's and says what the app does. This file records the stage plan, Caleb's answers, and every choice left to the builder, so Caleb can read it, test it and change it. Anything about *what* the app does that is not here or in `SPEC.md` is asked first.

## Build stages (proposed by Claude Code; Caleb: "the stage plan is good")

Macro to micro, with a test checkpoint at the end of each stage. Each stage starts with its open questions for Caleb.

1. **Foundation, setup and card library:** the app frame for a phone held sideways, installable and offline, GPL-3.0 licence and source link, publishing to GitHub Pages; the script that copies the card data from a fixed version of the source repository; the card library with search by name; the setup screen (players, you, first player, expansions, map, variant), saved on the phone. **(built, waiting for Caleb's checkpoint)**
2. **Tracker core:** the game state, the action log and unlimited undo; generations and phases; the resources screen (each player's resources, production, TR and hand size; the global parameters); research phase logging (opponents as a count, your own cards by name); the production phase and the standard actions.
3. **Board:** the seven maps sized to the screen; tile placement with placement bonuses and ocean adjacency resolved; standard projects, milestones and awards, final scoring. The hex-size risk (SPEC: Known Risk) is tested here.
4. **Playing cards, data-defined effects:** cost and payment, requirements, the cards whose rules are all data, corporations and preludes at game start, card resources and blue-card actions; prompts where a choice is needed (tap the player or card).
5. **Triggered and custom-coded cards:** the rest, one handler each.
6. **Venus Next and Colonies systems.**
7. **Turmoil.**
8. **Strategizer:** win-con logic and move suggestions. Its open questions (SPEC: Left to Code) come to Caleb before it starts.
9. **Tuning** from Caleb's playtests.

## Caleb's answers

| Question | Answer |
| --- | --- |
| Workflow | The same as Caleb's other projects. |
| Repository | `TheSilverKnight8/tm-companion-app`, created by Caleb. |
| Look | The Portal style, as in the other apps. |
| Stage plan | "The stage plan is good." |
| App name, variants, solo games, data beyond cards, where the library goes | "The rest of your questions I am leaving up to your decision." Claude Code's choices are below; each can be changed. |

## Claude Code's calls (Caleb: "up to your decision"; revisable)

| Item | Choice | Why |
| --- | --- | --- |
| App name | **Mars Companion** for now (`APP_NAME` in `src/config.ts`; the repository keeps its name). | The spec rules out "Terraforming Mars" as the name. "TM" is that name shortened, so it is left out too. |
| Variants offered | **Draft** only, plus Corporate Era as a module toggle and solo by player count. | A search result shows the publisher's help page listing three official variants: Corporate Era, Solo and Draft. The page itself is outside this session's network, so that was read from the search result, not the page. |
| Variants not offered | The source repository's Initial Draft, Prelude Draft, Merger (two corporations), starting corporation and prelude counts, Mandatory Venus Terraforming, Alt. Venus Board, Remove negative Global Events, Agendas, random milestones and awards, shuffled map, and 63 TR solo. | Not confirmed as official rules (a rules site describes 63 TR as a new fan variant; the shuffled map is digital-only). Any of them can be added if Caleb plays with it. |
| World Government Terraforming | Not a toggle: it is part of Venus Next's rules (its Solar Phase), so it applies whenever Venus Next is on (Stage 6). | Venus Next's rules. |
| Solo games | In scope: one player in setup is a solo game on the base-game solo rules. Automa stays out. | The spec rules out Automa only. |
| Data beyond cards | Milestones and awards, colony tiles, and Turmoil's parties, policies, global events and agendas will come from the same repository, through the same export script, in the stage that needs them (3, 6, 7). | The tracker needs them, and the repository already holds them under the same licence. |
| Where the card library lives | Inside the Cards screen. In Stage 1 it is the screen's whole content; hands and played cards join it in later stages. Home also links to it. | Keeps the spec's three screens (cards, resources, board) plus Setup, and the same search is reused to enter bought cards in the research phase. |
| How effects are shown | Words and app-drawn symbols built from the repository's render data. None of the repository's images. | Spec: no card art, and the GPL gives no rights to FryxGames' material; which of the repository's images come from the game cannot be told apart. |

## Platform

| Item | Choice | Why |
| --- | --- | --- |
| Stack | React, TypeScript, Vite, Tailwind CSS, vite-plugin-pwa, react-router, Lucide icons, at the same versions as Caleb's other apps. | Same family as the other apps. |
| Hosting | GitHub Pages, published by `.github/workflows/deploy.yml` on every push to `main` once `check.yml` passes. One-time setup: repository Settings > Pages > Source: GitHub Actions. | Spec: hosted publicly. |
| Installable and offline | PWA, landscape. Everything the app needs, the card data included, is stored by the service worker on first load. | Spec: phone held sideways, card database works offline. |
| Licence | GPL-3.0 (`LICENSE`, the FSF text as shipped in the card repository). The About screen links the source and credits the card data with the commit used. | Spec. |
| Saving | The setup is kept in this browser (localStorage) with `format` and `version`; a saved setup is read defensively. Game state storage is decided in Stage 2. | Spec: personal use, no syncing. |

## Card data (Stage 1)

- **Source:** github.com/terraforming-mars/terraforming-mars at commit `1c410ef` (10 December 2026), recorded in `src/data/cards.json`.
- **How:** `scripts/export-data.ts` runs inside a clone of that repository, loads the manifests of the in-scope modules and writes `src/data/cards.json` (cards, with their effect data) and `src/data/game.json` (the seven boards, milestones, awards, the 11 base colony tiles, the six parties and the 36 global events). Run `npm ci --ignore-scripts` in the clone, then `npm run data -- <path to the clone>` here. To update: check out a newer commit in the clone, run it again, run the tests and read the diff.
- **What is taken:** name, module, type, cost, tags, requirements, victory points, the resource a card holds, starting M€, card number, rules text, the render data that lays out the effect icons, the VP layout, and the expansions a card also needs. Nothing else.
- **Counts:** 546 cards (427 project cards, 48 corporations, 71 preludes), plus 12 standard projects and standard actions kept for Stages 2 and 3 (not in the library).
- **How each card's rules are defined** (`impl`, for Stages 4 and 5): 351 all in data, 62 with triggered effects, 145 with custom code. The figures given before building (354, 62, 142) came from a rougher first count that took a few shared helper classes as plain data.

## Interface (Stage 1)

| Item | Choice |
| --- | --- |
| Screens | Home (full logo), Setup, Cards (the library), About. Resources and Board are in the rail with their stage tags. |
| Frame | A rail of screens down the left edge, built for a phone held sideways; a slim stripe with the C mark along the bottom. Safe areas (notches) respected. |
| Library | The list beside the chosen card; on a narrow screen one at a time. Search ignores case, accents, punctuation and spaces; names that start with the query come first, then names with a word that starts with it, then the rest. `/cards?card=Name` reopens a card. |
| Card view | Type color down the left edge, cost, name, type, set and card number, tags, requirements, victory points, the resource it holds, the effects (icons on a line, their words under them), and the rules text. |
| Symbols | Resources as colored squares (M€ shows its amount inside), tags as colored circles, tiles as hexes, card resources as small circles, production in a brown box, "any player" as a dashed red outline. Drawn by the app with Lucide icons. |
| Setup | Players in seating order, 1 to 5: color swatch (a tap moves to the next unused color: red, green, blue, yellow, black), name, You, 1st, move up, remove. Expansions as toggles, the Draft variant, the map. Defaults: 2 players, Corporate Era on, Tharsis. Start game carries a Stage 2 tag. |
| Map names | Terra Cimmeria and Vastitas Borealis are the repository's "Nova" boards (the official versions; SPEC). The older fan versions are out of scope, so the word "Nova" is left off. |

## Builder's additions in Stage 1 (not named in the spec; easy to remove)

- **The About screen**, which carries the licence, the source link and the credits the GPL and the spec call for.
- **Card links** (`/cards?card=Name`) that reopen the same card.
- **"Stage N" tags** on what is not built yet. They go away as the stages land.

## Questions for Caleb (from Stage 1)

None open.

## Testing (Stage 1)

`npm run typecheck`, `npm run build` and `npm test` pass. The 16 Playwright tests (at 844×390) check the card file against the spec's scope, the library's search and card view, the setup being kept after a reload, players from one to five with one "you" and one first player, distinct colors, that every screen fits without errors, the stage tags, and the About screen's source link and credits.
