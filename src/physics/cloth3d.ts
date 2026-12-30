export type InteractionMode = 'tear' | 'grab' | 'cut';

export interface GrabHandle {
  active: boolean;
  targetX: number;
  targetY: number;
  targetZ: number;
  /** Latched vertex indices inside the circular grab brush */
  verts: number[];
  /** Relative rest offset from grab point at grab start */
  offX: Float32Array;
  offY: Float32Array;
  /** Smooth radial weight (0..1) inside the grab brush */
  weights: Float32Array;
}

export interface Cloth3D {
  width: number;
  height: number;
  cols: number;
  rows: number;
  cellW: number;
  cellH: number;
  vertCount: number;
  quadCount: number;
  triCount: number;
  hStructCount: number;
  structCount: number;

  /** Interleaved xyz positions in viewport CSS pixels (+z towards viewer) */
  pos: Float32Array;
  /** Previous xyz positions for Verlet integration */
  prev: Float32Array;
  /** Original flat rest xyz positions */
  rest: Float32Array;
  /** Per-vertex UV coordinates (0..1, v=0 top, v=1 bottom) */
  uv: Float32Array;
  /** Smooth area-weighted vertex normals (xyz) */
  normals: Float32Array;
  /** 1 if pinned to viewport border */
  pinned: Uint8Array;
  /** 1 if vertex touches any broken structural edge */
  torn: Uint8Array;

  /** Structural horizontal + vertical springs (SoA layout for zero-GC speed) */
  cA: Uint16Array;
  cB: Uint16Array;
  cRest: Float32Array;
  cBroken: Uint8Array;
  /** Slight per-edge threshold multiplier for organic non-boxy rips */
  cTearVar: Float32Array;

  /** Stiffness per constraint relaxation pass (matches pushmatrix/tearable's fluid 0.25–0.32 feel) */
  stiffness: number;
  /** Edge stretch multiplier where links snap permanently */
  tearThreshold: number;
  /** Maximum rendered triangle edge length squared */
  maxRenderEdgeSq: number;

  /** Dynamic triangle index buffer containing strictly intact triangles */
  indices: Uint16Array;
  activeIndexCount: number;

  /** Active latched pointer grab (authentic grab -> moveGrab -> releaseGrab physics) */
  grab: GrabHandle;

  /** Total broken structural constraints */
  tornCount: number;
  /** Total omitted triangles due to tearing */
  removedTriCount: number;
  /** True once user interacted or any constraint tore */
  hasActivity: boolean;
  /** Elapsed simulation time in seconds */
  time: number;

  /** Smooth progressive opening animation for "Or open portfolio" */
  burstActive: boolean;
  burstProgress: number;
  burstCenterX: number;
  burstCenterY: number;
}

export interface Step3DOptions {
  dt: number;
  iterations?: number;
  damping?: number;
  gravity?: number;
}

