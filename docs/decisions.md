# Decisions made by Claude Code

`SPEC.md` is Caleb's and says what the app does. This file records the stage plan, Caleb's answers, and every choice left to the builder, so Caleb can read it, test it and change it. Anything about *what* the app does that is not here or in `SPEC.md` is asked first.

## Build stages (proposed by Claude Code; Caleb: "the stage plan is good")

Macro to micro, with a test checkpoint at the end of each stage. Each stage starts with its open questions for Caleb.

1. **Foundation, setup and card library:** the app frame for a phone held sideways, installable and offline, GPL-3.0 licence and source link, publishing to GitHub Pages; the script that copies the card data from a fixed version of the source repository; the card library with search by name; the setup screen (players, you, first player, expansions, map, variant), saved on the phone. **(built)**
2. **Tracker core:** the game state, the action log and unlimited undo; generations and phases; the resources screen (each player's resources, production, TR and hand size; the global parameters); research phase logging (opponents as a count, your own cards by name); the production phase and the standard actions.
3. **Board:** the seven maps sized to the screen; tile placement with placement bonuses and ocean adjacency resolved; standard projects, milestones and awards, final scoring. The hex-size risk (SPEC: Known Risk) is tested here.
4. **Playing cards, data-defined effects:** cost and payment, requirements, the cards whose rules are all data, corporations and preludes at game start, card resources and blue-card actions; prompts where a choice is needed (tap the player or card).
5. **Triggered and custom-coded cards:** the rest, one handler each.
6. **Venus Next and Colonies systems.**
7. **Turmoil.**
8. **Strategizer:** win-con logic and move suggestions. Its open questions (SPEC: Left to Code) come to Caleb before it starts.
9. **Tuning** from Caleb's playtests.

**Change to the plan (Caleb, during Stage 2): "try get all the rest done in one phase".** Stages 2 to 8 were built together, on the branch `full-build`, with one checkpoint at the end instead of one per stage. Their open questions were not brought to Caleb one stage at a time; under "the rest of your questions I am leaving up to your decision", Claude Code made the calls recorded below, and they are the first things to review at the checkpoint. Stage 9 needs playtests, so it waits.

## Caleb's answers

| Question | Answer |
| --- | --- |
| Workflow | The same as Caleb's other projects. |
| Repository | `TheSilverKnight8/tm-companion-app`, created by Caleb. |
| Look | The Portal style, as in the other apps. |
| Stage plan | "The stage plan is good." |
| App name, variants, solo games, data beyond cards, where the library goes | "The rest of your questions I am leaving up to your decision." Claude Code's choices are below; each can be changed. |
| Stages 2 to 8 | "Try get all the rest done in one phase." Built together; one checkpoint at the end. |
| Merge of stages 1 to 8 | "Yes, merge it to main." |
| Tier lists (asked after the checkpoint) | "Nevermind tier lists for now." Not built. |
| Playtest feedback, round 1 | See "Playtest feedback, round 1 (Stage 9)" below. |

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
| Saving | The setup and the game in progress are each kept in this browser (localStorage) with `format` and `version` (`src/setup/setup.ts`, `src/game/store.ts`), and read defensively. | Spec: personal use, no syncing. |

## Card data (Stage 1)

- **Source:** github.com/terraforming-mars/terraforming-mars at commit `1c410ef` (10 December 2026), recorded in `src/data/cards.json`.
- **How:** `scripts/export-data.ts` runs inside a clone of that repository, loads the manifests of the in-scope modules and writes `src/data/cards.json` (cards, with their effect data) and `src/data/game.json` (the seven boards, milestones, awards, the 11 base colony tiles, the six parties and the 36 global events). Run `npm ci --ignore-scripts` in the clone, then `npm run data -- <path to the clone>` here. To update: check out a newer commit in the clone, run it again, run the tests and read the diff.
- **What is taken:** name, module, type, cost, tags, requirements, victory points, the resource a card holds, starting M€, card number, rules text, the render data that lays out the effect icons, the VP layout, and the expansions a card also needs. Nothing else.
- **Counts:** 546 cards (427 project cards, 48 corporations, 71 preludes), plus 12 standard projects and standard actions kept for Stages 2 and 3 (not in the library).
- **How each card's rules are defined** (`impl`, for Stages 4 and 5): 351 all in data, 62 with triggered effects, 145 with custom code (counting the 12 standard projects and actions; for the 546 cards alone, 133 custom). The figures given before building (354, 62, 142) came from a rougher first count that took a few shared helper classes as plain data.

## Interface (Stage 1)

| Item | Choice |
| --- | --- |
| Screens | Home (full logo), Setup, Cards (the library), About. Resources and Board are in the rail with their stage tags. (Stage 1; see "Tracker" below for what replaced the tags.) |
| Frame | A rail of screens down the left edge, built for a phone held sideways; a slim stripe with the C mark along the bottom. Safe areas (notches) respected. |
| Library | The list beside the chosen card; on a narrow screen one at a time. Search ignores case, accents, punctuation and spaces; names that start with the query come first, then names with a word that starts with it, then the rest. `/cards?card=Name` reopens a card. |
| Card view | Type color down the left edge, cost, name, type, set and card number, tags, requirements, victory points, the resource it holds, the effects (icons on a line, their words under them), and the rules text. |
| Symbols | Resources as colored squares (M€ shows its amount inside), tags as colored circles, tiles as hexes, card resources as small circles, production in a brown box, "any player" as a dashed red outline. Drawn by the app with Lucide icons. |
| Setup | Players in seating order, 1 to 5: color swatch (a tap moves to the next unused color: red, green, blue, yellow, black), name, You, 1st, move up, remove. Expansions as toggles, the Draft variant, the map. Defaults: 2 players, Corporate Era on, Tharsis. Start game carries a Stage 2 tag. |
| Map names | Terra Cimmeria and Vastitas Borealis are the repository's "Nova" boards (the official versions; SPEC). The older fan versions are out of scope, so the word "Nova" is left off. |

## Builder's additions in Stage 1 (not named in the spec; easy to remove)

- **The About screen**, which carries the licence, the source link and the credits the GPL and the spec call for.
- **Card links** (`/cards?card=Name`) that reopen the same card.
- **"Stage N" tags** on what is not built yet. Removed once stages 2 to 8 were built.

## Questions for Caleb (from Stage 1)

None open.

## Testing (Stage 1)

`npm run typecheck`, `npm run build` and `npm test` pass. The 16 Playwright tests (at 844×390) check the card file against the spec's scope, the library's search and card view, the setup being kept after a reload, players from one to five with one "you" and one first player, distinct colors, that every screen fits without errors, the stage tags, and the About screen's source link and credits.

## Tracker (Stages 2 to 7)

| Item | Choice |
| --- | --- |
| Game record | The phone keeps the setup and the list of actions entered at the table. The game state is worked out from that list (`src/game/engine.ts`), so undo takes back the last action, with no limit (SPEC), and a saved game is the setup plus the list. The game is saved in this browser after every action, with `format` and `version` (`GAME_VERSION` in `src/game/store.ts`). |
| How an action is entered | **Action** (or a tap on a player's column) opens the composer: who acted, then what they did: play a card (search by name; your named hand first), card action, standard project, plants into a greenery, heat into temperature, milestone, award, trade, lobby, the ruling party's action, pass, Adjust (Caleb's list, round 1). A corporation's first action comes up on its own (see round 1). Two or three taps for most actions. |
| Questions | When an effect needs a choice (SPEC: tap the target), the action stops and asks: a player, a card in play, a space on the map, a colony, a party, a number, an option, card names, or how a cost was paid (only when something besides M€ may be used). The answer is stored with the action, so working the list out again gives the same result. **Back** undoes the last answer; **Cancel** drops the action. |
| When the app and the table disagree | The table wins. A card whose requirements the app does not count as met asks "Record anyway". A payment may take a count below zero (shown in red). A tile can go on any free space ("Any free space"). An effect the app cannot finish is recorded as far as it got, with a warning in the log. **Adjust** changes any count (resources, production, TR, hand size, resources on cards, global parameters) and is recorded like any other action. |
| Screens | **Resources:** the global parameters, a bar with the next step (corporations, preludes, research, production, final greeneries), and one column per player: TR, corporation, resources and production, hand size, cards played, tags. **Board:** the map sized to the screen's height, with milestones and awards (each player's progress), colonies (tracks, colonies, fleets) and Turmoil (ruling party and policy, chairman, delegates, leaders, reserve, influence, global events) beside it. **Cards:** the library, your hand, and each player's cards in play with their resources. **Strategy** (round 1): the strategizer for any player. **Setup.** The header holds the generation and phase, Undo, Log, Strategy and Action. |
| Game start | Setup's **Start game**. With Colonies, the colony tiles on the table are picked first: players + 2, one more with one or two players (the source repository's `ColonyDealer`). With Turmoil, the coming and distant global events are entered; in a solo game, the neutral player's two cities and greeneries are placed. Then each corporation with the number of cards kept (your own cards by name), then the preludes. |
| Research | One panel: cards bought by each player (0 to 4); your own by name (SPEC). Naming your cards comes back to the panel (naming more cards than your count raises it); one **Record** saves every count and the names (round 1). |
| End of a generation | **Production** appears once everyone has passed: production (energy becomes heat, all of it unless the player has Supercapacitors, who is asked how much; M€ is production plus TR), then Venus Next's World Government step (the first player chooses), colony tracks move up and fleets come back, the Turmoil phase (it asks for the newly revealed distant event), and the next generation with the next first player. |
| End of the game | When temperature, oxygen and oceans are all maxed (solo: after generation 14; 12 with Prelude; one more on Amazonis Planitia), the production phase leads to the last generation: plants into greeneries, then **Finish game** and the score table (TR, milestones, awards, greeneries, cities, cards). |
| Who acts next | The composer opens on a best guess: the same player after one action, the next player after two actions or a pass. Any player is one tap away. |

### Rules sources

The rules are written for this app (`src/game/`). The source repository is used as the rules reference where the details matter (read, not copied: its game engine is not used, SPEC). Points checked there include: phase order and the World Government step; solo rules (TR 14, last generation, neutral cities, Colonies' −2 M€ production, no milestones or awards); award points (5 and 2, no second place with two players, ties); milestone and award costs; colony tile count, inactive colonies, trade order and costs; the paid map bonuses of Hellas, Vastitas Borealis and Terra Cimmeria; Amazonis Planitia's limits and track bonuses; Turmoil's setup, phase order, influence, party leaders, policies and the 36 global events; how tags and card discounts are counted; Buffer Gas being for the 63 TR solo variant only (not offered); Venus Next adding Hoverlord and Venuphile; Vermin's penalty for every player.

### Card rules coverage

| Group | Cards | How |
| --- | --- | --- |
| Rules all in data | 351 | The repository's effect data (`behavior`, actions, discounts, VP) run by `src/game/behavior.ts`. |
| Triggered or custom rules | 195 (62 triggered, 133 custom, in the repository's terms) | A hand-written rule each, in `src/game/cards/` (196 entries; 21 are empty because the data or a shared rule covers the card, for example Helion's heat payment in `rules.ts`). |

A test plays every one of the 546 cards, and uses every card action and first action, in a three-player game with every expansion, answering each question with its first choice: none fails. That shows the rules run, not that each result is right. Known approximations: Self-replicating Robots (its hosted cards are remembered with their cost reduction); cards that reveal or look at cards ask for the count or the names, since the phone cannot see the deck; within one effect, tile placements are asked last, which can differ from the order printed on the card. Every card has not been checked against a real game; that is what Stage 9 is for.

## Strategizer (Stage 8)

SPEC: suggestions only; the objective depends on the corporation, preludes, board state and win con; the win con is worked out by the app. SPEC lists "how the app works out win cons" as left to code. Claude Code's method, in `src/strategy/strategize.ts` (revisable; the numbers are rules of thumb meant for tuning in Stage 9):

| Part | Method |
| --- | --- |
| Win cons | Eleven: terraforming (TR), plants and greeneries, heat and temperature, cities and building, space and Jovian, science and card draw, animals and microbes (VP on cards), Venus, colonies and trade, Earth and M€ economy, Turmoil politics (the last three only with their expansion). |
| Reading the win con | Each card's data points to win cons: its tags, the production and resources it gives, the tiles it places, the resource it holds, and words in its rules text. The corporation counts 3×, each prelude 1.5×, other cards in play 0.5×. The board adds production (0.4 per step), greeneries (0.6 each), cities (0.8), colonies (0.8) and VP resources on cards (0.3 each). A maxed temperature halves heat; a maxed Venus scales Venus by 0.6. The panel shows the top three with the reasons. |
| Ranking moves | Every move open now: cards in your named hand that are playable and affordable, unused card actions, conversions, milestones you can claim, awards worth funding, standard projects, the best trade. Each gets a value in M€: what it gives minus what it costs. 1 VP is worth 3 M€ early, rising to 8 near the end; 1 TR is 1 VP plus 1 M€ per generation left; production counts per generation left (M€ 1, steel 1.6, titanium 2.5, plants 1.6, energy 1.3, heat 0.8); a card drawn 3.5. Moves that fit the top win con get a small tilt. Generations left come from the open global steps and the pace so far. Cards whose rules are custom-coded are marked "rough". |
| What it does not do | Record moves, queue moves (SPEC: no queued moves), or see opponents' hands. |

## Builder's additions in Stages 2 to 8 (not named in the spec; easy to remove)

- **The log** (header: Log): what the app recorded and worked out, newest first, so its results can be checked.
- **Adjust**, "Record anyway" and "Any free space": the ways to record what the table did when the app disagrees.
- **The best guess of who acts next**, which the composer opens on.
- **Zoom** on the map.
- **Home:** Continue game and New game; Setup asks before a new game deletes the one in progress.

## Hex size (SPEC: Known Risk)

Measured at 844×390 on the Board screen: the 9-row maps give hexes about 39×45 CSS pixels; Amazonis Planitia (11 rows) about 32×37. Apple's guide is 44 points (44 CSS pixels in a browser). So the standard maps are close and Amazonis is below it. Zoom (1.6×, the map then scrolls) gives about 62×72 and 51×59. The map prompt for placing a tile has the same zoom.

## Questions for Caleb (at the checkpoint of stages 2 to 8)

- The strategizer's method above: keep, change or tune. (Open.)
- Hex size: is zoom enough on Amazonis Planitia, or should the map prompt open zoomed on that map? (Open.)
- Merging `full-build` to `main`: done on Caleb's go-ahead.

## Playtest feedback, round 1 (Stage 9)

Built on the branch `feedback-1`.

| Caleb's feedback | What changed |
| --- | --- |
| A player with two copies of Weather Balloons: using one action took both (both got the floater, both showed as used). | The app kept cards by name, so two copies shared one resource count and one "used" mark. A second copy of a card in play is now kept as its own card ("Weather Balloons (2)" on screen, `Name#2` in the saved state): its own resources, its own action, its own row in Adjust and in the cards in play. Its effects apply as a second card's would. Limit: a few hand-written card rules add resources to the card by name; for a second copy of one of those, the resources go to the first copy (fix them with Adjust). |
| Wanted: adjust the resources on resource cards. | Adjust already had it, at the bottom, below the edge of the screen on a phone. **Resources on cards** is now the first thing in Adjust. |
| Research: naming your cards closed the window, and the other players' counts were not counted. | Naming your cards returned straight to the game: with one card bought, picking it recorded the whole step; the other counts were whatever the steppers showed (0 if not yet set). Naming now comes back to the panel, and one Record saves everything. |
| Menu: keep play a card, card action, standard project, plants, heat, milestone, award, trade, lobby, ruling party action, pass, Adjust; "corporation first actions are prompted automatically". | Draw cards, Discard cards and First action are gone from the menu (old games with draw or discard actions still load). When a player whose corporation has a first action still to take opens the composer, it opens on that first action (the card's text and **Record first action**; **Something else** goes to the menu). |
| Supercapacitors: converting energy to heat is optional; the app turned all energy into heat. | The app had no rule for it. At production, each player with Supercapacitors is asked how much energy turns into heat (all of it by default), before production, as in the card repository. `GAME_VERSION` 2: games saved earlier keep their results (their production steps turn all energy into heat, as when they were recorded). |
| "Hydroelectric power": an effect on another player's turn. | That card is Neptunian Power Consultants (its resource is the hydroelectric resource). The app already asks its owner, during whoever's action places an ocean, whether to pay 5 M€; tested, no change. |
| How the table plays expansions: with an expansion off, the cards that interact with it are taken out; cards from its box that work without it stay. Venus: Venus tags and the Venus track. Colonies: trading and colonies. Turmoil the same way. Most promos stay. | The card lists in a game (playing a card, drawn and bought cards, corporations, preludes) offer only that game's deck (`src/cards/expansions.ts`, read from each card's tags, symbols, effects, requirements and wording). Caleb was sent the list this gives: without Venus Next 66 cards go (7 from its box stay), without Colonies 35 (32 stay), without Turmoil 32 (4 stay). A test keeps those counts. The library still shows every card. The strategizer needs no filter: it works from the cards in hand and in play. |
| Strategy was hard to find; the app ended up a slow recorder. On a computer there is room for strategy beside the players; on a phone, its own page with a more pronounced icon, prompting, and more ways to get there. | **Strategy** screen in the rail, in red with a light-bulb icon (any player, the phone's player first). On screens 1024 px wide or more, the phone owner's win con and top five moves sit beside the player columns on Resources. When it is your turn, the bar on Resources says so and shows your top idea, a link to the Strategy screen; the same link heads your action menu. The header button reads Strategy (it was Ideas). |

Claude Code's calls in round 1 (revisable):

- **Prelude and Prelude 2** (not covered by Caleb's message; Caleb went ahead with these defaults): each set's prelude cards come with that set; Valley Trust and WG Project, which refer to preludes, need either set. **Corporate Era** has no rules of its own, so its cards stay when it is off. **Dawn City and Luna Metropolis** stay (no Venus tag or track), though their city spaces are printed on the Venus Next board.
- **Promos off** leaves the promo cards out of the card lists (the toggle had no effect on cards before).
- The first action is offered rather than recorded on its own, so nothing is recorded without a tap.
- 1024 px is the width from which the strategy panel shows beside the players (tablets in landscape and computers; phones held sideways are narrower).

## Testing (stages 2 to 8)

`npm run typecheck`, `npm run build` and `npm test` pass: 30 tests. Added to Stage 1's: starting a game from Setup, recording an action, undo and reload; a question with Back and Cancel (and CrediCor's rebate); production and research with named cards; the solo setup; the last generation and the score table; Adjust; the strategizer; the screens with five players, every expansion and Amazonis Planitia fitting 844×390 without errors; the game screens without a game; and the two engine tests (every card played, every action run, every global event resolved).

## Testing (round 1)

`npm run typecheck`, `npm run build` and `npm test` pass: 41 tests. Added: two copies of a card (engine and screens), Supercapacitors (engine and screens), the saved-game upgrade to version 2, the expansion rule (the counts in the list Caleb was sent, and single cards on either side of it), the first action coming up on its own and the agreed menu, research naming and recording everyone, the top idea leading to the Strategy screen, the strategy panel on a wide screen, and the Strategy screen fitting 844×390 with five players and every expansion.
