# Tower Bastion TD

Tower Bastion is a browser-based tower-defense game built with React, TypeScript, Vite, and HTML Canvas.

The current game includes 15 towers, three upgrade paths per tower, Tier 6 mastery upgrades, specialist units, multiple enemy archetypes, map selection, difficulty settings, challenges, achievements, cosmetics, and persistent local player progress.

## Run locally

### Requirements

- Node.js **22.12 or newer**. Node.js 24 is recommended.
- npm (included with Node.js), or Bun.

No API key, backend server, database, or environment file is required.

### npm

From the repository root:

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. The default address is:

```text
http://127.0.0.1:5173
```

### Bun

The repository includes a Bun lockfile. For a locked install:

```bash
bun install --frozen-lockfile
bun run dev
```

## Build and checks

```bash
npm run lint
npm test
npm run build
npm run preview
npm run smoke
npm run balance -- --seeds 5 --rounds 10
npm run check
```

- `lint` runs the TypeScript compiler without emitting files.
- `test` runs the headless simulation tests with Node's built-in test runner.
- `build` creates the production site in `dist/`.
- `preview` serves the production build locally.
- `smoke` starts the production preview server and verifies that the HTML, JavaScript bundle, and stylesheet are served.
- `balance` runs the production simulation headlessly across deterministic seeds and reports wave clears, leaks, damage, lives, and timeouts. It is a baseline runner, not an automated verdict that the game is balanced.
- `check` runs type-checking, tests, production build, and the smoke test in sequence.

The equivalent Bun commands are `bun run lint`, `bun run test`, `bun run build`, `bun run preview`, `bun run smoke`, and `bun run balance -- --seeds 5 --rounds 10`.

## Basic controls

1. Choose **Deploy Bastion** from the main menu.
2. Select a map and difficulty.
3. Drag a tower from the tower tray onto a valid location on the battlefield.
4. Select a placed tower to inspect it, change its targeting priority, buy upgrades, or sell it.
5. Press **Space** to start the next wave. During an active wave, Space toggles pause.
6. Press **Escape** to cancel the current placement or selection.
7. Press **Backspace** or **Delete** to sell the selected tower.
8. Press **1–9** to select a tower from the tray. Use **,** and **.** to cycle through placed towers.

The game saves player progression in the browser's local storage. Saves are local to that browser profile and are not synchronized between devices.

## Project structure

```text
src/
  components/       React menus, HUD, panels, and battlefield component
  data/             Tower, enemy, map, wave, and progression definitions
  game/simulation/  Headless deterministic gameplay simulation
  services/         Canvas rendering, audio, and local persistence
  types/            Shared game and data types
tests/
  simulation/       Deterministic simulation regression tests
docs/
  architecture/     Architecture decisions
  roadmap/          Milestones and acceptance criteria
```

## Current development status

The original browser game remains available while the deterministic simulation is being expanded and integrated. The simulation currently covers fixed-tick wave progression, enemy movement, tower placement, targeting, projectile combat, damage, upgrades, selling, kill rewards, leaks, and round income.

The browser UI still uses the original gameplay loop at this stage. The new simulation is tested headlessly and is not yet the source of truth for the visible battlefield.

A Tauri desktop package and hosted browser deployment have not yet been configured.
