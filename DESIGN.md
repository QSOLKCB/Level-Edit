# LE-018 · The Autonomous Architect

Open **World Builder → Autonomous Architect → Generate & test**. Compare up to three campaigns. Each card shows the maps, route lengths, drone counts and a verified finish. The trial log includes failed drafts. Generating or downloading a result leaves your current world alone.

Use **Play in World Builder** to start fresh or **Expedition JSON** to take the campaign and a winning recording to PhaseOne. In Relay Lab choose **Open JSON**. Scrub a stage in the campaign board and take over a live turn. The board also offers the original winning journey. To return, save the world and your own journey, then import the world followed by the journey in Level-Edit. Both apps can open an expedition directly. The editor checks the win and starts you at spawn.

## Run locally

The agent is a deterministic search using the existing generator, survey checker, Director, Combat Lab and World Builder. All five run locally. Any author or model can submit the [structured brief](examples/ember.brief.json).

```sh
./level-edit schema brief --raw
./level-edit design examples/ember.brief.json --compact > evidence.json
python3 - <<'PY'
import json
from pathlib import Path
reply = json.loads(Path('evidence.json').read_bytes())
assert reply['ok'], reply['issues']
rows = reply['result']['candidates']
if not rows:
    raise SystemExit('No winning candidate. Inspect the trial log.')
Path('choice.expedition.json').write_text(json.dumps(rows[0]['expedition']))
PY
```

The API request is `{"api":"1.0.0","op":"design","brief":...}` with the complete brief object. Both SDKs expose `client.design(brief)`. MCP exposes `level_edit_design`. In the editor choose **AI handoff → API & SDKs → design**. Keep the full response with its SHA-256 receipt to compare repeated requests. The evidence file contains the input under result.brief. Reuse the same optional request ID and source revision.

| Required field | Meaning |
| --- | --- |
| format, name | le-brief/1 and a nonblank campaign name up to 52 UTF-16 units |
| seed | First unsigned 32-bit map seed. New maps use consecutive values with wraparound. Each fresh draft reserves a full block of seeds. |
| stages, size | 2–4 linked stages, each compact, standard or large |
| minSteps | Minimum shortest route on each stage, 0–6144. Gate checkpoints remain mandatory. |
| style | light, standard or intense starting Director preset |
| target | Desired campaign clear percentage of 35, 65 or 90. A ranking preference. |
| budget | 1–12 trials including failed surveys and repairs. At most six campaign simulations per trial. |

## How to read a result

A fresh trial builds a chain with one pass per map. An invalid survey or empty patrol rejects that draft. Six agents (seeds 101–106) follow shortest routes, carrying HP, ammunition and weapon state. The policy resets its random sequence per stage. The first clear must replay through World Builder before export. The same six seeds guide repairs and ranking. These counts describe a small test panel and cannot estimate a human player's odds.

If the count differs from the target by more than half a win, the next trial can test one role change on the same geometry. For difficult drafts try a runner in the stage with the most losses. For easy drafts try a heavy starting from the final stage. Preserve tracks, triggers, surveys and quiet spawns. Each parent gets at most one repair. A repair can do worse. Rank winners by ascending absolute error in hundredths of a win, then trial number. A successful search with no clear returns an empty candidates array and the reasons. Never substitute an unverified run.

In [Ember Line](examples/ember.expedition.json) trial 1 has zero clears. Trial 2 changes drone 2 in bay3 from sentry to runner and gets three clears. Agent 102 reaches the final exit in 155 turns with 5 HP, 15 kills and 34 shots. Try stage two at turn one to inspect a weapon switch followed by a shot.

## The Second Opinion

Selection ends before the first validation fight. The search fixes the shortlist, then evaluates a private copy of the first expedition. The other cards show search evidence only. Even if every validation agent loses or times out, no repair, substitution or reordering follows. The original verified journey remains available.

Use **First validation seed** in the editor, `--validation-seed` in the CLI or the optional integer `validationSeed` on the API request. The brief and expedition formats are unchanged. The default is 10101. The 24 consecutive seeds wrap at 2³², and starts 78–106 are invalid because they overlap search seeds 101–106. Choose a new group after using validation to make design decisions. These are deterministic simulations of three play styles.

