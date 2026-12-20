# Level-Edit

**LE-001 · The Cartographer** is an offline level editor for AI authors and human designers. An agent describes a level in JSON. The editor draws it, finds a shortest legal route and lets you walk through the result. The same map and movement rules run in the browser and command line.

## Try the two-wing puzzle

Open `index.html` from a checkout in a modern browser, or open the standalone `Level-Edit.html` after building. No game engine, API key, package install or local server is required.

1. Start in **Cinder Exchange**. Follow the dotted route, or turn it off to explore. Enter **Playtest** and step on both relays to unlock the exit. **Run route** walks the shortest solution from the start.
2. Return to the map. Pick a brush or press 1–9. Drag to paint, right-click for floor and use Ctrl/Cmd+Z to undo. Placing the start, exit or a relay moves its existing marker. The outside wall is fixed.
3. In **AI handoff**, describe a change and choose **Copy AI brief**. It prepares the request, format, current map and diagnostics. Paste the text into a model of your choice. The editor makes no network calls.
4. Paste the returned JSON into **Review / paste JSON** or use **Import JSON**. Check the dimensions, changed tile count and diagnostics before applying. Structurally invalid input cannot replace the map. You can apply a well-formed but unsolved draft to repair it.
5. **Export** saves the current tile map. Save a check report separately for the next design pass. Export before closing the tab. The working session is in memory.

**Play controls** — W/S step forward and back, A/D strafe, Q/E or left/right turn by a quarter turn. R restarts, Esc returns to the editor. Touch controls sit below the view. Magma is an impassable barrier. The inset map keeps north at the top.

## Give a level to an agent

[Authoring guide](AGENTS.md) · [Cinder Exchange](examples/cinder.plan.json) · [The Switchback](examples/lock.plan.json)

The `plan/1` format lets an agent specify rectangular rooms, straight corridors and named tile types using coordinates. Compilation produces a `le/1` tile map with no executable code. Export preserves the tiles, not the original room construction history. The shortest route uses N, E, S and W as absolute directions.

Try this in **Review / paste JSON**. The relay sits west of the start and the player must return through the start to unlock the gate.

```json
{"format":"le/1","name":"Double back","rows":["#######","#a.SAE#","#######"]}
```

The solver visits each combination of cell and active relays at most once. Revisiting a room with a newly opened gate is a different state. A successful report proves reachability under these discrete rules. It says nothing about combat balance or how enjoyable a level is.

## Build and check

From the repository root, use Python 3.10+ and Bun. Node.js 22+ can also run the CommonJS scripts. The editor has no runtime dependencies.

```sh
bun tools/check.cjs examples/cinder.plan.json
bun tools/check.cjs --compile examples/lock.plan.json > switchback.level.json
bun tests/engine.cjs
python3 tools/pack.py
```

The packer rebuilds the bundled examples, standalone HTML and a self-contained agent ZIP under 1,000,000 bytes in `build/`. It includes a checksum manifest. Only the editor, guide, examples, licence and validator are needed for an isolated design job.

The tests compare the solver against an independent search on 1,000 seeded maps. The GitHub workflow also uses Python Playwright with Chrome offline and saves the standalone editor and screenshots as a workflow artifact. The check report uses exit code 0 for a solved level, 1 for a rejected or unsolved level and 2 for input or parsing errors.

## Scope

The first release candidate uses one floor, cardinal movement and two optional permanent relays. It supports 5–48 columns and 3–32 rows. There is no built-in language model. The JSON is game-neutral. A game-specific adapter would still need to define scale, collision and entity behaviour.

[Roadmap](ROADMAP.md) · QSOL-IMC · [Apache-2.0](LICENSE)
