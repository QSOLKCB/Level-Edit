# LE-022 · Rainline and the Field Armoury

A real-time first-person Godot 4 campaign. Track the cyan transmitter across an open, rain-swept upland. The gold case holds health and spare ammunition. The twin lime posts mark the exit.

## First run

1. In **World Builder**, choose **Preview terrain** to inspect a site. Set **Export terrain** to Classic or Watershed. Use **Two-site combat demo** for Ridge and Headwater. Or load **Black Current** and choose **This world · FPS ZIP** for a branching four-site run. Both buttons use the terrain seed beside them. Keep 21021 for the reference run.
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
| M | Toggle locally generated sound effects, initially muted |
| V | Toggle low motion |
| K, L | Save locally, load at the current site's landing |

Break contact with copper runners, move behind cover during sentry wind-up and step away from a heavy's locked position. The HUD points to the next objective and warns of incoming attacks. The radius of the playable clearing is 39 metres. Crossing the storm perimeter returns you to the landing. Hut doors align north to south. Towers are landmarks with solid service cores.

## Field Kit

Three alerts can appear together to the right of the HUD. The icons and text work with sound off. Outside the armoury, press **M** for sound or **V** for low motion, even while paused.

| Alert | When it appears | Optional sound |
| --- | --- | --- |
| Cyan check · Relay live | First activation on a site, for 2.6 seconds | Rising sweep |
| Amber square · Mag empty | Last round or empty weapon equipped. Reload with R, swap or use X if out of reserves. | Dry click on the last round and each accepted empty trigger pull |
| Coral triangle · Incoming | A drone winds up. Back away from runners, take cover from sentries or step aside from heavies. | Descending warning at wind-up |

Low motion hides rain, visual recoil and the damage flash. P still sets your rain preference for full motion. Manual look, aiming and combat timing stay unchanged. Sound and motion choices survive restarts, travel and loads in this session. A new launch starts muted with full motion. No samples or downloads are needed.

Tern Low and Kestrel Irons sit 12 pixels lower in focus on the 1280 × 720 canvas. The camera and shot ray stay centred. All nine families retain the original parts, finishes and checkpoint IDs.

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

The player keeps health, weapon, magazines and reserves. A site remembers relay activation, cache use and every drone's remaining health. Positions and wind-ups reset on return or load. Classic checkpoints use `user://rainline-3-<world revision>-<seed>.json` and the `rainline/3` format. If no new save exists, L can read a matching LE-021 checkpoint. It preserves Swift and Tern ammunition and supplies the seven new weapons at starting capacity. K writes a separate file and leaves the earlier checkpoint intact. Restoring validates the revision, seed, route, prior clearances, inventory bounds and per-site records before replacing play. This is local save validation, not anti-cheat. Tactical journeys remain untouched.

## Terrain preview

In World Builder, choose a demo site or one of the sites in the active world. The preview and both ZIP buttons share one seed and terrain choice. Selecting a site changes the comparison and the source of **Save terrain JSON**. Choose **Two-site combat demo** for Ridge and Headwater or **This world · FPS ZIP** for your own world. Previewing never advances a journey.

**Classic** is the default, with the original flat ground and placement sequence. **Watershed** keeps the stations and lanes, grows reeds along a shallow south-draining channel and adds two crests with level hut pads. Water is a terrain material. There is no fluid simulation. Both sides use the same 39 m storm perimeter. Watershed uses `rainline/4` at `user://rainline-4-<world revision>-<seed>.json`. Each mode rejects the other's saves. Use Classic for existing saves, including LE-021 migration.

`le-terrain/1` records the checked world revision in `base`, the selected seed, mode in `terrain`, grid dimensions and all sites in world order. Each site carries its ID, name, wrapped seed, mode and `[kind,x,z]` placements in metres. North is −Z and east is +X. The landing is (0,24). Classic returns empty `heights` and `channel` arrays. Watershed stores 49 × 49 heights in integer millimetres, starting at (−48,−48) in 2 m steps across X then Z, and one channel X coordinate per row in metres. These same arrays drive four rendered patches and the collision triangles. The diagonal joins each cell's northeast and southwest corners. The preview omits drones, weather and scenery outside the perimeter.

## Tools

```sh
./level-edit world examples/rainline.world.json --format rainline --seed 21021 --asset > rainline.zip
./level-edit world examples/current.world.json --format rainline --seed 42 --asset > current-fps.zip
./level-edit world examples/rainline.world.json --format rainline --terrain watershed --preview --raw > sites.json
./level-edit world examples/rainline.world.json --format rainline --terrain watershed --asset > watershed.zip
```

Check exit zero. Use fresh output paths. The API operation `world` and MCP tool `level_edit_world` accept `format: "rainline"` and optional `seed`, `terrain` and boolean `preview`. Choose `classic` or `watershed`. Use `preview: true` to inspect sites before exporting. The CLI rejects `--preview` with `--asset`. The SDK helpers are `await client.rainline(world, 42)` in JavaScript and `client.rainline(world, 42)` in Python. Decode the result's base64 content as ZIP bytes. Its target is `godot-rainline`. Combining a tactical journey with this format, or specifying a terrain seed for another format, is rejected.

The generated scene embeds the roster, graph and compressed mesh library. No network, external model import, Python or plugin is required to play. The transparent weapon viewport uses the original hip and optic camera poses, independent of terrain depth.

## Artwork and verification

