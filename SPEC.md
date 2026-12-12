# Terraforming Mars Companion App (working title)

## Core Concept
- Companion app for the physical Terraforming Mars board game
- Three parts in one app:
  - **Tracker** — resources, board state, and card state
  - **Strategizer** — move suggestions based on the tracked state
  - **Card library** — every in-scope card, searchable
- Tracking works on its own; the strategizer is optional
- Top priority: updating board state, expansion state, player state, and setup must be fast and easy, so strategy can actually happen
- Failure mode to avoid (a friend's earlier companion app): not everything was built out, and it was hard to sift through everything

## Platform and Delivery
- Web app, used on a phone held horizontally (landscape)
- Personal use; hosted publicly for convenience
- Released under GPL-3.0 (card data comes from a GPL-3.0 repo and the web app sends that code to whoever loads it); source must be available, e.g. a public repo with the license file
- Card database stored in the app (works offline)
- No card art, no flavor text, and the GPL gives no rights to FryxGames' material; avoid using "Terraforming Mars" as the app's name

## Layout
- Separate screens for cards, resources, and the board
- Board sized just big enough to fit the landscape phone screen

## Setup
- Fast toggling of setup: expansions, maps, variants on or off for a game
- Rule data itself is not edited in the app

## Tracking Model
- One device per player; each player runs their own app; no syncing between devices
- The app tracks everything; the user inputs all information visible to them, including other players' moves
- Input is action-driven:
  - User inputs the action taken (card played, standard project, etc.) and which player took it
  - Board placement: user inputs which tiles go where
  - Expansion actions work the same way
  - Everything resolvable algorithmically (card, board, expansion effects) is resolved by the app
  - When resolution needs a choice, the app prompts and the user taps the target (a player or a card), then resolution continues
- Research phase: logged as an action
  - Opponents: number of cards bought only; their cards are recorded when played
  - Own hand: user enters bought cards by name, using the card library search
- Undo: takes back the last action, repeatable with no limit

## Strategizer
- Suggestions only (propose / rank moves). No queued moves for now.
- Suggestion objective depends on corporation, preludes, board state, and the player's win con
- Win con is worked out automatically by the app from corporation, preludes, and board state

## Card Library
- Search by name
- Shows card name, effects, and other card data from the repo — no art, no flavor text

## Data Source
- Repo: github.com/terraforming-mars/terraforming-mars (GPL-3.0)
- Use it for card data only, not its game engine
- Repo facts:
  - Cards are TypeScript classes (~934 files), one folder per module under `src/server/cards/`; not a JSON dataset
  - Card effects text is render data (icons plus short rules text) built with a render DSL
  - Roughly 622 card files describe effects in a declarative `behavior` block; ~224 have bespoke code; ~106 use event hooks for ongoing effects (onCardPlayed, onTilePlaced, onStandardProject, etc.). Counts are approximate.
  - Maps: one file per map in `src/server/boards/`, with bonuses per hex

## Content Scope (base build)
- Card modules to include: `base`, `corpera` (Corporate Era — ships in the base game box), `venus`, `colonies`, `prelude`, `prelude2`, `turmoil`, `promo` (entire module; all confirmed official)
- Card modules to exclude: `community`, `ares`, `moon`, `pathfinders`, `ceo`, `starwars`, `underworld`, `deltaProject`, `extras`
- Maps to include (repo file names): `TharsisBoard`, `HellasBoard`, `ElysiumBoard`, `UtopiaPlanitiaBoard`, `TerraCimmeriaNovaBoard`, `AmazonisPlanitiaBoard`, `VastitasBorealisNovaBoard`
- Maps to exclude: `ArabiaTerraBoard`, `HollandiaBoard`, `AmazonisBoard`, `TerraCimmeriaBoard`, `VastitasBorealisBoard`
  - The "Nova" boards are the official Utopia & Cimmeria / Amazonis & Vastitas versions; the non-Nova Cimmeria and Vastitas boards are older fan versions (repo groups them that way; the Nova Cimmeria board carries the official colony-for-5 M€ rule)
- Out of scope: Automa (solo expansion); fan-made content (maybe later, not in the base build)

## Known Risk
- Hex size on a landscape phone: standard maps are 61 hexes / 9 rows, which puts each hex near Apple's 44pt minimum tap size by rough estimate. Amazonis Planitia (11 rows, 91 hexes, in scope) would fall below it. Test once a layout exists.

## Left to Code
- How the app works out win cons
- How much of the card pool gets full effect automation

## Side Note
- Caleb (tangent): this would be a neat bot to train
