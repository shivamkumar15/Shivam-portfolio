export type InteractionMode = 'tear' | 'grab';

export interface ClothPoint {
  x: number;
  y: number;
  oldX: number;
  oldY: number;
  restX: number;
  restY: number;
  z: number;
  oldZ: number;
  pinned: boolean;
  pinBreakable: boolean;
  pinRestX: number;
  pinRestY: number;
  quadIndex: number;
}

export interface ClothQuad {
  col: number;
  row: number;
  /** Point indices: top-left, top-right, bottom-right, bottom-left */
  tl: number;
  tr: number;
  br: number;
  bl: number;
  /** Source rectangle in cover texture coordinates (normalized 0..1) */
  u0: number;
  v0: number;
  u1: number;
  v1: number;
  /** Bitmask of broken perimeter edges: 1=top, 2=right, 4=bottom, 8=left */
  tornMask: number;
  deformed: boolean;
  /** Precomputed seeded slight paper fiber variation */
  fiberSeed: number;
}

export interface StructuralConstraint {
  a: number;
  b: number;
  restLength: number;
  stiffness: number;
}

export interface StitchConstraint {
  a: number;
  b: number;
  broken: boolean;
  /** Which quad pair & side this stitch joins */
  quadA: number;
  edgeA: 1 | 2 | 4 | 8;
  quadB: number;
  edgeB: 1 | 2 | 4 | 8;
  /** Midpoint at rest used for fast spatial slicing checks */
  restX: number;
  restY: number;
  /** Multiplier for organic ragged tearing */
  strength: number;
}

export interface ClothSimulation {
  width: number;
  height: number;
  cols: number;
  rows: number;
  cellW: number;
  cellH: number;
  points: ClothPoint[];
  quads: ClothQuad[];
  structural: StructuralConstraint[];
  stitches: StitchConstraint[];
  /** Number of stitches currently broken */
  tornCount: number;
  /** Whether any point has moved noticeably from rest or any stitch is broken */
  hasActivity: boolean;
  /** Elapsed simulation seconds */
  time: number;
  /** Cascade reveal queue for dramatic animated rip */
  burstActive: boolean;
  burstProgress: number;
  burstCenterX: number;
  burstCenterY: number;
  /** True only while pointer is actively dragging so gravity never shatters intact sheets */
  dragging: boolean;
}

export interface StepOptions {
  dt: number;
  gravity?: number;
  damping?: number;
  iterations?: number;
  windStrength?: number;
  tearThreshold?: number;
}

export interface PointerDragOptions {
  prevX: number;
  prevY: number;
  x: number;
  y: number;
  mode: InteractionMode;
  radius?: number;
}

