import test from 'node:test';
import assert from 'node:assert/strict';
import {createLevel, createRng, normalizeSeed} from '../src/levels.js';

const sampleHeight = (x, z) => z < -15 && z > -29 ? 1.2 : 0;
const levels = [1, 2, 5, 10, 25, 1000000];

test('seeded level generation is repeatable and samples the supplied terrain', () => {
  assert.deepEqual(createLevel(4, 'workshop', {terrainHeight: sampleHeight}), createLevel(4, 'workshop', {terrainHeight: sampleHeight}));
  const course = createLevel(4, 10, {terrainHeight: sampleHeight});
  for (const p of course.pickups) assert.equal(p.y, sampleHeight(p.x, p.z) + .55);
  for (const r of course.repairs) assert.equal(r.y, sampleHeight(r.x, r.z) + .45);
  assert.equal(normalizeSeed('workshop'), normalizeSeed('workshop'));
  const a = createRng(0), b = createRng(0);
  assert.deepEqual(Array.from({length: 20}, a), Array.from({length: 20}, b));
});

test('1800 seeded courses preserve required resources, spacing, safe bounds and difficulty caps', () => {
  const types = new Set(['fan', 'extinguisher', 'umbrella', 'fridge']);
  for (const level of levels) for (let seed = 0; seed < 300; seed++) {
    const course = createLevel(level, seed);
    assert.ok(course.pickups.length >= 10 && course.pickups.length <= 16);
    assert.equal(new Set(course.pickups.map(p => p.id)).size, course.pickups.length);
    assert.ok(course.pickups.some(p => Math.hypot(p.x, p.z - 20) < 2.6), 'initial contact-reachable part');
    const beforePower = course.pickups.filter(p => p.z > -25);
    assert.ok(beforePower.some(p => p.type === 'extinguisher') || beforePower.filter(p => p.type === 'fan').length >= 2, 'power-gate resources reachable before the gate');
    assert.ok(course.pickups.some(p => p.z > -44 && p.z < -28 && ['umbrella', 'fridge'].includes(p.type)), 'lift resource before launch ramp');
    for (const zone of [[0, 17], [-25, -5], [-44, -29]]) assert.ok(course.pickups.some(p => p.z > zone[0] && p.z < zone[1]), 'extra props in each sector');
    const all = [...course.pickups, ...course.repairs];
    for (const p of course.pickups) {
      assert.ok(types.has(p.type)); assert.ok(Math.abs(p.x) <= 4.5 && p.z >= -44 && p.z <= 18.5);
      assert.ok(Math.hypot(p.x, p.z - 20) > 1.25); assert.ok(Math.abs(p.z + 34) > 3.3, 'clear of full moving-crusher sweep');
      assert.ok(Number.isFinite(p.rotationY) && Math.abs(p.rotationY) <= Math.PI);
      for (const q of all) if (q !== p) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) >= 1.3 - 1e-9, 'props do not overlap');
    }
    assert.ok(course.timeLimit >= 110 && course.timeLimit <= 180);
    assert.ok(course.windStrength >= 1 && course.windStrength <= 1.55);
    for (const hazard of course.hazards) {
      assert.ok(hazard.speed > 0 && hazard.speed <= 1.8); assert.ok(hazard.damage >= 14 && hazard.damage <= 22);
      assert.ok(hazard.amplitude <= 8); assert.equal(hazard.z, -34);
    }
  }
});

test('props vary in count, type order, positions and rotation rather than only renaming ids', () => {
  const layouts = new Set(), typeOrders = new Set(), counts = new Set(), powerRoutes = new Set(), liftRoutes = new Set();
  for (let seed = 0; seed < 300; seed++) {
    const course = createLevel(1, seed); counts.add(course.pickups.length); powerRoutes.add(course.powerRoute); liftRoutes.add(course.liftRoute);
    layouts.add(JSON.stringify(course.pickups.map(p => [p.type, p.x.toFixed(2), p.z.toFixed(2), p.rotationY.toFixed(2)])));
    typeOrders.add(course.pickups.map(p => p.type).join(','));
  }
  assert.equal(layouts.size, 300); assert.ok(typeOrders.size > 250); assert.equal(counts.size, 7); assert.equal(powerRoutes.size, 2); assert.equal(liftRoutes.size, 2);
  assert.notDeepEqual(createLevel(1, 123).pickups, createLevel(2, 123).pickups);
});

test('invalid level and seed inputs remain finite while high levels stay bounded', () => {
  assert.equal(createLevel(-4, NaN).level, 1); assert.equal(createLevel(Infinity, NaN).level, 1);
  const high = createLevel(1000000000, 42); assert.equal(high.timeLimit, 110); assert.equal(high.difficulty, 1);
  assert.ok(high.hazards.every(h => Number.isFinite(h.speed) && Number.isFinite(h.phase)));
  assert.equal(createLevel(2, 42, {terrainHeight: () => NaN}).pickups.every(p => Number.isFinite(p.y)), true);
});