function hash2D(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Matches pushmatrix/tearable's fine uniform mesh density while staying crisp
 * and fast in software WebGL. Desktop uses ~100×62 (~6,300 vertices).
 */
export function chooseCloth3DGrid(width: number, height: number): { cols: number; rows: number } {
  if (width < 640) {
    const cols = 38;
    const rows = Math.max(42, Math.min(72, Math.round(cols * (height / Math.max(1, width)))));
    return { cols, rows };
  }
  const cols = 96;
  const rows = Math.max(44, Math.min(70, Math.round(cols * (height / Math.max(1, width)))));
  return { cols, rows };
}

export function createCloth3D(
  width: number,
  height: number,
  colsOverride?: number,
  rowsOverride?: number
): Cloth3D {
  const auto = chooseCloth3DGrid(width, height);
  const cols = colsOverride ?? auto.cols;
  const rows = rowsOverride ?? auto.rows;
  const cellW = width / cols;
  const cellH = height / rows;

  const vertCount = (cols + 1) * (rows + 1);
  const quadCount = cols * rows;
  const triCount = quadCount * 2;

  const pos = new Float32Array(vertCount * 3);
  const prev = new Float32Array(vertCount * 3);
  const rest = new Float32Array(vertCount * 3);
  const uv = new Float32Array(vertCount * 2);
  const normals = new Float32Array(vertCount * 3);
  const pinned = new Uint8Array(vertCount);
  const torn = new Uint8Array(vertCount);

  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const idx = r * (cols + 1) + c;
      const x = c * cellW;
      const y = r * cellH;
      const p3 = idx * 3;
      const p2 = idx * 2;

      pos[p3] = x;
      pos[p3 + 1] = y;
      pos[p3 + 2] = 0;

      prev[p3] = x;
      prev[p3 + 1] = y;
      prev[p3 + 2] = 0;

      rest[p3] = x;
      rest[p3 + 1] = y;
      rest[p3 + 2] = 0;

      uv[p2] = c / cols;
      uv[p2 + 1] = r / rows;

      normals[p3 + 2] = 1;

      // Pin all four viewport borders so pulling stretches tautly & tears open dramatically
      const onEdge = r === 0 || r === rows || c === 0 || c === cols;
      pinned[idx] = onEdge ? 1 : 0;
    }
  }

  // Structural horizontal + vertical constraints (exact pushmatrix/tearable topology)
  const hStructCount = (rows + 1) * cols;
  const vStructCount = rows * (cols + 1);
  const structCount = hStructCount + vStructCount;

  const cA = new Uint16Array(structCount);
  const cB = new Uint16Array(structCount);
  const cRest = new Float32Array(structCount);
  const cBroken = new Uint8Array(structCount);
  const cTearVar = new Float32Array(structCount);

  let ci = 0;
  // Smooth low-frequency coherent strength field (prevents random scattered pinhole tears!)
  const coherentVar = (c: number, r: number) =>
    0.94 +
    0.06 * Math.sin(c * 0.35 + r * 0.22) +
    0.05 * Math.cos(c * 0.19 - r * 0.31);

  // 1. Horizontal structural springs
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * (cols + 1) + c;
      const border = r === 0 || r === rows;
      const nearFrame = r <= 4 || r >= rows - 3 || c <= 3 || c >= cols - 3;
      cA[ci] = i;
      cB[ci] = i + 1;
      cRest[ci] = cellW;
      cBroken[ci] = 0;
      const frameBoost = nearFrame ? 4.5 : 1.0;
      cTearVar[ci] = border ? 999 : coherentVar(c, r) * frameBoost;
      ci++;
    }
  }

  // 2. Vertical structural springs
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const i = r * (cols + 1) + c;
      const border = c === 0 || c === cols;
      const nearFrame = r <= 4 || r >= rows - 3 || c <= 3 || c >= cols - 3;
      cA[ci] = i;
      cB[ci] = i + (cols + 1);
      cRest[ci] = cellH;
      cBroken[ci] = 0;
      const frameBoost = nearFrame ? 4.5 : 1.0;
      cTearVar[ci] = border ? 999 : coherentVar(c + 5, r + 3) * frameBoost;
      ci++;
    }
  }

  const tearThreshold = width < 640 ? 2.48 : 2.72;
  const maxEdgeLen = Math.max(cellW, cellH) * tearThreshold * 1.15;

  const sim: Cloth3D = {
    width,
    height,
    cols,
    rows,
    cellW,
    cellH,
    vertCount,
    quadCount,
    triCount,
    hStructCount,
    structCount,
    pos,
    prev,
    rest,
    uv,
    normals,
    pinned,
    torn,
    cA,
    cB,
    cRest,
    cBroken,
    cTearVar,
    stiffness: 0.34,
    tearThreshold,
    maxRenderEdgeSq: maxEdgeLen * maxEdgeLen,
    indices: new Uint16Array(triCount * 3),
    activeIndexCount: 0,
    grab: {
      active: false,
      targetX: 0,
      targetY: 0,
      targetZ: 0,
      verts: [],
      offX: new Float32Array(0),
      offY: new Float32Array(0),
      weights: new Float32Array(0),
    },
    tornCount: 0,
    removedTriCount: 0,
    hasActivity: false,
    time: 0,
    burstActive: false,
    burstProgress: 0,
    burstCenterX: width * 0.5,
    burstCenterY: height * 0.45,
  };

  rebuildMeshAndNormals(sim);
  return sim;
}

/**
 * Latches onto a wide circular patch of vertices with their exact relative offset
 * from the pointer — matching pushmatrix/tearable's signature `grab(x, y, radius)`.
 */
