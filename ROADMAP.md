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

Keep each level readable as data, keep the checker usable without a browser and preserve an offline path for humans and agents.
