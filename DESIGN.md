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

## Portable playback

An `le-expedition/1` contains exactly format, world and journey. Use the existing [combat campaign contracts](WORLD.md) for le-world/2 and le-journey/2. Include one completed visit per stage in listed order, 2–4 stages, at most 2,048 turns. Keep the JSON file within 100,000 bytes for Relay Lab. The journey binds to the entire world revision. The importer replays the complete command stream before exposing any turn. Weapon switches attach to the next action and a targeted shot counts once. Stage turn zero is arrival. Scores, player state and trial rankings are never accepted as save data.
