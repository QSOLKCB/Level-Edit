# Level-Edit roadmap

[Open the editor](https://qsolkcb.github.io/Level-Edit/) · [Workshop guide](README.md) · [Release downloads](README.md#release-downloads) · [AI authoring contract](AGENTS.md) · [Original missions](#original-missions)

## v2.0.0 — THE BLUEPRINT

**12 of 12 Blueprint refinements shipped** alongside the 22 original missions. [v2.0.0](https://github.com/QSOLKCB/Level-Edit/releases/tag/v2.0.0) points to [`e1b2ed6`](https://github.com/QSOLKCB/Level-Edit/commit/e1b2ed6e285d60e750d6f644948851c39df47776), the merge of [PR #36](https://github.com/QSOLKCB/Level-Edit/pull/36). [API 1.0.0 and CLI 2.8.0](API.md) retain their own versions.

The [release build](https://github.com/QSOLKCB/Level-Edit/actions/runs/52594379724) passed automated checks. The [release report](https://github.com/QSOLKCB/Level-Edit/releases/download/v2.0.0/Level-Edit-Qualification.md) records the packaged files and the [published checksums](https://github.com/QSOLKCB/Level-Edit/releases/download/v2.0.0/SHA256SUMS) cover all five downloads. The sizes and hashes below describe each mission at the time it ran.

## Remaining field checks

The browser tests used emulated touch. Sustained Rainline runs used software rendering and dummy audio. Record the build hash, device, settings and failures for each [field check](QUALIFICATION.md#remaining-field-sign-off).

- [ ] Repeat the Foundry repair, pan, zoom, cancel a stroke and reopen the project offline on a physical touchscreen. Record mobile Safari separately from desktop WebKit.
- [ ] Run both Rainline terrain modes on lower-power graphics hardware. Record sustained frame times and input response.
- [ ] Check the [Field Kit cues](FIELD-KIT.md#physical-checks) with sound on and off. Compare full and low motion. Record audibility and comfort.
- [ ] Give an unfamiliar designer only the standalone editor and [trial brief](FIELD-TRIAL.md). Record any assistance and verify the saved repair after reopening it.

[Interrupted saves](QUALIFICATION.md#interrupted-saves-and-sustained-play) recovered after process termination. Sudden power loss and storage-device failure remain untested.

## THE BLUEPRINT · Twelve refinements

The [Field Armoury build](https://github.com/QSOLKCB/Level-Edit/commit/846be8f420d2a3b78f202224595b42fc796b49ee) provided the baseline. The offline player now verifies Cinder Exchange in 76 steps and the repaired Foundry Bypass in 20. The [Agent Workbench](WORKBENCH.md) lets another designer replay the repair and check why the route changed.

| Stage | First question | Work |
| --- | --- | --- |
| Make and share one edit | Can I try a repair, reverse it and give someone a playable copy? | [R001](#le-r001--the-offline-pair)–[R004](#le-r004--portable-projects) |
| Test the design | Which link, turn or design choice changed the result? | [R005](#le-r005--the-campaign-graph)–[R007](#le-r007--the-second-opinion) |
| Check the exports | What reaches each engine and what gets left behind? | [R008](#le-r008--the-interchange)–[R010](#le-r010--the-field-kit) |
| Reproduce the result | Can a second operator verify the same build offline? | [R011](#le-r011--the-agent-workbench)–[R012](#le-r012--the-final-qualification) |

### LE-R001 · The Offline Pair

**Implemented.** The [playable pair](README.md#play-the-offline-pair) now has its own file list. The [old packer](https://github.com/QSOLKCB/Level-Edit/blob/846be8f420d2a3b78f202224595b42fc796b49ee/tools/pack.py) added Relay Lab to the agent kit and checked the size after writing the destination. The two HTML files and SDK alone used 1,128,339 compressed bytes. A tiny test page hid the failure.

Reproduced on LE-022 and [the Blueprint base](https://github.com/QSOLKCB/Level-Edit/commit/c8e32eb275973551f96d2f13a7f7d98782c344bf) with Python 3.12.13, zlib 1.3.2 and Bun 1.4.5. Both old pair commands exited 1 and left oversized ZIPs. The base included a longer roadmap. The table gives ZIP bytes and the new SHA-256 values for this toolchain.

| Transfer | LE-022 | Blueprint base | LE-R001 | LE-R001 SHA-256 |
| --- | ---: | ---: | ---: | --- |
| AI kit | 921,814 | 921,814 | 921,814 | `9aef17784677ae4ad7b620f6da09fcb7e794ee571b04a44b81ec683780027c65` |
| Exporter | 937,674 | 937,674 | 937,674 | `7f81f19aa685d8bd96abaa6d4ddf77735186015c263990a42448e9f63d8c150f` |
| PhaseOne pair | 1,298,538 | 1,304,069 | 828,300 | `62689e9f4cb2400581dd6ae96128823b324eb462734b7f4de3e7ae41e7b472a4` |

The reference player is `build/PhaseOne-Relay-Lab.html` from [PhaseOne run 51530529328](https://github.com/QSOLKCB/PhaseOne/actions/runs/51530529328), artifact `phaseone-native-wasm-evidence`, commit [086cd79](https://github.com/QSOLKCB/PhaseOne/commit/086cd79fdd8edb4e53c0e4ebda68ce5695a30b4d). Its 1,121,282 bytes compress to 359,906 bytes. SHA-256 is `f9bef851125cfb65b2f7e4c00a99cb52ca0fa8936fdb9f0857d9275b9bf59c63`.

To reproduce the original failure, run the following in a disposable LE-022 checkout with that player. Use the same command on LE-R001 to build the working pair.

```sh
python3 tools/pack.py --relay ../PhaseOne/build/PhaseOne-Relay-Lab.html
```

- [x] [Separate the pair](tools/pack.py) with adjacent HTML files, instructions, licence, notices and checksums. The AI kit and exporter match LE-022 byte for byte. Supplying both flags is a usage error.
- [x] [Check all three archives](tests/archives.py) before replacement. Two builds matched and all 147 manifest entries verified. The guard accepts 999,999 bytes and rejects 1,000,000 and above. Missing input, an oversized replacement, interruption and a corrupt manifest left the good ZIP intact. Clean retries succeeded.
- [x] Use a generated 1,121,282-byte HTML receiver in CI. It contributes 360,741 compressed bytes and reproduced a 1,304,904-byte failure on the Blueprint base. Its SHA-256 is `6acec0f4d557848d538e0221b1c54467a46ae0f76a55d3dda6afc5d8054ee609`. The receiver checks delivery only.
- [x] [Run the pinned player locally](tests/offline_pair.py) in fresh offline Chromium 141 contexts. Both complete CLI proofs matched the launch fragments. Relay Lab verified and finished Cinder Exchange in 76 steps and Foundry Bypass in 20 after painting a wall at (9, 5). Both launches recorded zero HTTP requests, failed loads or console errors. CI needs no PhaseOne download.

### LE-R002 · The Repair Bench

**Implemented.** [The Repair Bench](README.md#find-a-forbidden-shortcut) connects a Surveyor trace to Architect’s patch preview. The [browser regression](tests/repair.py) first stopped at the missing preview control on [the merged R001 base](https://github.com/QSOLKCB/Level-Edit/commit/bdd8024e804c48842e24eef31d0d92fc6f6bab71).

- [x] On [Foundry Bypass](examples/bypass.plan.json), the 14-step shortcut skips (9, 2) and fails the 20-step minimum. Previewing a wall at step 7 **(9, 5)** gives a 20-step shortest route. All solutions cross the checkpoint. Drain is reachable and skippable.
- [x] Compare both routes and every rule with the [solver](src/engine.js). The [six-step detour](tests/survey.cjs) fails despite a four-step shortest route through the checkpoint. A second fixture still fails after closing just one of two detours.
- [x] Save a `patch/1` using `revision` on the failing draft. [CLI dry runs](README.md#check-a-saved-repair) matched the plan and tile previews. The plan changed one mark, preserving rooms, links and survey. Apply, undo and redo gave 20, 14 and 20 steps. The old patch was rejected as `STALE`.
- [x] Cancel preserved the draft, trace and both history stacks. In the 5 × 3 corridor `#S.E#`, a wall blocks the exit and disables save and apply. An unsolved map has no trace. A delayed revision after switching maps could not open an old preview. The [offline pair](tests/offline_pair.py) replayed Cinder at 76 steps and the bench repair at 20.

### LE-R003 · The Drafting Table

**Implemented.** On the [merged R002 base](https://github.com/QSOLKCB/Level-Edit/commit/d573e38390c8b2e46bbbde46a62112923d3b841f), cancelling a single wall in a 5 × 3 corridor changed `#S.E#` to `#S#E#`. The editor committed on loss of pointer capture. It now previews a private copy and commits on release.

- [x] [Group tools by task](README.md#le-r003--the-drafting-table) with validation in view. At 1440 × 900 the canvas grew from 1032 × 725 to 1086 × 740 CSS pixels. At 390 × 844 it grew from 281 to 363 pixels tall. The map strip shows brush, coordinates, room and zoom.
- [x] Use [one grid transform](src/drafting.js) for drawing, hit testing and survey selections. The [browser regression](tests/drafting.py) edited a 48 × 32 plan at both viewport sizes, with 1× and 2× display density. It covered fit, 125%, 150%, a moving pinch to 200% and the 800% limit. Corner cells, fixed borders, keyboard placement, focus return and a panned 4 × 3 survey rectangle matched expectations.
- [x] Pointer cancellation, lost capture, Escape, blur and two-finger navigation preserved source and history. A nine-tile stroke took one undo and one redo restored it. The [annex patch](examples/annex.patch.json) gave 76 → 72 → 76 steps and restored the original plan. Chrome touch input was emulated. Physical touch remains open for [final qualification](#le-r012--the-final-qualification).

### LE-R004 · Portable Projects

**Implemented.** On the [merged R003 base](https://github.com/QSOLKCB/Level-Edit/commit/eee60a33720f5337c510c22de2bbeae896397309), Cinder's individual plan and tile exports retained all nine named rooms and the survey. The [browser regression](tests/projects.py) then stopped at the missing Projects control.

- [x] [Portable Projects](README.md#le-r004--portable-projects) keeps the editable source with optional Director layout, walk, fight, world and journey. The save panel excluded three stale attachments after a rename. The replacement preview identified cleared items and warned before discarding a World Builder draft. Cancel preserved that draft.
- [x] The checkout and standalone HTML both reopened a six-member, 4,876-byte file in a fresh offline Chrome profile with browser storage disabled. Re-export matched byte for byte, SHA-256 `1613c102b9538601f89653c7ee09c10744264ee10a82cd34edfa51b8fe05ff1b`. Both source and compiled revisions matched. The two-step partial walk, 91-turn win at 62 HP and 125-step Tidal Array finish replayed. Black Current separately restored turn 131 at 40 HP.
- [x] [Check the envelope and replay each member](src/project.js) before committing. [Boundary tests](tests/project.cjs) accepted 100,000 bytes per member and 999,999 per file, rejecting the next byte. Duplicate paths, missing members, stale revisions, illegal actions and a one-byte change to the last journey left the existing map, history and campaign intact. A clean retry succeeded. Cross-engine browser coverage remains open for final qualification.

### LE-R005 · The Campaign Graph

**Implemented.** On the [merged R004 base](https://github.com/QSOLKCB/Level-Edit/commit/880b0eba3e5a755a850cbe81ce1c1e7aca0ef32a), removing `pump → hub` from [The Tidal Array](examples/tide.world.json) gave `WORLD_LOCKED` without a visit or inventory. The [Campaign Graph](WORLD.md#inspect-a-visit) now connects each visit to its map, earned passes, requirements and legal departures.

- [x] The [browser regression](tests/graph.py) played both branch orders in 125 moves each. Switchyard took 20, 16 and 16 moves. Inspecting earlier visits hid later passes. Black Current restored 40 HP at turn 131. Edited combat drafts show movement and pass checks only.
- [x] Removing the pump return on a copy showed a dead end on visit 2 with Transit and Coolant. The turbine-first save first lost its return on visit 4 with Power as well. Undo restored link order, both journeys and the original world. The [saved journey](examples/tide.journey.json) reopened after restart and reload.
- [x] With only Power required at the tower, choosing the pumps stranded the player while Turbine hall still led to a win. The [solver regression](tests/graph.cjs) walked each diagnostic trace, checked its inventory and distinguished this `WORLD_TRAP` from a locked world and a closed loop. The existing 1,000 independent world comparisons passed.

### LE-R006 · The Deciding Turn

**Implemented.** On the [merged R005 base](https://github.com/QSOLKCB/Level-Edit/commit/2aa1e76e1e902b0907da2c314b2a4a223f5aa7fd), **First change** combined commands, player HP and status in one jump. [The Deciding Turn](README.md#follow-the-deciding-turn) links the two maps to both HP traces and separates state, response, player, command and outcome.

- [x] Cinder, shortest route, seed 208. Drone 5 starts at 70 HP as a sentry and 115 as a heavy. Cover blocks its view at turn 67. The step to (4, 8) on turn 68 gives a clear ray of √37 tiles, within the sentry's range alone. On turn 69 both reload Swift. The sentry hits for 22 HP. The original loses on turn 72 after 72 matching commands. Only the trial acts on turn 73 and it wins at turn 92 with 68 HP.
- [x] [Replay checks](tests/decision.cjs) matched uninterrupted playback at every turn and reconstructed every live branch. [Browser checks](tests/turns.py) sought by tile and timeline, reproduced the same frames, compared a recording with itself and continued both turn 70 branches. The original runs, report, Director draft and Last fight were preserved. Seed 207 showed two different commands on turn 73.
- [x] Proving Ground validation (201–224) retained 6/24 original and 12/24 trial clears on the shortest route. [Pathfinder](README.md#compare-routes-in-the-same-fight) (101–124) retained 10/24 shortest and 21/24 low exposure. The Cinder 65% CLI proof matched the base byte for byte.

### LE-R007 · The Second Opinion

**Implemented.** On the [merged R006 base](https://github.com/QSOLKCB/Level-Edit/commit/691436828018714831e333010eb389ade4d939d9), [Ember Line](examples/ember.brief.json) selected trial 2. [The Second Opinion](DESIGN.md#the-second-opinion) freezes that choice after ranking with seeds 101–106. Agent 102 still finishes in 155 turns with 5 HP.

- [x] All six trials used 36 search runs, including three repairs. Seeds 10101–10124 produced 7 linked wins, 17 losses and no timeouts. Bay 1 stopped the most agents (9 of 24). Bay 2 stopped 8 of 15 arrivals. All seven who reached Bay 3 won.
- [x] Linked play entered three of nine routes. [Evolution](EVOLUTION.md) scored the same layouts on all nine routes in 216 fresh starts. Each had a clear. Of the 15 agents who reached Bay 2, 11 cleared its shortest route with fresh gear and seven in the campaign.
- [x] The [replay checks](tests/opinion.cjs) preserved every trial and candidate with six wins on seeds 20001–20024 and again with forced timeouts. [Browser checks](tests/opinion.py) matched CLI evidence and the [original expedition](examples/ember.expedition.json), retained a rejected repair with no winner and recovered without changing the active save.

### LE-R008 · The Interchange

**Implemented.** [The Interchange](EXPORT.md#the-interchange) reports scale, axes, spawn, collision, gates, unsupported fields and losses for each target. All eight reference exports matched the [merged R007 base](https://github.com/QSOLKCB/Level-Edit/commit/e1dde466f760465c023f720fca5167dd24afd1f4) byte for byte.

- [x] Cinder Exchange finished in 76 steps and The Switchback in 57 in PhaseOne, Three.js and Godot. The [offline handoff](tests/offline_pair.py) matched all 77 and 58 observed positions and relay masks including spawn. Blender checked 376 and 163 mesh transforms, five and three lock barriers and all four relay masks.
- [x] The [engine checks](tests/engines/run.py) caught a shifted Cinder spawn at step 0, (15, 16) instead of (14, 16), and a missed b activation at step 24 on (25, 3). [3D Lab](https://github.com/QSOLKCB/3DLab/commit/8c5623ec22029657bf5d4cb6fd26a406a0a44343) matched the shared walk to the flag through both `plan/1` and `le/1`. Its return trip is a separate objective.
- [x] [Black Current](examples/current.journey.json) replayed in [Field Command](CAMPAIGN.md) and the editor with six visits, 131 turns and 40 HP. Inspecting the vault as a static GLB left the campaign save unchanged.

### LE-R009 · Rainline Terrain

**Implemented.** [Rainline Terrain](RAINLINE.md#terrain-preview) previews Ridge and Headwater at seed 21021, or a site in the active world. Classic retains the original placement sequence and checkpoints. Watershed exports the preview's height grid and uses a separate save.

- [x] The [layout sweep](tests/terrain.cjs) checked 1,000 seeds per mode. Spawn, lanes, hut doors, relay, cache and arch passed. Peak slope stayed below 40° and the channel drained south. The [browser tests](tests/terrain.py) compared the offline preview, CLI and both exported worlds.
- [x] The [continuous walk](tests/engines/traverse.gd) covered 128 m across both sites with collision, live combat and zero stuck ticks per mode. The separate [camera survey](RAINLINE.md#terrain-evidence) compared slopes, plants, cover and five landmark sight lines at 16 poses per site. Six comparisons with a welded surface found no visible seams. Watershed used fewer draw calls and more frame time on llvmpipe.

### LE-R010 · The Field Kit

**Implemented.** [The Field Kit](RAINLINE.md#field-kit) adds simultaneous text and icon alerts to Classic and Watershed. M enables local effects and V reduces motion. Session preferences leave checkpoints unchanged.

- [x] [Compare all nine families](FIELD-KIT.md#foundry-comparison) individually, starting with Swift and Tern. The [measurements](evidence/field-kit.json) cover materials, silhouettes, Hip and focus clearance, and exporter costs for Close, World and Distant. Retain the pinned artwork. Lower Tern Low and Kestrel Irons by 12 pixels in focus to clear the reticle.
- [x] [Exercise all three cues](tests/engines/feedback.gd), mute, low motion, the 40 silhouettes at Hip, focus and peak recoil, all 600 loadouts, cooldowns across swaps and checkpoint migration. [Device checks](FIELD-KIT.md#physical-checks) remain separate from automated evidence.

### LE-R011 · The Agent Workbench

**Implemented.** [The Agent Workbench](WORKBENCH.md) captures a patch preview or campaign review as a portable `le-workbench/1` file. On [the Field Kit base](https://github.com/QSOLKCB/Level-Edit/commit/bcc6f4fde2e4e5a889abb0ba4a2f47d752195c4f), `./level-edit workbench -` returned `OPERATION` (exit 2). Changing just the saved job seed in a one-row in-memory Factory checkpoint still allowed reuse.

- [x] [Replay](tests/workbench.cjs) the exact named input with explicit options, including IDs, seed ranges, budgets, revisions, edits, failures and receipts. The [editor](tests/workbench.py), [CLI and API](API.md), [both SDKs](SDK.md) and [Bridge](BRIDGE.md) agree on Foundry's 14 → 20 steps and Ember's trial 2. Validation changes from 7/24 to 6/24 when the first seed moves from 10101 to 20001. Changed evidence returns `MISMATCH`. The editor works offline and HTTP remains loopback only.
- [x] [Kill two-worker Factory jobs](tests/factory.py) and resume with three workers. All 120 generated rows and 32 replay rows, including one rejection, match the serial runs and ordered receipts. [Changed checkpoints](tests/factory.cjs) fail before reuse. Measurements stay outside deterministic results. Reusing inline worker sources reduced the exporter ZIP from 996,121 to 943,929 bytes.

### LE-R012 · The Final Qualification

**Automated qualification passed. Field sign-off remains open.** The [report](QUALIFICATION.md) and [measurements](evidence/qualification.json) cover the tested revisions, captures, versions, commands and exceptions. A one-byte blank licence previously produced a successful 924,123-byte kit. The [regression](tests/archives.py) now confirms that blank licences, launchers and notices preserve the last good ZIP.

- [x] Build from a clean commit and run the [workflow](.github/workflows/check.yml), independent solver and edit comparisons, campaign replays and engine imports. All three transfer ZIPs matched the LE-R011 merge. Verify 157 manifest entries, licences and fresh launches. The real offline pair matched all 156 HUD positions and relay states with zero HTTP requests.
- [x] Verify [Pages and disconnected kits](tests/qualification.py) in Chrome, Firefox and WebKit, including emulated touch, partial project rejection and recovery. [Interrupt Godot writes](tests/save_recovery.py) and recover in new processes. [Sustain 24 rendered laps](tests/soak.py) across both terrain modes with 3,072 m travelled and zero stuck ticks.
- [x] Publish the [standalone editor, AI Kit, Exporter, PhaseOne pair, qualification report and checksums](README.md#release-downloads) for v2.0.0. Track the [remaining field checks](#remaining-field-checks) separately.

## How to work through the plan

Take one mission per PR. Reproduce the control before editing. Add a regression that fails for the intended reason, then repeat it after the change. Record the smallest failing input and any remaining uncertainty. Update the mission with measured results and links. Where an engine or device is unavailable, continue independent work and leave that check open.

Use the [authoring limits](AGENTS.md) when exchanging levels and the [API contract](API.md) for requests. Keep the editor usable directly from disk. Use the existing HTML, CSS, JavaScript, Bun, Python standard library and Godot paths. Keep generated files reproducible and runtime assets local. Preserve old formats and checksums where promised, version incompatible changes explicitly and keep other repositories read-only for comparisons.

## Original missions

| Mission | Design goal | Acceptance check |
| --- | --- | --- |
| LE-001 · The Cartographer | Published. Author a two-relay level, inspect it and walk the route offline. | Independently check shortest paths, repair a broken map, then replay and export from the browser. |
| LE-002 · The Surveyor | Published. Let designers specify minimum path length, optional rooms and forbidden shortcuts. | Explain a failed constraint with the exact coordinates of a counterexample route. |
| LE-003 · The Architect | Implemented. Preserve named rooms, edit a plan with small patches and compare two versions visually. | Reject a patch made against an out-of-date map and undo a valid patch as one change. |
| LE-004 · The Translator | Implemented. Export a checked route and open it in PhaseOne Relay Lab. | Compare spawn position, corridor clearance and gate order in the target simulation with the source map. |
| LE-005 · The Playtester | Implemented. Compare recorded walks with the shortest route or a designer’s pinned plan. | Show where a player backtracked or took an unplanned shortcut without sending telemetry off-device. |
| LE-006 · The Director | Implemented. Author robot encounters, patrols and triggered ambushes with local suggestions or an AI brief. | Compare difficulty and cover across a route, validate a returned layout and replay its drones in the offline walkthrough. |
| LE-007 · The Combat Lab | Implemented. Fight authored encounters with health, ammo and two Foundry viewmodels. | Replay a complete fight from commands, test alternate tuning with local AI agents and verify the result on fresh seeds. |
| LE-008 · The Debrief | Implemented. Inspect a combat timeline, compare damage by tile across 24 AI runs and branch from a live turn. | Reproduce the turn-six hit on Cinder, dodge it from turn five and recover the original recording. |
| LE-009 · The Pathfinder | Implemented. Compare alternative routes on identical combat seeds, test a tile constraint and play a route. | Reproduce 10 and 21 clears on Cinder’s 76- and 84-step routes, watch an agent, take over and restore the fight. |
| LE-010 · The Proving Ground | Implemented. Test a patrol edit or imported layout across routes, compare paired combat replays and stage a verified change. | Reproduce the drone 5 edit on Cinder, inspect agent 208 at turn 69, then undo the staged draft. |
| LE-011 · The Interface | Implemented. [API 1.0.0 and CLI 2.0.0](API.md), offline schemas and agent discovery. | Replay a browser request in the CLI with the same receipt, stream 1,000 requests in order and keep legacy checks passing. |
| LE-012 · The Toolsmith | Implemented. [JavaScript and Python SDKs](SDK.md) over API 1.0.0, an embeddable offline script and editor replay examples. | Both clients reproduce the same checked source, issues and seeded combat results. |
| LE-013 · The Factory | Implemented. [Seeded plan generation, parallel simulation, resumable jobs and benchmarking](FACTORY.md). | Compare serial and parallel runs for identical ordered results, report throughput and resume interrupted jobs. |
| LE-014 · The Evolution Engine | Implemented. [Evolve patrols and roles across three design goals](EVOLUTION.md). | Preserve survey rules and show trade-offs between route diversity, pacing and difficulty on unseen seeds. |
| LE-015 · The Bridge | Implemented. [Local MCP tools and optional loopback HTTP API](BRIDGE.md). | Match all 22 operations and receipts against CLI replies while the editor stays offline. |
| LE-016 · The World Builder | Implemented. [Connect levels, earn passes and resume campaigns](WORLD.md). | Verify the 125-step Tidal Array journey, preserve gates on return, reject traps and replay saves. |
| LE-017 · The Frontline | Implemented. [Combat campaigns](WORLD.md) with persistent health, weapons, enemies and ammunition across Level-Edit and PhaseOne. | Replay Black Current through six visits, recover the same inventory and finish with 40 HP. |
| LE-018 · The Autonomous Architect | Implemented. [Generate, repair, simulate and export](DESIGN.md) linked combat campaigns for PhaseOne. | Finish within a declared budget and return reproducible evidence and playable candidates for human review. |
| LE-019 · The Exporter | Implemented. [Godot 4 and Three.js adapters, GLB geometry and PhaseOne handoff](EXPORT.md). | Replay spawn, boundaries, scale and gate state in the engines. Verify GLB transforms and lock metadata after import. |
| LE-020 · Field Command | Implemented. [Export full Godot 4 campaigns](CAMPAIGN.md) with tactical combat, branching travel and portable checkpoints. | Match all three campaign replays, both dock returns and the final inventory. Reject illegal saves without replacing play. |
| LE-021 · Rainline | Implemented. [Real-time Godot 4 FPS campaigns](RAINLINE.md) with seeded outdoor sites, rain, 14 original models and persistent combat. | Reproduce 1,000 layouts, complete both demo sites, revisit the hub, enforce pass locks and restore a checkpoint. |
| LE-022 · Field Armoury | Implemented. [Foundry models and skins](RAINLINE.md) in every Rainline export. | Exercise 40 assemblies × 15 finishes, cooldowns, inventory, checkpoint migration and offline export parity. |

Keep each level readable as data, keep the checker usable without a browser and preserve an offline path for humans and agents.
