# Verification - JUNKBOUND 0.7.0

Tested 3 December 2026. Current build: Summit of Scrap, the original contact-welded wheeled rig on a hazardous mountain. The temporary human-climbing prototype is not the active game.

## Automated checks

`npm test` passes 64 tests. Ten specifically exercise the new mountain system; 54 retained checks cover attachment geometry, real Three.js mount transforms, prior regression cases and the separate archived cliff prototype. The retained checks are not all described as mountain gameplay coverage.

Mountain checks verify true initial contact welding, exact detach poses, slower uphill motion and lower jumps under heavy cargo, center-of-mass balance, low cargo support, eight-fridge support on camp and steep ramp locations, edge-fall recovery, rejection of underweight summit delivery, no far-ledge magnetic snap, pause and level progression.

## Input-only mountain clears

The controller reads the route and simulation and uses normal forward/turn/brake/boost/jump and contact-weld controls. It never writes player positions, velocity, cargo, health, checkpoints or clocks. It welds the real starting extinguisher and fridge, secures all four higher shelters, jumps both gaps and reaches the summit with the delivery quota satisfied.

| Seed | Time | Cargo / target | Integrity | Falls | Distance | Jumps | Grounded support penetration |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 14 | 42.717 s | 19 / 18 kg | 100 | 0 | 204.633 m | 2 | 0 |
| 71 | 42.717 s | 19 / 18 kg | 100 | 0 | 204.633 m | 2 | 0 |
| 2026 | 42.717 s | 19 / 18 kg | 100 | 0 | 204.633 m | 2 | 0 |

Score 8,290 is carried into level 2, which has a new seed. Identical clear metrics are expected: the route and starter cargo are fixed, while randomized shelter stock is avoided by this controller. The controller knows the route; its time is not a human difficulty or performance measurement. Higher ascents are not claimed as fully played through.

The separate 132 kg/eight-fridge synthetic fixture is braked at the lower shelter, a steep ramp and the high shelter. It checks sustained support without terrain penetration or falls. It is not an eight-fridge full-course clear.

## Browser inspection

The local WebGL game was inspected at 1280 x 720 and the default narrow browser window. The original wheeled character, actual contact cargo, mountain trail, menus, help, pause, route HUD, cargo manifest, mass and balance rendered. Real keyboard inputs welded an extinguisher and then a fridge: total rig mass 31 kg, cargo 19 kg, actual mounted poses recorded in DOM telemetry. The loaded rig was driven onto the foothill climb, then braked and paused.

Final polish moved the first-run hint away from the rig, attached title-screen display parts directly to the vehicle, made base camp flat, reduced washed-out lighting and corrected a PMREM blur warning. Final browser inspection recorded no warning/error logs. Screenshots are in outputs/JUNKBOUND_Mountain_Menu.jpg and outputs/JUNKBOUND_Mountain_Play.jpg.

No full manual browser summit, GPU FPS guarantee, mobile/gamepad parity, or human listening assessment is claimed. Read-only render timing is CPU submission timing and is not presented as a GPU benchmark.

## Shared terrain and packaging

The trail is sampled from the same mountain-course module as physics, including bank and gap boundaries. The environment contributor used actual Three.js raycasting over 816 trail samples and observed a maximum approximation error of about 0.0074 m; neither gap center contained a road triangle. Static roadside scenery is placed outside the supported lane.

The OpenGame-only export includes local runtime dependencies and no standalone data-URL HTML. `opengame check . --build --json` passes with no blockers. The standalone file is a separate download. OpenGame hosting of this new version is pending explicit creator approval; the previously published release remains unchanged.
