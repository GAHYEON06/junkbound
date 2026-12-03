# Verification - JUNKBOUND 0.7.1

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

## Forest revision evidence (0.7.1)

The creator rejected the cone trees. Actual browser before/after views were reviewed, then the first replacement was rejected internally because thin needles vanished at distance. The final atlas adds opaque dark-green frond masses beneath individual needles, larger and tilted sprays, and end-on clusters. Crown geometry no longer uses cones.

Independent CPU geometry audit: 154/154 trees including all four mature foreground placements, six variants, 12 forest color batches, 237,861 instanced triangles, finite attributes, and a minimum tested branch/card-to-road clearance of about 0.872 m. Maximum wind displacement is much smaller than that margin. Main/depth/distance shaders share matching cutouts and sway. These metrics establish bounds and resources, not an artistic quality score or measured frame rate.

The local game and the single-file HTML were opened in a real WebGL browser. Menus reached an enabled Start climb state; actual keyboard input entered play and pause. Final captures showed textured fronds, branches, irregular forest spacing, gravel and scree grass without browser warning/error logs. Before/after and play screenshots are in outputs/JUNKBOUND_Forest_*.jpg.

`npm test` still passes all 64 checks. The standalone build now replaces the dynamic main import and the complete versioned Three.js import-map target. It was verified over HTTP, not through the file: protocol. OpenGame packaging excludes that separate single-file artifact and is checked independently. No OpenGame deploy/publish was run.


## 0.7.2 trail revision

68 tests pass, including 14 mountain tests. The unchanged normal-input controller delivered contact-welded extinguisher and fridge (19 kg) across both gaps for seeds 14, 71 and 2026: 57.442 game seconds, 213.574 m, zero falls, zero floor penetration. Rockfall damage was repaired at a shelter; these are automated route results, not a manual full ascent or a human difficulty estimate.

Independent actual-geometry audit: 13,376 road triangles, maximum sampled support disagreement 0.002982 m, no triangles over jump voids, no road/cliff seam mismatch, no inverted gap-cap columns. All 376 scree instances remain outside support, minimum tested vertex clearance 0.149 m.

Actual Chrome WebGL boot and initial refrigerator welding/driving checked; no warning/error console messages. Full manual summit and real-device frame pacing remain unverified. OpenGame local check accepts 15 runtime files with no findings. OpenGame live release was not changed.


## 0.7.3 cliff shelf
Left uphill wall and right unsupported valley share renderer/physics profiles. 17 mountain tests pass including chassis/rotated cargo wall contact at coarse caller steps and no invisible downhill wall. Three input-only 19 kg summit runs still pass. Independent visible wall ray comparisons differ by at most 6.72 mm horizontally; road samples 2.982 mm; zero gap bridges. Real WebGL initial driving and refrigerator welding checked with no console warnings/errors. Manual summit and GPU frame pacing remain unverified. OpenGame live release unchanged.
