# Agent instructions

## Shipping

- **Always push completed changes directly to `main`.** No feature branches or pull requests unless the user asks for one.
- **Changes must build cleanly before you push.** Run `npm test && npm run build` and fix every failure first.
- **Every push to `main` deploys to GitHub Pages** through `.github/workflows/deploy.yml`. After pushing, confirm that the run succeeded (`gh run watch --exit-status`) and that the live site loads. If the deploy fails, fixing it is part of the change.
- Never commit `dist/` or `node_modules/`; the workflow builds the site.

## Layout

- `src/game.ts`: puzzle rules and level generator. Pure, no DOM. Covered by `tests/`.
- `src/board.ts`: SVG rendering and tile input.
- `src/main.ts`: game state, header and controls.
- `src/audio.ts`: Web Audio sounds. `src/store.ts`: `localStorage`.
- `src/i18n.ts`: all English and Finnish text.

## Rules to keep

- Levels are generated solved (a spanning tree over the board), then scrambled, so every level is solvable. Keep the test that proves it.
- Keep Vite's `base: './'`; the site is served from a subpath.
- Every user-facing string, including ARIA labels and tooltips, goes in `src/i18n.ts` in both languages.
- No game engine or UI framework. Runtime dependencies are limited to the bundled font.
- Local imports use the `.ts` extension so that Node can run the tests without a build step.
