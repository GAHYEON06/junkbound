# JUNKBOUND - Summit of Scrap

A complete playable mountain delivery course built around the original wheeled junk rig and true contact welding. Haul at least 18 kg of salvage to a 70 m alpine summit. Every part changes how the machine climbs, turns, jumps and balances.

## Play

Public GitHub Pages preview: https://gahyeon06.github.io/junkbound/?v=0.7.1

Run `npm start` for http://127.0.0.1:8767/. Use `?seed=14` for reproducible salvage. `npm test` runs the full suite; `npm run build` writes the static export and standalone HTML. `opengame check . --build --json` validates the separate mountain-only export.

## Controls

- W/S: accelerate and reverse. A/D: steer. Arrow keys also work.
- Hold E while touching a loose object to weld it at the actual contact point. Parts can attach to the chassis or other attached parts.
- Q: detach the last part at its current mounted pose.
- Space: hop; hold with an umbrella to glide.
- Shift: pressure boost with an extinguisher.
- W+S: brake and recover pressure. P/Escape: pause.

The first run teaches these controls. Help explains cargo effects. Graphics, sound, calm camera and the highest unlocked ascent are stored in this browser.

## The expedition

The approximately 200 m winding trail crosses lower forest, a narrow cambered ridge, two broken spans, a steep high pass and the summit approach. Four higher shelters secure recovery points, repair integrity and refill pressure. Falling off an edge costs integrity and returns the rig to the last shelter. A failed ascent can be rebuilt and retried. The summit accepts a delivery only when the cargo manifest is met; clearing unlocks the next ascent with new salvage, a higher quota and stronger bounded wind.

Cargo mass reduces engine response and jump height. Actual mounted positions affect center of mass, steering inertia, fan lever-arm torque and balance. Fridges are heavy, fans exert directional thrust, extinguishers spend rechargeable pressure and umbrellas slow falling while catching crosswinds. High or off-center loads are less stable. Ground support samples fitted cargo geometry and runs after corrections, preventing heavy cargo from sinking through ramps.

## Art and technical scope

The original procedural wheeled character and authored appliance models remain. A shared route definition drives both physical support and the banked rendered trail. The mountain has textured rock walls, distant alpine massifs, height-based snow, pines, camp flags, edge markers and actual open jump gaps. No human climbing avatar is used.

This is an arcade rigid-frame driving game, not a general-purpose rigid-body simulator. The body has suspension/lean animation; cargo follows the authoritative contact frame. This distinction keeps rendered cargo aligned with its contact and support geometry.

See VERIFICATION.md for evidence and limits. Three.js r170 is vendored under MIT in vendor/THREE-LICENSE.txt. Game-specific code, geometry, textures and synthesized audio are original project work directed by the creator with GPT assistance. No sponsor model or commercial-game asset is claimed.

## Publishing

The public OpenGame game at https://opengame.io/g/5w7ht9khve still serves the previously approved Salvage Run release. Do not deploy or publish this update without asking the creator immediately before each OpenGame command: updates to a live game publish automatically after review. The current package is ready for that separate approval.

## Alpine foliage revision (0.7.1)

The cone-stack forest is replaced with six original conifer branch kits: tapered bark trunks, exposed curved branches, irregular three-plane needle sprays and a shared cutout atlas. Filled macro-fronds preserve foliage at a distance, while individual needle strokes add close detail. Main, depth and distance materials share matching cutouts and bounded wind. The 154-tree forest is clustered by scale and age, including four staged mature trees near the first cameras.

Four weathered rock variants, lower-scree grass and baked gravel/needle litter add smaller-scale ground detail. Branch geometry stays outside the supported driving ribbon. This revision changes environment art and fixes standalone HTML bundling; the mountain delivery mechanics are retained.
