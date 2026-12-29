# LE-016 · The World Builder

**[Export to Godot 4](CAMPAIGN.md)** from the Play tab to continue the current journey with every linked map.

Connect two to eight existing Level-Edit maps. Each map awards a named pass at its exit. A connection can require several passes, and a return visit keeps the relays you activated last time. All play, route checks and saves run locally.

## Play The Tidal Array

Open **World Builder · Campaigns**. Follow the mint trail with WASD, the arrow keys or the on-screen buttons. **Walk to exit** follows the shortest path through the current level. **Auto run** also chooses connections and can be paused. Hide the hint with **Route**.

1. In **Switchyard**, collect relay a and cross gate A. The first exit takes 20 moves and awards Transit.
2. Choose **Saltwater pumps** or **Turbine hall**. The pumps grant Coolant and the turbine grants Power.
3. Return to Switchyard. Its relay remains on, so the direct route now takes 16 moves. Clear the other branch and return again.
4. Both passes unlock **Signal tower**. Reach its exit to finish. The shortest complete journey takes 125 moves across six visits.

The world has four maps and nine reachable exit states. You can take either branch first, repeat a branch, or pause mid-level. The verified itinerary always describes a fresh start. The remaining distance and highlighted exit use your actual progress.

## Inspect a visit

From **Play**, open **Graph**. Choose **Current journey** to inspect your actual visits, including a partial last walk. Movement campaigns also offer **Shortest journey** from spawn. Select a numbered visit below the graph. Each one shows only the passes earned up to that point, its move count and the cumulative distance. For Black Current the current journey also shows replayed HP and turns.

- **Connections** shows the directed links. From the selected level, mint arrows are open and dashed arrows are locked. **Departures** lists each destination, its required passes and any missing passes. Even with every pass, you must reach E before travelling.
- Choose **Visit map** for the trail, or select a level in the graph to open its map. A repeated level opens at its latest visit up to the selection. If it lies ahead, the graph selects its first visit. A map outside the itinerary has no visit inventory. Use the numbered buttons to compare returns. **Play** resumes your original position.
- From **Edit world**, **Graph** checks the draft. Changed drafts show movement and pass requirements only, even for combat campaigns. Applying a draft still requires full verification. Inspecting a route never writes a journey or changes the active world.

### Find a missing return

Save the completed Tidal Array journey. In **Edit world**, remove `pump → hub` and choose **Graph** or **Verify & play**. The red arrow leads to Saltwater pumps on visit 2 with Transit and Coolant. No departure remains. **Inspect departure** selects the preceding Switchyard visit. For link-only edits, the warning also identifies the first broken transition in the active journey. If you took Turbine hall first, that transition comes on visit 4 with Transit, Coolant and Power.

**WORLD_LOCKED** means there is no winning route from spawn. The graph shows a reachable dead end or, if every state has a departure, a closed loop. **WORLD_TRAP** means the world has a winning route but a legal choice can strand you. The graph shows the earliest such choice by visit count, breaking ties in link order, and lists alternatives that still lead to the final exit.

**Undo link edit** reverses additions and removals on the draft in order, most recent first. It preserves link order and pass requirements. The history holds 56 edits and clears when you remove a level, replace or discard the draft, apply a world or reload. Undo the removal, choose **Edit world → Verify & play** and reopen the original save with **Import JSON**. A changed world still rejects saves from a different revision.

## Build your own

1. Prepare a playable map in the main editor. In **Edit world**, choose **New from editor**. This resets the draft to a copy of that map. Set the campaign name and give the first pass a name.
2. Use **+ Map file** to add another plan/1 or le/1 JSON file. Or close the panel, work on the main map and return to **Edit world → + Editor map**. The draft survives closing the dialog in the same page.
3. Choose the start and final levels. Set **From** and **To**, tick any required passes by level ID and choose **+ Connect**. Add the reverse direction separately for return visits. To change requirements, remove the connection and add it again.
4. Choose **Verify & play**. A changed campaign starts a new journey only after the entire draft passes verification. An invalid draft stays editable. **Play** returns to the active game, keeping the draft. **Discard edits** clears the draft.
5. For map changes, **Open** puts a copy in the main editor with undo. Return to **Edit world** and choose **Replace** on the intended row. Removing a level removes its connections and any connections requiring its pass. Verify again and export **World JSON**.

## Save and resume

The editor keeps one active campaign and journey in local storage for the current page path. A successful move, transition, restart, import or applied draft updates this slot. Reopen World Builder after reloading to resume. Browser storage can be unavailable or cleared, especially for standalone files. Unsaved draft edits are only held in memory.

Use **World JSON** and **Save journey** to keep a portable pair before replacing a campaign or restarting. To resume elsewhere, use **Import JSON** in Play mode for the world first and the journey second. A journey can resume directly against its matching active world. **Save solution** gives you the verified shortest journey from spawn. Invalid imports leave the game intact.

To carry the active campaign with the editor map, close World Builder and choose **Projects → Save project**. Include **Journey** to resume, or omit it to start at spawn. Only the verified world travels. Apply any draft edits first. **Projects → Open file** previews the replacement before applying it in memory. The next move or restart uses normal device autosave when available.

Persistence covers position, visits, relay and gate state, passes, and completion in the campaign grid. Director encounters, combat recordings, health and ammunition remain in their own tools.

## Data contract