function deterministicNoise(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Computes segment-segment intersection between (x1,y1)-(x2,y2) and (x3,y3)-(x4,y4).
 */
export function segmentsIntersect(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number,
  x4: number,
  y4: number
): boolean {
  const d = (x2 - x1) * (y4 - y3) - (y2 - y1) * (x4 - x3);
  if (Math.abs(d) < 1e-6) return false;
  const t = ((x3 - x1) * (y4 - y3) - (y3 - y1) * (x4 - x3)) / d;
  const u = ((x3 - x1) * (y2 - y1) - (y3 - y1) * (x2 - x1)) / d;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}

/**
 * Shortest distance from point (px,py) to line segment (x1,y1)-(x2,y2).
 */
export function distToSegment(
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

export function chooseGridDimensions(width: number, height: number): { cols: number; rows: number } {
  // Aim for responsive ~38-44px cell squares capped so CPU cost stays very light
  const targetCell = width < 640 ? 34 : 40;
  const cols = Math.max(11, Math.min(36, Math.round(width / targetCell)));
  const rows = Math.max(14, Math.min(24, Math.round(height / targetCell)));
  return { cols, rows };
}

/**
 * Builds a tearable paper sheet out of independent quads welded along shared
 * edges by breakable zero-length stitch constraints. Because each quad keeps
 * its own internal edges and diagonals, tearing cleanly separates solid
 * textured paper ribbons that peel, curl, and fold without vanishing triangles.
 */
export function createClothSimulation(
  width: number,
  height: number,
  colsOverride?: number,
  rowsOverride?: number
): ClothSimulation {
  const auto = chooseGridDimensions(width, height);
  const cols = colsOverride ?? auto.cols;
  const rows = rowsOverride ?? auto.rows;
  const cellW = width / cols;
  const cellH = height / rows;
  const diag = Math.hypot(cellW, cellH);

  const points: ClothPoint[] = [];
  const quads: ClothQuad[] = [];
  const structural: StructuralConstraint[] = [];
  const stitches: StitchConstraint[] = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const qIdx = quads.length;
      const x0 = c * cellW;
      const y0 = r * cellH;
      const x1 = x0 + cellW;
      const y1 = y0 + cellH;

      const makePoint = (px: number, py: number, pinned: boolean): number => {
        const idx = points.length;
        points.push({
          x: px,
          y: py,
          oldX: px,
          oldY: py,
          restX: px,
          restY: py,
          z: 0,
          oldZ: 0,
          pinned,
          pinBreakable: r === 0 ? c > 0 && c < cols - 1 : true,
          pinRestX: px,
          pinRestY: py,
          quadIndex: qIdx,
        });
        return idx;
      };

      const isTopRow = r === 0;
      const isLeftEdge = c === 0;
      const isRightEdge = c === cols - 1;
      const isBottomRow = r === rows - 1;

      const tl = makePoint(x0, y0, isTopRow || isLeftEdge);
      const tr = makePoint(x1, y0, isTopRow || isRightEdge);
      const br = makePoint(x1, y1, isBottomRow || isRightEdge);
      const bl = makePoint(x0, y1, isBottomRow || isLeftEdge);

      quads.push({
        col: c,
        row: r,
        tl,
        tr,
        br,
        bl,
        u0: c / cols,
        v0: r / rows,
        u1: (c + 1) / cols,
        v1: (r + 1) / rows,
        tornMask: 0,
        deformed: false,
        fiberSeed: deterministicNoise(c * 17.3 + r * 31.7),
      });

      // Solid internal quad structure (4 perimeter edges + 2 shear diagonals)
      structural.push(
        { a: tl, b: tr, restLength: cellW, stiffness: 0.96 },
        { a: tr, b: br, restLength: cellH, stiffness: 0.96 },
        { a: br, b: bl, restLength: cellW, stiffness: 0.96 },
        { a: bl, b: tl, restLength: cellH, stiffness: 0.96 },
        { a: tl, b: br, restLength: diag, stiffness: 0.85 },
        { a: tr, b: bl, restLength: diag, stiffness: 0.85 }
      );
    }
  }

  // Add breakable stitch constraints between neighboring quads
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const qIdx = r * cols + c;
      const q = quads[qIdx];

      if (c + 1 < cols) {
        const rightIdx = r * cols + (c + 1);
        const rightQ = quads[rightIdx];
        const sTop = 0.86 + deterministicNoise(qIdx * 3.1 + 1.4) * 0.34;
        const sBot = 0.86 + deterministicNoise(qIdx * 5.7 + 9.2) * 0.34;

        stitches.push({
          a: q.tr,
          b: rightQ.tl,
          broken: false,
          quadA: qIdx,
          edgeA: 2,
          quadB: rightIdx,
          edgeB: 8,
          restX: points[q.tr].restX,
          restY: points[q.tr].restY,
          strength: sTop,
        });
        stitches.push({
          a: q.br,
          b: rightQ.bl,
          broken: false,
          quadA: qIdx,
          edgeA: 2,
          quadB: rightIdx,
          edgeB: 8,
          restX: points[q.br].restX,
          restY: points[q.br].restY,
          strength: sBot,
        });
      }

      if (r + 1 < rows) {
        const botIdx = (r + 1) * cols + c;
        const botQ = quads[botIdx];
        const sLeft = 0.86 + deterministicNoise(qIdx * 7.3 + 2.8) * 0.34;
        const sRight = 0.86 + deterministicNoise(qIdx * 11.1 + 4.5) * 0.34;

        stitches.push({
          a: q.bl,
          b: botQ.tl,
          broken: false,
          quadA: qIdx,
          edgeA: 4,
          quadB: botIdx,
          edgeB: 1,
          restX: points[q.bl].restX,
          restY: points[q.bl].restY,
          strength: sLeft,
        });
        stitches.push({
          a: q.br,
          b: botQ.tr,
          broken: false,
          quadA: qIdx,
          edgeA: 4,
          quadB: botIdx,
          edgeB: 1,
          restX: points[q.br].restX,
          restY: points[q.br].restY,
          strength: sRight,
        });
      }
    }
  }

  return {
    width,
    height,
    cols,
    rows,
    cellW,
    cellH,
    points,
    quads,
    structural,
    stitches,
    tornCount: 0,
    hasActivity: false,
    time: 0,
    burstActive: false,
    burstProgress: 0,
    burstCenterX: width * 0.5,
    burstCenterY: height * 0.48,
    dragging: false,
  };
}

