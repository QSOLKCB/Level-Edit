# Level-Edit roadmap

[Workshop guide](README.md) · [AI authoring contract](AGENTS.md)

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
