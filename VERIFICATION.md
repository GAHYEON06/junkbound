# Verification

Build: **JUNKBOUND 0.1.0**. Tested on 2 December 2026.

## Simulation

Run `npm test` for **10 passing checks** against the actual exported simulation. The suite covers lifecycle, fixed-step movement, real attachment behavior, part effects, fuel, jump/glide, course completion, timeout and scenery collision.

## Browser inspection

The local game was opened in a real desktop browser at 1280 × 720. The WebGL scene, title screen, industrial yard, generated material maps, character and pickup rings rendered. Starting a run, welding the initial fan with E, driving with W and opening pause with Esc were observed. The attached fan appeared on the vehicle and in the HUD.

The CPU tests also check the entire route to extraction. A complete run using only manual browser input has not been verified. No measured frame-rate guarantee is made. Mobile, gamepad and non-WebGL environments were not tested.

The final standalone HTML was served over HTTP and independently opened in the browser. Its WebGL scene and E welding rendered correctly. Help opening/closing and Q dropping were also checked in the regular build. Direct `file://` launch was not verified.

## Packaging

`npm run build` copies the local dependencies and game into `dist/`. No build-time download, secret or account is required. Three.js is bundled under its original MIT license.