function breakStitch(sim: ClothSimulation, stitch: StitchConstraint, impulseScale = 1): void {
  if (stitch.broken) return;
  stitch.broken = true;
  sim.tornCount += 1;
  sim.hasActivity = true;

  const qA = sim.quads[stitch.quadA];
  const qB = sim.quads[stitch.quadB];
  qA.tornMask |= stitch.edgeA;
  qB.tornMask |= stitch.edgeB;
  qA.deformed = true;
  qB.deformed = true;

  const pA = sim.points[stitch.a];
  const pB = sim.points[stitch.b];

  // Subtle outward paper curl kick on fresh tear so edges visibly lift & catch light
  const curlBias = (deterministicNoise(stitch.a * 0.73 + stitch.b * 1.19) - 0.5) * 2;
  const dx = pB.x - pA.x;
  const dy = pB.y - pA.y;
  const sepX = (Math.abs(dx) > 0.01 ? dx : curlBias) * 0.35 * impulseScale;
  const sepY = (Math.abs(dy) > 0.01 ? dy : -0.4) * 0.35 * impulseScale;

  if (!pA.pinned) {
    pA.oldX -= sepX;
    pA.oldY -= sepY;
    pA.oldZ -= (1.1 + Math.abs(curlBias) * 1.2) * impulseScale;
  }
  if (!pB.pinned) {
    pB.oldX += sepX;
    pB.oldY += sepY;
    pB.oldZ += (0.8 + Math.abs(curlBias) * 1.1) * impulseScale;
  }
}

/**
 * Applies a pointer drag gesture across the cloth.
 * In `tear` mode, slicing across stitches rips clean ragged seams and pulls nearby
 * ribbons along with the drag vector. In `grab` mode, the cloth stretches and drapes
 * with higher tear resistance.
 * Returns how many new stitches were torn during this gesture step.
 */
export function applyPointerDrag(sim: ClothSimulation, opts: PointerDragOptions): number {
  const { prevX, prevY, x, y, mode } = opts;
  const moveDx = x - prevX;
  const moveDy = y - prevY;
  const speed = Math.hypot(moveDx, moveDy);
  const baseRadius = opts.radius ?? (mode === 'tear' ? Math.max(sim.cellW * 0.72, 28) : Math.max(sim.cellW * 1.75, 64));

  let newlyTorn = 0;

  // 1. Cut stitches directly intersected by drag segment (clean jagged seam!)
  if (mode === 'tear' && speed > 0.5) {
    const cutPad = Math.max(sim.cellW * 0.48, 19);
    for (let i = 0; i < sim.stitches.length; i++) {
      const s = sim.stitches[i];
      if (s.broken) continue;
      const pA = sim.points[s.a];
      const pB = sim.points[s.b];
      const mx = (pA.x + pB.x) * 0.5;
      const my = (pA.y + pB.y) * 0.5;
      const d = distToSegment(mx, my, prevX, prevY, x, y);

      if (d <= cutPad * (0.78 + s.strength * 0.28)) {
        const perpX = speed > 0.01 ? -moveDy / speed : 0;
        const perpY = speed > 0.01 ? moveDx / speed : 1;
        const sideA = (pA.x - x) * perpX + (pA.y - y) * perpY;
        const pushSign = sideA >= 0 ? 1 : -1;

        breakStitch(sim, s, Math.min(1.45, 0.7 + speed * 0.02));
        newlyTorn += 1;

        // Open the ripped seam cleanly without blasting neighboring quads loose
        const sepForce = Math.min(8.5, 2.8 + speed * 0.14);
        if (!pA.pinned) {
          pA.oldX -= perpX * pushSign * sepForce;
          pA.oldY -= perpY * pushSign * sepForce;
        }
        if (!pB.pinned) {
          pB.oldX += perpX * pushSign * sepForce;
          pB.oldY += perpY * pushSign * sepForce;
        }
      }
    }
  }

  // 2. Pull nearby paper edges gently along the cursor path
  const influenceRadius = baseRadius * (mode === 'tear' ? 1.65 : 1.55);
  for (let i = 0; i < sim.points.length; i++) {
    const p = sim.points[i];
    const d = distToSegment(p.x, p.y, prevX, prevY, x, y);
    if (d > influenceRadius) continue;

    const falloff = Math.pow(1 - d / influenceRadius, 1.5);
    if (p.pinned) continue;

    const force = mode === 'tear' ? falloff * 0.36 : falloff * 0.68;
    p.x += moveDx * force;
    p.y += moveDy * force;
    p.oldX -= moveDx * force * 0.18;
    p.oldY -= moveDy * force * 0.18;
    p.oldZ -= falloff * (mode === 'tear' ? 2.1 : 1.15);
    sim.hasActivity = true;
  }

  if (newlyTorn > 0) {
    sim.hasActivity = true;
  }
  return newlyTorn;
}