```sh
./level-edit design examples/ember.brief.json --compact > first.json
./level-edit design examples/ember.brief.json --validation-seed 20001 --compact > second.json
python3 - <<'PY'
import json
from pathlib import Path
a, b = [json.loads(Path(name).read_bytes()) for name in ('first.json', 'second.json')]
assert a['ok'] and b['ok'] and a['receipt'] != b['receipt']
x, y = a['result'], b['result']
assert x['trials'] == y['trials'] and x['candidates'] == y['candidates']
assert x['selected'] == y['selected'] and x['selected']['trial'] == 2
assert [r['validation']['wins'] for r in (x, y)] == [7, 6]
PY
```

Keep **Evidence** to reproduce the receipt. The digest covers the exact request, including optional fields, and the full result. The editor omits `validationSeed` at its default. **Brief** saves the generation inputs alone.

### Reading the evidence

- `budget` counts used trials, the limit, repairs and rejections. A rejected repair counts as one trial in both categories. `training` identifies the search seeds. The original `simulations` field still counts search campaigns only. Ember Line uses all six trials, three repairs and 36 search runs.
- `selected` identifies the trial, world revision and winning search seed. If there is no verified winner, `selected` and `validation.worstStage` are null. The seed list remains declared, both validation simulation counts are zero, and the trials retain rejection reasons. Try map seed 10 with budget 2 for a failed repair, or seed 0 with budget 2 for a repair that falls from three wins to two.
- `validation` lists the exact seeds and linked campaign outcomes in order. `simulations` here counts full attempts. Wins, losses and timeouts are disjoint. A turn limit is a timeout. Only agents reaching a stage count as entrants. Each stage's `outcomes` uses null for absent agents. `furthest` counts moves along the shortest route, excluding shots and waits. The worst stage stops the most agents, counting losses and timeouts together. Ties go to the earlier stage. If everyone wins there is no worst stage.
- `coverage.routes` counts distinct Pathfinder walks per stage, summed over stages. `coverage.linked` counts the shortest routes actually entered in linked play. `coverage.cleared` counts routes with at least one win in the separate fresh-start tests. These counts do not describe every possible walk.

### Compare with Evolution

Each stage's `evolution` uses [Evolution's scoring](EVOLUTION.md#reading-an-le-evolution1-report) directly on the fixed layout. Each distinct route gets the same 24 seeds with full gear, stock settings and single-map spawn rules. These tests never modify a layout. `validation.routeSimulations` counts these fights separately. Linked campaigns reserve spawn and carry resources, so differences alone cannot isolate the effect of equipment.

For Ember Line, the linked group entered three shortest routes. All nine distinct routes had a win in 216 fresh starts. The `paired` counts below restrict the fresh shortest-route comparison to the same agents who arrived in the campaign.

| Stage | Entered | Linked wins | Linked losses | Timeouts | Fresh wins among entrants | Fresh only |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| bay1 | 24 | 15 | 9 | 0 | 15 | 0 |
| bay2 | 15 | 7 | 8 | 0 | 11 | 4 |
| bay3 | 7 | 7 | 0 | 0 | 7 | 0 |

To reproduce the full fresh-start comparison, use each selected map and layout in Evolution with seed 101, target 65 and pace 25. Compare the original layout's validation rows for seeds 10101–10124. The scores are in hundredths of a percentage point. Worst gap measures the largest route clear-rate error from the target. Stationary turns include waiting, shooting, pulsing and reloading. Diversity measures how often the same agents can win on distinct paths, weighted by their tile differences.

| Stage | Shortest / low exposure / outer wins out of 24 | Worst gap | Stationary | Pace gap | Diversity |
| --- | --- | ---: | ---: | ---: | ---: |
| bay1 | 15 / 22 / 22 | 26.67 pp | 26.78% | 1.78 pp | 14.21% |
| bay2 | 15 / 17 / 15 | 5.83 pp | 32.95% | 7.95 pp | 15.39% |
| bay3 | 18 / 15 / 21 | 22.50 pp | 25.82% | 0.82 pp | 23.91% |

Run `bun tests/opinion.cjs` to replay all 24 campaign outcomes, compare the three Evolution panels and check that replacing the entire second group's outcomes with timeouts preserves selection.

## Portable playback

An `le-expedition/1` contains exactly format, world and journey. Use the existing [combat campaign contracts](WORLD.md) for le-world/2 and le-journey/2. Include one completed visit per stage in listed order, 2–4 stages, at most 2,048 turns. Keep the JSON file within 100,000 bytes for Relay Lab. The journey binds to the entire world revision. The importer replays the complete command stream before exposing any turn. Weapon switches attach to the next action and a targeted shot counts once. Stage turn zero is arrival. Scores, player state and trial rankings are never accepted as save data.