See [the world](examples/tide.world.json) and [its verified journey](examples/tide.journey.json). Both files use inline JSON values, with a 100,000-byte limit per document. Use the same API version as for a single map.

| le-world/1 field | Rule |
| --- | --- |
| name | Single line, 1–52 UTF-16 units |
| levels | 2–8 objects with id, pass and map. Unique lowercase IDs start with a letter, then letters, digits or hyphens, at most 20 characters. Pass names are unique ignoring case and outer whitespace, at most 24 characters. Each map must pass its survey and level checks. |
| start, finish | Distinct existing IDs. Reaching E in the final level wins. Optional branches can be skipped if no link requires them. |
| links | 1–56 unique directed pairs with from, to and requires. Each requires array contains the level IDs that award the needed passes. All are required. Use [] for an unrestricted connection. No self-links or departures from finish. |

A le-journey/1 contains base, the canonical SHA-256 revision of the entire world, and legs, an ordered list of 1–256 visits. Each visit has level and walk, a string of NESW moves. The total limit is 80,000 moves. Only the last leg may stop before E. All transitions are instantaneous from E to S. Relays are scoped by level ID. A pass is awarded once, immediately on reaching E. Replay reconstructs earned state and rejects illegal moves, post-exit movement, locked transitions, stale revisions and extra fields. A revision identifies a document, it does not authenticate a player.

## Verify a campaign

```sh
./level-edit world examples/tide.world.json --raw
./level-edit world examples/tide.world.json --journey examples/tide.journey.json --raw
./level-edit schema world --raw
./level-edit schema journey --raw
```

The le-campaign/1 result includes solution, optimalSteps, states, journey, current level, coordinates at, steps, progress, passes, exits, atExit and complete. Progress lists visits, cleared and relays (bit 1 for a, bit 2 for b). Each exit shows its missing passes and whether it is open now. Follow route to this level’s exit, then take next. Remaining moves include all later levels. A valid partial recording succeeds with complete false.

The verifier computes a shortest first visit and a shortest return for each map. It expands reachable pairs of exit level and earned passes. Because every exit requires all local relays, these pairs fully describe future movement costs. Reverse shortest paths give the cheapest continuation. Ties follow link order, then the level engine’s NESW order. Verification rejects an inaccessible finale, a reachable state with no way to finish, unreachable maps and links that can never open. Voluntary loops are allowed if a way out remains.

Use the [SDKs](SDK.md) with `client.world(world)` or `client.world(world, journey)`, or call `level_edit_world` through [MCP](BRIDGE.md). HTTP and Factory request mode accept the same inline API request. Run `bun tests/world.cjs` to compare the campaign solver against an independent tile search over 1,000 seeded worlds.

## LE-017 · The Frontline

Open **World Builder → Black Current**. This loads the four-map demo into the campaign slot. Export the world and journey before replacing an existing run. Movement consumes one turn per tile. Fire with **F**, reload with **R**, switch with **1/2**, use **X** for a contact pulse and **.** to wait. Buttons offer the same actions. Select a visible drone from the target menu. The number matches the board marker. Red means it is winding up an attack. Breaking contact cancels a runner's strike. Move off a heavy's marked tile to dodge.

The Swift S6 carries six rounds and reaches eight tiles. The Tern P4 carries four and reaches four. Switching is free. First activation of a relay restores up to 25 HP and adds a magazine to each reserve. Health, equipment, rounds, reloads and totals travel with you. Drones retain damage, deaths, patrol positions, charges and ambush state on their map. They pause during travel. The spawn tile stays clear. Reach E alive to transfer. Death or the 8,192-turn visit limit ends play until you restart or load a previous journey. Save a checkpoint before a hard fight.

### Author and exchange

Check **Combat campaign** in **Edit world**. Choose a style for missing layouts. **Verify & play** uses the Director to fill those slots. Short maps may have no legal spawn sites. **Layout ↑** imports a checked le-director/1 for the corresponding map. **Regenerate** drops that layout for the next verification. Replacing a map clears its layout. Turning combat off and applying the draft returns to movement-only play.

Use World JSON and Save journey with PhaseOne's Open JSON, world first. The reverse uses Import JSON. When both apps share the GitHub Pages origin and browser storage, use From Level-Edit in PhaseOne or From PhaseOne here to copy the other app's last saved run. Neither overwrites the other app's slot. Movement-only saves retain their original contract.

### Replay

In le-world/2 every level adds a required layout to the original id, map and pass. The le-journey/2 base covers the complete world including layouts. Each leg contains level and actions. Use NESW moves, 1/2 to equip, r/q to reload Swift/Tern, a dot to wait, or s/t/x followed by a zero-based target digit 0–9, a or b for Swift/Tern/pulse. A weapon action requires that slot to be selected. Up to 256 visits and 80,000 action characters fit the existing document limits. The engine replays the log and rejects forged stats or illegal actions. Only a living player at E can travel. Death is a valid replay with complete false.

The world operation returns le-campaign/2 with a combat snapshot. Geometric route hints ignore drones. Solution is null and automatic route playback is unavailable in combat. Require complete true on an actual replay to claim a win.

```sh
./level-edit world examples/current.world.json --journey examples/current.journey.json --raw
bun tests/frontline.cjs
python3 tools/relay.py
```

The fixture crosses six visits in 131 turns, defeats nine drones and finishes with 40 HP. The final command emits build/level-edit.mjs for the PhaseOne adapter.
