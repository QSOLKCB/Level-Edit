# LE-020 · Field Command

Export a complete local Godot 4 project for a verified [World Builder](WORLD.md) campaign. It uses a north-up 3D tactical board. Each input advances the same grid simulation as the editor. A movement world has relays, gates and travel. A combat world adds the Director encounters and the Frontline inventory. No add-ons, network access, editor process or JavaScript runtime are required to play.

## Start here

1. Open World Builder, load a world or choose **Black Current**. Save any journey you want to keep before changing worlds. For a draft, choose **Verify & play** first.
2. Choose **Godot 4 · Campaign ZIP**. Extract it to a fresh directory, import `project.godot` in Godot 4 and press F5.
3. In Black Current, press F twice to clear the first runner. Move east twice with D, then south twice with S to activate the blue relay. Return north and watch the sentry. Reach E alive to earn Transit. Choose a numbered destination. Collect both branch passes before returning through the dock to the vault.

The export includes the active journey, even after a loss or victory. Press N then Enter for a new game. Select **3D export · This map** instead for the [standalone first-person scene](EXPORT.md).

| In-game keys | Action |
| --- | --- |
| WASD or arrows | Move north, west, south or east. Z toggles close view. |
| 1 / 2 | Equip Swift S6 or Tern P4 for free. At an exit, number keys 1–7 select a connection. |
| T / F | Cycle clear targets and fire at the selected drone. A gold ring and dashed line mark the target. |
| R / X / Space | Reload, pulse an adjacent drone, or wait one turn. |
| K / L | Write or reload a checkpoint in the local Godot user data folder. P prints the filename to the console. |
| N / B | Start over or return to the exported journey. Enter confirms. Escape cancels. |

The Swift holds six rounds and reaches eight tiles. The Tern holds four and reaches four. Each tile spans two metres. Watch for red rings. Break contact with runners, break line of sight with sentries and step off a heavy's marked square. Magma blocks movement and sight. Each first relay activation restores up to 25 HP and adds a magazine to both reserves.

Health, magazines, reserves, selected weapon, kills and shots carry across links. Each map remembers activated relays, earned passes, enemy health, deaths, patrol clocks, ambushes and pending strikes. A return visit begins at spawn. Only the current map advances. Death and the 8,192-turn combat visit limit stop play. Restore a checkpoint or restart. A verified graph alone cannot guarantee combat survival.

## Carry a save between engines

The project includes the original world.json and journey.json for interchange. K replaces one checkpoint per world revision under Godot's user data folder. It never rewrites the original project. L replays that checkpoint into a separate session before replacing the current one. Startup always loads the exported journey. To open a Godot checkpoint in the editor or PhaseOne, import world.json first and then the matching `.journey.json`. To move an editor run back, export a new ZIP or copy the journey to the printed checkpoint path and press L.

Only the input log travels. Forged stats, stale revisions, locked links and actions after a terminal result fail replay. Keep each journey within 256 visits, 80,000 action characters and the 100,000-byte document budget. A revision identifies the content and does not authenticate a player.

## Offline tools

```sh
./level-edit world examples/current.world.json --format godot --asset > fresh.zip
./level-edit world examples/current.world.json --journey examples/current.journey.json --format godot --asset > finished.zip
```

Use fresh paths and check the exit status. Omitting `--format` keeps the original verification result. The API operation `world` and MCP tool `level_edit_world` accept `format` set to `godot` with an inline world and optional journey. The JavaScript SDK exposes `await client.godotCampaign(world, journey)`. Both SDKs return a base64 le-asset/1 with target godot-campaign.

```python
import base64, hashlib
from pathlib import Path

asset = client.godot_campaign(world, journey)
payload = base64.b64decode(asset["content"], validate=True)
assert len(payload) == asset["bytes"]
assert hashlib.sha256(payload).hexdigest() == asset["sha256"]
with Path("game.zip").open("xb") as out:
    out.write(payload)
```

## Implementation and verification

The ZIP uses fixed paths, a fixed timestamp and uncompressed entries. The main scene holds a base64 JSON property so a Godot game export retains the campaign without extra file filters. The two scripts are ordinary editable GDScript. Labels and imported text stay out of code. Rules derive from the checked maps, Combat weapon and enemy tables and Director roles. Grid occupancy is authoritative. The view builds the current board locally and carries no physics dependency.

Run `python3 tests/campaign.py` with Godot on PATH or set GODOT to its executable. Use `--render` with a display for screenshots. The suite generates reference states with the JavaScript World Builder, checks the ZIP and CLI bytes, boots three actual projects and compares every action and visit. It compares 1,000 additional seeded Ember Line outcomes, including successful and failed attempts. It also exercises keyboard commands, save rejection and the return trip to the editor.
