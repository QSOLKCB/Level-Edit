# Level-Edit API 1.0.0 · CLI 2.8.0

Run locally from a checkout or the extracted AI kit. Bun 1.4.5 is the tested CLI runtime. No installation step, service, credentials or network connection is required once Bun is available. The standalone HTML exposes the same API through `globalThis.LevelEdit`. In the editor, open **AI handoff → API & SDKs · Try a request** to inspect your current source, edit a request and download either side of the exchange. Closing the dialog discards the experiment.

## Local transports

[The Bridge](BRIDGE.md) adds CLI launchers for MCP over stdio and an optional HTTP service on 127.0.0.1. See `capabilities.result.bridge` for versions, limits and paths. Both use the same API envelopes and engine. The CLI version and discovery metadata changed, so the capabilities receipt also changes.

## First five commands

```sh
bun cli/level-edit.cjs capabilities --compact
bun cli/level-edit.cjs schema plan --raw
bun cli/level-edit.cjs inspect examples/cinder.plan.json
bun cli/level-edit.cjs simulate examples/cinder.plan.json --agents 1000 --seed 42
bun cli/level-edit.cjs batch examples/requests.jsonl
```

On Unix, `./level-edit` is a launcher for the same commands. Use the Bun form if extraction removed executable permissions. The old `bun tools/check.cjs` remains available with its existing flags, unwrapped output and exit behaviour.

See [SDK.md](SDK.md) for both high-level clients, structured exceptions and the standalone browser script.

## Call from JavaScript

```js
const LevelEdit = require('./src/api.js');
const map = require('./examples/cinder.plan.json');
async function inspect() {
  const reply = await LevelEdit.run({api: LevelEdit.version, id: 'cinder', op: 'inspect', map});
  if (!reply.ok) throw new Error(reply.issues[0].message);
  console.log(reply.result.steps, reply.receipt);
}
inspect();
```

The public surface is `version`, `capabilities()` and asynchronous `run(request)`. Only pass JSON values. The input is snapshotted before any async work. Responses contain data, never live engine objects. No operation edits the input file, editor or supplied object. Browser hosts need Web Crypto (offline file, HTTPS or localhost). The engine runs on the calling thread, so use the CLI for long experiments.

## Factory jobs

[Factory CLI and SDKs](FACTORY.md) wrap the 25 API operations. Discover the separate job format in `capabilities.factory`. Use `factory run JOB` for ordered, resumable work or `factory benchmark JOB` for a serial and parallel comparison. A Factory run returns a result plus execution statistics.

## Wire contract

[Request schema](schemas/request.json) · [Response schema](schemas/response.json) · [Examples](examples/requests.jsonl)

```json
{"api":"1.0.0","op":"validate","id":"hall","map":{"format":"le/1","name":"Hall","rows":["#####","#S.E#","#####"]}}
```

- Send a single object with `request [FILE|-]`, or stream independent compact objects with `batch [FILE|-]`. Both default to stdin. Each request contains document values inline. Paths are interpreted only by named CLI subcommands.
- Include the exact API version and operation. Optional string `id` (1–96 UTF-16 units) correlates replies. Unknown operations, fields, versions and invalid options fail explicitly. Discover supported operations, fields and schemas with `capabilities`. Incompatible wire changes require a new major version.
- Replies carry `api`, `op`, `id`, `ok` and `exit`. Unavailable IDs or operations are null. Success adds `result` and `receipt`. Failures include `issues` with stable codes and messages. Preserve coordinates, paths and any validation `report` when repairing failures. Use the issue code for decisions.
- A receipt is lowercase SHA-256 over UTF-8 `Architect.canonical({request, result})` using the supplied values, including ID and explicit options. Object keys are sorted recursively as JavaScript strings, arrays keep order, primitives use JSON.stringify. Defaults are applied in the engine without adding fields to the original request. Receipts allow replays to be compared. They do not authenticate the caller.
- Machine commands default to JSON. `--json` makes this explicit, `--compact` removes whitespace. `--raw` prints just the successful result as JSON and routes errors to stderr. Check the exit status before using redirected files. Use a fresh destination since shell redirection can truncate existing files. `--help` and `--version` print text.
- Batch reads LF or CRLF records in order, including a final line without LF. Blank, malformed, oversized and rejected records get an error reply and processing continues. Each output line is one compact envelope. The process returns the highest exit code seen. No implicit dependencies, rewrites or retries.
- Exit **0** means success, **1** means the engine rejected the content or found no recommendation, **2** means input, usage or protocol error, **3** means internal failure. For example, `STALE` calls for a fresh base, and `NO_IMPROVEMENT` means retain the draft.
- Limits are 100,000 UTF-8 bytes per input document and 512,000 per request or batch line. File inputs include formatting. Embedded document sizes use compact JSON. Output reports may be larger. Each simulation runs 1–1,000 agents, with a turn limit of 8,192 per fight. Other analyses keep the existing fixed cohorts.

## Command reference

Use `level-edit COMMAND` or `bun cli/level-edit.cjs COMMAND`. Each uppercase positional is the corresponding lowercase request key. MAP and OTHER accept a plan or grid. LAYOUT and CHALLENGER accept Director documents. RUN is a walk and COMBAT is a combat recording. A single document may be read from `-`. Numeric flags become JSON integers. Omitted layouts use Director’s standard suggestion, independent of any unsaved browser patrols.

