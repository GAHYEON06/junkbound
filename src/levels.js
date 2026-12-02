// Seeded course dressing and bounded difficulty. This module deliberately has
// no simulation import, so the physics engine can provide its terrain sampler.
const TYPES = Object.freeze(['fan', 'extinguisher', 'umbrella', 'fridge']);
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

export function normalizeSeed(seed = 1) {
  if (typeof seed === 'number') return Number.isFinite(seed) ? seed >>> 0 : 1;
  const text = String(seed); let hash = 2166136261;
  for (let i = 0; i < text.length; i++) { hash ^= text.charCodeAt(i); hash = Math.imul(hash, 16777619); }
  return hash >>> 0;
}

export function createRng(seed = 1) {
  let state = normalizeSeed(seed) || 0x6d2b79f5;
  return () => {
    state += 0x6d2b79f5;
    let t = state; t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export function createLevel(requestedLevel = 1, requestedSeed = 1, options = {}) {
  const level = Number.isFinite(Number(requestedLevel)) ? Math.max(1, Math.floor(Number(requestedLevel))) : 1;
  const seed = normalizeSeed(requestedSeed);
  // Difficulty caps, while seeds and layouts continue changing indefinitely.
  const difficulty = clamp((level - 1) / 14, 0, 1), random = createRng(seed ^ Math.imul(level, 0x9e3779b1));
  const range = (a, b) => a + (b - a) * random(), pick = list => list[Math.floor(random() * list.length)];
  const heightFn = typeof options === 'function' ? options : options.terrainHeight;
  const height = (x, z) => { const y = heightFn?.(x, z) ?? 0; return Number.isFinite(y) ? y : 0; };
  const prefix = `L${level}-S${seed.toString(36)}`;
  const hazards = [{ id: `${prefix}-crusher`, type: 'crusher', x: 0, y: 0, z: -34, w: 3.2, d: 2.4, h: 4.2, amplitude: range(6.8, 7.8), speed: range(.82, .93) * (1 + difficulty * .75), phase: range(0, Math.PI * 2), damage: Math.round(14 + difficulty * 8) }];
  const repairs = [-17, -40, -60].map((z, i) => {
    const x = range(-4.2, 4.2), actualZ = z + range(-1.2, 1.2);
    return { id: `${prefix}-repair-${i + 1}`, x, y: height(x, actualZ) + .45, z: actualZ, value: 22 };
  });
  const pickups = [], reserved = [...repairs.map(r => ({ x: r.x, z: r.z }))];
  const valid = (x, z) => Math.abs(x) <= 4.5 && z >= -44 && z <= 18.5 &&
    Math.hypot(x, z - 20) > 1.25 && Math.abs(z + 34) > 3.3 &&
    reserved.every(p => Math.hypot(x - p.x, z - p.z) >= 1.3);
  function place(type, zone, guaranteed = false) {
    let x, z, accepted = false;
    for (let attempt = 0; attempt < 100; attempt++) {
      x = range(zone.minX ?? -4.2, zone.maxX ?? 4.2); z = range(zone.minZ, zone.maxZ);
      if (valid(x, z)) { accepted = true; break; }
    }
    // A deterministic scan is a bounded fallback, not an unchecked overlap.
    if (!accepted) {
      for (let zz = zone.minZ; zz <= zone.maxZ && !accepted; zz += .5) for (let xx = zone.minX ?? -4.2; xx <= (zone.maxX ?? 4.2); xx += .5) {
        if (valid(xx, zz)) { x = xx; z = zz; accepted = true; break; }
      }
    }
    if (!accepted) throw new Error('Unable to place a reachable course pickup.');
    const pickup = { id: `${prefix}-part-${pickups.length + 1}`, type, x, y: height(x, z) + .55, z, rotationY: range(-Math.PI, Math.PI), collected: false, guaranteed };
    pickups.push(pickup); reserved.push(pickup); return pickup;
  }
  // An actual contact-reachable loose part starts within 2.6m of the chassis.
  const firstType = pick(TYPES), side = random() < .5 ? -1 : 1;
  place(firstType, { minX: side < 0 ? -1.1 : .5, maxX: side < 0 ? -.5 : 1.1, minZ: 17.9, maxZ: 18.4 }, true);
  const powerRoute = random() < .5 ? 'pressure' : 'fans';
  if (powerRoute === 'pressure') place('extinguisher', { minZ: -22, maxZ: -10 }, true);
  else { place('fan', { minZ: -16, maxZ: -7 }, true); place('fan', { minZ: -23, maxZ: -17 }, true); }
  const liftRoute = random() < .5 ? 'glide' : 'ballast';
  place(liftRoute === 'glide' ? 'umbrella' : 'fridge', { minZ: -42.5, maxZ: -38 }, true);
  const targetCount = 10 + Math.floor(random() * 7);
  const zones = [{ minZ: 1, maxZ: 15.5 }, { minZ: -24, maxZ: -7 }, { minZ: -43, maxZ: -30 }];
  // Every sector gets additional randomized props; remaining positions and
  // types vary independently instead of preserving a fixed template.
  for (let i = 0; pickups.length < targetCount; i++) place(pick(TYPES), zones[i < 3 ? i : Math.floor(random() * zones.length)]);
  // Generation order carries no gameplay clue about guaranteed resources.
  for (let i = pickups.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [pickups[i], pickups[j]] = [pickups[j], pickups[i]]; }
  return {
    level, seed, difficulty, pickups, hazards, repairs,
    timeLimit: Math.max(110, 180 - (level - 1) * 5),
    windStrength: 1 + difficulty * .55,
    powerRoute, liftRoute,
  };
}

export const generateLevel = createLevel;
