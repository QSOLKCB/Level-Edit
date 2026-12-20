# LE-014 · The Evolution Engine

Compare alternative encounters for the same floor plan. Starting from a Director draft, the engine searches for layouts that make several different routes viable, bring clears closer to your goal and control how often players have to stop. The search runs offline.

## Try Cinder Exchange

1. Select **Evolution · Compare layouts** or **Evolve** inside Director to include unsaved patrol edits. The first run starts automatically.
2. Compare the draft and the shortlist. A diamond marks a layout on the held-out Pareto frontier. Select a row and then a route to inspect its patrols. Numbers identify drones at their initial path positions, including dormant drones. Amber marks edited units.
3. Pick a route and a replay seed. By default the first agent whose outcome changed is selected, or the first seed if all results agree. **Draft run** and **Trial run** save the paired fights. Use **Combat Lab → Open run** on the same map to inspect either recording in Debrief.
4. Download the full report or the selected Director layout. **Stage in Director** copies a candidate to the draft as one undoable edit. Review it before applying it to the lab. Closing the comparison or cancelling the search leaves the draft alone.
5. Adjust the target clear percentage, desired share of stationary turns, first seed or generation budget. Select **Evolve** to rerun. Change the seed for a fresh experiment after making choices based on the results.

The default Cinder run tests 25 layouts over four routes and executes 1,176 fights. Validation uses seeds 10042–10065. Each entry in the final column shows clears out of 24, in the order shortest, reverse relays, low exposure and outer route.

| Layout | Worst clear gap ↓ | Pace gap ↓ | Diversity ↑ | Clears per route |
| --- | ---: | ---: | ---: | --- |
| Draft | 40.00 pp | 12.93 pp | 26.46% | 11 / 6 / 20 / 19 |
| #3 | 18.33 pp | 14.55 pp | 49.28% | 17 / 17 / 20 / 19 |
| #18 | 35.00 pp | 13.58 pp | 53.31% | 18 / 19 / 24 / 24 |
| #20 | 35.00 pp | 8.08 pp | 27.55% | 11 / 8 / 24 / 23 |

These examples illustrate the trade-off. Layout #3 gets the worst route closer to 65% clears. Layout #18 lets more of the same agents clear different routes. Layout #20 gets closest to the requested 25% stationary turns among the finalists. This evidence describes these simulated agents and routes only.

## Use the CLI or SDKs

Run from the repository or the extracted [AI kit](AGENTS.md). Omit `--layout` for the standard Director suggestion. Use the same map for every returned layout. A different map revision will fail validation.

```sh
./level-edit evolve examples/cinder.plan.json --layout examples/cinder.director.json \
  --target 65 --pace 25 --generations 3 --seed 42 --raw > evolution.json
```

Omit `--raw` for a response with a SHA-256 receipt. Use `level.evolve({target:65, pace:25, generations:3, seed:42})` in JavaScript or `level.evolve(target=65, pace=25, generations=3, seed=42)` in Python. Both return the report. For parallel or resumable experiments, put independent `evolve` requests with inline maps in a [Factory requests job](FACTORY.md). Each row is one full experiment.

The request accepts API 1.0.0, operation `evolve`, required `map`, optional `layout` and these integer controls.

| Field | Default | Allowed | Meaning |
| --- | ---: | --- | --- |
| target | 65 | 35, 65, 90 | Desired percent of clears on each route |
| pace | 25 | 0–100 | Desired percentage of turns spent firing, pulsing, waiting or reloading |
| generations | 3 | 1–6 | Maximum rounds of up to eight new layouts |
| seed | 42 | 0–4294967295 | First training agent and initial state for mutation selection |

## How selection works

- The solver must accept the map and its survey. The engine changes only patrols and roles. The compiled map revision, including the survey, is recorded in `base`. It preserves zones, wake references, drone order and track lengths. Each edit uses the Proving Ground rules, including the check against new spawn watchers.
- Freeze the distinct unpinned Pathfinder walks from the starting layout. Every candidate faces the same panel and stock combat settings. A new layout may have a different low-exposure route when examined in Pathfinder later.
- Start with the draft. Sample legal one-step mutations without replacement, cycling through parents. Keep each distinct layout once. Stop if no new child is available. Evaluate each layout with the same six consecutive training seeds, wrapping at 2³².
- Discard timed-out training scores. A layout dominates another when it is at least as good on every metric and strictly better on one. Keep the earliest example of tied scores on the non-dominated frontier. When more than five remain, keep the best for each objective then maximise distance to the nearest selected score using summed absolute differences. Earlier IDs break ties. If all training layouts time out, the newest children supply the next set of parents.
- Freeze up to five training finalists plus the original. Evaluate them on 24 consecutive seeds starting at `seed + 10000`, with the same wraparound. Compute the displayed frontier **among those finalists only**. Validation never chooses parents or changes the shortlist. Timed-out layouts cannot enter the displayed frontier or be staged. Other trade-offs remain available for manual inspection. There is no automatic application or guarantee of global optimality.

## Reading an le-evolution/1 report

`paths` lists the walks and `distances` gives route pair indices and distances. `evaluated` includes the draft. `history` records child IDs and surviving parents by generation. Each finalist supplies its layout, edit sequence, training and validation evidence, frontier flag and the IDs that dominate it. Reports are evidence. Import only a finalist’s `layout` into Director.

Scores are integer hundredths of a percentage point. Divide by 100 for display. Each route row includes outcomes in seed order, wins, turns and stationary turns (`holds`).

- **difficultyGap** is the largest absolute difference between any route’s clear rate and the requested target. Smaller is better.
- **stationary** is the share of all simulated turns without movement, including turns on failed attempts. **paceGap** is its absolute difference from the desired share. Smaller is better.
- **diversity** averages the distance between each pair of routes over all pairs and agent seeds, counting zero unless that agent cleared both. Distance is the percentage of tiles in the union visited by only one walk, rounded to a hundredth. Repeated visits count once. A single route scores zero. Larger is better.

Run `bun tests/evolution.cjs` to replay the reported cohorts, verify the frontier and check that replacing all held-out outcomes cannot alter the training history or shortlist.
