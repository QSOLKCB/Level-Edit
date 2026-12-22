# LE-022 · Rainline and the Field Armoury

A real-time first-person Godot 4 campaign. Track the cyan transmitter across an open, rain-swept upland. The gold case holds health and spare ammunition. The twin lime posts mark the exit.

## First run

1. In **World Builder**, use **Two-site combat demo** for Ridge and Headwater. Or load **Black Current** and choose **This world · FPS ZIP** for a branching four-site run. Both buttons use the terrain seed beside them. Keep 21021 for the reference run.
2. Extract into a new directory, import `project.godot` into Godot 4 and press F5. Click once to capture the mouse. The first click never fires.
3. Use E at the cyan relay. Clear the drones. Use E at the lime arch and choose a numbered connection. In Black Current, return to the dock from both branches to unlock the vault. Each departure awards that site's pass, including for the link being chosen.
4. At the final arch, E completes the campaign. N restarts. A restart leaves your manual checkpoint intact.

| Control | Action |
| --- | --- |
| WASD, mouse, Esc | Move, look, pause and release the mouse |
| Left click, hold right | Fire, focus |
| 1–9 or mouse wheel, R | Switch weapon, reload |
| Tab, C | Open or close the armoury, cycle paint |
| X | Short pulse within 3.5 metres, even with empty magazines |
| E | Use a relay, recover a case, open or cancel the link menu |
| 1–7 in the menu | Follow an unlocked link |
| P | Toggle rain |
| K, L | Save locally, load at the current site's landing |

Break contact with copper runners, move behind cover during sentry wind-up and step away from a heavy's locked position. The HUD points to the next objective and warns of incoming attacks. The radius of the playable clearing is 39 metres. Crossing the storm perimeter returns you to the landing. Hut doors align north to south. Towers are landmarks with solid service cores.

## Field Armoury

Tab pauses combat even during a reload. Click a model, part or swatch. Drag across the preview to rotate. Up and down cycle weapons, left and right change finish. O switches optics, F changes the front and B toggles the Kestrel stock. Tab or Esc returns to the previous capture state. Numbered links take priority at an exit.

| Slot | Model | Magazine + reserve | Damage | Range (m) | Seconds between shots |
| --- | --- | --- | --- | --- | --- |
| 1 | Swift S6 | 6 + 30 | 1 | 32 | 0.22 |
| 2 | Tern P4 | 4 + 16 | 2 | 19 | 0.46 |
| 3 | Kestrel C9 | 12 + 36 | 1 | 36 | 0.16 |
| 4 | Heron H8 | 5 + 15 | 2 | 24 | 0.52 |
| 5 | Osprey R7 | 8 + 24 | 1 | 48 | 0.32 |
| 6 | Puffin P6 | 10 + 30 | 1 | 21 | 0.18 |
| 7 | Kingfisher K7 | 7 + 21 | 2 | 39 | 0.38 |
| 8 | Ibis I8 | 9 + 27 | 1 | 43 | 0.24 |
| 9 | Peregrine S9 | 3 + 9 | 4 | 85 | 0.95 |

These are Rainline gameplay values. All nine start unlocked with separate magazines. Each cache adds one full magazine to each reserve. Swapping weapons keeps the current cooldown. Cosmetics preserve stats and ammunition. Swift starts in Breakwater and Tern in Crucible. Each weapon remembers its own choices for the run. K writes them to the checkpoint. N starts fresh.

## How worlds become outdoor sites

Rainline starts a fresh run from a verified world. It keeps the level order, names, start, finish, directed links, pass requirements and each Director roster, including repeated roles. Movement worlds have no enemies. Each site gets one relay, one supply case and an arch. The outdoor generator replaces grid walls, tile gates, patrol paths and ambush zones. For exact grid geometry, turns and portable journey playback choose [Field Command](CAMPAIGN.md).

The terrain seed is an unsigned integer from 0 through 4294967295. Site index is added modulo 2³². An integer recurrence `(1664525 × state + 1013904223) mod 2³²` places the stations, cover and vegetation. The generator reserves the central lane and cross path to the relay. The seed fixes layout. Frame timing, mouse input and combat physics are real-time. Route validation does not guarantee combat survival.

The player keeps health, weapon, magazines and reserves. A site remembers relay activation, cache use and every drone's remaining health. Positions and wind-ups reset on return or load. Checkpoints use `user://rainline-3-<world revision>-<seed>.json` and the `rainline/3` format. If no new save exists, L can read a matching LE-021 checkpoint. It preserves Swift and Tern ammunition and supplies the seven new weapons at starting capacity. K writes a separate file and leaves the earlier checkpoint intact. Restoring validates the revision, seed, route, prior clearances, inventory bounds and per-site records before replacing play. This is local save validation, not anti-cheat. Tactical journeys remain untouched.

## Tools

```sh
./level-edit world examples/rainline.world.json --format rainline --seed 21021 --asset > rainline.zip
./level-edit world examples/current.world.json --format rainline --seed 42 --asset > current-fps.zip
```

Check exit zero. Use fresh output paths. The API operation `world` and MCP tool `level_edit_world` accept `format: "rainline"` and an optional integer `seed`. The SDK helpers are `await client.rainline(world, 42)` in JavaScript and `client.rainline(world, 42)` in Python. Decode the result's base64 content as ZIP bytes. Its target is `godot-rainline`. Combining a tactical journey with this format, or specifying a terrain seed for another format, is rejected.

The generated scene embeds the roster, graph and compressed mesh library. No network, external model import, Python or plugin is required to play. The transparent weapon viewport uses the original hip and optic camera poses, independent of terrain depth.

## Artwork and verification

The [Foundry snapshot](https://github.com/QSOLKCB/WEAPON-MODEL-FOUNDRY/tree/4b53549ec576ed1c095efe66a33c7982f807aa0e) supplies the published Blender models, five classic finishes per family and ten WMF-003A panels. Original art © QSOL-IMC, Apache-2.0. With that checkout beside this repo, run `python3 tools/foundry.py ../WEAPON-MODEL-FOUNDRY --check` to reproduce the decoded payload. Omit `--check` to rebuild `rainline/foundry.bin`. The importer verifies the source files, quantises 63,584 input triangles to 0.02 mm and packs their indices. Godot reconstructs flat normals, projects paint across the family bounds and generates the 256 × 128 panels with the original grain and material settings. Lighting differs from the Foundry viewer.

The original Antigravity return archive had SHA-256 `068b339c665c13715b6e87ae0529610b6f5ae81d1560d6c258255c75454a58ad`. The 14 model definitions in `rainline/art.json` contain 9,961 triangles after baking. Local coordinates are millimetres, up +Y and front +Z. The compiler checks bounds, triangle budgets, signal colours, face area and protected walk lanes.

Run `python3 tools/rainline.py` after editing the art or the GDScript in `rainline/`. Commit the regenerated `src/rainline-data.js`. Use `python3 tools/rainline.py --check` to compare decoded data across compression library versions. Run `python3 tests/rainline.py` with Godot 4 and Bun or Node on PATH. Use `--render` with a display to capture the landing, hut, armoury and focused view. Tests sample 1,000 deterministic layouts, drive real collision rays and combat, and exercise checkpoints, returns and pass locks. The tests reposition the player to exercise individual interactions. They do not measure difficulty or performance.