/**
 * Triggers a dramatic progressive tearing wave outward from (centerX, centerY)
 * so the cover splits into curling paper curtains revealing the portfolio below.
 */
export function startTearBurst(sim: ClothSimulation, centerX?: number, centerY?: number): void {
  sim.burstActive = true;
  sim.burstProgress = 0;
  sim.burstCenterX = centerX ?? sim.width * 0.5;
  sim.burstCenterY = centerY ?? sim.height * 0.45;
  sim.hasActivity = true;
}

/**
 * Immediately tears a dramatic center opening (handy for deterministic testing
 * or instant accessibility skip).
 */
export function tearBurstImmediate(sim: ClothSimulation, radiusRatio = 0.46): number {
  const cx = sim.width * 0.5;
  const cy = sim.height * 0.46;
  const maxR = Math.min(sim.width, sim.height) * radiusRatio;
  let torn = 0;

  for (let i = 0; i < sim.stitches.length; i++) {
    const s = sim.stitches[i];
    if (s.broken) continue;
    const dx = s.restX - cx;
    const dy = s.restY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist <= maxR * (0.85 + s.strength * 0.35)) {
      breakStitch(sim, s, 1.3);
      torn += 1;

      const pA = sim.points[s.a];
      const pB = sim.points[s.b];
      const nx = dist > 0.1 ? dx / dist : 1;
      const ny = dist > 0.1 ? dy / dist : 0;
      const impulse = 10 * (1 - dist / (maxR * 1.4));
      if (!pA.pinned) {
        pA.oldX -= nx * impulse;
        pA.oldY -= ny * impulse;
      }
      if (!pB.pinned) {
        pB.oldX -= nx * impulse;
        pB.oldY -= ny * impulse;
      }
    }
  }
  return torn;
}

/**
 * Advances the Verlet simulation by one fixed step.
 */
