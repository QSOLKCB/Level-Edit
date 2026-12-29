# LE-R012 · The Final Qualification

**Recommendation · Merge the verification changes. Hold release sign-off for the physical checks and the independent design trial.** The automated checks passed. No product version, tag or publication is part of this work.

[Measurements and SHA-256 values](evidence/qualification.json) · [Workflow](.github/workflows/check.yml) · [Participant brief](FIELD-TRIAL.md)

## What was tested

The control is the [LE-R011 merge](https://github.com/QSOLKCB/Level-Edit/commit/976bea732b60eb976c01be0dcc4bc8a97c4784b5). The full local workflow and external engine checks ran from a clean archive of [99edcff](https://github.com/QSOLKCB/Level-Edit/commit/99edcfffa2a546326ca7f5a52066df78599a6982). The [final verification source](https://github.com/QSOLKCB/Level-Edit/commit/faace8b11aea3824e2f181897ae5c3b63ac50b43) adds a wait and an assertion to the browser test. The matrix below ran again from that clean commit. The report and captures live outside the products.

**Packaging finding.** Replacing just the source licence with one LF let the original packer replace a good kit with a 924,123-byte ZIP. A matching manifest also passed with a blank launcher or pair notice. [Three regression cases](tests/archives.py) failed before the change. The [packer](tools/pack.py) now rejects empty and whitespace-only members before publication. Each previous ZIP survived, and retrying with the restored file reproduced the original bytes. The separate interrupted-write, damaged-manifest and exact size-boundary tests also passed.

| Transfer | Control and final bytes | Verified members | SHA-256 |
| --- | ---: | ---: | --- |
| AI kit | 928,068 | 74 | `6599b8e437c187658446871e1db567acb2391a96749c07b2b2f816ae2256da43` |
| Exporter | 943,929 | 78 | `51e1af909a1567730b5bed1adca828c028b5f2f25e8da2a2b369da52e7c80391` |
| Real offline pair | 803,621 | 5 | `42b545c2759addb4e260d33bc65bdcb542797f51b8045e6c7865c563f8cc85ff` |

All three matched byte for byte. The [extraction test](tests/qualification.py) checks CRCs, duplicate names, every manifest entry against files on disk and the exact repository licence. It checks both pair text files and the pinned player with its embedded Apache and Three.js notices. Fresh folders exercised the CLI launcher, JS and Python examples, Bridge, editor, exporter sample files and Godot startup. The real pair opened its adjacent player. The largest kit has 56,071 bytes of margin to the strict 1,000,000-byte threshold.

The three tactical exports and both Rainline modes also reproduced byte for byte. These Godot projects use export receipts, ZIP CRCs and attribution in `PLAY.txt`. The transfer kits contain the full licence and `SHA256SUMS`.

## Routes, simulation and engines

- Independent checks covered 1,000 solver comparisons (675 solvable), 1,000 surveys (848 playable and 1,719 failure traces replayed) and 1,000 plan and tile edits. All 25 API operations passed. Interrupted two-worker jobs resumed with three workers and matched serial results for 120 generated rows and 32 reviews.
- Godot replayed 169 Black Current, 131 Tidal Array and 167 Ember Line reference states. Of 1,000 Ember Line simulations, 227 won in a corpus totalling 86,834 turns. The rendered checks also covered both Rainline modes, 600 loadouts and 40 silhouettes. The intentional Godot divergences were detected at spawn (shifted cell) and step 24 (relay mask).
- The [engine adapters](tests/engines/run.py) passed Cinder, Switchback and three small orientation controls in Godot 4.5.1, Blender 5.0.1 and Three.js r169. Blender checked imported transforms, barriers and locks. Three.js checked scene geometry and movement without a WebGL renderer. [3D Lab](https://github.com/QSOLKCB/3DLab/commit/8c5623ec22029657bf5d4cb6fd26a406a0a44343) passed seven imports with persistence disabled. The [local Three.js module](https://github.com/QSOLKCB/PhaseOne/blob/ef4878c1a17a3562379dc45ac30e4d7e9429f608/src/web/vendor/three.module.min.js) hashed to `f7cee3c7533449a1505cc12cb5128b89e3d4fd3d7ea62b05f9f5464a217472ee`.
- Chromium 141.0.7390.37 opened the real extracted pair offline. The local copy of [PhaseOne Relay Lab](https://github.com/QSOLKCB/PhaseOne/actions/runs/51530529328) matched the pinned SHA-256 `f9bef851125cfb65b2f7e4c00a99cb52ca0fa8936fdb9f0857d9275b9bf59c63`. Cinder Exchange, The Switchback and repaired Foundry Bypass took 76, 57 and 20 steps. All 77, 58 and 21 HUD positions and relay states matched, including spawn. Zero HTTP requests and zero errors.
- [PhaseOne reference source](https://github.com/QSOLKCB/PhaseOne/commit/086cd79fdd8edb4e53c0e4ebda68ce5695a30b4d) was built separately in scratch space using the relay commands from its build script, GCC 15.2 and Clang/LLD 18. [Native and WASM](tests/phaseone.mjs) matched over 313,110 ticks and 8,158 steps. Two fixtures and 1,000 generated cases yielded 677 accepted and 325 rejected. Hosted CI uses a synthetic offline receiver. These real-player and external-adapter checks ran locally.

## Browser matrix

Each row used a 390 × 844 viewport and emulated touch. Open Foundry, trace the bypass, preview and apply the repair, play the 20-step route, save, undo, reject a half-written project and recover the complete project. Timings in seconds include navigation, play and downloads. Click an engine for its unedited finish capture.

| Browser | Local /Level-Edit/ | AI kit | Exporter | Pair editor |
| --- | ---: | ---: | ---: | ---: |
| [Chrome 159.0.8154.107](evidence/qualification/chrome.png) | 4.579 | 4.335 | 4.299 | 4.301 |
| [Firefox 153.0](evidence/qualification/firefox.png) | 5.053 | 4.359 | 4.363 | 4.335 |
| [WebKit 26.5](evidence/qualification/webkit.png) | 5.065 | 5.033 | 5.029 | 5.037 |

The Pages mirror loaded 48 local resources per engine. Disk launches used zero HTTP requests. The test blocked HTTP after loading and counted attempted requests. All twelve exercises recorded zero offline requests and produced the same 1,060-byte project, SHA-256 `13947317999c1290aa59363126752ec00654628c0726e75c07aab0e8502d158c`. Within each engine the four finish screenshots were byte-identical. A separate [live Pages](https://qsolkcb.github.io/Level-Edit/) check matched the candidate index, loaded 48 project requests, disconnected Chrome and reproduced the same project and capture in 5.291 seconds.

**Test discrepancies.** Playwright's WebKit offline switch caused `NotReadableError` even for a two-byte in-memory Blob on a blank page. WebKit used request blocking with the switch off. Chrome and Firefox used both controls. A repeat WebKit run also read the route length while the async preview was pending. Waiting for the survey comparison and checking both 14 and 20 steps fixed the test. WebKit passed the entire matrix twice after that change. Desktop WebKit does not establish iOS Safari behaviour.

## Interrupted saves and sustained play

[Linux fault injection](tests/save_recovery.py) terminated a fresh Godot process at byte 96 of a temporary save using SIGXFSZ. Black Current, Classic and Watershed kept the previous file byte-identical. A new process loaded it and retried, and another process read the replacement. The first test compared fresh JSON integers with reloaded floats (`2` and `2.0`). Starting both attempts from the same deserialised state made byte comparisons meaningful. The full Rainline state matched with only the selected weapon changed. This exercise covers process interruption. Storage-device failure and sudden power loss remain untested.

[Continuous runs](tests/soak.py) used two concurrent Godot processes, one per terrain, seed 21021. Each repeated 12 two-site wins in one process with actual collisions, aiming, drone combat, cache and relay activations, travel, checkpoint reloads and restarts. Every lap finished with 100 HP, 1,280 walking ticks and zero stuck ticks. Total walked distance was 3,072 m.

| Capture after final reload | Process seconds | Frames at lap 12 | Physics frames | Nodes each lap |
| --- | ---: | ---: | ---: | ---: |
| [Classic](evidence/qualification/classic.png) | 358.78 | 5,723 | 21,265 | 286 |
| [Watershed](evidence/qualification/watershed.png) | 357.08 | 5,125 | 21,265 | 236 |

The host ran Ubuntu 26.04.1 x86-64 on a Ryzen 9 5950X. Xvfb used Mesa 26.2.4 llvmpipe, six renderer threads per process, a 1,280 × 720 viewport and dummy audio. Frame rates under this concurrent software load cannot predict hardware performance. The available discrete GPU was an RTX 5060 Ti. No physical touchscreen or lower-power GPU was available. Per-lap static memory values in the [measurements](evidence/qualification.json) are Godot counters, separate from deterministic game data.

## Reproduce

Start from a clean checkout. The [workflow](.github/workflows/check.yml) contains the exact core, SDK, Bridge, packaging, Godot and Chrome commands. Local tools used Bun 1.4.5, Node 22.18.0, Python 3.12.13, zlib 1.3.2, Playwright 1.56 for Chrome/Chromium and 1.62 for Firefox/WebKit. Set `GODOT` to the Godot 4.5.1 executable and `PLAYER` to the trusted HTML above. Use the following additional commands from the checkout. Use a separate Playwright environment for the extra engines and pass `--executable PATH` for a local browser build if needed.

```sh
python3 tools/pack.py
python3 tools/pack.py --samples
python3 tools/pack.py --relay "$PLAYER"
python3 tests/qualification.py --pair --godot "$GODOT"
python3 tests/qualification.py --pair --browser firefox --godot "$GODOT"
python3 tests/qualification.py --pair --browser webkit --godot "$GODOT"
python3 tests/engines/run.py --godot --blender --three "$THREE" --lab "$LAB" --phaseone "$PLAYER"
node tests/phaseone.mjs "$RELAY_BUILD"
python3 tests/save_recovery.py
export LIBGL_ALWAYS_SOFTWARE=1 LP_NUM_THREADS=6
xvfb-run -a -s "-screen 0 1440x900x24" python3 tests/soak.py --mode classic --laps 12 &
classic=$!
xvfb-run -a -s "-screen 0 1440x900x24" python3 tests/soak.py --mode watershed --laps 12
wait "$classic"
```

`THREE` points to the local module, `LAB` to the 3D Lab checkout and `RELAY_BUILD` to a scratch directory containing the pinned `src/web/relay.mjs`, `build/relay` and `dist/relay.wasm`. These tools are optional for normal offline authoring. Hosted CI runs three accelerated headless laps per mode and checks the extracted agent kits. The real player is supplied locally.

## Remaining field sign-off

| Open check | Evidence to record before release |
| --- | --- |
| Physical touch | On a real touchscreen, repeat the repair, pan, zoom, cancel a stroke and reopen the project offline. Record device, OS, browser, orientation, missed taps and any clipped controls. |
| Lower-power graphics | On the intended hardware, repeat both terrain runs with live controls, check frame times and input response over sustained play, and complete the [Field Kit checks](FIELD-KIT.md#physical-checks) for physical audio and comfort. Record hardware, driver, resolution, timings, settings and failures. |
| Independent designer | Give a designer unfamiliar with Foundry only the standalone HTML and [trial brief](FIELD-TRIAL.md). Withhold the pair instructions, solution, examples and this report. Record elapsed time, interventions, saved files, replay and survey result. Any coaching means unaided completion is still open. |

For each observation attach the build hash, dated notes and captures with permission. Report failures alongside successful attempts. Keep version selection, tagging and publication with the owner.
