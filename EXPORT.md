# LE-019 · The Exporter

For complete worlds, choose **Godot 4 · Campaign ZIP** in World Builder. [Field Command](CAMPAIGN.md) includes combat and the current journey. The instructions below cover individual maps.

Use **3D export · PhaseOne** on a map that passes its survey. In World Builder choose **3D export · This map** for the current stage. Rotate the cutaway or step through the route to see the relay locks change. **Next event** visits activations, gate crossings and the exit. All downloads begin at the original spawn, even after scrubbing. Keep the editable source separately.

| Target | Output | How to play or inspect |
| --- | --- | --- |
| Godot 4 | .tscn | Copy into a project, open the scene and press F6. No plug-in required. |
| Three.js | .mjs | Pass a local Three.js module to createLevel or mount. |
| Blender / glTF 2.0 | .glb | Import a static scene with a Spawn camera and lock metadata. |
| PhaseOne | .phaseone.json | Open the checked map in Relay Lab or use the existing launch link. |

The two engine adapters implement cardinal grid movement. Use W/S to move, A/D to strafe, Q/E to turn and R to reset. Up/down move and left/right turn. Activate the blue A and violet B pads when present. Their matching gates disappear. The green exit opens when every placed relay is active. Amber magma stays blocked. Combat actors, inventory, inter-map travel and saved journeys are outside this single-map format. Use [World Builder](WORLD.md) for a campaign.

## The Interchange

Choose the **target name** to inspect a format without downloading it. Use **Summary JSON** for the report and the **file extension** for the asset. The buttons under the cutaway jump to the exact arrivals in the route proof. Rotating the view, moving the slider or inspecting another target leaves the file's spawn and facing unchanged.

| Target | Coordinates and spawn | Collision and locks | What to keep separately |
| --- | --- | --- | --- |
| PhaseOne | 2,000 mm cells, [X, Z], facing NESW | A 250 mm half-width, four departure edges per step and an arrival event. Relay Lab checks one route. | Player and editable source |
| Godot 4 | 2 m cells, [X, Y, Z] eye, Y up | Grid controller, solid bodies and switchable box shapes. Reset closes the shutters. | Project, map name and room annotations |
| Three.js | Same metres, eye and facing as Godot | Grid controller and visible collider list. Recheck the list after each step. | Host, Three.js and any physics system |
| GLB | Same camera in glTF. Blender imports [X, −Z, Y] with Z up. | Static meshes. A host must interpret the proof and the solid and requires extras. | Controller, collision handling and game state |

East is +X and south is +Z in all four files. For [Cinder Exchange](examples/cinder.plan.json) tile (14, 16) becomes (29000, 33000) mm facing north, or an eye at (29, 1.55, 33) m. In Blender the eye is (29, −33, 1.55). [The Switchback](examples/lock.plan.json) starts at (8, 5) facing south, with an eye at (17, 1.55, 11) m.

| Map | Steps | Relay activations and gate crossings | Exit |
| --- | ---: | --- | --- |
| Cinder Exchange | 76 | b at 24, a at 64, A at 69 | E at 76 |
| The Switchback | 57 | a at 17, A at 39, b at 45, B at 51 | E at 57 |

### Read a target report

```sh
./level-edit export examples/cinder.plan.json --format glb --summary --raw
./level-edit export examples/lock.plan.json --format godot --summary --compact
```

Use `summary:true` on an export request. Omitting the format selects PhaseOne. The same survey and route checks apply to reports and files. Keep `--summary` separate from `--asset`. The browser saves the raw `le-interchange/1` report. Omit `--raw` in the CLI for the API envelope and receipt.

- `mapRevision` identifies the compiled grid with annotations and survey. `spawn.cell` is zero-based. `spawn.position` uses the target's units and axis order. `blender.spawn` gives the converted camera position for GLB.
- `gates.A` and `gates.B` count gate tiles. Each `events` entry gives the step, arrival cell, tile and resulting relay mask. Lowercase activations set bits 1 and 2 permanently. Uppercase crossings leave them set. The exit opens at `gates.exitMask`, including zero on a map without relays.
- `unsupported` lists input fields omitted as editable fields. The size, corridors and marks of a plan become grid geometry. Room rectangles survive as annotations in the PhaseOne proof, the Three.js scene data and GLB scene extras. Godot embeds the grid and route without author text. Survey rules are checked before export and stay in the source. This is why a plan and its compiled tile map can produce identical assets and different omission lists.
- `losses` also describes the required host and the boundary between a single map and a campaign. For Black Current, open the [world](examples/current.world.json) followed by its [journey](examples/current.journey.json) and export **Godot 4 · Campaign ZIP**. Both World Builder and Field Command replay six visits, 131 turns and 40 HP. Exporting the last map alone starts at the vault entrance.

## Godot first

To use a fresh project with the default example, put [project.godot](examples/project.godot) and your exported scene named `cinder.tscn` together in a new folder. Import that project in Godot 4 and press F5. For an existing game, copy only the scene. Review the embedded GDScript before running a scene from another author.

The root has a Camera3D named Spawn, a light, a WorldEnvironment and a HUD. Terrain uses shared BoxMesh and BoxShape3D resources. Closed gates have StaticBody3D colliders. Opening a gate hides its visuals and disables its collision shape. Reset restores both. The script exposes step(direction), blocked(Vector2i), reset(), cell, mask, facing and won. The supplied player moves exactly one tile at a time. For free movement, use your own controller with the exported static bodies and implement equivalent tile triggers.