export function stepClothSimulation(sim: ClothSimulation, opts: StepOptions): void {
  const dt = Math.min(opts.dt, 0.032);
  if (dt <= 0) return;

  sim.time += dt;

  // Handle progressive center-out tear burst
  if (sim.burstActive) {
    sim.burstProgress += dt * 1.7;
    const maxR = Math.hypot(sim.width, sim.height) * 0.56;
    const ringR = sim.burstProgress * maxR;

    for (let i = 0; i < sim.stitches.length; i++) {
      const s = sim.stitches[i];
      if (s.broken) continue;
      const dx = s.restX - sim.burstCenterX;
      const dy = s.restY - sim.burstCenterY;
      const dist = Math.hypot(dx, dy);

      const angle = Math.atan2(dy, dx);
      const curtainRip = Math.abs(Math.sin(angle * 2.5)) > 0.28 || dist < sim.cellW * 5.2;
      if (dist <= ringR && curtainRip && dist < maxR * 0.85) {
        breakStitch(sim, s, 1.35);
        const pA = sim.points[s.a];
        const pB = sim.points[s.b];
        const nx = dist > 0.1 ? dx / dist : 0;
        const ny = dist > 0.1 ? dy / dist : 1;
        if (!pA.pinned) {
          pA.oldX -= nx * 7.5;
          pA.oldY -= ny * 4.5;
          pA.oldZ -= 2.4;
        }
        if (!pB.pinned) {
          pB.oldX -= nx * 7.5;
          pB.oldY -= ny * 4.5;
          pB.oldZ += 1.9;
        }
      }
    }

    if (sim.burstProgress > 1.2) {
      sim.burstActive = false;
    }
  }

  // Skip heavy Verlet integration when completely undisturbed
  if (!sim.hasActivity) return;

  const gravity = opts.gravity ?? 260;
  const damping = opts.damping ?? 0.935;
  const iterations = opts.iterations ?? 4;
  const windStrength = opts.windStrength ?? 12;
  // High threshold ensures stitches only tear from deliberate slicing or very hard tugs
  const tearThreshold = opts.tearThreshold ?? Math.max(sim.cellW * 2.25, 82);
  const dtSq = dt * dt;

  // 1. Verlet integration
  let maxMotion = 0;
  for (let i = 0; i < sim.points.length; i++) {
    const p = sim.points[i];
    if (p.pinned) {
      p.x = p.pinRestX;
      p.y = p.pinRestY;
      p.oldX = p.pinRestX;
      p.oldY = p.pinRestY;
      p.z *= 0.8;
      p.oldZ = p.z;
      continue;
    }

    const vx = (p.x - p.oldX) * damping;
    const vy = (p.y - p.oldY) * damping;
    const vz = (p.z - p.oldZ) * 0.88;

    const q = sim.quads[p.quadIndex];
    const isTornEdge = q !== undefined && q.tornMask !== 0;
    const freeFactor = isTornEdge ? 1.35 : 0.2;
    const wind =
      Math.sin(sim.time * 1.9 + p.restX * 0.015 + p.restY * 0.011) * windStrength * freeFactor;
    const lift = Math.cos(sim.time * 1.5 + p.restX * 0.02) * windStrength * 0.28 * freeFactor;

    p.oldX = p.x;
    p.oldY = p.y;
    p.oldZ = p.z;

    const distRest = Math.hypot(p.x - p.restX, p.y - p.restY);
    const isStressed = isTornEdge || distRest > 0.8 || Math.hypot(vx, vy) > 0.2;

    if (isStressed) {
      p.x += vx + wind * dtSq * 2.2;
      p.y += vy + (gravity * (isTornEdge ? 0.55 : 0.08) + lift) * dtSq;
      // Gently hold intact cotton sheet taut near its rest plane
      if (!isTornEdge && !sim.dragging) {
        p.x += (p.restX - p.x) * 0.018;
        p.y += (p.restY - p.y) * 0.018;
      }
      p.z += vz - p.z * 0.07 + (isTornEdge ? Math.sin(sim.time * 2.6 + p.quadIndex) * 0.22 : 0);
      p.z = Math.max(-36, Math.min(36, p.z));
    }

    const motion = Math.abs(vx) + Math.abs(vy);
    if (motion > maxMotion) maxMotion = motion;
  }

  // 2. Constraint relaxation (structural edges + breakable stitches)
  const floorY = sim.height + 240;
  for (let iter = 0; iter < iterations; iter++) {
    for (let i = 0; i < sim.structural.length; i++) {
      const c = sim.structural[i];
      const a = sim.points[c.a];
      const b = sim.points[c.b];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 1e-4) continue;
      const diff = ((dist - c.restLength) / dist) * c.stiffness;
      if (!a.pinned && !b.pinned) {
        const half = diff * 0.5;
        a.x += dx * half;
        a.y += dy * half;
        b.x -= dx * half;
        b.y -= dy * half;
      } else if (!a.pinned) {
        a.x += dx * diff;
        a.y += dy * diff;
      } else if (!b.pinned) {
        b.x -= dx * diff;
        b.y -= dy * diff;
      }
    }

    // Breakable zero-length stitch constraints uniting neighboring quads
    for (let i = 0; i < sim.stitches.length; i++) {
      const s = sim.stitches[i];
      if (s.broken) continue;
      const a = sim.points[s.a];
      const b = sim.points[s.b];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);

      // Never shatter stitches passively under gravity — only while actively dragging
      if (sim.dragging && iter === 0 && dist > tearThreshold * s.strength) {
        breakStitch(sim, s, 1.0);
        continue;
      }

      if (!a.pinned && !b.pinned) {
        const mx = (a.x + b.x) * 0.5;
        const my = (a.y + b.y) * 0.5;
        const mz = (a.z + b.z) * 0.5;
        a.x = mx;
        a.y = my;
        b.x = mx;
        b.y = my;
        a.z = mz;
        b.z = mz;
      } else if (a.pinned && !b.pinned) {
        b.x = a.x;
        b.y = a.y;
        b.z = a.z;
      } else if (!a.pinned && b.pinned) {
        a.x = b.x;
        a.y = b.y;
        a.z = b.z;
      }
    }

    if (iter === iterations - 1) {
      for (let i = 0; i < sim.points.length; i++) {
        const p = sim.points[i];
        if (p.y > floorY) {
          p.y = floorY;
          p.oldX += (p.x - p.oldX) * 0.25;
        }
      }
    }
  }

  // 3. Flag deformed quads so rendering stays fast on intact flat areas
  let anyDeformed = false;
  for (let i = 0; i < sim.quads.length; i++) {
    const q = sim.quads[i];
    const p0 = sim.points[q.tl];
    const p1 = sim.points[q.tr];
    const p2 = sim.points[q.br];
    const p3 = sim.points[q.bl];

    const disp =
      Math.abs(p0.x - p0.restX) +
      Math.abs(p0.y - p0.restY) +
      Math.abs(p1.x - p1.restX) +
      Math.abs(p1.y - p1.restY) +
      Math.abs(p2.x - p2.restX) +
      Math.abs(p2.y - p2.restY) +
      Math.abs(p3.x - p3.restX) +
      Math.abs(p3.y - p3.restY);

    q.deformed = q.tornMask !== 0 || disp > 0.65;
    if (q.deformed) anyDeformed = true;
  }

  if (!anyDeformed && maxMotion < 0.01 && sim.tornCount === 0 && !sim.burstActive) {
    sim.hasActivity = false;
  }
}

