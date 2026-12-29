# LE-012 · The Toolsmith

Use `await client.rainline(world, 21021)` in JavaScript or `client.rainline(world, 21021)` in Python for a [seeded Godot FPS project](RAINLINE.md). The returned asset contains a base64 ZIP. Each FPS run starts fresh.

Preview [Watershed](RAINLINE.md#terrain-preview) with `await client.rainline(world, 21021, {terrain:'watershed', preview:true})` or `client.rainline(world, 21021, terrain='watershed', preview=True)`. Inspect the returned `le-terrain/1` sites, then omit the preview option to export that layout. Omit both options to keep Classic.

**Godot campaigns** · Use `await client.godotCampaign(world, journey)` in JavaScript or `client.godot_campaign(world, journey)` in Python. Omit the journey to start fresh. [ZIP decoding and verification](CAMPAIGN.md)

The JavaScript and Python clients share [Level-Edit API 1.0.0](API.md). They run offline on a checkout or an extracted AI kit. Keep the kit together so the clients can find the engine. No package installation, tokens or server are needed.

## Replay a review

Use `await client.workbench(review)` in JavaScript or `client.workbench(review)` in Python. Pass a parsed [review request](WORKBENCH.md) or the returned bundle. For the outer receipt use `client.run` with `api`, `op` set to `workbench` and the same `review` value.

## Batch generation and simulation

Both clients expose [Factory jobs](FACTORY.md). Use `await client.factory(job, {workers: 4})` in JavaScript or `client.factory(job, workers=4)` in Python. Read `result.complete`, each row’s API reply and the ordered receipt. Execution timing lives under `stats`.

## Run matching examples

From the project root with Bun 1.4.5 and Python 3.10 or newer on PATH, run these commands.

```sh
bun sdk/javascript/example.mjs
uv run --offline --no-project python sdk/python/example.py
```

Plain `python3 sdk/python/example.py` works as well. Both [JavaScript](sdk/javascript/example.mjs) and [Python](sdk/python/example.py) load Cinder Exchange, rename a copy to Cinder Trial, validate the original and simulate the renamed copy. Expect 76 steps, 5 wins in 24 attempts starting at seed 42 and matching receipts. The new name changes the revision.

## A first edit

Save the JavaScript as `trial.mjs` at the kit root. Run `bun trial.mjs`.

```js
import {Level} from './sdk/javascript/index.mjs';

const base = await Level.load('examples/cinder.plan.json');
const patch = await base.patch([
  ['room', 9, [7, 6, 3, 3, 'Pump annex']],
  ['tile', 8, 7, '~']
]);
const preview = await base.preview(patch);
const trial = await base.apply(patch);
console.log(preview.cells, await base.compare(trial));
const layout = await trial.direct({style: 'standard'});
const report = await trial.prove({layout, target: 65});
console.log(report.improved, report.reason, report.validation.routes);
```

Save the equivalent Python as `trial.py`. Run `python3 trial.py` from the kit root.

```python
from sdk.python.leveledit import Level

base = Level.load('examples/cinder.plan.json')
patch = base.patch([
    ['room', 9, [7, 6, 3, 3, 'Pump annex']],
    ['tile', 8, 7, '~']
])
preview = base.preview(patch)
trial = base.apply(patch)
print(preview['cells'], base.compare(trial))
layout = trial.direct(style='standard')
report = trial.prove(layout=layout, target=65)
print(report['improved'], report['reason'], report['validation']['routes'])
```

A Level snapshots JSON data. Use `new Level(source)` in JavaScript or `Level(source)` in Python for an in-memory document. Loading does not imply validation. Use `validate()` before publishing. The `source` property gives a separate copy. A patch targets the exact source revision. Preview checks it and returns a diff. Apply checks it again and returns a new Level. No SDK method writes to the source file. After editing, generate a new encounter layout for the new map revision.

## Client choices

| Host | Entry point | Execution |
| --- | --- | --- |
| JavaScript modules | `import {Client, Level} from './sdk/javascript/index.mjs'` | Bun or Node 24, in process |
| CommonJS | `const {Client, Level} = require('./sdk/javascript/index.js')` | Same engine and classes |
| Browser | `const {Client, Level} = globalThis.LevelEditSDK` | Already available in the editor. For your own page load the standalone script below |
| Python | `from sdk.python.leveledit import Client, Level` | Standard library bridge to the bundled CLI |
| Python outside the checkout | Add the absolute `sdk/python` directory to PYTHONPATH and use `from leveledit import Client, Level` | CLI path is resolved from the package location |

Python looks for Bun, then Node. Set `client = Client(runtime='/path/to/bun', timeout=60)` to select a binary and timeout in seconds. Use `client.level(source)` or `Level.load(path, client=client)`. A single request starts one process. Batch sends all records to one process with a shared timeout (default 120 seconds). For long jobs use smaller batches or a longer timeout. The SDK buffers each batch in memory. Use the [CLI batch command](API.md) for unbounded streaming.

## Embed in a browser

Run `python3 tools/build.py` and copy `build/LevelEditSDK.js` next to your page, or use the script at the root of the extracted kit. This file contains the engine and SDK. It works without the editor. Open the page as a local file, on localhost or over HTTPS for Web Crypto. No external requests are needed.

```html
<pre id="route"></pre>
<script src="LevelEditSDK.js"></script>
<script>
  const map = {format:'le/1', name:'Hall', rows:['#####','#S.E#','#####']};
  const hall = new LevelEditSDK.Level(map);
  hall.validate().then(result => {
    document.getElementById('route').textContent = result.route;
  });
</script>
```

The page displays `EE`. Use `Level.fromJSON(text)` with a file picker's `await file.text()`. JavaScript `Level.load(path)` uses the local filesystem in Bun or Node. Browser simulations run on the calling thread. Use the CLI for long sweeps.

## Operations and evidence

JavaScript methods that query the engine return promises. Python methods block until the CLI returns. The clients accept the same JSON field names and distinguish omitted options from null. Supply finite JSON data with string object keys. See the [command table](API.md#command-reference) for limits, optional fields and targets.

| Task | Both SDKs |
| --- | --- |
| Discover | `client.capabilities()`, `client.schema('plan')` |
| Check and compile | `level.validate()`, `level.inspect()`, `level.compile()`, `level.revision()` |
| Edit | `level.patch(ops)`, `level.preview(patch)`, `level.apply(patch)`, `level.compare(other)` |
| Connect to PhaseOne | `level.export()` returns a checked phaseone/1 document |
| Review a walk | `level.review(run)` |
| Arrange encounters | `level.direct()`, `level.encounters(layout)` |
| Inspect combat | `level.combat(recording)`, `level.debrief(recording)`, `level.rewind(recording, turn)` |
| Test alternatives | `level.pathfind()`, `level.simulate()`, `level.balance()`, `level.prove()`, [`level.evolve()`](EVOLUTION.md), `level.recommend()`, `level.versus(layout, challenger)` |

Use an options object in JavaScript and named options in Python. For example, `await level.simulate({agents:1000, seed:42})` and `level.simulate(agents=1000, seed=42)` return the same result. An unchanged Cinder Exchange with the default layout produces 393 wins in 59,191 turns. Check `improved` before adopting a change and inspect per-route regressions.

**Keep the receipt** with `await level.request('simulate', {agents:24, seed:42})` or `level.request('simulate', agents=24, seed=42)`. This returns the complete API reply with its exit status. Compare identical requests, including IDs and explicit defaults.

- `client.run(request)` passes through a complete versioned request. `client.request` adds the API version to an operation and its fields. `level.request` also binds the current map.
- `client.batch(requests)` preserves order and returns full replies, including failed rows. Check each `ok` flag. Use [examples/requests.jsonl](examples/requests.jsonl) as sample data.
- `client.call`, `level.call` and named engine methods return the result or raise `LevelEditError` with `code`, `issues` and `reply`. A stale patch returns `STALE`. Request a fresh source and review the change again. A failed survey retains the witness in the reply report. Python raises `TransportError` if the runtime cannot start, times out or returns an invalid response. File, JSON and local argument errors use the host language's exceptions.

In the editor, choose **AI handoff → API & SDKs · Try a request**. Download the request, select a language and copy the replay code. The snippet reads request.json as data. It runs against the supplied map, independent of later changes to the browser draft.

## Verify locally

Run a [campaign brief](DESIGN.md) with `await client.design(brief)` in JavaScript or `client.design(brief)` in Python. Check for an empty candidates array before choosing a campaign. To change the 24 validation agents, use `await client.design(brief, {validationSeed: 20001})` or `client.design(brief, validation_seed=20001)`. Compare `selected` and `validation` separately. The validation group cannot include any of the search seeds 101–106.

Use the [World Builder](WORLD.md) with `await client.world(world, journey)` in JavaScript or `client.world(world, journey)` in Python. Omit journey to start fresh. Feed the returned solution back as the second argument to verify completion.

Run `python3 -S tests/sdk.py`. The Python suite also launches the JavaScript suite, checks all 25 named operations and compares 1,000 individual agent replies, failures and Unicode handling. To exercise the browser and both extracted examples, run `python3 tools/pack.py` before the existing browser suite.

## 3D exports

Preview a target with `await level.export({format:"glb", summary:true})` or `level.export(format="glb", summary=True)`. [The Interchange](EXPORT.md#the-interchange) returns the compiled map revision, spawn, relay events, unsupported fields and expected losses. Omit the summary option to generate the file.

[The Exporter](EXPORT.md) accepts `await level.export({format:"godot"})` or `level.export(format="godot")`. Choose godot, three or glb. Decode the content according to encoding and compare sha256 with the file digest. An omitted format returns the legacy PhaseOne proof.
