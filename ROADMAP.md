# Level-Edit roadmap

[Workshop guide](README.md) · [AI authoring contract](AGENTS.md)

| Mission | Design goal | Acceptance check |
| --- | --- | --- |
| LE-001 · The Cartographer | Published. Author a two-relay level, inspect it and walk the route offline. | Independently check shortest paths, repair a broken map, then replay and export from the browser. |
| LE-002 · The Surveyor | Published. Let designers specify minimum path length, optional rooms and forbidden shortcuts. | Explain a failed constraint with the exact coordinates of a counterexample route. |
| LE-003 · The Architect | Implemented. Preserve named rooms, edit a plan with small patches and compare two versions visually. | Reject a patch made against an out-of-date map and undo a valid patch as one change. |
| LE-004 · The Translator | Build an adapter for a specific game, starting with a PhaseOne experiment. | Compare spawn position, corridor clearance and gate order in the target simulation with the source map. |
| LE-005 · The Playtester | Compare predicted routes with recorded player runs. | Show where a player backtracked or took an unplanned shortcut without sending telemetry off-device. |

LE-004 onwards are proposals. Keep each level readable as data, keep the checker usable without a browser and preserve an offline path for humans and agents.
