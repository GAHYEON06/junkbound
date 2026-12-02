# Verification

Build: **JUNKBOUND 0.2.0**. Tested on 2 December 2026.

## Simulation

Run `npm test` for **15 passing checks** against the actual exported simulation. The suite covers lifecycle, fixed-step movement, attachment side and mass, pressure recovery, jump/glide, the three real gate mechanisms and their alternate solutions, timeout, container and roof collision, moving crusher damage/cooldown and one-use repairs.

`tests/driving.test.mjs` completes the course using normal forward/turn/brake/boost/jump inputs and the same proximity attachment API as E. It never writes to simulation position, velocity, checkpoints, time, pickups or health. Measured run: **35.867 seconds**, **93.515 meters**, **100 integrity**, **0 collisions**, **0 crusher hits**, **3.150 seconds boosting** and **3.958 seconds airborne**. It collects an actual fan, extinguisher and umbrella and opens the canopy. The test prints the reproducible result as `FULL_COURSE_INPUT_ONLY_EVIDENCE`.

## Browser inspection

The local game was opened in a real desktop browser at 1280 × 720. The WebGL scene, title screen, industrial yard, generated material maps, character and pickup rings rendered. Starting a run, welding the initial fan with E, driving with W and opening pause with Esc were observed. The attached fan appeared on the vehicle and in the HUD.

The CPU tests check the entire route to extraction. A complete run using only manual browser input has not been verified. No measured frame-rate guarantee is made. Mobile, gamepad and non-WebGL environments were not tested.

The final standalone HTML was served over HTTP and independently opened in the browser. Its WebGL scene and E welding rendered correctly. Help opening/closing and Q dropping were also checked in the regular build. Direct `file://` launch was not verified.

The 0.2 graphics pass was inspected in a real browser: worn part models, expressive character, animated conveyor, new sector hints and particle/post-process effects rendered. No shader compilation errors were observed. Geometry/state checks also verified umbrella open/close, pressure jets, repeated attach/drop resource reuse, shared crusher pose, repair visibility and pause freeze. Render telemetry is available as a read-only canvas data attribute for debugging; a single CPU render duration is not presented as a GPU frame-rate benchmark.

## Packaging

`npm run build` copies the local dependencies and game into `dist/`. No build-time download, secret or account is required. Three.js is bundled under its original MIT license.

The OpenGame ZIP contains `index.html` at its root with `src/` and `vendor/`. It is a prepared static build, not proof of OpenGame upload, platform approval or competition entry.