## Reproducible exports

From the checkout or extracted AI kit, with Bun available, choose a fresh destination for each file. Check the exit code before consuming it. File redirection can overwrite an existing file.

```sh
./level-edit export examples/cinder.plan.json --format godot --asset > cinder.tscn
./level-edit export examples/cinder.plan.json --format three --asset > cinder.mjs
./level-edit export examples/cinder.plan.json --format glb --asset > cinder.glb
./level-edit export examples/cinder.plan.json --raw > cinder.phaseone.json
```

Use `--asset` for exact file bytes with diagnostics on stderr. Keep it separate from `--raw`, `--json` and `--compact`. Without `--asset` new formats use the JSON result `le-asset/1` with target, extension, mime, encoding, content, bytes and sha256. Verify the count and SHA-256 on decoded bytes. GLB uses base64, text targets use UTF-8. The API receipt covers the request and JSON result. Omitting format keeps the existing phaseone/1 response.

Use `{"api":"1.0.0","op":"export","map":...,"format":"godot"}` with a complete inline map in the API, Factory or local Bridge. The MCP tool is `level_edit_export`. For a loaded SDK level use `await level.export({format:'three'})` or Python `level.export(format='glb')`. Decode with `base64.b64decode(result['content'])` in Python.

## Three.js host

Save a local Three.js ES module alongside the exported file. Serve the directory locally and open an HTML page containing the following. Size the canvas with CSS. Click it to regain keyboard focus.

```html
<canvas style="width:100%;height:75vh"></canvas>
<output></output>
<script type="module">
  import * as THREE from './three.module.min.js';
  import {mount} from './cinder.mjs';
  const label = document.querySelector('output');
  const viewer = mount(THREE, document.querySelector('canvas'), state => {
    label.textContent = state.won ? 'Exit reached' : 'Relay mask ' + state.mask;
  });
  // Call viewer.dispose() when removing the viewer.
</script>
```

For a custom renderer, `createLevel(THREE)` returns root, camera, route, state, colliders, blocked(x,z), step(direction), key(string), reset() and dispose(). Add root to your scene and light it. Read colliders after state changes to omit open gates. When using mount, call viewer.draw() after programmatic movement. The bundled adapter makes no network calls.

## Coordinates and geometry

Coordinates are metres, Y up. Tile (i,j) centres on (2i+1, 0, 2j+1). The eye is 1.55 m high and faces the first route direction. Directions 0–3 mean north (−Z), east (+X), south (+Z), west (−X). The proof uses millimetres and a 250 mm horizontal half-width. Grid movement stays centred. Walls are 3 m high. The floor reaches the outside edges. Adjacent static walls and magma tiles share rectangular solids. Every gate occupies its own full tile.

GLB uses an indexed unit cube with per-node dimensions, materials and transforms. The scene's extras.levelEdit holds the PhaseOne proof. Each mesh node carries extras.solid and extras.requires. A zero requirement is permanent. Hide a node and omit its collider when its nonzero requirement is satisfied, using `(mask & requires) === requires`. Bits 1 and 2 are A and B. The exit requires all placed relays. Decorative bands, beacons and floor detail have no collision. GLB has no embedded gameplay code. Hosts must implement events themselves.

## Verification

```sh
bun tests/translator.cjs
python3 tests/pipes.py
python3 tools/pack.py --samples
python3 tests/engines/run.py --godot
python3 tests/engines/run.py --blender --three ../PhaseOne/src/web/vendor/three.module.min.js --lab ../3DLab
python3 tests/engines/run.py --phaseone ../PhaseOne/build/PhaseOne-Relay-Lab.html
python3 tests/campaign.py
```

Choose any subset of engine flags. CI runs the Godot comparison using `GODOT` or a binary on PATH. The other flags use locally supplied tools. The PhaseOne run requires Playwright with Chromium and the [pinned offline player](ROADMAP.md#le-r001--the-offline-pair). It opens an extracted pair and compares visible cells and relay indicators, including spawn, with the reference walk. It also checks repaired Foundry Bypass.

The comparison starts from the editor's compiled rows and shortest route. An independent Python walk checks the exported spawn, edges and events. The adapters compare actual cells, masks, gate crossings and available moves. At spawn and each relay change they check every cell against Godot physics or Three.js bounding boxes. Blender checks imported mesh bounds, camera direction and all four lock masks. Extra lanes cover all four headings, single relays and an unlocked exit.

Godot also opens two deliberately altered copies of Cinder. A one-cell east shift must fail at step 0, expected (14, 16), observed (15, 16). A skipped b activation must fail at step 24 on (25, 3), expected mask 2, observed 0. Each mismatch must be detected before the clean scene passes.

The [3D Lab](https://github.com/QSOLKCB/3DLab) check loads both `plan/1` and `le/1` via its own validator and runs its flag simulation with persistence disabled. It compares compiled maps, continuous movement sampled at tile centres, relay masks and grid rules. That simulation starts facing north, centres tile (i, j) at (4i, 4j) and uses a 0.34 m half-width. Reaching E takes the flag. Returning home is a separate objective beyond the shared walk.

Generated geometry, adapter code and example maps are original QSOL-IMC work under Apache-2.0. Engine binaries and runtime libraries are supplied separately.
