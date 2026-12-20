"""Run with Python 3.10+ from any directory. Writes only to stdout."""
import json
from pathlib import Path
from leveledit import Level

level = Level.load(Path(__file__).resolve().parents[2] / "examples/cinder.plan.json")
checked = level.validate()
patch = level.patch([["name", "Cinder Trial"]])
trial = level.apply(patch)
reply = trial.request("simulate", agents=24, seed=42)
if not reply["ok"]:
    raise RuntimeError(reply["issues"])
print(json.dumps({
    "original": level.source["name"], "trial": trial.source["name"], "steps": checked["steps"],
    "wins": reply["result"]["wins"], "receipt": reply["receipt"]
}, separators=(",", ":")))
