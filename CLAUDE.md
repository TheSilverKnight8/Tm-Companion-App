# Notes for Claude Code

`SPEC.md` is Caleb's. It holds what the app does. Follow it and do not add features that are not in it.

- The ideas are Caleb's; the design and implementation are the builder's. When a question is about *what* the app should do and `SPEC.md` does not answer it, ask Caleb before building it. The builder's choices and Caleb's answers are recorded in `docs/decisions.md`.
- Build in the stages listed in `docs/decisions.md` (approved by Caleb), macro to micro. Each stage ends at a test checkpoint: Caleb tries it before the next stage starts. Bring each stage's open questions to Caleb before starting it.
- Work on a branch per stage. Ask Caleb before merging to `main`: a push to `main` publishes the site.
- This project is independent of Caleb's other projects. The only links are the workflow and the visual style: the Engineering Management Portal's style (cream, navy and red, Norwester headings, Archivo body text, staggered stripes, flat cards), light mode only. Logo rule, as in the other apps: the full Croswell Industries logo on Home only; the C mark on every other screen, in the gap left of the bottom stripes.
- The target is a phone held sideways (landscape). The app is installable and works offline; the card data is part of the build. Hosting is GitHub Pages.
- The tracker comes first: updating board, expansion, player and setup state must be fast and easy (SPEC). Avoid the failure mode the spec names: half-built features and screens that are hard to sift through.
- Card data comes from github.com/terraforming-mars/terraforming-mars (GPL-3.0), card data only, never its game engine, and only through `scripts/export-data.ts` (`npm run data -- <clone>`), at the commit recorded in `src/data/cards.json` and `src/data/game.json`. Never ship card art, flavor text or the repository's images; the app draws its own symbols (`src/cards/symbols.tsx`). Do not use "Terraforming Mars" as the app's name.
- The app is GPL-3.0: keep `LICENSE` and the source link and credits on the About screen.
- The setup is saved in this browser with `format` and `version` (`src/setup/setup.ts`). Changing what is saved means raising `SETUP_VERSION` and teaching `upgrade()` to bring older setups forward. Never break a saved setup.
- The game in progress is saved the same way (`src/game/store.ts`: the setup plus the list of actions, with their answers). Changing the action format, or a rule in a way that changes the result of saved actions, means raising `GAME_VERSION` and teaching `upgradeGame()`. Never break a saved game.
- Rules live in `src/game/` (engine, rules, colonies, Turmoil, scoring) and card rules in `src/game/cards/`; cards whose rules are all data run through `src/game/behavior.ts`. The card repository is a rules reference, never a source of engine code. `tests/engine.spec.ts` plays every card: keep it passing.
- `npm run typecheck`, `npm run build` and `npm test` must pass. The tests (`tests/`, Playwright, at 844×390) run on every push by `.github/workflows/check.yml`; a deploy waits for them.
