import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyPointerDrag,
  createClothSimulation,
  getRevealedRatio,
  getTornRatio,
  isPointOnIntactCloth,
  resetClothSimulation,
  segmentsIntersect,
  stepClothSimulation,
  tearBurstImmediate,
} from './tearableCloth';

test('segment intersection detects crossing segments accurately', () => {
  assert.equal(segmentsIntersect(0, 0, 10, 10, 0, 10, 10, 0), true);
  assert.equal(segmentsIntersect(0, 0, 5, 0, 0, 5, 5, 5), false);
});

test('cloth initialization builds expected grid, quads, and stitches', () => {
  const sim = createClothSimulation(400, 300, 8, 6);
  assert.equal(sim.quads.length, 48);
  assert.equal(sim.points.length, 48 * 4);
  assert.equal(sim.tornCount, 0);
  assert.equal(sim.hasActivity, false);
  // Expect 2 stitches per horizontal neighbor edge + 2 per vertical neighbor edge
  const expectedHorizontal = (8 - 1) * 6 * 2;
  const expectedVertical = 8 * (6 - 1) * 2;
  assert.equal(sim.stitches.length, expectedHorizontal + expectedVertical);
});

test('undisturbed cloth stays stable and intact under stepping', () => {
  const sim = createClothSimulation(400, 300, 8, 6);
  for (let i = 0; i < 10; i++) {
    stepClothSimulation(sim, { dt: 1 / 60 });
  }
  assert.equal(sim.tornCount, 0);
  assert.equal(sim.hasActivity, false);
  assert.equal(isPointOnIntactCloth(sim, 200, 150), true);
});

test('dragging in tear mode slices stitches and produces finite physics state', () => {
  const sim = createClothSimulation(400, 300, 10, 8);
  const newlyTorn = applyPointerDrag(sim, {
    prevX: 100,
    prevY: 150,
    x: 300,
    y: 150,
    mode: 'tear',
  });
  assert.ok(newlyTorn > 0, `expected >0 torn stitches, got ${newlyTorn}`);
  assert.ok(sim.tornCount > 0);
  assert.ok(getTornRatio(sim) > 0);

  for (let i = 0; i < 30; i++) {
    stepClothSimulation(sim, { dt: 1 / 60 });
  }

  for (const p of sim.points) {
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z));
  }
  const tornAfterIdle = sim.tornCount;
  assert.ok(tornAfterIdle < sim.stitches.length * 0.45, `sheet shattered passively: ${tornAfterIdle}/${sim.stitches.length}`);
  assert.ok(getRevealedRatio(sim) > 0);
});

test('grab mode pulls cloth without slicing stitches immediately', () => {
  const sim = createClothSimulation(400, 300, 10, 8);
  const torn = applyPointerDrag(sim, {
    prevX: 200,
    prevY: 150,
    x: 215,
    y: 162,
    mode: 'grab',
  });
  assert.equal(torn, 0);
  assert.equal(sim.hasActivity, true);
});

test('tearBurstImmediate opens a central hole and reset restores cleanly', () => {
  const sim = createClothSimulation(600, 400, 12, 8);
  const torn = tearBurstImmediate(sim, 0.42);
  assert.ok(torn > 10, `expected >10 torn stitches, got ${torn}`);

  for (let i = 0; i < 45; i++) {
    stepClothSimulation(sim, { dt: 1 / 60 });
  }
  assert.equal(isPointOnIntactCloth(sim, 300, 184), false);

  const reset = resetClothSimulation(sim);
  assert.equal(reset.tornCount, 0);
  assert.equal(reset.hasActivity, false);
  assert.equal(isPointOnIntactCloth(reset, 300, 184), true);
});
