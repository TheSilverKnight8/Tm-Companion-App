# Mars Companion

A companion web app for a physical game of Terraforming Mars: a tracker, a strategizer and a card library, used on a phone held sideways. Working title. Not affiliated with FryxGames.

The app is built in stages, each tried before the next starts. What the app does is in [`SPEC.md`](SPEC.md) (Caleb's spec); the stage plan and every choice left to the builder are in [`docs/decisions.md`](docs/decisions.md).

## What is in it

Stage 1 and, at Caleb's request, stages 2 to 8 together. Stage 9 (tuning from playtests) is under way: round 1 of Caleb's feedback is in `docs/decisions.md`.

| Area | What it does |
| --- | --- |
| Tracker | Every action at the table is entered by who did it and what they did: cards, card actions, standard projects, conversions, milestones, awards, trades, delegates, passes. The app works out the effects and asks when a choice is needed (a player, a card, a space on the map, how a cost was paid). Undo takes back the last action, as many times as needed. Research: opponents' cards bought as a count, your own by name. Production, Venus Next's World Government step, colony tracks and the Turmoil phase at the end of each generation; final scoring. Adjust fixes any count when the table and the app disagree. With an expansion off, the card lists leave out the cards that use it (the table's rule). Saved on the phone. |
| Screens | Resources (each player's resources, production, TR, hand and tags; the global parameters; on wide screens, your strategy beside them), Strategy, Board (the map, milestones and awards, colonies, Turmoil), Cards (the library, your hand, cards in play), Setup. |
| Strategizer | Reads each player's win con from the corporation, preludes and board state, and ranks the moves open now. Suggestions only. On its own screen; your top idea shows on your turn and at the top of your action menu. |
| Card library | All 546 in-scope cards (base, Corporate Era, Venus Next, Colonies, Prelude, Prelude 2, Turmoil, promos), searched by name. A card shows its cost, type, tags, requirements, victory points and effects, drawn with the app's own symbols, and its rules text. No card art, no flavor text. |
| Setup | Players in seating order (1 to 5; one is a solo game), which one is you, who goes first, the expansions, the Draft variant and the map; the colony tiles when a game starts. Kept on the phone. |
| App | Installable, works offline, made for a phone held sideways. |

## Run it on your computer

Needs Node.js 20.19 or newer.

```bash
npm install
npm run dev
```

Checks: `npm run typecheck`, `npm run build`, `npm test` (Playwright: the screens at 844×390, and the rules engine playing every card).

## Card and game data

The card data in `src/data/cards.json` and the board, milestone, award, colony and Turmoil data in `src/data/game.json` are copied from [terraforming-mars](https://github.com/terraforming-mars/terraforming-mars) (GPL-3.0) by `scripts/export-data.ts`, at the commit recorded in both files. To update it, clone that repository, run `npm ci --ignore-scripts` in the clone, then here:

```bash
npm run data -- ../terraforming-mars
```

## Licence

GNU General Public License v3.0 ([`LICENSE`](LICENSE)). Terraforming Mars is a board game by FryxGames; this app is not affiliated with or endorsed by FryxGames, and the GPL gives no rights to FryxGames' material. Norwester (Jamie Wilson) and Archivo are under the SIL Open Font License 1.1 (`src/assets/fonts/norwester-OFL.txt`); interface icons are from Lucide (ISC).