export function grabCloth3D(
  sim: Cloth3D,
  x: number,
  y: number,
  radiusOverride?: number
): void {
  // Generous grab radius (~180px on desktop, matches Kn.mouseRadius = 0.4 in normalized height)
  const radius = radiusOverride ?? Math.min(sim.width, sim.height) * 0.22;
  const rSq = radius * radius;

  const verts: number[] = [];
  const oxList: number[] = [];
  const oyList: number[] = [];
  const wList: number[] = [];

  const p = sim.pos;
  for (let v = 0; v < sim.vertCount; v++) {
    if (sim.pinned[v]) continue;
    const p3 = v * 3;
    const dx = p[p3] - x;
    const dy = p[p3 + 1] - y;
    const dSq = dx * dx + dy * dy;
    if (dSq > rSq) continue;

    const d = Math.sqrt(dSq);
    const t = 1 - d / radius;
    // Firm center pinch with smooth taper builds satisfying tension right around the grabbed paper patch
    const w = Math.pow(t, 0.72);
    if (w < 0.04) continue;

    verts.push(v);
    oxList.push(dx);
    oyList.push(dy);
    wList.push(w);
  }

  sim.grab = {
    active: verts.length > 0,
    targetX: x,
    targetY: y,
    targetZ: 18, // Subtle natural lift towards camera catches soft directional highlights
    verts,
    offX: Float32Array.from(oxList),
    offY: Float32Array.from(oyList),
    weights: Float32Array.from(wList),
  };

  if (verts.length > 0) {
    sim.hasActivity = true;
  }
}

/**
 * Updates the active grab handle target position (called on pointer move).
 */
export function moveGrabCloth3D(
  sim: Cloth3D,
  x: number,
  y: number,
  pullDistFromStart = 0
): void {
  if (!sim.grab.active) return;
  sim.grab.targetX = x;
  sim.grab.targetY = y;
  // Subtle lift avoids ballooning the grabbed center into a sphere
  sim.grab.targetZ = Math.min(48, 16 + pullDistFromStart * 0.14);
  sim.hasActivity = true;
}

/**
 * Applies the spring pull from the currently latched grab handle every physics step.
 */
function applyGrabForces(sim: Cloth3D, strength = 0.58): void {
  const g = sim.grab;
  if (!g.active) return;

  const p = sim.pos;
  const count = g.verts.length;
  for (let i = 0; i < count; i++) {
    const v = g.verts[i];
    if (sim.pinned[v]) continue;

    const p3 = v * 3;
    const w = g.weights[i] * strength;
    const tx = g.targetX + g.offX[i];
    const ty = g.targetY + g.offY[i];
    const tz = g.targetZ * g.weights[i];

    p[p3] += (tx - p[p3]) * w;
    p[p3 + 1] += (ty - p[p3 + 1]) * w;
    p[p3 + 2] += (tz - p[p3 + 2]) * (w * 0.45);
  }
}

export function releaseGrabCloth3D(sim: Cloth3D): void {
  sim.grab.active = false;
  sim.grab.verts = [];
}

