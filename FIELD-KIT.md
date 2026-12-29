# LE-R010 · The Field Kit

[Play and controls](RAINLINE.md#field-kit) · [Foundry measurements](evidence/field-kit.json) · [Roadmap](ROADMAP.md#le-r010--the-field-kit)

The [merged LE-R009 build](https://github.com/QSOLKCB/Level-Edit/commit/d5ec57e1d9106d646c1b664e1bb9b11dfc6a1228) had a generic wind-up warning and a shared message for interactions. A last-round shot had no independent empty alert. Its project failed the new feedback test at the missing Field Kit assertion. The new HUD gives the three events separate positions, icons, words and optional effects. They can appear together.

## Foundry comparison

**Keep the pinned library.** Swift and Tern Close retained the same packed geometry and changed seven of eight material records each. For example, the ink finish went from 0.45 roughness and 0.14 metallic to 0.39 and 0.36. The default outlines and centre clearance stayed the same. World and Distant saved space but removed visible details. Kestrel Close also changed geometry. Keeping the original data preserves the existing silhouettes and finishes without adding a second library to the transfers.

Original models and WMF-003A panels by QSOL-IMC, Apache-2.0. [Pinned source](https://github.com/QSOLKCB/WEAPON-MODEL-FOUNDRY/tree/4b53549ec576ed1c095efe66a33c7982f807aa0e) and [comparison source](https://github.com/QSOLKCB/WEAPON-MODEL-FOUNDRY/tree/e3315bce5b0077db4ba7c55536117efca69b0ee3). The pinned `rainline/foundry.bin` is 161,253 bytes. Decoding it matched a fresh import of 63,584 triangles. The JSON records the workshop hash, the packed library hash and both input GLB hashes per candidate.

[The comparison tool](tools/field_kit.py) generates two complementary static configurations per family per detail level. Each includes the common body and one of the two options in each slot. It verifies that the common parts agree and reconstructs all interchangeable parts using the original 0.02 mm quantisation. The test replaces only that family in scratch space. It retains Rainline's lens, UV bounds and loadout IDs. Foundry badge and animation extensions are outside this comparison.

The table counts triangles across **all parts** of one family, including mutually exclusive choices. The last column measures the change to the entire 996,121-byte exporter ZIP with only that candidate installed. The three entries in each group are Close, World and Distant. Compression makes the deltas non-additive.

| Family | Pinned triangles | Candidate triangles | Changed Close materials | Pinned Hip / focus clearance (px) | Exporter change (bytes) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Swift | 5,864 | 5,864 / 3,848 / 1,724 | 7 | 142 / 59 | +249 / −7,831 / −13,602 |
| Tern | 5,600 | 5,600 / 3,528 / 1,668 | 7 | 144 / 40 | +142 / −8,377 / −15,113 |
| Kestrel | 24,688 | 24,860 / 11,508 / 8,296 | 6 | 183 / 56 | +2,688 / −55,912 / −66,468 |
| Heron | 5,776 | 5,776 / 3,704 / 1,688 | 7 | 150 / 45 | +142 / −8,076 / −13,965 |
| Osprey | 4,244 | 4,244 / 2,700 / 1,236 | 7 | 161 / 42 | +197 / −5,887 / −9,538 |
| Puffin | 4,700 | 4,700 / 2,788 / 1,484 | 7 | 158 / 44 | +253 / −6,070 / −9,372 |
| Kingfisher | 4,552 | 4,552 / 2,552 / 1,316 | 7 | 150 / 44 | +208 / −6,316 / −8,959 |
| Ibis | 4,132 | 4,132 / 2,344 / 1,188 | 7 | 153 / 48 | +338 / −6,080 / −8,771 |
| Peregrine | 4,028 | 4,028 / 2,440 / 1,156 | 7 | 153 / 33 | +51 / −5,772 / −8,952 |

[Matched views](tools/field_views.gd) use the catalogue defaults, including the factory finish, on a transparent 1280 × 720 Godot viewport. The side view uses a fixed 40° lens at 1.25 times model length. Hip and focus use Rainline's 58° and 40° cameras with their on-screen offsets. Clearance is the floored distance from screen centre to the nearest pixel with alpha at least 128. The `xor` count measures pixels that switch sides of that alpha threshold. The `rgb` count measures shared solid pixels where any channel differs by more than 8/255. Counts are renderer-dependent.

| Default build | Changed outline pixels, side / Hip / focus | Changed colour pixels, Hip / focus | Classic project change (bytes) |
| --- | ---: | ---: | ---: |
| Swift Close | 0 / 0 / 0 | 35,045 / 60,505 | +80 |
| Swift World | 579 / 203 / 17 | 35,139 / 60,550 | −5,544 |
| Swift Distant | 726 / 498 / 598 | 36,543 / 62,102 | −10,616 |
| Tern Close | 0 / 0 / 0 | 47,440 / 72,225 | +72 |
| Tern World | 345 / 78 / 83 | 47,445 / 71,999 | −6,148 |
| Tern Distant | 509 / 515 / 569 | 49,054 / 73,762 | −11,520 |

**Check beyond the defaults.** The first failing configuration was Tern Low / Stub. Its post reached five pixels below centre, inside the 17 × 17 crosshair region. Kestrel Irons covered the centre itself. Together the two optics affect six configurations. [Lowering just their focused overlay](rainline/armoury.gd) by 12 pixels clears that region. The world ray, field of view, damage, recoil timing and checkpoint data are unchanged. All 40 shipped silhouettes passed at Hip, focus and peak focused recoil.

## Feedback and recovery

[Demolab Noise Foundry](https://github.com/QSOLKCB/Demolab/blob/c7db817bc27b9d4e8434c5ff74847778ab21e912/docs/NOISE.md) informed the seeded noise, sweep and squared gain envelope. The [three original effects](rainline/field.gd) are generated on first unmute in Godot. One voice per alert type bounds simultaneous amplitude. Muting stops active voices. The overlay reads round counts after firing, switching or reloading. A regression caught the empty icon persisting after a successful reload when the HUD read the magazine too early.

| Cue | Duration | Samples | Peak absolute PCM |
| --- | ---: | ---: | ---: |
| Relay | 300 ms | 7,200 | 6,200 |
| Empty | 90 ms | 2,160 | 5,090 |
| Incoming | 250 ms | 6,000 | 6,198 |

The [automated check](tests/engines/feedback.gd) exercises repeated relay use, last round, empty trigger, reload, no reserves, wind-up and cancellation, mute and low motion. It checks all nine swap cooldowns. The Python harness decodes mono 16-bit WAV at 24 kHz and verifies lengths, endpoints, signal levels and cross-mode equality. The existing 600-loadout sweep, Classic migration from rainline/2 and separate rainline/3 and rainline/4 round trips remain in place.

[Continuous traversal](tests/engines/traverse.gd) uses muted Classic and sound-enabled, low-motion Watershed. Each clears both sites at seed 21021 in 1,280 movement ticks with zero stuck ticks and 100 HP. Scripted trigger positions in the feedback test are separate from these walks.

## Reproduce locally

Use a trusted, unmodified checkout of each linked Foundry revision. Only the optional comparison needs the current external workshop. Normal builds, play and CI use the local pinned data. Run from the Level-Edit root with Bun, Python and Godot available. The last two commands require a display or Xvfb.

```sh
python3 tools/foundry.py /path/to/pinned-foundry --check
python3 tools/rainline.py --check
python3 tools/pack.py
python3 tests/rainline.py --render
python3 tools/field_kit.py /path/to/current-foundry
```

Measured with Bun 1.4.5, Python 3.12.13, zlib 1.3.2 and Godot 4.5.1 on Xvfb with Mesa llvmpipe. The render tests write both HUD captures and three WAV files into `build/`. The comparison adds Swift and Tern views and `field-kit.json`.

## Physical checks

| Check | Status |
| --- | --- |
| Listening on physical speakers and headphones | Unverified. The test used Godot's dummy driver. Compare audibility, onset, balance and overlapping warnings on a device. |
| Physical keyboard and mouse | Unverified. The tests inject events. Check M and V, change slots during reload, toggle focus and switch in and out of the armoury. |
| Comfort with low motion | Unverified by a human player. Automated checks cover rain, recoil and damage flash suppression. |
