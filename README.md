# Driftlight Survey

A space exploration game in vanilla JavaScript and canvas — no engine, no
build step, no network. You fly the survey ship **SSV Lantern** across a
procedurally generated star chart of 34 systems in four deepening sectors.

**The loop:** thrust burns fuel, drift is free, so every route is a decision.
Survey worlds (ruins, life, ore, fuel ice, wonders, hazards) to bank DATA,
trade DATA for fuel at the three depots, and follow ancient signals deeper —
finds pay more the further out you go, and the deep sectors grow void reefs
that bite. Somewhere in the Ember Deep, the First Garden is still growing.
Run out of fuel far from a depot and the run ends stranded; lose the hull
and the Lantern goes dark.

**Controls:** WASD / arrows or hold the mouse to thrust · E survey ·
F trade at a depot · mouse wheel or M for chart zoom · N mute · R restart.

**Play it:** `node serve.ts` in this repository, then open the address it
prints. `game/index.html` also opens from any static server.

**Demo / screenshot staging:** `?shot=chart|flight|discovery|deep&seed=7`
starts the real game in a rich deterministic state (planets surveyed through
the game's own survey function, the real log on screen) and freezes it for
the camera. `?seed=N` alone picks the galaxy.

**Hand in:** `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` copies
`game/` and `screenshots/` to `out/` and writes `out/dossier.json` with the
vendored `buildDossier`.

Layout: `game/src/` holds one module per job — `galaxy.js` builds the chart,
`ship.js` flies and trades, `scanner.js` scans and surveys, `discoveries.js`
decides what worlds hold and keeps the log, `render.js` draws everything,
`audio.js` synthesises every sound with WebAudio, `input.js` reads the deck,
`staging.js` sets up demo states, and `main.js` runs the loop.
