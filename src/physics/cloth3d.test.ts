import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createCloth3D,
  cutCloth3D,
  getRevealedRatio3D,
  getTornRatio3D,
  grabCloth3D,
  isPointOnCloth3D,
  moveGrabCloth3D,
  releaseGrabCloth3D,
  resetCloth3D,
  stepCloth3D,
  tearOpeningImmediate3D,
} from './cloth3d';

test('cloth3d initializes uniform structural grid with valid +z normals', () => {
  const sim = createCloth3D(400, 300, 20, 15);
  assert.equal(sim.vertCount, 21 * 16);
  assert.equal(sim.triCount, 20 * 15 * 2);
  assert.equal(sim.activeIndexCount, sim.triCount * 3);
  assert.equal(sim.tornCount, 0);
  assert.equal(isPointOnCloth3D(sim, 200, 150), true);

  const midIdx = (7 * 21 + 10) * 3;
  assert.ok(sim.normals[midIdx + 2] > 0.99);
});

test('grabbing and pulling stretches elastically and rips cleanly under tension', () => {
  const sim = createCloth3D(800, 600, 48, 36);
  grabCloth3D(sim, 400, 280);
  assert.equal(sim.grab.active, true);

  // Pull firmly downward so strained edges cross tearThreshold naturally
  for (let i = 1; i <= 25; i++) {
    moveGrabCloth3D(sim, 400, 280 + i * 10, i * 10);
    stepCloth3D(sim, { dt: 1 / 60, allowTearing: true });
  }
  releaseGrabCloth3D(sim);

  assert.ok(sim.tornCount > 0, `expected tension rip, got tornCount=${sim.tornCount}`);
  assert.ok(sim.removedTriCount > 0);
  assert.ok(getTornRatio3D(sim) > 0);

  for (let i = 0; i < 30; i++) {
    stepCloth3D(sim, { dt: 1 / 60 });
  }

  for (let v = 0; v < sim.vertCount * 3; v++) {
    assert.ok(Number.isFinite(sim.pos[v]));
    assert.ok(Number.isFinite(sim.normals[v]));
  }
});

test('allowTearing false lets grab stretch without breaking any constraint', () => {
  const sim = createCloth3D(600, 400, 30, 20);
  grabCloth3D(sim, 300, 200);
  moveGrabCloth3D(sim, 300, 310, 110);
  for (let i = 0; i < 20; i++) {
    stepCloth3D(sim, { dt: 1 / 60, allowTearing: false });
  }
  releaseGrabCloth3D(sim);
  assert.equal(sim.tornCount, 0);
});

test('cutCloth3D slices cleanly along path and reset restores intact sheet', () => {
  const sim = createCloth3D(600, 400, 30, 20);
  const sliced = cutCloth3D(sim, 220, 160, 380, 240);
  assert.ok(sliced > 0);
  assert.ok(sim.removedTriCount > 0);

  const openingCount = tearOpeningImmediate3D(sim, 0.28);
  assert.ok(openingCount > 10);
  assert.ok(getRevealedRatio3D(sim) > 0.12);
  assert.equal(isPointOnCloth3D(sim, 300, 184), false);

  const restored = resetCloth3D(sim);
  assert.equal(restored.tornCount, 0);
  assert.equal(restored.removedTriCount, 0);
  assert.equal(isPointOnCloth3D(restored, 300, 184), true);
});