The [Foundry snapshot](https://github.com/QSOLKCB/WEAPON-MODEL-FOUNDRY/tree/4b53549ec576ed1c095efe66a33c7982f807aa0e) supplies the published Blender models, five classic finishes per family and ten WMF-003A panels. Original art © QSOL-IMC, Apache-2.0. With that checkout beside this repo, run `python3 tools/foundry.py ../WEAPON-MODEL-FOUNDRY --check` to reproduce the decoded payload. Omit `--check` to rebuild `rainline/foundry.bin`. The importer verifies the source files, quantises 63,584 input triangles to 0.02 mm and packs their indices. Godot reconstructs flat normals, projects paint across the family bounds and generates the 256 × 128 panels with the original grain and material settings. Lighting differs from the Foundry viewer.

The original Antigravity return archive had SHA-256 `068b339c665c13715b6e87ae0529610b6f5ae81d1560d6c258255c75454a58ad`. The 14 model definitions in `rainline/art.json` contain 9,961 triangles after baking. Local coordinates are millimetres, up +Y and front +Z. The compiler checks bounds, triangle budgets, signal colours, face area and protected walk lanes.

Run `python3 tools/rainline.py` after editing the art or the GDScript in `rainline/`. Commit the regenerated `src/rainline-data.js`. Use `python3 tools/rainline.py --check` to compare decoded data across compression library versions. Run `python3 tests/rainline.py` with Godot 4 and Bun or Node on PATH. Use `--render` with a display to capture the landing, hut, armoury and focused view. Tests sample 1,000 deterministic layouts, drive real collision rays and combat, and exercise checkpoints, returns and pass locks. The original interaction tests reposition the player. The continuous walk and camera survey below run in separate processes.

## Terrain evidence

At seed 21021 Ridge has its relay at (−6,0) and cache at (4,16). Headwater uses seed 21022 and mirrors their X positions. Both arches sit at (0,−24). The [merged control](https://github.com/QSOLKCB/Level-Edit/commit/5a6997dfd1b6bcf182ce2b5a4c9b911b09015b6b) produced a 353,752-byte flat project. Its 1,000 placement lists (compact JSON plus LF per seed, 0–999) hash to `49686f3a4dfb94fa0505a3e277ee0ddbcd302b3f77d3b902fd3f8260f501218b` in Godot and the Classic preview.

Run `bun tests/terrain.cjs` for the 1,000-seed sweep in each mode. The test sweeps the 0.32 m player radius against solid footprints, checks 3 m spawn clearance, the main corridor, both huts, cache and relay approaches and passage through the arch. Added obstructions must fail. The first Watershed prototype exceeded 45° on 62 seeds starting at seed 80 near (−14,−8). Fading the north crest before the hut pad reduced the worst triangle to 39.79° including a buffer around the storm perimeter. Each reference channel drops 84 mm every 2 m along X = ±14 m from Z = −36 to +36 m, a 3.024 m fall.

**Continuous walk.** The [controller test](tests/engines/traverse.gd) uses WASD input at 60 physics ticks per second, scripted aim and real weapon cooldowns. It clears six drones, collects both caches, uses both relays and walks through both arch openings to activate them. The original project, Classic and Watershed each finished in 1,280 movement ticks, 128 m total with zero stuck ticks. Each campaign ended at 100 HP. Only normal link travel changes sites. A separate checkpoint round trip follows the finish. On Watershed, 2,326 Ridge and 2,338 Headwater ground hits agreed with triangle interpolation within 1 mm. This covers the reference walk, not every route or combat policy.

**Scripted views.** Run `python3 tests/rainline.py --render` for captures and `build/rainline-survey.json`. The [camera survey](tests/engines/survey.gd) pauses combat and hides rain. A separate 76° camera sits 1.62 m above local ground at 12 centreline and four flank poses. After two warm-up frames at each pose it samples three frame intervals and draw counts. Following [GameTricks](https://github.com/QSOLKCB/GameTricks/blob/e5590358f1427542ea8c4a4abe25a349e7e21522/tests/visibility.test.js), each pose classifies five marker points by frustum then static collision ray. The counts measure sight lines to the cache, relay, arch and tower tops. Foliage, drones and screen coverage are outside this measure.

| Site | Peak slope | Plants / cover | Clear / blocked / outside | Median draws | Frame p50 / p95 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Ridge Classic | 0° | 43 / 24 | 41 / 5 / 34 | 376.5 | 34.32 / 40.54 |
| Ridge Watershed | 31.79° | 56 / 20 | 40 / 5 / 35 | 305 | 41.16 / 55.93 |
| Headwater Classic | 0° | 46 / 21 | 41 / 5 / 34 | 385 | 34.90 / 40.70 |
| Headwater Watershed | 28.97° | 57 / 18 | 40 / 5 / 35 | 304.5 | 39.98 / 46.13 |

Peak slope considers both triangles of cells centred inside the perimeter. Plants count rush clusters and firs. Cover counts huts, towers, rocks and logs. The single lost sight line per site was a tower leaving the frustum. Clear views of cache, relay and arch stayed at 5, 7 and 12 respectively. Timings are one local run on Godot 4.5.1, 1280 × 720, Xvfb, OpenGL Compatibility, Mesa 26.2.4 llvmpipe. Watershed reduced draw calls while increasing software frame times. Hardware performance is unmeasured. Timing never affects exports or pass criteria.

The [border check](tests/engines/borders.gd) follows [3D Lab](https://github.com/QSOLKCB/3DLab/blob/8c5623ec22029657bf5d4cb6fd26a406a0a44343/tests/terrain.test.js). All 104 paired vertices per site matched in position, normal and colour. Altering each attribute separately identified the first mismatch at vertex 7. At centreline Z = 24, 4 and −12 the four patches and one welded reference surface differed by zero pixels above 8/255 per RGB channel on both sites.