| Command | Result |
| --- | --- |
| `capabilities` | Versions, operations, positional arguments, option types, formats, limits and exits |
| `schema NAME` | Self-contained JSON Schema 2020-12 for plan, level, source, patch, director, run, combat, world, journey, brief, expedition, request or response |
| `validate MAP` | Solver, warnings and survey checks, including witnesses on failure |
| `inspect MAP` | Dimensions, reachability, steps, warnings, editable source and compiled map revisions |
| `compile MAP` | Checked le/1 tile map |
| `revision MAP` | Source digest, including edits that leave the grid unchanged |
| `apply MAP PATCH [--dry-run]` | New source or a preview with changed cells and resulting revision. API field `dryRun` is boolean |
| `compare MAP OTHER` | Two source revisions, shortest lengths and grid, room and source differences |
| `export MAP [--format phaseone or godot or three or glb] [--summary]` | [3D exports](EXPORT.md#the-interchange). PhaseOne remains the default. Set `summary:true` for a checked target report. Use CLI-only `--asset` separately for exact Godot, Three.js or GLB bytes |
| `review MAP RUN` | Recorded walk and detours |
| `direct MAP [--style standard]` | Suggested layout. Styles are light, standard and intense |
| `encounters MAP LAYOUT` | Pressure, cover and patrols |
| `combat MAP COMBAT` | Final player and enemy state |
| `debrief MAP COMBAT` | Combat timeline and comparison |
| `rewind MAP COMBAT TURN` | Prefix ending on a live turn, starting at turn zero |
| `pathfind MAP [--layout FILE] [--via X Y]` | Paired candidate routes. Alternatively use `--avoid X Y`. API value is an [x,y] array |
| `simulate MAP [--layout FILE] [--agents 24] [--seed 1]` | Shortest-route wins, losses, timeouts, turns and win fraction. Seeds increment modulo 2³² |
| `balance MAP [--layout FILE] [--target 65]` | Proposed power and armour settings using stock baseline |
| `workbench REVIEW` | [Capture or verify](WORKBENCH.md) an explicit named apply or design request or a saved le-workbench/1 bundle in `review` |
| `design BRIEF [--validation-seed N]` | [Rank expeditions and evaluate the selected campaign](DESIGN.md#the-second-opinion). Optional request field `validationSeed` starts 24 held-out seeds, default 10101. |
| `world WORLD --format rainline [--seed N] [--terrain MODE] [--preview]` | [Outdoor FPS campaign](RAINLINE.md#terrain-preview). Defaults to seed 21021 and `classic`. Choose `watershed` for relief. Use `--preview --raw` for `le-terrain/1` or `--asset` for the Godot ZIP. |
| `world WORLD [--journey JOURNEY] [--format godot]` | [Verify a campaign and replay a journey](WORLD.md) with per-level relays and passes. Version 2 worlds include combat and derive persistent inventory from the action log. [Godot mode](CAMPAIGN.md) returns a project asset. Add --asset for ZIP bytes. |
| `evolve MAP [--layout FILE] [--target 65] [--pace 25] [--generations 3] [--seed 42]` | [Held-out trade-offs between route diversity, pace and difficulty](EVOLUTION.md) |
| `prove MAP [--layout FILE] [--target 65]` | Proving Ground report for a single encounter change |
| `recommend MAP [--layout FILE] [--target 65]` | Improved layout only if validated |
| `versus MAP LAYOUT CHALLENGER [--target 65]` | Paired comparison across the union of routes |

Targets are percentages of 35, 65 or 90. A successful comparison can report `improved:false`. Inspect per-route regressions and timeouts before accepting any change. Results describe simulated agents. For Cinder, 1,000 standard agents beginning at seed 42 produce 393 wins, 607 losses and 59,191 turns. These are different seeds from Proving Ground validation.

## Agent workflow

Use `inspect.sourceRevision` for a patch base and `inspect.mapRevision` for encounter and walk bases (both fields are under result). Verify a patch with `apply --dry-run`, then export the candidate to a new path and compare before adopting it. After a geometry edit, generate fresh layouts and recheck the survey. Encounter tools require a route and can diagnose a failed survey. Require a successful validate before publishing.

```sh
set -e
map=examples/cinder.plan.json
bun cli/level-edit.cjs apply "$map" examples/annex.patch.json --dry-run
bun cli/level-edit.cjs apply "$map" examples/annex.patch.json --raw > candidate.plan.json
bun cli/level-edit.cjs compare "$map" candidate.plan.json
bun cli/level-edit.cjs direct candidate.plan.json --raw > candidate.director.json
bun cli/level-edit.cjs prove candidate.plan.json --layout candidate.director.json
bun cli/level-edit.cjs export candidate.plan.json --raw > candidate.phaseone.json
```

Schemas describe shape and fixed bounds. Use the engine to check relative coordinates, UTF-16 limits, revision identity, action legality, movement and solvability. The response schema covers the envelope. The result depends on the operation. Refresh bundled schemas after contract changes with `bun cli/level-edit.cjs schema request --raw --compact > schemas/request.json` and the equivalent response command. Run `bun tests/interface.cjs` to detect drift.
