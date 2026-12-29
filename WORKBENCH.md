# LE-R011 · The Agent Workbench

Capture one repair or campaign design review in a local `le-workbench/1` JSON file. Anyone with the same editor or extracted agent kit can rerun it. The file includes your original map or brief and the chosen edits. Review names and text before sharing.

## In the editor

1. Load **Foundry Bypass**, open the failed checkpoint trace at step 7 and preview a wall at (9, 5). Choose **Workbench** before applying the patch. The control takes 14 steps and fails both the minimum and the checkpoint. The repaired plan passes in 20 steps.
2. For a campaign, open **World Builder → Autonomous Architect → Generate & test → Workbench**. The example selects trial 2, changing drone 2 in bay3 from sentry to runner. **Try Ember Line** runs the same example directly.
3. Inspect **Input and evidence** for full IDs, revisions, failures and receipts. **Save bundle** writes the portable file. Use **AI handoff → Agent Workbench → Open JSON** on another machine. **Run again** checks the current bundle. **Full reply** saves the enclosing API response for comparisons.

The editor leaves your draft, undo stack and campaign alone. For the full design report, including individual outcomes and expeditions, keep **Evidence** in the Architect. Use the bundle's exact inner request to regenerate that report with a matching request ID.

## CLI and API

Use a fresh output path. Check each exit status before using the file.

```sh
./level-edit workbench examples/bypass.review.json --raw --compact > repair.json
./level-edit workbench repair.json
./level-edit workbench examples/ember.review.json --raw --compact > design.json
./level-edit workbench design.json
./level-edit schema workbench --raw
```

The [repair](examples/bypass.review.json) and [design](examples/ember.review.json) inputs are ordinary API requests. Run either unchanged with `./level-edit request FILE` to check the corresponding step receipt. In a Workbench call, pass the parsed input or the parsed bundle as the value of `review`.

```js
// LevelEdit is built into the editor. Supply a parsed JSON object.
const reply = await LevelEdit.run({api: '1.0.0', op: 'workbench', review});
if (reply.ok) console.log(reply.result.steps, reply.receipt);
else console.log(reply.exit, reply.issues);
```

[Both SDKs](SDK.md) expose the same operation. In JavaScript use `await client.workbench(review)`, in Python use `client.workbench(review)`. Each returns a bundle and accepts that bundle again. Use `client.run` with the full request to preserve the outer receipt and error envelope.

For [Bridge](BRIDGE.md) call `level_edit_workbench` over MCP stdio with `{review}` as arguments. Keep the inner `api`, `op` and `id` intact. The optional HTTP adapter accepts the full outer API request on `127.0.0.1` only. The editor needs neither transport.

## What replay checks

- **Repair** requires a named `apply` request with the editable source, revision-bound patch and explicit `dryRun: false`. Review checks the source, previews the patch with `dryRun: true`, applies it to a copy and inspects both revised digests. A standard Director layout and 24 simulations on seeds 101–124 follow. The sample has 22 clears. These simulations describe one encounter setup. The survey determines whether the repair passes.
- **Design** requires a named `design` request with a complete brief and explicit `validationSeed`. The bundle includes the trial budget, generation seeds, training group, edits, rejected trials, revisions and selected witness. The winner's journey must finish when replayed through `world`. Ember Line uses all six trials, including three repairs and two rejected drafts. Validation yields 7/24 clears starting at 10101 and 6/24 starting at 20001, with the same trial 2 selected. An empty shortlist records no selection, no journey and zero validation runs.
- Step IDs, exit codes and successful SHA-256 receipts are ordered. A rejected control records its issues. The engine derives the steps again from the request and compares the complete bundle as canonical JSON. It never executes a saved list of instructions. A mismatch returns `MISMATCH` (exit 1). Rejected edits retain errors such as `STALE`. Missing review options return `REVIEW`, overlapping design cohorts return `COHORT` and oversized documents return `LIMIT` (exit 2). Failed requests have no receipt.
- The input and compact bundle must each fit the 100,000-byte document limit. Keep `--compact` for file exchange. With [Factory](FACTORY.md), use a requests job with one Workbench call per row. Keep timings and memory measurements separate from the ordered results.

## Reference receipts

Compare only identical requests. The Workbench buttons create fresh named requests with explicit options, including the default validation seed. An unlabelled Architect run, a missing default or a different ID changes the receipt even when the outcome agrees. Capture takes a request and replay takes a bundle, so their outer receipts differ. These replay values use the commands above with no outer ID.

| Input | Compact bundle bytes including LF | Replay receipt |
| --- | ---: | --- |
| Foundry Bypass | 2,239 | `59cb700e4dc41ad1aad78b3d847b83bbfd75e6a8cbbc7949e2b5d8a22786c01f` |
| Ember Line | 1,990 | `57ade092dd445911d3d03a6a9f8732e37b485c180c110680a9b4fa5f02582149` |

Keep a trusted copy of the receipt and the source revision. These hashes detect drift. Anyone can generate a new bundle and matching receipt for a different input.