function distToSegXY(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function segsIntersect(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number
): boolean {
  const ccw = (p1x: number, p1y: number, p2x: number, p2y: number, p3x: number, p3y: number) =>
    (p3y - p1y) * (p2x - p1x) > (p2y - p1y) * (p3x - p1x);
  return (
    ccw(ax, ay, cx, cy, dx, dy) !== ccw(bx, by, cx, cy, dx, dy) &&
    ccw(ax, ay, bx, by, cx, cy) !== ccw(ax, ay, bx, by, dx, dy)
  );
}

/**
 * Precision slice matching pushmatrix/tearable's right-click `cut(mx, my, px, py, radius)`.
 * Breaks structural constraints cleanly along the drag segment so gravity immediately
 * peels the cut sheet into billowing radial folds.
 */
export function cutCloth3D(
  sim: Cloth3D,
  prevX: number,
  prevY: number,
  x: number,
  y: number,
  radiusOverride?: number
): number {
  const cutRadius = radiusOverride ?? Math.min(sim.width, sim.height) * 0.025;
  const p = sim.pos;
  let brokenNow = 0;

  for (let i = 0; i < sim.structCount; i++) {
    if (sim.cBroken[i] || sim.cTearVar[i] > 100) continue;
    const a = sim.cA[i];
    const b = sim.cB[i];
    if (sim.pinned[a] && sim.pinned[b]) continue;

    const a3 = a * 3;
    const b3 = b * 3;
    const mx = (p[a3] + p[b3]) * 0.5;
    const my = (p[a3 + 1] + p[b3 + 1]) * 0.5;
    const d = distToSegXY(mx, my, prevX, prevY, x, y);
    const crosses = segsIntersect(prevX, prevY, x, y, p[a3], p[a3 + 1], p[b3], p[b3 + 1]);

    if (crosses || d <= cutRadius) {
      sim.cBroken[i] = 1;
      sim.torn[a] = 1;
      sim.torn[b] = 1;
      sim.tornCount++;
      brokenNow++;
      sim.hasActivity = true;

      // Tiny natural Z curl along the cut lip so edges separate gracefully like heavy paper
      const sign = hash2D(a, b) > 0.5 ? 1 : -1;
      p[a3 + 2] += sign * 4.5;
      p[b3 + 2] -= sign * 4.5;
    }
  }

  if (brokenNow > 0) {
    rebuildMeshAndNormals(sim);
  }
  return brokenNow;
}

/**
 * Convenience helper for deterministic unit tests and programmatic drags.
 */
export function applyDrag3D(
  sim: Cloth3D,
  opts: { prevX: number; prevY: number; x: number; y: number; mode: InteractionMode }
): number {
  if (opts.mode === 'cut') {
    return cutCloth3D(sim, opts.prevX, opts.prevY, opts.x, opts.y);
  }
  if (!sim.grab.active) {
    grabCloth3D(sim, opts.prevX, opts.prevY);
  }
  moveGrabCloth3D(sim, opts.x, opts.y, Math.hypot(opts.x - opts.prevX, opts.y - opts.prevY));
  return 0;
}

export function startTearBurst3D(sim: Cloth3D, cx?: number, cy?: number): void {
  sim.burstActive = true;
  sim.burstProgress = 0;
  sim.burstCenterX = cx ?? sim.width * 0.5;
  sim.burstCenterY = cy ?? sim.height * 0.45;
  sim.hasActivity = true;
  releaseGrabCloth3D(sim);
}

export function tearOpeningImmediate3D(sim: Cloth3D, radiusRatio = 0.25): number {
  const cx = sim.width * 0.5;
  const cy = sim.height * 0.46;
  const rMax = Math.min(sim.width, sim.height) * radiusRatio;
  let count = 0;

  for (let i = 0; i < sim.structCount; i++) {
    if (sim.cBroken[i] || sim.cTearVar[i] > 100) continue;
    const a = sim.cA[i];
    const b = sim.cB[i];
    if (sim.pinned[a] && sim.pinned[b]) continue;
    const mx = (sim.rest[a * 3] + sim.rest[b * 3]) * 0.5;
    const my = (sim.rest[a * 3 + 1] + sim.rest[b * 3 + 1]) * 0.5;
    const dist = Math.hypot(mx - cx, my - cy);
    if (dist <= rMax * (0.86 + hash2D(a, b) * 0.28)) {
      sim.cBroken[i] = 1;
      sim.torn[a] = 1;
      sim.torn[b] = 1;
      sim.tornCount++;
      count++;
      sim.hasActivity = true;
    }
  }
  rebuildMeshAndNormals(sim);
  return count;
}

/**
 * Advances the Verlet cloth simulation using pushmatrix/tearable's exact fluid tuning:
 * high damping (0.968), elastic stiffness (0.28), low iteration count (2–3),
 * gentle floaty gravity (2.5x stronger once torn), and tension-driven snapping!
 */
export function stepCloth3D(
  sim: Cloth3D,
  opts: Step3DOptions & { allowTearing?: boolean }
): number {
  const dt = Math.min(opts.dt, 0.032);
  if (dt <= 0) return 0;

  sim.time += dt;
  const allowTearing = opts.allowTearing ?? true;
  const prevTornCount = sim.tornCount;

  // Progressive organic center opening for "Or open portfolio"
  if (sim.burstActive) {
    sim.burstProgress += dt * 1.4;
    const maxR = Math.hypot(sim.width, sim.height) * 0.48;
    const ringR = sim.burstProgress * maxR;

    for (let i = 0; i < sim.structCount; i++) {
      if (sim.cBroken[i] || sim.cTearVar[i] > 100) continue;
      const a = sim.cA[i];
      const b = sim.cB[i];
      if (sim.pinned[a] && sim.pinned[b]) continue;
      const mx = (sim.rest[a * 3] + sim.rest[b * 3]) * 0.5;
      const my = (sim.rest[a * 3 + 1] + sim.rest[b * 3 + 1]) * 0.5;
      const dx = mx - sim.burstCenterX;
      const dy = my - sim.burstCenterY;
      const dist = Math.hypot(dx, dy);
      const wave = 0.85 + 0.2 * Math.sin(Math.atan2(dy, dx) * 3.0 + 0.6);
      if (dist <= ringR * wave) {
        sim.cBroken[i] = 1;
        sim.torn[a] = 1;
        sim.torn[b] = 1;
        sim.tornCount++;
      }
    }

    const p = sim.pos;
    for (let v = 0; v < sim.vertCount; v++) {
      if (sim.pinned[v] || !sim.torn[v]) continue;
      const v3 = v * 3;
      const dx = p[v3] - sim.burstCenterX;
      const dy = p[v3 + 1] - sim.burstCenterY;
      const len = Math.hypot(dx, dy) || 1;
      p[v3] += (dx / len) * 2.2;
      p[v3 + 1] += (dy / len) * 1.8 + 1.2;
      p[v3 + 2] = Math.max(-130, Math.min(150, p[v3 + 2] + 1.6));
    }

    if (sim.burstProgress > 1.08) {
      sim.burstActive = false;
    }
  }

  // Exact optimization from pushmatrix/tearable: keep sheet crisp and idle until touched or torn
  if (!sim.hasActivity && !sim.grab.active && sim.tornCount === 0) {
    return 0;
  }

  const iterations = opts.iterations ?? 2;
  const damping = opts.damping ?? 0.968;
  // Scale gravity smoothly relative to 60fps steps (luxurious slow curtain drape framed by 4 edges)
  const stepScale = Math.min(2.2, Math.max(0.5, dt * 60));
  const gravMult = sim.tornCount > 0 ? 1.85 : 1.0;
  const gPerStep = (opts.gravity ?? 0.055) * gravMult * stepScale * stepScale;
  const stiffness = sim.stiffness;
  const maxVel = Math.max(sim.cellW, sim.cellH) * 1.8;

  const p = sim.pos;
  const pr = sim.prev;
  const r = sim.rest;
  const pinned = sim.pinned;
  const torn = sim.torn;

  // 1. Apply latched grab spring pull (creates gorgeous elastic tension curves immediately!)
  applyGrabForces(sim, 0.58);

  // 2. Fluid Verlet integration with silky damping (0.968)
  for (let v = 0; v < sim.vertCount; v++) {
    const v3 = v * 3;
    if (pinned[v]) {
      p[v3] = r[v3];
      p[v3 + 1] = r[v3 + 1];
      p[v3 + 2] = 0;
      pr[v3] = r[v3];
      pr[v3 + 1] = r[v3 + 1];
      pr[v3 + 2] = 0;
      continue;
    }

    const x = p[v3];
    const y = p[v3 + 1];
    const z = p[v3 + 2];

    const vx = Math.max(-maxVel, Math.min(maxVel, (x - pr[v3]) * damping));
    const vy = Math.max(-maxVel, Math.min(maxVel, (y - pr[v3 + 1]) * damping));
    const vz = Math.max(-maxVel, Math.min(maxVel, (z - pr[v3 + 2]) * damping));

    pr[v3] = x;
    pr[v3 + 1] = y;
    pr[v3 + 2] = z;

    // Gentle billowing breeze in Z keeps draped curtains lively and catching directional highlights
    const windZ =
      sim.tornCount > 0 || sim.grab.active
        ? Math.sin(sim.time * 1.65 + x * 0.006 + y * 0.005) * (torn[v] ? 0.14 : 0.04)
        : 0;

    p[v3] = x + vx;
    p[v3 + 1] = y + vy + gPerStep;
    p[v3 + 2] = Math.max(-190, Math.min(190, z + vz + windZ - z * 0.002));
  }

  // 3. Elastic structural constraint relaxation + authentic tension tearing!
  const cA = sim.cA;
  const cB = sim.cB;
  const cRest = sim.cRest;
  const cBroken = sim.cBroken;
  const cTearVar = sim.cTearVar;
  const count = sim.structCount;
  const baseTear = sim.tearThreshold;

  for (let iter = 0; iter < iterations; iter++) {
    for (let i = 0; i < count; i++) {
      if (cBroken[i]) continue;

      const a = cA[i];
      const b = cB[i];
      const a3 = a * 3;
      const b3 = b * 3;

      const dx = p[b3] - p[a3];
      const dy = p[b3 + 1] - p[a3 + 1];
      const dz = p[b3 + 2] - p[a3 + 2];
      const distSq = dx * dx + dy * dy + dz * dz;
      const dist = Math.sqrt(distSq);
      if (dist < 1e-5) continue;

      const restLen = cRest[i];

      // Natural tension snap! Links stretched beyond tearThreshold break cleanly & permanently
      if (allowTearing && cTearVar[i] < 100 && dist > restLen * baseTear * cTearVar[i]) {
        cBroken[i] = 1;
        torn[a] = 1;
        torn[b] = 1;
        sim.tornCount++;
        sim.hasActivity = true;
        continue;
      }

      const diff = ((dist - restLen) / dist) * stiffness;
      const pinA = pinned[a] === 1;
      const pinB = pinned[b] === 1;

      if (!pinA && !pinB) {
        const half = diff * 0.5;
        p[a3] += dx * half;
        p[a3 + 1] += dy * half;
        p[a3 + 2] += dz * half;
        p[b3] -= dx * half;
        p[b3 + 1] -= dy * half;
        p[b3 + 2] -= dz * half;
      } else if (!pinA) {
        p[a3] += dx * diff;
        p[a3 + 1] += dy * diff;
        p[a3 + 2] += dz * diff;
      } else if (!pinB) {
        p[b3] -= dx * diff;
        p[b3 + 1] -= dy * diff;
        p[b3 + 2] -= dz * diff;
      }
    }
  }

  // 4. Emit intact triangles & accumulate smooth vertex normals (exact reference formula!)
  rebuildMeshAndNormals(sim);
  return sim.tornCount - prevTornCount;
}

/**
 * Exact triangle emission & smooth normal accumulation from pushmatrix/tearable:
 * Emits Triangle 1 (tl, bl, tr) only when (tl, bl) and (tl, tr) are intact and below maxLen.
 * Emits Triangle 2 (bl, br, tr) only when (bl, br) and (br, tr) are intact and below maxLen.
 * Yields crisp fine micro-grid stair-stepped tear edges with zero stretched spikes!
 */
export function rebuildMeshAndNormals(sim: Cloth3D): void {
  const { cols, rows, pos, indices, normals, maxRenderEdgeSq, cBroken, hStructCount } = sim;
  const stride = cols + 1;

  normals.fill(0);
  let out = 0;
  let removed = 0;

  for (let r = 0; r < rows; r++) {
    const rowBase = r * stride;
    const topEdgeRow = r * cols;
    const botEdgeRow = (r + 1) * cols;
    const vEdgeRow = hStructCount + r * stride;

    for (let c = 0; c < cols; c++) {
      const tl = rowBase + c;
      const tr = tl + 1;
      const bl = tl + stride;
      const br = bl + 1;

      const topE = topEdgeRow + c;
      const botE = botEdgeRow + c;
      const leftE = vEdgeRow + c;
      const rightE = leftE + 1;

      const d0 = tl * 3;
      const d1 = bl * 3;
      const d2 = br * 3;
      const d3 = tr * 3;

      const x0 = pos[d0], y0 = pos[d0 + 1], z0 = pos[d0 + 2];
      const x1 = pos[d1], y1 = pos[d1 + 1], z1 = pos[d1 + 2];
      const x2 = pos[d2], y2 = pos[d2 + 1], z2 = pos[d2 + 2];
      const x3 = pos[d3], y3 = pos[d3 + 1], z3 = pos[d3 + 2];

      // Triangle 1: (tl, bl, tr)
      const lLeftSq = (x0 - x1) * (x0 - x1) + (y0 - y1) * (y0 - y1) + (z0 - z1) * (z0 - z1);
      const lTopSq = (x0 - x3) * (x0 - x3) + (y0 - y3) * (y0 - y3) + (z0 - z3) * (z0 - z3);
      if (!cBroken[leftE] && !cBroken[topE] && lLeftSq < maxRenderEdgeSq && lTopSq < maxRenderEdgeSq) {
        indices[out++] = tl;
        indices[out++] = bl;
        indices[out++] = tr;

        // Cross product e2 x e1 gives (0, 0, +1) on flat screen-space sheet (x right, y down, z viewer)
        const e1x = x1 - x0, e1y = y1 - y0, e1z = z1 - z0;
        const e2x = x3 - x0, e2y = y3 - y0, e2z = z3 - z0;
        const nx = e2y * e1z - e2z * e1y;
        const ny = e2z * e1x - e2x * e1z;
        const nz = e2x * e1y - e2y * e1x;

        normals[d0] += nx; normals[d0 + 1] += ny; normals[d0 + 2] += nz;
        normals[d1] += nx; normals[d1 + 1] += ny; normals[d1 + 2] += nz;
        normals[d3] += nx; normals[d3 + 1] += ny; normals[d3 + 2] += nz;
      } else {
        removed++;
      }

      // Triangle 2: (bl, br, tr)
      const lBotSq = (x1 - x2) * (x1 - x2) + (y1 - y2) * (y1 - y2) + (z1 - z2) * (z1 - z2);
      const lRightSq = (x2 - x3) * (x2 - x3) + (y2 - y3) * (y2 - y3) + (z2 - z3) * (z2 - z3);
      if (!cBroken[botE] && !cBroken[rightE] && lBotSq < maxRenderEdgeSq && lRightSq < maxRenderEdgeSq) {
        indices[out++] = bl;
        indices[out++] = br;
        indices[out++] = tr;

        const e1x = x2 - x1, e1y = y2 - y1, e1z = z2 - z1;
        const e2x = x3 - x1, e2y = y3 - y1, e2z = z3 - z1;
        const nx = e2y * e1z - e2z * e1y;
        const ny = e2z * e1x - e2x * e1z;
        const nz = e2x * e1y - e2y * e1x;

        normals[d1] += nx; normals[d1 + 1] += ny; normals[d1 + 2] += nz;
        normals[d2] += nx; normals[d2 + 1] += ny; normals[d2 + 2] += nz;
        normals[d3] += nx; normals[d3 + 1] += ny; normals[d3 + 2] += nz;
      } else {
        removed++;
      }
    }
  }

  sim.activeIndexCount = out;
  sim.removedTriCount = removed;

  for (let v = 0; v < sim.vertCount; v++) {
    const v3 = v * 3;
    const len = Math.hypot(normals[v3], normals[v3 + 1], normals[v3 + 2]);
    if (len > 1e-6) {
      const inv = 1 / len;
      normals[v3] *= inv;
      normals[v3 + 1] *= inv;
      normals[v3 + 2] *= inv;
    } else {
      normals[v3] = 0;
      normals[v3 + 1] = 0;
      normals[v3 + 2] = 1;
    }
  }
}

export function getTornRatio3D(sim: Cloth3D): number {
  if (sim.triCount === 0) return 0;
  return Math.min(1, sim.removedTriCount / (sim.triCount * 0.45));
}

export function getRevealedRatio3D(sim: Cloth3D): number {
  if (sim.triCount === 0) return 0;
  return Math.min(1, sim.removedTriCount / (sim.triCount * 0.68));
}

/**
 * Checks whether viewport CSS point (x, y) hits any intact cloth triangle.
 * Returns false inside torn openings so clicks pass straight through into the live portfolio!
 */
export function isPointOnCloth3D(sim: Cloth3D, x: number, y: number): boolean {
  if (!sim.hasActivity && sim.removedTriCount === 0) {
    return x >= 0 && x <= sim.width && y >= 0 && y <= sim.height;
  }

  const p = sim.pos;
  const idx = sim.indices;
  const count = sim.activeIndexCount;

  for (let i = 0; i < count; i += 3) {
    const i0 = idx[i] * 3;
    const i1 = idx[i + 1] * 3;
    const i2 = idx[i + 2] * 3;

    const x0 = p[i0], y0 = p[i0 + 1];
    const x1 = p[i1], y1 = p[i1 + 1];
    const x2 = p[i2], y2 = p[i2 + 1];

    const minX = Math.min(x0, x1, x2);
    if (x < minX || x > Math.max(x0, x1, x2)) continue;
    const minY = Math.min(y0, y1, y2);
    if (y < minY || y > Math.max(y0, y1, y2)) continue;

    const d1 = (x - x1) * (y0 - y1) - (x0 - x1) * (y - y1);
    const d2 = (x - x2) * (y1 - y2) - (x1 - x2) * (y - y2);
    const d3 = (x - x0) * (y2 - y0) - (x2 - x0) * (y - y0);
    const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
    const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
    if (!(hasNeg && hasPos)) return true;
  }
  return false;
}

export function resetCloth3D(sim: Cloth3D): Cloth3D {
  return createCloth3D(sim.width, sim.height, sim.cols, sim.rows);
}