export function getTornRatio(sim: ClothSimulation): number {
  if (sim.stitches.length === 0) return 0;
  return sim.tornCount / sim.stitches.length;
}

/**
 * Computes approximate fraction of viewport area opened by tears/curling flaps.
 * Used to decide when the cover has been cleared enough to gently fade UI prompts.
 */
export function getRevealedRatio(sim: ClothSimulation): number {
  if (sim.tornCount === 0) return 0;
  const halfW = sim.width * 0.5;
  const halfH = sim.height * 0.5;
  let cleared = 0;
  const total = sim.quads.length;

  for (let i = 0; i < total; i++) {
    const q = sim.quads[i];
    const cx =
      (sim.points[q.tl].x + sim.points[q.tr].x + sim.points[q.br].x + sim.points[q.bl].x) * 0.25;
    const cy =
      (sim.points[q.tl].y + sim.points[q.tr].y + sim.points[q.br].y + sim.points[q.bl].y) * 0.25;
    const rcx = (q.u0 + q.u1) * halfW;
    const rcy = (q.v0 + q.v1) * halfH;

    if (
      q.tornMask !== 0 ||
      Math.hypot(cx - rcx, cy - rcy) > sim.cellW * 1.4 ||
      cy > sim.height * 0.96
    ) {
      cleared += 1;
    }
  }
  return Math.min(1, cleared / total);
}

function pointInQuad(
  px: number,
  py: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number
): boolean {
  const cross = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) =>
    (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  const c1 = cross(x0, y0, x1, y1, px, py);
  const c2 = cross(x1, y1, x2, y2, px, py);
  const c3 = cross(x2, y2, x3, y3, px, py);
  const c4 = cross(x3, y3, x0, y0, px, py);
  const hasNeg = c1 < 0 || c2 < 0 || c3 < 0 || c4 < 0;
  const hasPos = c1 > 0 || c2 > 0 || c3 > 0 || c4 > 0;
  return !(hasNeg && hasPos);
}

/**
 * Returns true if viewport coordinate (x, y) currently rests on an intact cloth quad.
 * Returns false inside torn openings so clicks pass straight through to the portfolio!
 */
export function isPointOnIntactCloth(sim: ClothSimulation, x: number, y: number): boolean {
  if (!sim.hasActivity && sim.tornCount === 0) {
    return x >= 0 && x <= sim.width && y >= 0 && y <= sim.height;
  }

  for (let i = sim.quads.length - 1; i >= 0; i--) {
    const q = sim.quads[i];
    const p0 = sim.points[q.tl];
    const p1 = sim.points[q.tr];
    const p2 = sim.points[q.br];
    const p3 = sim.points[q.bl];

    // Fast bounding-box rejection
    const minX = Math.min(p0.x, p1.x, p2.x, p3.x);
    const maxX = Math.max(p0.x, p1.x, p2.x, p3.x);
    if (x < minX || x > maxX) continue;
    const minY = Math.min(p0.y, p1.y, p2.y, p3.y);
    const maxY = Math.max(p0.y, p1.y, p2.y, p3.y);
    if (y < minY || y > maxY) continue;

    if (pointInQuad(x, y, p0.x, p0.y, p1.x, p1.y, p2.x, p2.y, p3.x, p3.y)) {
      return true;
    }
  }
  return false;
}

/**
 * Returns a fresh simulation with identical dimensions and resolution.
 */
export function resetClothSimulation(sim: ClothSimulation): ClothSimulation {
  return createClothSimulation(sim.width, sim.height, sim.cols, sim.rows);
}
