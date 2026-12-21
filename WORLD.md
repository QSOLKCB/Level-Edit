# LE-016 · The World Builder

Connect two to eight existing Level-Edit maps. Each map awards a named pass at its exit. A connection can require several passes, and a return visit keeps the relays you activated last time. All play, route checks and saves run locally.

## Play The Tidal Array

Open **World Builder · Campaigns**. Follow the mint trail with WASD, the arrow keys or the on-screen buttons. **Walk to exit** follows the shortest path through the current level. **Auto run** also chooses connections and can be paused. Hide the hint with **Route**.

1. In **Switchyard**, collect relay a and cross gate A. The first exit takes 20 moves and awards Transit.
2. Choose **Saltwater pumps** or **Turbine hall**. The pumps grant Coolant and the turbine grants Power.
3. Return to Switchyard. Its relay remains on, so the direct route now takes 16 moves. Clear the other branch and return again.
4. Both passes unlock **Signal tower**. Reach its exit to finish. The shortest complete journey takes 125 moves across six visits.

The world has four maps and nine reachable exit states. You can take either branch first, repeat a branch, or pause mid-level. The verified itinerary always describes a fresh start. The remaining distance and highlighted exit use your actual progress.

## Build your own

1. Prepare a playable map in the main editor. In **Edit world**, choose **New from editor**. This resets the draft to a copy of that map. Set the campaign name and give the first pass a name.
2. Use **+ Map file** to add another plan/1 or le/1 JSON file. Or close the panel, work on the main map and return to **Edit world → + Editor map**. The draft survives closing the dialog in the same page.
3. Choose the start and final levels. Set **From** and **To**, tick any required passes by level ID and choose **+ Connect**. Add the reverse direction separately for return visits. To change requirements, remove the connection and add it again.
4. Choose **Verify & play**. A changed campaign starts a new journey only after the entire draft passes verification. An invalid draft stays editable. **Play** returns to the active game, keeping the draft. **Discard edits** clears the draft.
5. For map changes, **Open** puts a copy in the main editor with undo. Return to **Edit world** and choose **Replace** on the intended row. Removing a level removes its connections and any connections requiring its pass. Verify again and export **World JSON**.

## Save and resume

The editor keeps one active campaign and journey in local storage for the current page path. A successful move, transition, restart, import or applied draft updates this slot. Reopen World Builder after reloading to resume. Browser storage can be unavailable or cleared, especially for standalone files. Unsaved draft edits are only held in memory.

Use **World JSON** and **Save journey** to keep a portable pair before replacing a campaign or restarting. To resume elsewhere, use **Import JSON** in Play mode for the world first and the journey second. A journey can resume directly against its matching active world. **Save solution** gives you the verified shortest journey from spawn. Invalid imports leave the game intact.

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
