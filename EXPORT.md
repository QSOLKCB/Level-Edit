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
uv run --no-project python tests/engines/run.py --godot --blender --three ../PhaseOne/src/web/vendor/three.module.min.js
```

The first two tests run in CI. The last test is optional and uses locally installed engines. Choose any subset of its flags. It loads real scenes with Godot, checks stage geometry against Three.js bounding boxes and imports the GLB with Blender. The fixtures exercise all four headings, both relay orders, a lone relay and an unlocked exit. Tested locally with Godot 4.8, Three.js r169 and Blender 4.3.2. Generated geometry, adapter code and example maps are original QSOL-IMC work under Apache-2.0. Engine binaries and runtime libraries are supplied separately.
