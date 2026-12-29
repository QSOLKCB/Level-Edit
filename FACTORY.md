# LE-013 · The Factory

Run a reproducible job on the local engine. A workload is a JSON document, so an agent can prepare a batch without access to GitHub or a model service. [Example job](examples/factory.json) · [Job schema](schemas/factory.json) · [API](API.md) · [SDKs](SDK.md)

## Try it in the editor

Open **AI handoff → Factory · Run a batch**. The default job makes 12 editable plans and tests 24 agents on each. Select a row to inspect the shortest legal route. Download the plan and its matching Director layout separately. **Open in editor** loads just the plan as one undoable edit. Use Director to import its layout.

**Test current map** takes a copy of the draft and uses the standard Director suggestion. Use a simulation job with an explicit layout to test authored encounters. **Pause** finishes the active rows. Change worker count and resume in the same tab. Changing the workload inputs starts a new experiment. **Job** downloads the inputs and **Report** saves the rows and timings. Use CLI checkpoints for recovery after closing the tab. The standalone Level-Edit.html embeds its workers. For the multi-file source use a local HTTP server or Pages for parallel runs.

## CLI

Run from a checkout or extracted kit. Use Bun 1.4.5 or substitute `node cli/level-edit.cjs` with Node 24. Each command emits a JSON document. Choose a new directory for a new run.

```sh
./level-edit factory run examples/factory.json --workers 4 --checkpoint run-42 --limit 5 > partial.json
./level-edit factory run examples/factory.json --workers 2 --resume run-42 > complete.json
./level-edit factory benchmark examples/factory.json --workers 4 > benchmark.json
```

The first command commits five rows. The second reuses those rows and runs seven more. A completed resume executes zero tasks. A complete run should produce **190 wins in 288 trials** for this example. Compare `result.receipt` between runs. Timing varies by machine.

### Job fields

All jobs require `format: "le-factory/1"` and exactly one mode. Give the CLI a file or `-` for stdin. No job field is interpreted as a file path.

| Mode | Additional fields | One task |
| --- | --- | --- |
| `generate` | `count`, `seed`, `agents`, `size`, `style` | Seed i generates an editable plan, a checked Director layout and a simulation. |
| `simulate` | `count`, `seed`, `agents`, `map`, optional `layout` | A cohort of consecutive agent seeds on one supplied map. |
| `requests` | `requests` | One inline [API 1.0.0](API.md) request per row. Preserve IDs and inspect failed rows. |

Generation starts at `seed + index`. The same seed starts each generated map’s simulation cohort. Room grids are compact (3 × 2), standard (4 × 3) or large (6 × 4). A depth-first traversal links chambers. Two gates divide the route into three regions. Place each relay on the accessible side of its gate and keep any extra connections within a region. Both gates become survey checkpoints. Director checks the route before placing a light, standard or intense encounter.

Simulation uses `seed + index * agents` so adjoining rows partition a single stream. All seed arithmetic wraps at 2³². For example, run the following JSON to simulate 1,000 agents across 10 parallelisable tasks.

```json
{"format":"le-factory/1","mode":"simulate","seed":42,"count":10,"agents":100,"map":{"format":"le/1","name":"Hall","rows":["#########","#S.....E#","#########"]}}
```

Use 1–1,000 tasks, 1–1,000 agents per simulation, an unsigned 32-bit first seed and 1–8 workers. One worker runs in process. The default is one for CLI runs and two for benchmarks. A benchmark requires at least two tasks and two workers. Large workloads can take time. The job limit is 4,000,000 UTF-8 bytes and the compact result rows are limited to 32,000,000 bytes in total. Split larger batches or use the streaming CLI `batch` command for independent API calls.

### Recovery and receipts

Only `--checkpoint DIR` and `--resume DIR` write checkpoint files. Use a local filesystem supporting hard links, an existing parent and one writer. Keep reports outside the directory. Each row is flushed to a temporary file then published with an exclusive hard link. A process interruption leaves complete row files and possibly temporary files that the reader skips. Reissue the original job with `--resume DIR`. Missing indices run again. Damaged rows and mismatched inputs fail before any new task runs. Keep the original job file and software revision. The checkpoint contains a job fingerprint and rows, not a backup of the input.

`--limit N` schedules up to N additional missing indices. Check `result.complete` even for exit 0. Rows are sorted by their original zero-based index. API rejections remain in place with their issues and count as completed. The CLI returns the highest row exit code. Input or storage errors return an error envelope and exit 2. Internal failures stop the run with exit 3.

SHA-256 covers canonical JSON. The job ID covers the Factory version, API version and job. Each digest binds the job ID, row index and payload. The receipt covers the job ID and ordered digest list. Timing, completion order, worker count and reuse statistics are separate. Receipts detect accidental drift. Use only trusted checkpoints. A benchmark runs the same job serially and in parallel, checks matching receipts and reports wall time, tasks per second and speedup. Both timings include worker startup, data transfer and hashing. Small workloads may favour one worker.

When resuming an in-memory result, keep the entire original `result`. The job, row order, digests, receipt, completion flag and summary must agree. In a [Workbench](WORKBENCH.md) requests job each row can replay a saved bundle. The recovery test kills a two-worker process after committed rows appear and resumes with three workers. It compares every row with a fresh serial run, including one deliberately rejected review.

## SDK examples

```js
import {readFileSync} from 'node:fs';
import {Client} from './sdk/javascript/index.mjs';
const job = JSON.parse(readFileSync('examples/factory.json', 'utf8'));
const client = new Client();
const partial = await client.factory(job, {workers: 2, limit: 5});
const full = await client.factory(job, {workers: 4, previous: partial.result});
console.log(full.stats.reused, full.result.receipt);
console.log((await client.benchmark(job, {workers: 4})).stats);
```

JavaScript also accepts an AbortSignal as `signal` and an `onProgress` callback receiving the completed index, done and total. A paused run returns its committed rows. The browser SDK exposes the same methods on `LevelEditSDK.Client`.

```python
from pathlib import Path
import json
from sdk.python.leveledit import Client

job = json.loads(Path('examples/factory.json').read_text())
client = Client(timeout=300)
part = client.factory(job, workers=2, checkpoint='python-run', limit=5)
full = client.factory(job, workers=4, resume='python-run')
print(full['stats']['reused'], full['result']['receipt'])
print(client.factory(job, workers=4, benchmark=True)['stats'])
```

Run `bun tests/factory.cjs` and `python3 -S tests/factory.py` in the checkout to check 1,000 generated routes, 1,000 ordered simulations, mixed requests, checksum rejection and recovery after killing a running process.
