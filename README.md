# Mars Companion

A companion web app for a physical game of Terraforming Mars: a tracker, a strategizer and a card library, used on a phone held sideways. Working title. Not affiliated with FryxGames.

The app is built in stages, each tried before the next starts. What the app does is in [`SPEC.md`](SPEC.md) (Caleb's spec); the stage plan and every choice left to the builder are in [`docs/decisions.md`](docs/decisions.md).

## What is in it so far (Stage 1)

| Area | What it does |
| --- | --- |
| Card library | All 546 in-scope cards (base, Corporate Era, Venus Next, Colonies, Prelude, Prelude 2, Turmoil, promos), searched by name. A card shows its cost, type, tags, requirements, victory points and effects, drawn with the app's own symbols, and its rules text. No card art, no flavor text. |
| Setup | Players in seating order (1 to 5; one is a solo game), which one is you, who goes first, the expansions, the Draft variant and the map. Kept on the phone. |
| App | Installable, works offline, made for a phone held sideways. Tracking (Stage 2) and the board (Stage 3) come next. |

## Run it on your computer

Needs Node.js 20.19 or newer.

```bash
npm install
npm run dev
```

Checks: `npm run typecheck`, `npm run build`, `npm test` (Playwright).

## Card and game data

The card data in `src/data/cards.json` and the board, milestone, award, colony and Turmoil data in `src/data/game.json` are copied from [terraforming-mars](https://github.com/terraforming-mars/terraforming-mars) (GPL-3.0) by `scripts/export-data.ts`, at the commit recorded in both files. To update it, clone that repository, run `npm ci --ignore-scripts` in the clone, then here:

```bash
npm run data -- ../terraforming-mars
```

## Licence

GNU General Public License v3.0 ([`LICENSE`](LICENSE)). Terraforming Mars is a board game by FryxGames; this app is not affiliated with or endorsed by FryxGames, and the GPL gives no rights to FryxGames' material. Norwester (Jamie Wilson) and Archivo are under the SIL Open Font License 1.1 (`src/assets/fonts/norwester-OFL.txt`); interface icons are from Lucide (ISC).
