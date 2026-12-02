# JUNKBOUND

**Build wrong. Escape right.**

![JUNKBOUND title screen captured from the running WebGL game](docs/title.jpg)

A playable, desktop-browser 3D prototype about a one-wheeled scrap creature trying to escape an industrial salvage yard. Weld found objects onto your chassis, manage the handling they create, and carry your ridiculous machine through three checkpoints before the 180-second lockdown.

## Play locally

Requires Node.js 18 or newer and a desktop browser with WebGL 2 / hardware acceleration. There are no npm packages to install and no external asset downloads.

```sh
npm start
```

Open **http://127.0.0.1:8767**. Choose a graphics preset and select **ENTER THE YARD**. The first fan is already within welding distance of the starting position.

For a static build:

```sh
npm run build
```

Serve the generated `dist/` folder with any static web server. Relative URLs support both root hosting and repository subpaths.

The build also creates **`dist/JUNKBOUND.html`**, a single-file edition with the game code, Three.js and all generated assets embedded. Downloadable editions are attached to the GitHub release. The single-file edition was browser-checked over HTTP; direct `file://` launch was not verified in the development browser.

## Controls

| Input | Action |
| --- | --- |
| W / S | Accelerate / reverse |
| A / D | Steer left / right |
| E | Weld the nearest loose part within reach |
| Q | Drop the most recently attached part; it can be collected again |
| Space | Hop; hold in the air to glide with an umbrella |
| Shift | Pressure boost with an extinguisher |
| W + S | Brake |
| Mouse drag | Look around the vehicle |
| Esc | Pause / resume |

Welding uses the side where the pickup is located relative to your vehicle. Approach a part from another angle to change its mounting side. Balance left and right fans or counter-steer the pull. Up to eight attachments fit on the chassis.

## Parts that change the machine

- **Desk fan:** adds continuous thrust and a steering pull when mounted off-center. Two opposing fans can balance each other.
- **Fire extinguisher:** unlocks pressure boost. Hold Shift to spend pressure, then release it to recharge.
- **Umbrella:** slows descent while Space is held. Especially useful after the second loading ramp.
- **Mini fridge:** adds substantial mass. Acceleration decreases, while traction and resistance to wind and fan imbalance improve.

Pass the three illuminated checkpoint frames in sequence and reach **EXIT / EXTRACTION**. Hard landings and high-speed collisions reduce integrity. Checkpoints restore a little integrity and pressure. Restart from the pause or results screen.

## Visual direction

An original industrial dusk setting: corrugated shipping containers with ribs and locking bars, a gantry crane, pipe runs, workshop bays, cable reels, grime-painted wet pavement, lane markings, inspection lights, steam and dust. The small mechanical character has a treaded wheel, hub bolts, suspension, illuminated eyes, serial plates and visible functional attachments.

The renderer uses physically based materials, a local reflection rig, tone mapping, shadow maps, instanced scenery and generated material maps. All scenery and part models are authored in code; all material maps and signs are generated locally. No remote fonts, analytics, account system, API keys or network requests are used by the game.

## Scope

This is a **first playable vertical slice**, not a finished commercial release. It contains one yard, four attachment types, three checkpoints and a complete start/pause/win/fail/restart loop. The handling is deterministic arcade physics, not a general-purpose rigid-body or soft-body construction simulator. Attachments use predefined mounting positions. Desktop keyboard play is the supported input method; mobile touch controls, gamepads, multiplayer, campaigns and save files are not implemented.

## Development

```sh
npm test
npm run build
```

The tests exercise the actual simulation: lifecycle transitions, attachment side and torque, heavy cargo behavior, pressure consumption/recovery, jump edge detection, umbrella descent, full-course completion, fixed-step consistency, timeout and collisions. Browser inspection additionally checks actual WebGL rendering and wired controls. See `VERIFICATION.md` for the tested build and limits.

| File | Responsibility |
| --- | --- |
| `src/simulation.js` | Pure 120 Hz simulation, world dimensions, terrain and state transitions |
| `src/environment.js` | Instanced industrial scenery and shared-height terrain rendering |
| `src/vehicle.js` | Detailed mechanical character, visible mounts and animated parts |
| `src/main.js` | Rendering, camera, keyboard input, HUD and effects |
| `src/audio.js` | Locally synthesized mechanical audio and event cues |
| `src/style.css` | Responsive English title screen, HUD, help, pause and results |
| `vendor/three.module.js` | Vendored Three.js r170, MIT licensed |

## Credits

Original game code, procedural geometry, textures, interface and sound synthesis: this project. Three.js r170: copyright 2010–2024 Three.js Authors, MIT license; the original license is included at `vendor/THREE-LICENSE.txt`. No assets from GTA or other commercial games are included.

The repository does not claim that the concept is unprecedented or that the prototype has commercial-release production quality.
