# Verification

Build: **JUNKBOUND 0.5.1**. Tested on 2 December 2026.

## Automated checks

`npm test` passes **48 tests** with zero failures. The suite exercises the actual simulation and fitted contact geometry, plus real Three.js CPU scene objects.

- Contact must be within 0.18 game units of fitted convex surfaces. Tests cover front, rear, left, right, top, underside, chassis yaw, all prop Euler axes, part-on-part chains, no-overlap correction, exact detach pose and the empty corner around a round fan cage.
- Underbody cargo increases ground clearance; the collision footprint and center of mass follow actual mounts. Tests check solid loose-prop contact windows, directional fan forces, lever-arm torque, pressure recovery, jump/glide, gates, repairs, hazards and timeout.
- Random generation checks **1,800 courses** across 300 seeds and six difficulty levels for resource availability, spacing, bounds and capped difficulty. This is generation validation, not a claim that all those courses have been played through.
- The real Three.js CPU scene checks mount matrices, child transforms, weld seam normals, locked canopy poses and resource reuse. Actual raycasting verifies visible parent surfaces near contact witnesses. A minimal 2D context is used for labels; this is not GPU rendering coverage.

## Input-only complete runs

`tests/driving.test.mjs` drives and welds through two successive generated levels using normal forward/turn/brake/boost/jump inputs and the same contact-weld API as E. It never writes to player position, velocity, time, pickups, health, cargo or gate state.

| Result | Level 1 | Level 2 |
| --- | ---: | ---: |
| Seed | 14 | 557566288 |
| Time | 65.342 / 180 s | 45.475 / 175 s |
| Integrity | 86.647 | 100 |
| Distance | 93.036 | 89.406 |
| Contact welds | 10 | 5 |
| Crusher hits | 3 | 0 |

The test verifies different layouts/seeds, successful next-level advancement, reduced time limit, preserved score and actual part-on-part welds. Campaign score after both clears: **7,983**. The recorded data is emitted as `SEEDED_INPUT_ONLY_EVIDENCE`.

## Dashed-lane boundary

The playable horizontal limits share the rendered line geometry: the inner edges at x = ±6.14. Every physics step constrains the entire current hull, including rotating mounted cargo and airborne movement. Outward horizontal velocity is canceled without a bounce or boundary damage. Dedicated tests cover sustained edge driving, rotating cargo and airborne boosts. The two-level input-only test checks every frame and recorded zero lane violations in both clears. Its controller uses normal leaf detachment when a large rig gets stuck.

## Browser inspection

The actual WebGL game was opened in a desktop browser. The level indicator, randomized loose props, true contact weld prompt and assembled part rendered. Using real keyboard input with seed 14, steering toward the initial extinguisher and holding E while driving welded it to the front of the chassis at approximately local (-0.123, -0.648, -0.861), rather than a side slot. Q detached it at that pose and E welded it again. Retry changed seed 14 to 557566288 while retaining level 1.

The integration review also corrected an empty-parts HUD reset and kept camera orbit available while parked for assembly inspection. Highest unlocked level persistence is implemented in browser local storage. A full manual browser clear of both levels, browser-storage survival across device changes, mobile/gamepad input and a measured GPU FPS guarantee are not claimed.

No browser shader/runtime errors were observed during the contact-welding inspection. CPU render timing telemetry is not presented as a GPU FPS benchmark.

## Packaging

`npm run build` includes all runtime dependencies locally. The single-file HTML and static ZIP do not require a server API, sign-in, installation, external font, remote asset or secret to play over HTTP. Direct file-scheme launch is not verified in the development browser. The OpenGame ZIP has index.html at its root and the original Three.js MIT license in vendor/.

OpenGame upload, platform review and competition entry are separate from the verified GitHub Pages preview and are not completed by this build.

## First-play polish, version 0.5.0

Added live contextual advice, per-part contact descriptions, actual gate readiness and distance, a four-stop route indicator, a nearby first-part highlight and P as a second pause key. Advice respects collected salvage, the eight-part cap and physically locked umbrellas. Five new tests exercise these branches without mutating simulation state.

Browser inspection at the default narrow window and 1024 x 640 confirmed readable advice clear of the vehicle. Real W/A/E input welded an extinguisher to the chassis and changed the first gate to READY; P paused and resumed. No browser warnings or errors were recorded in that inspection. OpenGame hosting of this new version is pending separate deployment approval; the previously published release is unchanged.

## Cargo-ground regression, version 0.5.1

Reproduced two independent failures before fixing them: mounted cargo/seams moved away from their collision transforms during lean/landing animation, and long cargo over an ascending ramp intersected the terrain beneath its outer end. Wheel, cargo and seams now use the authoritative root frame; body animation remains cosmetic. Support is sampled conservatively under each fitted collider, and is settled again after bounds/obstacle corrections and on attachment.

All 48 tests pass. The additional stress test uses eight synthetic fridges (132 total mass) over six terrain locations, steering and lane clamps at 30 and 120 Hz; every transformed bounding-box corner stays above its sampled terrain. This is CPU geometry/simulation coverage, not a claim of a manual browser run with eight fridges. Two consecutive input-only level clears still pass. New OpenGame deployment remains pending creator approval.
