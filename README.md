# Level-Edit

[**Open Level-Edit**](https://qsolkcb.github.io/Level-Edit/) · [Authoring guide](AGENTS.md) · [Roadmap](ROADMAP.md)

**LE-006 · The Director** is an offline level editor for AI authors and human designers. An agent describes a level in JSON. The editor draws it, finds a shortest legal route and lets you walk through the result. The same map and movement rules run in the browser and command line.

## Direct an encounter

Open **Director · Encounters** on Cinder Exchange. The first preview uses the Standard suggestion. Select **Peak 73** to see why the sixth move is risky. At (16, 12) the heavy can see the player in an amber ambush zone. Scrub back to step two and choose **Cover**. Two enemies are near enough to watch the player, but terrain screens both of them.

1. **Suggest layout** tries to spread enemies along the shortest solution. Light, Standard and Intense aim for up to two, five and nine enemies. The local rules prefer positions off the route near a turn and avoid exposing the starting tile. A small map may have no valid positions. The selected preset only affects the next suggestion.
2. Choose **+ Enemy**, pick a role and tap ordinary floor. Choose **Patrol** and tap along the same row or column as the final waypoint. Every intervening tile joins the track. Add bends with further taps. A one-tile track holds position. Longer tracks reverse at each end. Select an enemy in the list to extend or remove it.
3. Use **+ Zone** and tap two opposite corners of a clear rectangle. Pick an enemy in the list and choose its activation zone. Faded circles show waiting units. In the walkthrough they appear when you first enter that zone and stay active. Try the second ambush at step 14 on Cinder Exchange. Removing a zone returns its linked units to immediate activation. **Undo** restores both the zone and links.
4. Use **Replay**, click the pressure chart or scrub a single step. The mint line follows the chosen route. Numbered circles follow patrol tracks. White rays connect enemies watching the player. Amber marks above the chart show time spent in zones. Select **Latest walk** after recording a full or partial walk on the same map.
5. Use **Apply & walk** to see the drones, minimap and pressure readout in first person. Each successful move advances the patrol clock. Turning and blocked moves leave it unchanged. Restart resets ambushes. Drones are visual previews, with no attacks, damage or collision. **Apply** keeps the layout for the next playtest. Closing an unapplied preview discards its edits.
6. **Save layout** downloads a separate .director.json file. **Open JSON** checks it against your current map before previewing. Save the map separately. The tab keeps one applied layout. Changing the map suspends it, and undoing the change restores it until you apply another layout. **Analysis** exports route observations, the layout and the grid for the selected step. The existing map, recorded walk and PhaseOne exports do not embed encounters.

### Read the heatmaps

**Difficulty** estimates pressure from 0 to 100. Each visible enemy contributes between half and full power based on distance. A zone adds 25 while occupied. Overlapping threats raise the score. The chart includes spawn. Mean is the rounded average across all positions and Exposed is the percentage seen by at least one active enemy. Entries count each crossing into a zone, even if its units already woke up.

**Cover** marks watched tiles red and fully screened tiles mint. Neutral blue shades indicate the number of solid sides, with lighter shades for more sides. Inspect a tile to see how many in-range enemies have sight, how many are screened and how many adjacent sides are blocked. The grid uses the player's current gates and active enemies. It doesn't trigger an ambush just by inspecting a tile.

### Work with an AI

Choose **AI handoff**, edit the pacing goal and select **Copy brief**. Send that text to an assistant such as Antigravity. Paste its JSON response and choose **Preview JSON**. Review the heatmaps before applying. Invalid replies leave the draft intact. This manual exchange needs no model connection or credentials in Level-Edit. Suggestions run locally using deterministic placement rules.

## Review a walk

Select **Review runs** under Validation. When there is no recording for this map, the panel shows a labelled **Foundry Bypass** example. It leaves the map you are editing untouched. A designer planned a 20-step walk through the valve house. The example player doubles back at (2, 6) and then crosses the central corridor. The detour adds two steps, the shortcut saves six, and the player reaches E in 16. The solver can finish in 14. The missed checkpoint at (9, 2) explains why this matters.

1. Choose **Playtest** and walk with the keyboard or touch controls. **Review run** pauses automatic movement and opens a comparison. Esc closes the review so you can continue walking. Use **Back to edit → Review runs** to inspect the latest walk for the loaded map.
2. Follow the dashed mint plan and solid amber trail. Pink rings mark a turn back, and crosses mark skipped checkpoints on completed runs. Select an event or scrub to a step for its coordinates and room. Difference is walked minus planned. Partial runs leave it blank.
3. Finish a walk and choose **Use walk as plan**. Restart and try a different route. The pinned plan replaces the shortest route as the comparison for new walks on that map. **Use shortest** clears it. A selected survey witness still controls automatic playback.
4. **Save run** writes a portable recording. **Save analysis** writes observations for a designer or AI. Reopen the matching plan or exported tile map and select **Review runs → Open run** to inspect the recording. A changed tile, map name, room or survey invalidates it.

A shortcut is a shorter section between matching positions with identical relay inventories. Two routes of equal length can differ without either being a shortcut. Backtracks mark an immediate reversal, including necessary returns after a relay pickup. They do not automatically count as wasted steps.

Only accepted moves are recorded. The editor keeps the latest walk and one pinned plan in memory. Save a run before making a new one or closing the tab. There is no recording upload, persistent tracking, clock or player identifier. The recorder covers the editor's grid walkthrough. PhaseOne has its own separate simulation.

## Walk your design in PhaseOne

1. Open Cinder Exchange or your own map. Resolve any failed validation or survey first.
2. Select **PhaseOne** below Validation. Review the spawn, distance and order of relay pickups, gate crossings and exit.
3. **Open in PhaseOne** sends the map to [Relay Lab](https://qsolkcb.github.io/PhaseOne/relay.html) in a URL fragment. The fragment stays out of the HTTP request but can appear in browser history or shared links. For offline use choose **Download .phaseone.json** and **Open level** in PhaseOne-Relay-Lab.html.
4. Check the game’s verification result. Walk the level or select **Run route**. Try the annex in Architect and translate again to see a shorter walk.

Run `bun tools/check.cjs --phaseone examples/cinder.plan.json > cinder.phaseone.json` to produce the same file. A nonzero exit produces diagnostics. Keep the source plan for future edits. The game receives the checked route, tiles and room labels. Survey constraints and construction history stay in the editor.

## Compare a change before you accept it

Open **Cinder Exchange → Architect → Try annex**. The example patch adds a 3×3 room called Pump annex and places one magma tile inside it. The shortest route drops from 76 to 72 steps. Both versions pass the survey.

1. Compare the two maps. Amber outlines mark changed tiles and blue dashes outline rooms. Expand the change count to see exact coordinates and before/after values.
2. Choose **Save patch** for a portable edit, then **Apply patch**. Playtest the new route. The current room name appears in the walkthrough and when hovering over the editor grid.
3. Import the saved patch again. The editor rejects it because it targets the original plan. **Undo** once to restore that plan, including all its rooms and rules. Redo restores both edits together.

For your own design, select **Architect → Rooms**. Choose an existing room or **+ New room**. Adjust its name or rectangle. On a plan the rectangle carves floor, then links and marks are applied at their original coordinates. On an imported tile map the rectangle labels existing cells. In overlaps the first named room supplies the hover and playtest label. Switch to **Patch JSON** to edit multiple operations. Returning to **Rooms** starts a fresh single-room edit. Closing the dialog discards any unapplied edits.

Use **Save plan** below Validation for an editable construction file. Normal painting updates only affected marks, with up to 256 marks per plan. **Export** produces the compiled tile map with room annotations and survey rules. It omits the corridor and mark instructions. Tile maps and source plans have different patch revisions.

## Find a forbidden shortcut

Choose **Maps → Foundry Bypass**. The map is playable but fails its design brief. It takes 14 steps to finish instead of the requested 20, and a shortcut skips the amber checkpoint.

1. Choose **Trace route** under the failed checkpoint. Step 7 of the highlighted route lands at **(9, 5)**. Scrub the slider or use its arrow keys to inspect the exact grid coordinates.
2. Select **Wall** and paint that tile. The solution now takes 20 steps, crosses the checkpoint and leaves the blue room optional. Undo to reopen the shortcut.
3. Select **Playtest → Run route** to replay the highlighted path. **Return to shortest route** clears the inspection.

### Write a design brief

| Survey control | What passes |
| --- | --- |
| **Minimum steps** | The shortest legal solution reaches the requested length. Clear it or use zero to disable. |
| **+ Room** | Drag across an optional region. The player can enter at least one cell in it and can also finish without entering any of it. Each region is tested separately. |
| **+ Checkpoint** | Click a required tile. No winning route may skip it, even a longer detour. The order of checkpoints is unrestricted. |

Survey marks describe existing tiles and never change collision. Blue outlines mark optional regions. Amber squares mark checkpoints. Choose × to remove a rule or press Esc to cancel placement. Editing a rule participates in undo and redo.

A failed rule keeps **Playtest** available whenever there is a legal route. The report identifies the rule and contains the failing route with coordinates. For an unreachable room the trace ends at the nearest reachable tile. When a room is unavoidable, the editor shows a crossing and independently checks that no route around the room exists.

## Try the two-wing puzzle

Open `index.html` from a checkout in a modern browser, or open the standalone `Level-Edit.html` after building. No game engine, API key, package install or local server is required.

1. Start in **Cinder Exchange**. Follow the dotted route, or turn it off to explore. Enter **Playtest** and step on both relays to unlock the exit. **Run route** follows the shortest solution by default.
2. Return to the map. Pick a brush or press 1–9. Drag to paint, right-click for floor and use Ctrl/Cmd+Z to undo. Placing the start, exit or a relay moves its existing marker. The outside wall is fixed.
3. In **AI handoff**, describe a change and choose **Copy AI brief**. It prepares the request, current source, revision, patch format and diagnostics. Paste the text into a model of your choice. The handoff sends no data automatically.
4. Paste the returned JSON into **Review / paste JSON** or use **Import JSON**. Check the dimensions, changed tile count and diagnostics before applying. Structurally invalid input cannot replace the map. Patches must pass validation. You can still import a well-formed full map as a draft for repairs.
5. **Export** saves the current tile map. Save a check report separately for the next design pass. Export before closing the tab. The working session is in memory.

**Play controls** — W/S step forward and back, A/D strafe, Q/E or left/right turn by a quarter turn. R restarts, Esc returns to the editor. Touch controls sit below the view. Magma is an impassable barrier. The inset map keeps north at the top.

## Give a level to an agent

[Authoring guide](AGENTS.md) · [Cinder Exchange](examples/cinder.plan.json) · [The Switchback](examples/lock.plan.json)

The `plan/1` format lets an agent specify rectangular rooms, straight corridors and named tile types using coordinates. Compilation produces a `le/1` tile map with no executable code. Export preserves the tiles and survey rules. Save the plan for future construction edits. The shortest route uses N, E, S and W as absolute directions.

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
bun tests/survey.cjs
bun tests/architect.cjs
bun tests/translator.cjs
bun tests/playtester.cjs
bun tests/director.cjs
bun tools/check.cjs --direct examples/cinder.plan.json standard > layout.json
bun tools/check.cjs --encounters examples/cinder.plan.json layout.json
bun tools/check.cjs --review examples/bypass.plan.json examples/bypass.run.json
bun tools/check.cjs --revision examples/cinder.plan.json
bun tools/check.cjs --apply examples/cinder.plan.json examples/annex.patch.json > revised.plan.json
python3 tools/pack.py
```

The packer rebuilds the bundled examples, standalone HTML and a self-contained agent ZIP under 1,000,000 bytes in `build/`. It includes a checksum manifest. Only the editor, guide, examples, licence and validator are needed for an isolated design job.

For a paired offline kit, run `python3 tools/pack.py --relay ../PhaseOne/build/PhaseOne-Relay-Lab.html` with your trusted PhaseOne build. Extract **all** of build/Level-Edit-PhaseOne.zip into one directory and open Level-Edit.html. The PhaseOne button in this edition opens the adjacent player file. Both programs work offline. To test both checkouts after building PhaseOne, run `node tests/phaseone.mjs ../PhaseOne` from the editor root.

Tests compare the solver and survey rules with independent searches on 2,000 seeded maps and compare 1,000 generated edits against direct grid updates. The Playtester adds 1,000 comparisons of paired walks plus replay and invalid-input cases. The Director checks 1,000 seeded layouts and compares sight lines against an independent segment intersection calculation. The GitHub workflow exercises both a local `/Level-Edit/` site and the standalone file in Chrome. It saves screenshots, the editor and the AI kit as a workflow artifact. The check report uses exit code 0 for a solved level passing all rules, 1 for a rejected, unsolved or failing level and 2 for input or parsing errors.

## GitHub Pages

GitHub Pages serves the root of `main`. The root `index.html` loads its scripts and stylesheet using relative URLs. The `.nojekyll` marker keeps these files static. There is no second publisher in the test workflow. Keep `src/samples.js` committed after rebuilding the examples.

## Scope

The editor uses one floor, cardinal movement and two optional permanent relays. It supports 5–48 columns and 3–32 rows. Revision checks use Web Crypto, available on HTTPS, localhost and modern browsers opening the file directly. There is no built-in language model. Plans and tile maps remain game-neutral. The optional PhaseOne adapter targets the Relay Lab simulation. It does not author the existing missions.

[Roadmap](ROADMAP.md) · QSOL-IMC · [Apache-2.0](LICENSE)
