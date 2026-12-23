import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTornFibreTriangles,
  createRipCloth,
  grabNearestNodes,
  shouldSheetFall,
  stepRipCloth,
  type RipGrab,
} from './ripCloth.ts';

function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

describe('fracture-splitting ripCloth physics', () => {
  it('builds a jittered organic triangle mesh pinned along the top edge only', () => {
    const mesh = createRipCloth(
      0,
      0,
      240,
      240,
      40,
      (k, j) => j === 0 && k % 3 === 0,
      makeSeededRng(42)
    );

    assert.equal(mesh.cuts, 0);
    assert.equal(mesh.loose, 0);
    assert.ok(mesh.activeIndexCount > 0);
    assert.equal(mesh.pin[0], 1);
    assert.equal(mesh.pin[3], 1);
    // Bottom row should hang free
    const last = mesh.n - 1;
    assert.equal(mesh.pin[last], 0);
    // Intact sheet should have zero interior torn-edge paper fibres
    assert.equal(buildTornFibreTriangles(mesh), 0);
  });

  it('splits vertices along principal tensile stress and grows pale paper fibres when pulled hard', () => {
    const rng = makeSeededRng(7);
    const mesh = createRipCloth(
      0,
      0,
      300,
      300,
      35,
      (k, j) => j === 0 && k % 2 === 0,
      rng
    );

    const startN = mesh.n;
    const pts = grabNearestNodes(mesh, 150, 170);
    assert.ok(pts.length > 0);
    pts.forEach(([i]) => {
      mesh.held[i] = 1;
    });

    const grab: RipGrab = {
      target: 'sheet',
      pts,
      x: 150,
      y: 170,
      cx: 150,
      cy: 170,
      sx: 150,
      sy: 170,
      at: 0,
    };

    let totalCuts = 0;
    for (let tick = 1; tick <= 35; tick++) {
      grab.x = 150 + tick * 12;
      grab.y = 170 + tick * 14;
      totalCuts += stepRipCloth(mesh, [grab], 'sheet', {
        falling: false,
        windy: false,
        tick,
        hasActiveGrab: true,
      }, rng);
    }

    assert.ok(totalCuts > 0, 'Expected dragging hard to split vertices and tear paper');
    assert.ok(mesh.n >= startN, 'Expected vertex cloning during fracture split');
    assert.ok(buildTornFibreTriangles(mesh) > 0, 'Expected exposed torn edges to produce paper fibres');

    for (let i = 0; i < mesh.n * 2; i++) {
      assert.ok(Number.isFinite(mesh.p[i]), 'All vertex positions must stay finite');
    }
  });

  it('drops the whole sheet when enough cuts accumulate or falling is forced', () => {
    const mesh = createRipCloth(
      0,
      0,
      200,
      200,
      40,
      (k, j) => j === 0 && k % 3 === 0,
      makeSeededRng(11)
    );

    mesh.cuts = Math.ceil((1.6 * 400) / mesh.cell) + 1;
    assert.equal(shouldSheetFall(mesh, 200, 200), true);

    mesh.free.fill(1);
    const y0 = mesh.p[1];
    stepRipCloth(mesh, [], 'sheet', {
      falling: true,
      windy: false,
      tick: 1,
      hasActiveGrab: false,
    });
    assert.ok(mesh.p[1] > y0, 'Pinned top vertex should fall under gravity when released');
  });
});
