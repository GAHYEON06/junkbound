# Verification - JUNKBOUND 0.6.0

Tested 2 December 2026. Current local game: Above the Storm. Public OpenGame release: the previously approved Salvage Run.

## Current cliff gameplay

`npm test` passes 54 tests: six cliff-specific tests plus 48 retained salvage/geometry regression tests. The earlier tests are not claimed as cliff coverage.

- 300 generated layouts preserve a connected main route, two gaps larger than static reach and five rest ledges. These are generation checks, not 300 played ascents.
- Grip input, strength depletion, gravity after release, crumbling holds, checkpoint retrieval, rockfall warning/collision, pause and fixed stepping are exercised.
- Three complete input-only ascents use normal movement/grip/jump input, read the course and deliberately rest at camps. They do not write to gameplay state or bypass the summit condition. The controller knows the layout; its speed is not a predicted human clear time.

| Seed | Time | Falls | Leaps | Camps secured |
| --- | ---: | ---: | ---: | ---: |
| 14 | 32.16 s | 0 | 3 | 5 |
| 71 | 33.72 s | 0 | 3 | 5 |
| 2026 | 32.24 s | 0 | 3 | 4 |

Next-expedition tests confirm level increment and a changed seed.

## Browser evidence

The real WebGL game loaded through the local server. At the default narrow viewport and a 1024 x 640 test viewport, the title, climber, rock surface, grip HUD and controls rendered. Real W+E input reached approximately 7 metres. A second run reached the first high camp (11.89 m); releasing E landed on the shelf, secured the camp and restored grip to 100%. P paused successfully. No warning/error logs were captured during these inspections.

No full manual browser summit, measured FPS, controller/touch support, realistic full-volume rock collision or human listening assessment is claimed. The motion plane follows the cliff face; the 3D scenery does not imply free movement around every rock.

## Source and packaging

All runtime libraries are local. The static export has index.html at its root. OpenGame local packaging check is run before handoff. OpenGame deployment/publish of this redesign is pending explicit creator approval. The single-file export is provided separately and excluded from the OpenGame deployment build.

## Prior cargo fix retained

The salvage source retains the fix for heavy-cargo terrain support and rendered collision-frame alignment. Before/after reproductions and eight-fridge support tests remain in tests/simulation.test.mjs and tests/vehicle.test.mjs. These do not describe the current climbing character.

Independent read-only review also exercised the existing input-only controller over seeds 1-40: all reached the summit within its 150-second bound. This is simulated controller coverage, not 40 human playthroughs.
