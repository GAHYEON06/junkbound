# Alpine environment revision - 0.7.1

The creator rejected the cone-shaped trees in 0.7.0. This is a structural asset replacement, not a lighting-only change.

## Acceptance

- No tree crown uses stacked ConeGeometry. Near trees reveal tapered trunks, real branches and irregular needle sprays with open sky between them.
- At least six silhouettes/age patterns keep the forest from reading as repeated identical props.
- Trees grow in uneven groups, with changes in scale, rotation and colour; the trail remains readable and free of scenery collisions.
- Needle cutouts cast matching shadows. Opaque cards must not appear as rectangles, and transparent foliage must not sort through itself.
- Rock dressing uses several weathered shapes with strata and top/underside colour differences, not repeated dark icosahedra.
- The original vehicle, contact attachments and physical mountain route remain authoritative.

## Validation limits

Visual review must inspect the real running game, not infer quality from added polygon counts. CPU geometry checks can establish finite coordinates, footprint limits and instance counts; they cannot certify attractive foliage, sound or measured GPU performance.


## Trail revision - 0.7.2

Owner note: the road looks wrong and needs development. The earlier road read as a long manufactured ramp: identical eroded flanks, repeated broad texture interference and zero grade at every survey knot.

The new course uses a continuous shape-preserving uphill grade and more deliberate bends, a 7.2 m base width around the approximately 0.8 m rig, and broader shelter clearings. Widths and positions are authored estimates in mountain-course.js. Two open jump voids remain visible and unsupported. A single polished wheel line, fine gravel, exposed stone shoulders and below-edge broken scree establish scale without adding hidden driving obstacles. The cliff flanks use unequal erosion profiles and rock strata. Geometry must remain attached to the actual road edge, with less than 1 cm rendered/support disagreement at sampled points and no triangles bridging jump gaps.

## Mountain-side shelf integration

The creator rejected the road again: unequal downward flanks still read as a suspended ramp. This revision changes the mountain's cross-section, not the lighting or a prop count.

The trail is cut into a single mountainside. The left side rises into an exposed rock wall; the right side descends into a long scree slope and forested valley. The uphill wall continues beside the two broken-trail gaps. Gap cross-sections expose only the trail shelf and downhill talus, so the mountain is not sliced into repeated isolated ramp segments.

| Layer | Concrete target |
| --- | --- |
| Uphill silhouette | Left flank always rises from the road edge, reaching about 2.8 m above it at 0.9 m outside, 17 m at 7 m, and 49 m at 65 m before the shared longitudinal adjustment. |
| Driving support | The existing road ribbon and two open jump voids remain authoritative. Neither rock dressing nor the valley is advertised as extra support. |
| Wall collision | Renderer imports mountainFlankHeight and MOUNTAIN_FLANK_DISTANCES from the course. Simulation uses mountainWallInfo / mountainWallAt / mountainWallBoundary derived from that same profile. |
| Profile tessellation | Shared outward knots are 0, 0.15, 0.4, 0.9, 1.8, 3.5, 7, 14, 25, 45, 65 m. Longitudinal rows remain at 0.5 m, with survey and jump-edge rows added. |
| Road material | A narrow irregular worn wheel line lies on dirt and small baked gravel. Exposed shoulder patches use seeded hashed value fields. Broad sine-wave stripes, crossed interference and checker patterns are absent from the trail colour generation. |
| Rock material | Rough, nonmetallic stone with restrained fracture marks and irregular colour patches. Snow uses a bounded colour blend without HDR vertex-colour multiplication. |
| Dressing | No trees on the sheer uphill face. Branch-built pine groves grow only on the downhill valley side. Larger boulders sit well beyond the usable road edge; tiny shoulder fragments are embedded rather than creating a second ledge. |
| Camp readability | Flags and warning signs stand on the downhill side rather than inside the new uphill wall. Markers sit outside the supported width. |

Pass/fail review should inspect the base-camp view, a side view of the narrow ridge, a jump edge and a high pass. The player should see mountain above the left edge and valley below the right edge in each applicable view, with no symmetrical extruded-ramp silhouette. The wheel line should remain legible without a repeated large-scale texture pattern. No camera may start inside the new wall.

Geometry and CPU ray tests can check seam heights, finite triangles, gap preservation, collisions and prop placement. They cannot certify the picture, moving shadow quality, GPU frame pacing or attractive foliage. Those remain real-browser review items.