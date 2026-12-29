# Level-Edit v2.0.0 — THE BLUEPRINT 👽

[![Release v2.0.0](https://img.shields.io/badge/release-v2.0.0-ffad61?style=flat-square)](https://github.com/QSOLKCB/Level-Edit/releases/tag/v2.0.0)
[![Level checks on main](https://github.com/QSOLKCB/Level-Edit/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/QSOLKCB/Level-Edit/actions/workflows/check.yml?query=branch%3Amain)
[![Offline HTML · 899 KiB](https://img.shields.io/badge/offline_HTML-899_KiB-66e2c5?style=flat-square)](https://github.com/QSOLKCB/Level-Edit/releases/download/v2.0.0/Level-Edit.html)
[![JSON API 1.0.0](https://img.shields.io/badge/API-1.0.0-7dd3fc?style=flat-square)](API.md)
[![Apache 2.0 licence](https://img.shields.io/badge/licence-Apache_2.0-d1d5db?style=flat-square)](LICENSE)

**[Open Level-Edit](https://qsolkcb.github.io/Level-Edit/)** · **[Download offline HTML](https://github.com/QSOLKCB/Level-Edit/releases/download/v2.0.0/Level-Edit.html)** · [All downloads](#release-downloads) · [Authoring guide](AGENTS.md) · [Agent Workbench](WORKBENCH.md) · [Roadmap](ROADMAP.md)

Draw a level or describe it in JSON. Level-Edit finds the shortest legal route, shows where a shortcut breaks your rules and lets you play the result. The editor and command line use the same movement rules. The standalone editor runs from disk without a server, account or model API key.

| Drafting Table · Plan the route | PhaseOne · Walk the same map |
| :---: | :---: |
| [![Cinder Exchange in the editor with the 76-step route drawn through both relays](docs/v2.0.0/drafting-table.png)](docs/v2.0.0/drafting-table.png) | [![First-person view approaching relay B in the offline player with the verified Cinder Exchange route](docs/v2.0.0/relay-lab.png)](docs/v2.0.0/relay-lab.png) |

**Try Cinder Exchange.** Choose **Playtest → Run route** to follow all 76 steps. Choose **Back to edit**, then **Architect → Try annex**. The annex patch shortens the route to 72 steps. Both versions pass the survey.

## Release downloads

[**v2.0.0 release notes**](https://github.com/QSOLKCB/Level-Edit/releases/tag/v2.0.0) · [Tagged source](https://github.com/QSOLKCB/Level-Edit/tree/v2.0.0) · [Build locally](#build-and-check)

| Download | What to open |
| --- | --- |
| [Standalone HTML](https://github.com/QSOLKCB/Level-Edit/releases/download/v2.0.0/Level-Edit.html)<br>920,599 bytes | Open the file in a browser to edit, play and [save a portable project](#le-r004--portable-projects). |
| [AI Kit](https://github.com/QSOLKCB/Level-Edit/releases/download/v2.0.0/Level-Edit-AI-Kit.zip)<br>928,068 bytes | Extract the editor, CLI, JavaScript and Python SDKs, local agent tools and examples. Try the [first five commands](API.md#first-five-commands) with Bun 1.4.5. |
| [Exporter](https://github.com/QSOLKCB/Level-Edit/releases/download/v2.0.0/Level-Edit-Exporter.zip)<br>943,929 bytes | Includes the AI Kit. Open the Godot project or try the [Three.js and GLB examples](EXPORT.md) in the examples folder. |
| [PhaseOne pair](https://github.com/QSOLKCB/Level-Edit/releases/download/v2.0.0/Level-Edit-PhaseOne.zip)<br>803,621 bytes | For [offline 3D play](#play-the-offline-pair), extract the ZIP and keep both HTML files together. |
| [Qualification report](https://github.com/QSOLKCB/Level-Edit/releases/download/v2.0.0/Level-Edit-Qualification.md)<br>15,953 bytes | Read the release checks, reproduction steps and remaining field tests. |
| [Checksums](https://github.com/QSOLKCB/Level-Edit/releases/download/v2.0.0/SHA256SUMS)<br>444 bytes | Verify the five files above. |

To verify the full set on Linux, save all six files together with their original names and run `sha256sum --check SHA256SUMS` before extracting any ZIP. Each ZIP also contains its own manifest for the extracted files.

[Repair a shortcut](#find-a-forbidden-shortcut) · [Compare two fights](#follow-the-deciding-turn) · [Build a campaign](#build-a-campaign) · [Export to Godot](#le-020--field-command) · [Play Rainline](#le-021--rainline) · [Use the SDKs](SDK.md)

## LE-R012 · The Final Qualification

All 12 Blueprint refinements shipped in v2.0.0. The [automated checks](QUALIFICATION.md) passed on the recorded configurations. Chrome, Firefox and WebKit produced the same portable project across 12 repair runs with emulated touch. [Field checks remain open](ROADMAP.md#remaining-field-checks) for physical touchscreens, lower-power graphics, audio, motion comfort and an [independent designer trial](FIELD-TRIAL.md).

## LE-R011 · The Agent Workbench

In a patch preview or a completed Autonomous Architect review, choose **Workbench → Save bundle**. On another machine open **AI handoff → Agent Workbench → Open JSON** to rerun the review and compare every recorded step. Your project stays untouched.

[Replay a repair or a design](WORKBENCH.md) offline in the editor, CLI, API, SDKs or Bridge. Try `./level-edit workbench examples/bypass.review.json` for the 14-to-20-step Foundry repair, or `./level-edit workbench examples/ember.review.json` for Ember Line's six trials and independent validation.

## LE-R010 · The Field Kit

In **World Builder**, set **Export terrain** to **Watershed** to match the screenshot. Choose **Two-site combat demo**, extract the ZIP and open `project.godot` in Godot 4. Press F5 and click to enter. A cyan check confirms a relay, an amber square flags an empty magazine, and a coral triangle warns of a drone attack. Press **M** for optional sound effects or **V** for low motion. These settings stay out of your checkpoints.

![Rainline on Ridge in Watershed mode with separate warnings for an incoming attack, an empty magazine and an active relay](docs/v2.0.0/field-watershed.png)

[Field controls](RAINLINE.md#field-kit) · [Foundry comparison, package costs and device checks](FIELD-KIT.md)

## LE-R009 · Rainline Terrain

In **World Builder → Preview terrain**, keep seed **21021** and switch between Ridge and Headwater. Compare the flat Classic site with Watershed's slopes, stream bed, reeds and cover. The white dots mark the camera survey. **Save terrain JSON** records every site of the selected world.

Set **Export terrain** to **Watershed** and choose **Two-site combat demo**. Extract the ZIP, import `project.godot` in Godot 4 and press F5. Classic remains the default for existing checkpoints. [See the continuous walks and matched camera measurements](RAINLINE.md#terrain-evidence).

## LE-R008 · The Interchange

Open **3D export · PhaseOne** and select a target name to inspect its scale, axes, spawn, collision, gates and omissions. Choose **Summary JSON** for a checked report or the file extension beside the target for the export. Jump to any relay or gate below the preview. All files still start at spawn.

On **Cinder Exchange**, jump to step 24 to see B open while A stays shut. **The Switchback** activates relay a first at step 17. [Compare both routes across engines](EXPORT.md#the-interchange) or run `./level-edit export examples/cinder.plan.json --format glb --summary --raw`.

For **Black Current**, use **World Builder → Godot 4 · Campaign ZIP** to carry all six visits, 131 turns and 40 HP into Field Command. **3D export · This map** exports only the current level. A GLB is a static model.

## LE-R007 · The Second Opinion

Open **World Builder → Autonomous Architect → Generate & test**. The original six agents guide repairs and ranking. Once the shortlist is fixed, 24 different agents test the selected campaign. Inspect **Agent outcomes** for individual runs and **Evolution** for a comparison with fresh starts on each stage.

On Ember Line the winner remains trial 2. Agent 102's winning journey takes 155 turns and finishes with 5 HP. The second group clears 7 of 24 campaigns. Bay 1 stops nine agents. Of the 15 reaching Bay 2, seven clear it with carried gear and 11 clear it in isolation.

Change **First validation seed** to 20001 and rerun. The second group now clears six campaigns. The trial order, selected world and winning journey stay identical. **Evidence** saves both groups and the full trial log. [Read the results and reproduce the comparison](DESIGN.md#the-second-opinion).

## LE-R006 · The Deciding Turn

Open **Proving Ground · Balance** on Cinder Exchange. Keep **Shortest** and seed **208**. Both agents reload Swift on turn 69. Only the original takes damage. Choose **First response change** to see the sentry charge one turn earlier, then **First player change** to see the hit.

![Turn 69 of Cinder Exchange with seed 208. Both agents reload. The sentry hits the original player for 22 HP while the heavy is out of range, leaving 21 and 43 HP respectively.](docs/v2.0.0/deciding-turn.png)

Select a visited tile or the HP chart to move both recordings together. **Branch original** or **Branch trial** opens a playable copy at the selected live turn. Use **Save run** before closing the branch to keep it. [Follow the comparison turn by turn](#follow-the-deciding-turn).

## LE-R005 · The Campaign Graph

Open **World Builder → Graph** to follow a campaign without moving the player. Choose a visit to see the passes earned by then and which departures are open. Select a level to see its map and trail. **Connections** returns to the graph.

In [The Tidal Array](WORLD.md#inspect-a-visit), choose **Shortest journey** and compare visits 1, 3 and 5. Switchyard takes 20 moves on the first visit and 16 on each return. Signal tower opens only after you have both Coolant and Power.

Try removing `pump → hub` in **Edit world**. **Graph** shows where the route ends and which passes you hold. Choose **Inspect departure** to see the previous choice, then **Undo link edit** to restore the return. **Play** resumes the active journey.

## LE-R004 · Portable Projects

Take a level and its playtest evidence to another computer in one **.le-project.json** file. Both saving and reopening work directly from the standalone HTML, including when browser storage is disabled.

1. Open **Projects**. The editable plan or tile map always travels with its named rooms and survey. Unsolved drafts are welcome.
2. Choose the optional items, then **Save project**. A changed map can leave a layout or recording on an older revision. The panel labels and excludes those items. Undo the change or load matching evidence to include them.
3. In another tab or profile, choose **Projects → Open file**. Compare both columns and expand **SHA-256 revisions** to check the source and compiled map. Every attachment is checked before **Replace workspace** becomes available.
4. Choose **Cancel** to keep working or **Replace workspace** to accept the entire file. Replacement clears map undo, redo and the pinned route. It also clears any absent layout, walk or fight. A project without a world leaves World Builder alone.

| Optional item | How to include it | After opening |
| --- | --- | --- |
| Director | Apply a layout in Director | Open Director or Playtest with the applied layout |
| Walk | Take steps in Playtest or open a recording in Review runs | **Review runs → Latest walk** |
| Fight | Close Combat Lab after playing or opening a recording | **Combat Lab → Last fight** restores the recorded layout, settings and turns |
| World and journey | Open the active campaign in World Builder. Apply draft changes first. Uncheck Journey for a fresh start. | Open **World Builder** to resume. Replacing a world discards its unapplied draft. |

The project holds one walk and one fight. To choose different recordings, open their individual JSON files in the respective tools before saving. **Import JSON**, **Export**, **Save plan**, and the individual recording and campaign controls remain available. Save a copy before closing the tab.

### Project file contract

[`le-project/1`](src/project.js) is UTF-8 JSON under 1,000,000 bytes. The top-level fields are `format`, `sourceRevision`, `mapRevision`, `manifest` and `members`. Each manifest entry has a unique `path`, a UTF-8 byte count `bytes` and lowercase `sha256` of the exact JSON string at the same index in `members`, measured after decoding the outer JSON. Each member may use up to 100,000 bytes.

The writer uses Architect's canonical JSON in this order, omitting unselected items. Only `source.json` is required. The other allowed paths are `director.json`, `walk.json`, `combat.json`, `world.json` and `journey.json`. A journey requires its world. These are fixed labels inside the file. Opening a project reads no external paths.

The reader recomputes both revisions, validates the layout, replays each recording against the compiled map and verifies the journey against the independent world revision. The checksums detect corruption. They do not authenticate the author.

## LE-R003 · The Drafting Table

Open **Cinder Exchange** and move over the tile at **X 14, Y 9**. The strip below the map shows the active brush, coordinates, room name (**Exchange**) and zoom. Validation stays visible while you scroll through the desktop tools. Each completed stroke updates the route and costs one undo.

| Task | Controls |
| --- | --- |
| Paint | Select a brush or press **1–9**. Drag with one finger or the left mouse button. Right-click paints floor. **Esc** cancels an unfinished stroke or survey selection. |
| Move the view | Use **+** and **−**, the wheel or a two-finger pinch. Zoom ranges from **100%** (the whole map) to **800%**. Drag with **Pan**, the middle button or two fingers. **Fit** restores the whole map and exits Pan. |
| Place by keyboard | Tab to the map or choose a brush. Use the arrow keys to move, then **Enter** or **Space** to place. In Pan mode the arrows move the view. Press **Esc** to return to painting. |
| Reverse an edit | **Ctrl/Cmd+Z** undoes a stroke. Add **Shift** to redo. Moving the view leaves history intact. |

For a quick check, open **Architect** on the original Cinder plan, preview the [annex patch](examples/annex.patch.json) and apply it. The shortest route drops from **76** to **72** steps. Undo restores the original plan and route.

## LE-R002 · The Repair Bench

Try a wall on a failing route before changing your map. Open **Maps → Foundry Bypass**, trace the skipped checkpoint in **The Surveyor** and select **Preview wall at (9, 5)**. Compare both routes and every rule, then save the patch or apply it as one edit. [Walk through the repair](#find-a-forbidden-shortcut)

![The Repair Bench compares the 14-step shortcut with a 20-step route that visits the required checkpoint after one wall is added](docs/v2.0.0/repair-bench.png)

## LE-022 · Field Armoury

Press **Tab** in [Rainline](RAINLINE.md) to inspect and equip nine [Weapon Model Foundry](https://github.com/QSOLKCB/WEAPON-MODEL-FOUNDRY) models. Drag to rotate, select parts and pick a finish. Use **1–9** or the wheel to switch, **C** to cycle paint and **K** to save your kit with the campaign. All 600 combinations ship inside each Godot FPS export.

## LE-021 · Rainline

In **World Builder** choose **Two-site combat demo** or load **Black Current** and select **This world · FPS ZIP**. Extract the ZIP, import `project.godot` in Godot 4 and press F5. Click to enter. Activate the cyan relay, clear the drones and use the lime arch.

The terrain seed controls the open-air layout. Linked sites keep health, ammunition, drone damage and earned passes. Each FPS run starts fresh with its own checkpoints. [Controls, seed rules and export guide](RAINLINE.md)

## LE-020 · Field Command

In **World Builder**, open **Black Current** and select **Godot 4 · Campaign ZIP**. Extract the project, import `project.godot` in Godot 4 and press F5. The game opens at your current turn. Press N then Enter for a fresh start. [Campaign guide and controls](CAMPAIGN.md)

```sh
./level-edit world examples/current.world.json --format godot --asset > black-current.zip
```

This project includes every map, pass, ambush and patrol. Gear travels with you. Cleared relays, damaged enemies and patrol clocks stay on their map. Use K to save a journey and L to replay it.

## LE-019 · The Exporter

Open **3D export · PhaseOne** to preview the relay sequence, download a playable **Godot 4** scene, export a Three.js module or import a GLB into Blender. You can also export the current map from World Builder. [Controls, geometry and CLI reference](EXPORT.md)

```sh
./level-edit export examples/cinder.plan.json --format godot --asset > cinder.tscn
```

Drop the scene into a Godot project and press F6. Move with WASD, turn with Q/E and reset with R. For a ready-to-import example project run `python3 tools/pack.py --samples`, extract build/Level-Edit-Exporter.zip and import Godot/project.godot.

## LE-018 · The Autonomous Architect

Open **World Builder → Autonomous Architect → Generate & test**. Give the local agent a trial budget, inspect its repairs, then play a verified campaign or export the expedition to PhaseOne Relay Lab. [Design guide](DESIGN.md) · [Ember Line brief](examples/ember.brief.json) · [Winning expedition](examples/ember.expedition.json)

```sh
./level-edit design examples/ember.brief.json --compact
```

## Fight a campaign

Open **World Builder → Black Current** for a four-map combat run. Fire twice at the approaching runner, reload and follow the route to the first relay. Take either branch. The dock stays cleared when you return. Health, the selected weapon, both magazines and reserves travel with you.

Choose **Edit world → Combat campaign** to arm another world with suggested or imported Director encounters. Use **Save journey** and **World JSON** to continue in PhaseOne Relay Lab. See the [campaign controls and save format](WORLD.md).

## Build a campaign

Open **World Builder · Campaigns** to play **The Tidal Array**. Restore both branches, revisit the switchyard with its gate already open and unlock the signal tower. A verified route takes 125 moves. **Edit world** turns your own maps into a linked campaign. Save the world and journey as portable JSON or resume on this device.

```sh
./level-edit world examples/tide.world.json --journey examples/tide.journey.json --raw
```

[Campaign editor, persistence and verification](WORLD.md)

## Connect a local agent

[The Bridge](BRIDGE.md) exposes all 25 API operations to MCP clients over standard input and output. Launch `bun cli/level-edit.cjs mcp` from your client. For a quick test, run `python3 examples/bridge.py` from the kit root. It starts a private subprocess and inspects Cinder.

For a local HTTP client, explicitly run `./level-edit http` on the same machine. In the editor, choose **AI handoff → API & SDKs · Try a request**, save **Request ↓**, then select **MCP · stdio** or **HTTP · local** under **Replay in**. Compare the returned receipt with **Run locally**. Opening the editor starts no service.

## Evolve an encounter

Open **Evolution · Compare layouts** to test your draft against alternatives on the same routes. Set a clear-rate goal and a target for stationary turns. Inspect the layouts that offer different trade-offs, then stage a choice in Director with undo. The survey and map stay unchanged.

```sh
./level-edit evolve examples/cinder.plan.json --target 65 --pace 25 --generations 3 --seed 42 --raw > evolution.json
```

[Compare Cinder layouts and read the scores](EVOLUTION.md)

## Run a batch

Open **AI handoff → Factory · Run a batch** to generate plans, compare agent outcomes and inspect the winning routes. Use **Benchmark** to compare serial and parallel results. The [Factory guide](FACTORY.md) covers browser previews, checkpoints, worker limits and both SDKs.

```sh
./level-edit factory run examples/factory.json --workers 4 --checkpoint run-42 --limit 5 > partial.json
./level-edit factory run examples/factory.json --workers 2 --resume run-42 > complete.json
```

## Build with the SDKs

[JavaScript and Python guide](SDK.md) · [JavaScript example](sdk/javascript/example.mjs) · [Python example](sdk/python/example.py)

Load a plan, preview a revision-bound patch, apply it to a new copy and simulate an encounter. Both clients use API 1.0.0 and expose all 25 operations. The Python client uses the standard library and a local Bun or Node runtime. The browser SDK runs directly in the editor. Run the matching examples from the checkout or extracted AI kit.

```sh
bun sdk/javascript/example.mjs
python3 sdk/python/example.py
```

## Use Level-Edit from an AI agent

Open **AI handoff → API & SDKs · Try a request**. Run an example against a copy of your map, download the request and replay it with Bun. No model connection or server is involved. [API 1.0.0 and CLI 2.8.0 reference](API.md) · [Request schema](schemas/request.json) · [Example batch](examples/requests.jsonl)

```sh
bun cli/level-edit.cjs capabilities --compact
bun cli/level-edit.cjs inspect examples/cinder.plan.json
bun cli/level-edit.cjs batch examples/requests.jsonl
bun cli/level-edit.cjs request request.json  # downloaded from the editor
```

Successful requests include a reproducible SHA-256 receipt. Compare it across the editor, CLI and JavaScript API. The original checker and its output formats remain available.

## Test an encounter change

Open **Proving Ground · Balance** on Cinder Exchange. From Director, use **Proving Ground** to test your current draft, including unsaved patrols. The default target is 65% clears. The search tries one change per trial while keeping the map, drone count, triggers, power and armour fixed.

On the standard Cinder layout the search picks a change from sentry to heavy for drone 5. These are the results for the same 24 validation agents on each route.

| Route | Original clears | Trial clears | Gained | Lost |
| --- | ---: | ---: | ---: | ---: |
| Shortest | 6 | 12 | 6 | 0 |
| Reverse relays | 8 | 12 | 4 | 0 |
| Low exposure | 20 | 22 | 3 | 1 |
| Outer route | 20 | 22 | 3 | 1 |

The worst gap to the target falls from 40.0 to 26.7 percentage points. The mean gap drops from 27.1 to 20.8 points. Both easier routes move **further** above target. Inspect the trade-off before accepting the change. Pathfinder uses a different set of seeds, so its results can differ.

1. Choose a target. **Find one edit** tests legal one-tile patrol shifts, reversals and role changes. **Compare layout…** tests a separate Director JSON file against the same draft, including layouts from an AI author. Changing the target keeps the imported comparison until you choose **Find one edit**.
2. Select a route and an agent. Choose a moment in **The deciding turn**, scrub both fights or press **Play**. The comparison opens on the first change to the player when one exists. Each HP trace stops at the end of its recording. The shorter fight holds its final map while the other continues.
3. **Original run** and **Trial run** download the complete Combat Lab recordings. **Report** exports the layouts, routes, outcomes and scores. To try an alternative command, branch from a live turn immediately before it. Closing Combat Lab returns to the paused comparison. The two recordings, Director draft and **Last fight** stay intact.
4. **Stage in Director** is available when validation confirms a closer fit. It creates one undoable draft change. Use **Undo** to revert, **Save layout** to keep the JSON, or **Apply & fight** to play. Closing the comparison leaves the draft alone.

The search uses seeds 1–12, then checks the selected layout on 201–224. Both layouts face the union of their distinct Pathfinder walks, including a new low-exposure route if the edit creates one. These fixed samples describe the game agents. They cannot predict a human clear rate. Repeated comparisons reuse the same validation agents.

### Follow the deciding turn

On Cinder's shortest route at seed 208 the layout change matters before either agent can make a different decision.

| Turn | What to look for |
| --- | --- |
| 0 | **First game state difference** shows drone 5 at (5, 2) with 70 HP as a sentry and 115 HP as a heavy. |
| 67 | At (5, 8) the player has cover to the north. The wall at (5, 6) blocks the ray from drone 5. |
| 68 | **First response change** shows the move west to (4, 8). The line is clear. At √37 ≈ 6.08 tiles the sentry is in range (7) and starts charging. The heavy is out of range (5). |
| 69 | **First player change** shows the same reload on both sides. The sentry hits for 22 HP, leaving 21 against the trial's 43. |
| 72–73 | The sentry removes the last 21 HP on turn 72. All 72 commands match. **First command difference** marks the trial's extra Swift shot on turn 73. Seed 207 instead has two different commands on that turn. |
| 92 | **Final outcome** shows the trial reaching the exit with 68 HP. |

The first state comparison checks player position, HP, relays, ammo, shots, kills and status, plus triggers and active drones by number. A response is the first differing field that changed on either side after spawn. The gold square marks the player's tile at that response. Choose a visited tile repeatedly to cycle through its turns. The HP chart uses amber for the original and dashed mint for the trial.

Blue squares show adjacent solid tiles and the first obstruction on a highlighted ray. Cover counts blocked sides out of four. The sight readout uses post-turn positions, the current relay mask and the drone's range. A clear line alone does not guarantee an attack. Red rays identify actual hits. To check a run against itself, use **Compare layout…** with the original Director layout and choose the same seed.

Proving Ground uses validation seeds **201–224**, giving 6/24 original and 12/24 trial clears on the shortest route. [Pathfinder](#compare-routes-in-the-same-fight) uses **101–124** on one layout, giving 10/24 shortest and 21/24 low exposure. Keep the two comparisons separate.

### Reproduce the comparison offline

Run from the repository or extracted AI kit. Use a fresh output file and check the exit status before passing it to the next command.

```sh
bun tools/check.cjs --prove examples/cinder.plan.json 65 examples/cinder.director.json > trial.json
bun tools/check.cjs --recommend examples/cinder.plan.json 65 examples/cinder.director.json > candidate.director.json
bun tools/check.cjs --versus examples/cinder.plan.json 65 examples/cinder.director.json candidate.director.json
```

The [authoring guide](AGENTS.md#validate-encounter-edits) defines scoring, input checks and the report fields.

## Compare routes in the same fight

Open **Pathfinder · Compare routes** on Cinder Exchange. The amber line is the selected walk and the dashed mint line is the shortest. The editor starts on the route with the most simulated clears, favouring fewer steps on ties. Each row tests the same layout, tuning and 24 agents from spawn. An applied Director layout takes priority over the standard preview.

| Cinder Exchange, standard settings | Steps | Clears | Mean final HP |
| --- | ---: | ---: | ---: |
| Shortest | 76 | 10 / 24 | 28 |
| Reverse relays | 76 | 3 / 24 | 8 |
| Low exposure | 84 | 21 / 24 | 76 |
| Outer route | 94 | 21 / 24 | 81 |

1. Select a row. Scrub the walk or choose **Peak pressure** to see patrol positions and sight lines. This preview advances one tile per tick. Actual combat includes firing, pursuit and reloads.
2. Pick **Via tile** or **Avoid tile**. Click the map or enter X and Y and press **Set pin**. Try going via (1, 13) to see an 82-step route. The diamond marks the shortest route meeting your pin. The other rows stay available for comparison. An impossible pin leaves the last comparison intact.
3. **Follow from spawn** starts a fresh fight with hints for that walk. Leaving the route switches hints to the shortest path from your position. **Watch AI** plays the selected seed on the highlighted route. Use **Take over** to intervene, or **Restore original** to recover the fight before the first branch. **Back to lab** cancels without changing the fight.
4. **Walk** exports a Playtester recording against the shortest plan. **Report** exports the full comparison. To keep a fight, use **Save run** inside Combat Lab. Combat recordings store accepted commands. Reopening one restores those commands with the default guide. Debrief compares agents on the shortest route and can still inspect the selected fight. Balance tuning also uses the shortest route.

The planner tracks tile, relay mask and any required visit. Reverse relays tries the opposite activation order. Low exposure charges 10 plus the tile's initial Director pressure, assuming every patrol awake at its first waypoint. Outer route charges six for a tile on the shortest path and one elsewhere. These are candidate generators. Identical walks collapse into one row. The paired results describe these agents on these routes. They provide no guarantee about untested routes or human difficulty.

```sh
bun tools/check.cjs --paths examples/cinder.plan.json examples/cinder.combat.json
bun tools/check.cjs --paths examples/cinder.plan.json via 1 13 examples/cinder.director.json
bun tools/check.cjs --paths examples/cinder.plan.json avoid 14 12 examples/cinder.combat.json
```

See the [agent guide](AGENTS.md#compare-combat-routes) for recording, seed and report details.

## Find a costly turn

Open **Debrief · AI replays** on Cinder Exchange to inspect a fight immediately. Or open **Debrief** inside Combat Lab to inspect the current recording, including a partial run or a defeat. The lab pauses while you inspect. **Back to lab** and Escape leave the fight untouched.

1. Pick **Lab recording** or a seeded agent. The editor runs 24 agents on the shortest route with the current layout and tuning. An empty recording starts the review on the first hit at the tile with the most total AI damage, or at spawn if nobody took damage.
2. Scrub the health graph or use **Replay**, the turn arrows and **Next hit**. The mint line tracks HP. Orange marks damage and green marks repairs. The card shows the state after the selected turn. Turn zero is spawn. The route shows the selected player's progress. Numbered diamonds show living drones, amber marks a wind-up and a line connects each attacker to the player on impact.
3. Red cells show damage over the **entire** selected run. Toggle **24-run heat** to sum HP lost across the agents. Select a red tile or a list row for its first hit. In the combined view this selects the lowest seed hit there. The list counts each damaged run once per tile. Damage totals depend on how often agents travel through a tile. A quiet area may simply be unvisited.
4. Choose **Play from here** on any live turn. The lab reconstructs the exact combat state after the selected action. View direction and weapon selection reset because the recording stores accepted turns only. **Restore original** brings back the fight from before the first branch. Save any branches you want to keep. Opening another lab recording or closing the lab discards the backup.
5. **Save run** in the Debrief saves the full selected recording. **Report** saves its per-turn evidence and AI comparison. For a branch, resume and use **Save run** in the lab. Each recording needs the matching map.

### Try the turn-six dodge

On Cinder Exchange, open **Combat Lab · Fight**, then **Open run** and choose [cinder.combat.json](examples/cinder.combat.json). Open **Debrief** and press **Next hit**. At turn 6, a Swift shot deals 24 damage to heavy #3, which hits back for 44 HP. Step back to turn 5, choose **Play from here** and press **D**. The eastward move avoids the hit. Compare 100 HP with the original 56 HP, then restore the original to see its completed run.

You can reproduce the review and save the same five-turn prefix from the CLI.

```sh
bun tools/check.cjs --debrief examples/cinder.plan.json examples/cinder.combat.json > review.json
bun tools/check.cjs --rewind examples/cinder.plan.json 5 examples/cinder.combat.json > retry.combat.json
```

Use a fresh output file and check the exit status. Both commands verify the whole recording, even when you only want a short prefix. See the [agent guide](AGENTS.md#review-combat-evidence) for the report format.

## Fight a level

Open **Combat Lab · Fight** on Cinder Exchange. Try four steps forward with **W**, press **F** to face the runner, then **2** and **Space**. Step east with **D** to dodge the heavy. Standing still to reload gives it time to land a 44 HP hit.

The lab uses your applied Director layout. Without one it previews the Standard suggestion. To fight a custom layout, choose **Apply & fight** inside the Director. An empty applied layout stays empty. Normal **Playtest** remains a peaceful walkthrough.

| Control | Effect |
| --- | --- |
| WASD · Q/E | Move relative to the compass heading or rotate it by a quarter turn. The radar stays north up. |
| F or tap a contact | Lock the camera to a visible drone. F cycles targets. Movement still follows the heading in the top left. Moving or turning releases the lock. |
| Space, Fire or click the scene | Fire at the ◆ contact. Without a lock, the nearest unobstructed drone in any direction is selected. |
| 1 · Swift S6 | 24 damage at up to eight tiles. Starts with six rounds loaded and 12 spare. |
| 2 · Tern P4 | 45 damage at up to four tiles. Starts with four rounds loaded and four spare. |
| R · X · period | Reload from reserve, pulse an adjacent drone for 20 damage without ammo, or wait. |
| Route hints | Show the next movement key and up to eight steps on the radar. Hints use the shortest map route by default or the selected Pathfinder walk. |
| AI run · Take over | Restart with the cautious agent, then take control mid-run. Save the current fight first if you want to keep it. |

### Survive the encounter

Each accepted move, shot, pulse, reload or wait advances one turn. Looking, changing weapons, selecting targets and rejected actions cost nothing. Drones block their tiles and act after you. The first visit to each relay restores up to 25 HP and grants one spare magazine per weapon. Activate every relay and reach the exit with health remaining. You can leave surviving drones behind.

- **Runner** closes the distance one tile at a time. At contact it winds up for one turn. Break contact or disable it to avoid 16 damage.
- **Sentry** tracks you with a one-turn warning. Move into cover before it deals 22 damage.
- **Heavy** marks your tile for two turns. Be elsewhere at impact to avoid 44 damage.

Idle units follow the Director patrol periods. Combat pauses the patrol. A runner off its track guards the last pursuit tile. A triggered drone waits if its spawn is occupied. Breaking line of sight or leaving attack range cancels a wind-up. Damage and drone health scale with the lab settings.

### Test the difficulty

Choose a target clear rate and press **Simulate**. Local rule-based agents follow the shortest route with cautious, balanced and rushing policies. They vary reaction time, when they ignore a threat and which weapon they prefer. Every agent uses the same actions as a human player. The search compares 60 power and armour combinations plus the current settings if distinct, using 24 seeded runs each. The closest result wins, with ties favouring the smallest total change. A separate set of 24 seeds plays both the current and proposed configurations.

**Apply & restart** appears only when the proposal gets closer to the target on that second set with no timeouts. **Report** saves all candidates and paired summaries. These are estimates for the simulated players on one route. A different path or human strategy can produce very different results.

Use **Save run** before leaving the lab. **Open run** replays the commands against the current map and lets you continue a partial fight. It keeps the loaded layout and settings local to the lab. Closing the lab discards unsaved fights and tuning. The [example run](examples/cinder.combat.json) clears Cinder in 91 turns. Combat data is separate from the map, ordinary walk recordings and PhaseOne export.

The Swift S6 and Tern P4 views are baked WebP renders from [Weapon Model Foundry at 5629996](https://github.com/QSOLKCB/WEAPON-MODEL-FOUNDRY/tree/562999683bd4366b8348069b4c48dac0ce234d98) by QSOL-IMC, Apache-2.0. The optional Blender 4.3.2 script in [tools/render_gear.py](tools/render_gear.py) checks the two GLB hashes before rebuilding src/gear.js. Playing or packaging the lab needs no Blender installation.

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
2. Select **3D export · PhaseOne** under **Export & save**. Review the spawn, distance and order of relay pickups, gate crossings and exit.
3. **Open in PhaseOne** sends the map to [Relay Lab](https://qsolkcb.github.io/PhaseOne/relay.html) in a URL fragment. In the [offline pair](#play-the-offline-pair) it opens the adjacent player file. The fragment stays out of HTTP requests but can appear in browser history or shared links. You can also choose **Download .phaseone.json** and **Open level** in PhaseOne-Relay-Lab.html.
4. Check the game’s verification result. Walk the level or select **Run route**. Try the annex in Architect and translate again to see a shorter walk.

Run `bun tools/check.cjs --phaseone examples/cinder.plan.json > cinder.phaseone.json` to produce the same file. A nonzero exit produces diagnostics. Keep the source plan for future edits. The game receives the checked route, tiles and room labels. Survey constraints and construction history stay in the editor.

## Compare a change before you accept it

Open **Cinder Exchange → Architect → Try annex**. The example patch adds a 3×3 room called Pump annex and places one magma tile inside it. The shortest route drops from 76 to 72 steps. Both versions pass the survey.

1. Compare the two maps. Amber outlines mark changed tiles and blue dashes outline rooms. Expand the change count to see exact coordinates and before/after values.
2. Choose **Save patch** for a portable edit, then **Apply patch**. Playtest the new route. The current room name appears in the walkthrough and when hovering over the editor grid.
3. Import the saved patch again. The editor rejects it because it targets the original plan. **Undo** once to restore that plan, including all its rooms and rules. Redo restores both edits together.

For your own design, select **Architect → Rooms**. Choose an existing room or **+ New room**. Adjust its name or rectangle. On a plan the rectangle carves floor, then links and marks are applied at their original coordinates. On an imported tile map the rectangle labels existing cells. In overlaps the first named room supplies the hover and playtest label. Switch to **Patch JSON** to edit multiple operations. Returning to **Rooms** starts a fresh single-room edit. Closing the dialog discards any unapplied edits.

Use **Save plan** under **Export & save** for an editable construction file. Normal painting updates only affected marks, with up to 256 marks per plan. **Export** produces the compiled tile map with room annotations and survey rules. It omits the corridor and mark instructions. Tile maps and source plans have different patch revisions.

## Find a forbidden shortcut

Choose **Maps → Foundry Bypass**. The shortest route takes 14 steps, below the minimum of 20. It skips the amber checkpoint at **(9, 2)**.

1. In **The Surveyor** choose **Trace route** under the failed checkpoint. The slider starts at step 7, **(9, 5)**. Use the arrows or scrub to inspect another step. The bench offers a wall only on plain floor.
2. Choose **Preview wall at (9, 5)**. The proposed route goes through the valve house in 20 steps. Every solution visits the checkpoint and Drain stays reachable and optional. Expand the tile change to inspect the exact routes and source revisions.
3. Choose **Save patch** to download `foundry-bypass.patch.json` without editing the draft. **Cancel** or Escape returns to the same trace step and preserves undo and redo. **Apply patch** makes one edit. Undo returns to 14 steps and redo restores 20.
4. Choose **Playtest → Run route** to walk the result or [send it to the offline player](#play-the-offline-pair). Reopening the original patch on the repaired map gives a stale revision error.

The comparison shows the two shortest routes. When the failing trace differs from the current shortest route, **Show failing trace** displays it on the left. A longer bypass still fails a checkpoint. If the exit is blocked, the survey remains untested. Save and apply require a winning route and all rules to pass. For direct editing, you can still select **Wall** and paint a tile on the main map.

### Check a saved repair

Run these commands against the original editable plan. `revision` works on a structurally valid draft even when `inspect` rejects its survey. The dry run reports the proposed revision and changes without writing the map.

```sh
./level-edit revision examples/bypass.plan.json --raw
./level-edit apply examples/bypass.plan.json foundry-bypass.patch.json --dry-run --raw
```

For this repair the only changed cell is `[9, 5, ".", "#"]`. The plan retains its rooms, links and survey. A tile map uses the same workflow with a base revision computed from its own source.

### Write a design brief

| Survey control | What passes |
| --- | --- |
| **Minimum steps** | The shortest legal solution reaches the requested length. Clear it or use zero to disable. |
| **+ Room** | Drag across an optional region. The player can enter at least one cell in it and can also finish without entering any of it. Each region is tested separately. |
| **+ Checkpoint** | Click a required tile. No winning route may skip it, even a longer detour. The order of checkpoints is unrestricted. |

Survey marks describe existing tiles and never change collision. Blue outlines mark optional regions. Amber squares mark checkpoints. Choose × to remove a rule or press Esc to cancel placement. Editing a rule participates in undo and redo.

A failed rule keeps **Playtest** available whenever there is a legal route. The report identifies the rule and contains the failing route with coordinates. For an unreachable room the trace ends at the nearest reachable tile. When a room is unavoidable, the editor shows a crossing and independently checks that no route around the room exists.

## Try the two-wing puzzle

Open `index.html` from a checkout in a modern browser, or open the [standalone HTML](#release-downloads) from disk. No game engine, API key, package install or local server is required.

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
bun tests/project.cjs
bun tests/translator.cjs
bun tests/playtester.cjs
bun tests/director.cjs
bun tests/combat.cjs
bun tests/debrief.cjs
bun tests/pathfinder.cjs
bun tests/proving.cjs
bun tests/decision.cjs
bun tests/world.cjs
bun tests/graph.cjs
bun tests/opinion.cjs
python3 -S tests/bridge.py
bun tests/factory.cjs
python3 -S tests/factory.py
bun tools/check.cjs --combat examples/cinder.plan.json examples/cinder.combat.json
bun tools/check.cjs --balance examples/cinder.plan.json examples/cinder.combat.json
bun tools/check.cjs --direct examples/cinder.plan.json standard > layout.json
bun tools/check.cjs --encounters examples/cinder.plan.json layout.json
bun tools/check.cjs --review examples/bypass.plan.json examples/bypass.run.json
bun tools/check.cjs --revision examples/cinder.plan.json
bun tools/check.cjs --apply examples/cinder.plan.json examples/annex.patch.json > revised.plan.json
python3 tools/pack.py
```

### Choose a transfer ZIP

Run `python3 tools/pack.py` with one mode per invocation. The packer rebuilds the standalone editor and SDK. Only the editor inside the pair opens a local player.

| Option | ZIP in `build/` | Contents |
| --- | --- | --- |
| No options | `Level-Edit-AI-Kit.zip` | Editor, CLI, checker, SDKs, Bridge, guides, schemas and agent examples |
| `--samples` | `Level-Edit-Exporter.zip` | AI kit plus the Cinder Godot project, Three.js module and GLB |
| `--relay PATH` | `Level-Edit-PhaseOne.zip` | Editor and supplied player, instructions, licence, notices and checksums |

Every ZIP must be **under 1,000,000 bytes**. The packer closes and reopens a temporary ZIP, checks the final size, members, CRCs and contents including `SHA256SUMS`, then atomically replaces the destination. Check the exit status before sharing. A failed build leaves the previous ZIP in place. Combining `--samples` and `--relay` exits with status 2 before building anything.

### Play the offline pair

For v2.0.0, extract [Level-Edit-PhaseOne.zip](https://github.com/QSOLKCB/Level-Edit/releases/download/v2.0.0/Level-Edit-PhaseOne.zip) into a fresh folder. Open the **Level-Edit.html inside that folder** in a browser with WebGL 2 and WebAssembly. Keep `PhaseOne-Relay-Lab.html` beside it. Only the paired editor opens the local player.

Choose **3D export · PhaseOne → Open in PhaseOne**. Verify **Cinder Exchange** at 76 steps and choose **Run route**. Then [repair Foundry Bypass](#find-a-forbidden-shortcut) in the editor and repeat. The player should show **Foundry Bypass** at 20 steps.

To build the pair yourself, supply a trusted, self-contained PhaseOne build. The packer copies it unchanged.

```sh
python3 tools/pack.py --relay ../PhaseOne/build/PhaseOne-Relay-Lab.html &&
  unzip build/Level-Edit-PhaseOne.zip -d offline-pair &&
  (cd offline-pair && sha256sum -c SHA256SUMS)
```

Run `python3 -S tests/archives.py -v` for archive checks. CI generates a realistic offline receiver and tests all three reference maps in Chrome. To exercise the [pinned player](ROADMAP.md#le-r001--the-offline-pair), use Playwright 1.56.0 with its Chromium installed and run `python3 tests/offline_pair.py --relay ../PhaseOne/build/PhaseOne-Relay-Lab.html`. This test checks the player digest, compares the launch fragments with CLI exports and plays all three routes with networking disabled. For the separate native and WASM comparison after building PhaseOne, run `node tests/phaseone.mjs ../PhaseOne`.

Tests compare the solver and survey rules with independent searches on 2,000 seeded maps and compare 1,000 generated edits against direct grid updates. The Playtester adds 1,000 comparisons of paired walks plus replay and invalid-input cases. The Director checks 1,000 seeded layouts and compares sight lines against an independent segment intersection calculation. Combat adds 1,000 seeded fights checked against replay plus collision, ammunition, timing and tuning cases. The GitHub workflow exercises both a local `/Level-Edit/` site and the standalone file in Chrome. It saves screenshots, the editor and the AI kit as a workflow artifact. The check report uses exit code 0 for a solved level passing all rules, 1 for a rejected, unsolved or failing level and 2 for input or parsing errors.

## GitHub Pages

GitHub Pages serves the root of `main`. The root `index.html` loads its scripts and stylesheet using relative URLs. The `.nojekyll` marker keeps these files static. There is no second publisher in the test workflow. Keep `src/samples.js` committed after rebuilding the examples.

## Scope

Each individual map uses one floor, cardinal movement and two optional permanent relays. It supports 5–48 columns and 3–32 rows. Revision checks use Web Crypto, available on HTTPS, localhost and modern browsers opening the file directly. There is no built-in language model. Plans and tile maps remain game-neutral. The optional PhaseOne adapter targets the Relay Lab simulation. It does not author the existing missions.

[Roadmap](ROADMAP.md) · QSOL-IMC · [Apache-2.0](LICENSE)
