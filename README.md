# Circuit Flow

A calm puzzle about routing current. Turn the tiles until every target is connected to the power source.

**Play: https://krugou.github.io/circuit-flow/**

- Square (90°) and hex (60°) boards from 4×4 to 12×12
- Every level is generated solved and then scrambled, so all of them can be solved
- Optional move counter and timer; leave the timer off for chill mode
- English and Finnish, chosen from the browser language and switchable in the game
- Progress is saved in the browser, separately for each board type

| | Turn clockwise | Turn back |
|---|---|---|
| Mouse | Click | Right-click |
| Touch | Tap | Long press |
| Keyboard | Arrows, then Enter | Shift+Enter |

## Development

Needs Node 24 or newer.

```sh
npm install
npm run dev
npm test
npm run build
```

Built with Vite, TypeScript and SVG. Pushes to `main` deploy to GitHub Pages.
