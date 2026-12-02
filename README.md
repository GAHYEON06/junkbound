# JUNKBOUND - Above the Storm

A keyboard-controlled 3D cliff climbing prototype. Find your line. Earn every metre.

## Play locally

Run `npm start`, then open http://127.0.0.1:8767/. Add `?seed=14` for a repeatable course. `npm test` runs the simulation and geometry checks; `npm run build` writes a static export and a standalone HTML artifact.

## Controls

- Hold E to grip a nearby chalk-marked hold.
- While gripping, use W/A/S/D or arrow keys to choose a reachable hold.
- Space pushes off for a leap; use A/D in the air and hold E to catch.
- Release E above a camp shelf to land, restore grip strength and secure a checkpoint.
- P or Escape pauses. Enter starts the expedition or advances after reaching the summit.

## The ascent

A 64-metre wall has three height bands, five camp ledges, two missing sections that require leaps, secure and crumbling holds, telegraphed rockfall and upper-wall crosswinds. Grip strength falls while hanging and transferring. A long fall returns the climber to the last secured camp. The next expedition generates a new layout.

The image is 3D, with rock texture, shared wall geometry, a procedural helmeted climber and animated limbs. Movement is constrained to the cliff face: this prototype is not a freely rotating, fully volumetric climbing simulator. No purchased or generated character asset is claimed.

## Verification

See VERIFICATION.md. Three normal-input simulated ascents reached the summit, including camps and mandatory leaps; real browser input verified the initial climb and first camp. This does not establish full manual playthroughs or a measured GPU performance guarantee.

## Publishing

OpenGame currently serves the previously approved Salvage Run release. This cliff redesign is local and requires creator approval before every OpenGame deploy/publish. Do not call it publicly deployed until CLI status confirms the release is live. Existing salvage simulation sources and regression tests are retained in source history and this checkout.

Three.js r170 is included under MIT; its license is in vendor/THREE-LICENSE.txt. Game-specific geometry, textures and synthesized sounds are original procedural work directed by the creator with GPT coding assistance.
