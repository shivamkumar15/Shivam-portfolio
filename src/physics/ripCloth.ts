/**
 * Organic fracture-mechanics tearable paper cloth solver ported directly from
 * the Rip Stack fracture-splitting reference:
 *  - Jittered triangle mesh with randomized diagonals (no blocky grid edges)
 *  - Principal stress tensor vertex splitting + crack-tip weakening
 *  - Fan disconnection cleanup for jagged organic rips
 *  - Flood-fill gravity on cut-off islands & limp droop near torn edges
 *  - Hanging top-edge drape physics + pale paper fibres along exposed edges
 */

export interface RipEdge {
  a: number;
  b: number;
  /** Opposite triangle vertex used to orient outward paper-fibre teeth */
  c: number;
  /** 1 = exposed boundary / torn edge, 2 = shared interior edge */
  k: number;
  /** Rest length */
  l: number;
}

/** Triangle vertex index triplet */
export type RipTri = [number, number, number];

export interface RipClothMesh {
  n: number;
  cap: number;
  cell: number;
  /** Current positions (x, y interleaved) */
  p: Float32Array;
  /** Previous positions (x, y interleaved) */
  q: Float32Array;
  /** Rest positions (x, y interleaved) */
  r: Float32Array;
  /** Texture coordinates (u, v interleaved) */
  uv: Float32Array;
  /** Per-vertex peak tensile strain (drives fold darkening) */
  s: Float32Array;
  /** Fracture toughness per vertex (weakened at crack tips) */
  tough: Float32Array;
  /** 0..1 proximity droop factor near torn edges */
  limp: Float32Array;
  pin: Uint8Array;
  free: Uint8Array;
  held: Uint8Array;
  /** 1 for original outer sheet rim vertices (suppresses rim paper fibres) */
  rim: Uint8Array;
  torn: Uint8Array;
  tris: RipTri[];
  edges: RipEdge[];
  inc: RipTri[][];
  cuts: number;
  loose: number;
  /** Reusable index scratch for WebGL element draw */
  idxScratch: Uint16Array;
  activeIndexCount: number;
  /** Reusable vertex scratch for pale paper-fibre teeth along torn edges */
  fibreScratch: Float32Array;
  fibreVertexCount: number;
}

export interface RipGrab {
  target: 'sheet' | 'button';
  pts: Array<[number, number, number]>;
  x: number;
  y: number;
  cx: number;
  cy: number;
  sx: number;
  sy: number;
  at: number;
}

export interface RipStepOptions {
  falling: boolean;
  windy: boolean;
  tick: number;
  hasActiveGrab: boolean;
}

function buildIncidence(n: number, tris: RipTri[]): RipTri[][] {
  const inc: RipTri[][] = Array.from({ length: n }, () => []);
  for (let i = 0; i < tris.length; i++) {
    const t = tris[i];
    inc[t[0]].push(t);
    inc[t[1]].push(t);
    inc[t[2]].push(t);
  }
  return inc;
}

export function rebuildMeshTopology(mesh: RipClothMesh): void {
  mesh.inc = buildIncidence(mesh.n, mesh.tris);
  const edgeMap = new Map<number, RipEdge>();
  const near: number[][] = Array.from({ length: mesh.n }, () => []);

  for (let ti = 0; ti < mesh.tris.length; ti++) {
    const t = mesh.tris[ti];
    for (let e = 0; e < 3; e++) {
      const a = t[e];
      const b = t[(e + 1) % 3];
      const key = a < b ? a * 65536 + b : b * 65536 + a;
      const existing = edgeMap.get(key);
      if (existing) {
        existing.k = 2;
        continue;
      }
      edgeMap.set(key, {
        a,
        b,
        c: t[(e + 2) % 3],
        k: 1,
        l: Math.hypot(mesh.r[a * 2] - mesh.r[b * 2], mesh.r[a * 2 + 1] - mesh.r[b * 2 + 1]) || 1,
      });
      near[a].push(b);
      near[b].push(a);
    }
  }
  mesh.edges = Array.from(edgeMap.values());

  const flood = (seed: Uint8Array): Int16Array => {
    const dist = new Int16Array(mesh.n).fill(999);
    const queue: number[] = [];
    for (let i = 0; i < mesh.n; i++) {
      if (seed[i]) {
        dist[i] = 0;
        queue.push(i);
      }
    }
    for (let h = 0; h < queue.length; h++) {
      const cur = queue[h];
      const adj = near[cur];
      const nextD = dist[cur] + 1;
      for (let i = 0; i < adj.length; i++) {
        const m = adj[i];
        if (dist[m] > nextD) {
          dist[m] = nextD;
          queue.push(m);
        }
      }
    }
    return dist;
  };

  const dp = flood(mesh.pin);
  const dt = flood(mesh.torn);
  let lost = 0;
  for (let i = 0; i < mesh.n; i++) {
    const isFree = dp[i] === 999 ? 1 : 0;
    mesh.free[i] = isFree;
    lost += isFree;
    mesh.limp[i] = Math.max(0, 1 - dt[i] / 9);
  }
  mesh.loose = mesh.n > 0 ? lost / mesh.n : 0;

  // Refresh packed triangle index buffer
  const needed = mesh.tris.length * 3;
  if (mesh.idxScratch.length < needed) {
    mesh.idxScratch = new Uint16Array(needed * 2);
  }
  let out = 0;
  for (let i = 0; i < mesh.tris.length; i++) {
    const t = mesh.tris[i];
    mesh.idxScratch[out++] = t[0];
    mesh.idxScratch[out++] = t[1];
    mesh.idxScratch[out++] = t[2];
  }
  mesh.activeIndexCount = out;
}

export function createRipCloth(
  x0: number,
  y0: number,
  w: number,
  h: number,
  cell: number,
  pinned: (k: number, j: number, cols: number, rows: number) => boolean,
  rng: () => number = Math.random
): RipClothMesh {
  const safeCell = Math.max(4, cell);
  const cols = Math.max(2, Math.ceil(w / safeCell));
  const rows = Math.max(2, Math.ceil(h / safeCell));
  const stride = cols + 1;
  const baseN = stride * (rows + 1);
  // Keep vertex capacity safely within Uint16 index range (65535)
  const cap = Math.min(baseN * 4, 65000);

  const f = (k: number) => new Float32Array(cap * k);
  const b = () => new Uint8Array(cap);

  const mesh: RipClothMesh = {
    n: baseN,
    cap,
    cell: safeCell,
    p: f(2),
    q: f(2),
    r: f(2),
    uv: f(2),
    s: f(1),
    tough: f(1),
    limp: f(1),
    pin: b(),
    free: b(),
    held: b(),
    rim: b(),
    torn: b(),
    tris: [],
    edges: [],
    inc: [],
    cuts: 0,
    loose: 0,
    idxScratch: new Uint16Array(cols * rows * 6),
    activeIndexCount: 0,
    fibreScratch: new Float32Array(1024),
    fibreVertexCount: 0,
  };

  for (let j = 0, i = 0; j <= rows; j++) {
    for (let k = 0; k <= cols; k++, i++) {
      const inx = k > 0 && k < cols;
      const iny = j > 0 && j < rows;
      const u = (k + (inx ? (rng() - 0.5) * 0.6 : 0)) / cols;
      const v = (j + (iny ? (rng() - 0.5) * 0.6 : 0)) / rows;
      mesh.uv[i * 2] = u;
      mesh.uv[i * 2 + 1] = v;
      mesh.r[i * 2] = x0 + w * u;
      mesh.r[i * 2 + 1] = y0 + h * v;
      mesh.pin[i] = pinned(k, j, cols, rows) ? 1 : 0;
      mesh.rim[i] = inx && iny ? 0 : 1;
      mesh.tough[i] = 0.45 + rng() * 0.5;
    }
  }
  mesh.p.set(mesh.r);
  mesh.q.set(mesh.r);

  for (let j = 0; j < rows; j++) {
    for (let k = 0; k < cols; k++) {
      const a = j * stride + k;
      const bIdx = a + 1;
      const c = a + stride;
      const d = c + 1;
      if (rng() < 0.5) {
        mesh.tris.push([a, bIdx, c], [bIdx, d, c]);
      } else {
        mesh.tris.push([a, bIdx, d], [a, d, c]);
      }
    }
  }

  rebuildMeshTopology(mesh);
  return mesh;
}

export function createSheetCloth(
  width: number,
  height: number,
  rng: () => number = Math.random
): RipClothMesh {
  const cell = Math.max(13, Math.sqrt((Math.max(1, width) * Math.max(1, height)) / 1800));
  return createRipCloth(0, 0, width, height, cell, (k, j) => j === 0 && k % 3 === 0, rng);
}

export function createButtonCloth(
  x0: number,
  y0: number,
  width: number,
  height: number,
  rng: () => number = Math.random
): RipClothMesh {
  return createRipCloth(x0, y0, width, height, 9, (k, j) => j === 0 && k % 6 === 0, rng);
}

function cloneVertex(mesh: RipClothMesh, v: number, list: RipTri[]): void {
  if (mesh.n >= mesh.cap) return;
  const w = mesh.n++;
  mesh.p[w * 2] = mesh.p[v * 2];
  mesh.p[w * 2 + 1] = mesh.p[v * 2 + 1];
  mesh.q[w * 2] = mesh.q[v * 2];
  mesh.q[w * 2 + 1] = mesh.q[v * 2 + 1];
  mesh.r[w * 2] = mesh.r[v * 2];
  mesh.r[w * 2 + 1] = mesh.r[v * 2 + 1];
  mesh.uv[w * 2] = mesh.uv[v * 2];
  mesh.uv[w * 2 + 1] = mesh.uv[v * 2 + 1];

  mesh.pin[w] = mesh.pin[v];
  mesh.rim[w] = mesh.rim[v];
  mesh.tough[w] = mesh.tough[v];
  mesh.s[w] = mesh.s[v];
  mesh.held[w] = 0;
  mesh.torn[w] = 1;
  mesh.torn[v] = 1;

  for (let i = 0; i < list.length; i++) {
    const t = list[i];
    if (t[0] === v) t[0] = w;
    else if (t[1] === v) t[1] = w;
    else if (t[2] === v) t[2] = w;
  }
}

/**
 * Evaluates per-vertex stress tensors, splits the highest-overstress vertices
 * perpendicular to the pull direction, weakens crack tips so tears propagate,
 * deletes extreme-stretch triangles, and separates disconnected triangle fans.
 */
export function ripCloth(mesh: RipClothMesh, rng: () => number = Math.random): number {
  const { p, n, s, held, tough } = mesh;
  const tensor = new Float32Array(n * 3);
  const dead = new Set<RipTri>();
  s.fill(0);

  for (let i = 0; i < mesh.edges.length; i++) {
    const { a, b, l } = mesh.edges[i];
    const dx = p[b * 2] - p[a * 2];
    const dy = p[b * 2 + 1] - p[a * 2 + 1];
    const d = Math.hypot(dx, dy);
    if (d < 1e-6) continue;
    const e = d / l - 1;
    if (e <= 0) continue;

    const invD2 = 1 / (d * d);
    const txx = e * dx * dx * invD2;
    const tyy = e * dy * dy * invD2;
    const txy = e * dx * dy * invD2;

    if (e > s[a]) s[a] = e;
    if (e > s[b]) s[b] = e;
    tensor[a * 3] += txx;
    tensor[a * 3 + 1] += tyy;
    tensor[a * 3 + 2] += txy;
    tensor[b * 3] += txx;
    tensor[b * 3 + 1] += tyy;
    tensor[b * 3 + 2] += txy;

    if (e > 2.5 && !(held[a] && held[b])) {
      const incA = mesh.inc[a];
      for (let j = 0; j < incA.length; j++) {
        const t = incA[j];
        if (t[0] === b || t[1] === b || t[2] === b) {
          dead.add(t);
        }
      }
    }
  }

  const candidates: number[] = [];
  for (let i = 0; i < n; i++) {
    if (!held[i] && s[i] > tough[i] && mesh.inc[i].length > 1) {
      candidates.push(i);
    }
  }
  candidates.sort((a, b) => s[b] - tough[b] - (s[a] - tough[a]));

  let done = 0;
  for (let ci = 0; ci < candidates.length; ci++) {
    const v = candidates[ci];
    const angle = Math.atan2(2 * tensor[v * 3 + 2], tensor[v * 3] - tensor[v * 3 + 1]) / 2 + (rng() - 0.5) * 0.5;
    const nx = Math.cos(angle);
    const ny = Math.sin(angle);
    const vx = p[v * 2];
    const vy = p[v * 2 + 1];

    const incV = mesh.inc[v];
    const side: RipTri[] = [];
    for (let j = 0; j < incV.length; j++) {
      const t = incV[j];
      if (t[0] !== v && t[1] !== v && t[2] !== v) continue;
      let dotSum = 0;
      for (let k = 0; k < 3; k++) {
        const idx = t[k];
        dotSum += (p[idx * 2] - vx) * nx + (p[idx * 2 + 1] - vy) * ny;
      }
      if (dotSum > 0) side.push(t);
    }

    if (side.length === 0 || side.length === incV.length) continue;

    cloneVertex(mesh, v, side);
    for (let j = 0; j < side.length; j++) {
      const t = side[j];
      for (let k = 0; k < 3; k++) {
        const idx = t[k];
        tough[idx] = Math.max(0.22, tough[idx] * 0.8);
      }
    }
    if (++done === 3) break;
  }

  if (done === 0 && dead.size === 0) return 0;

  dead.forEach((t) => {
    mesh.torn[t[0]] = 1;
    mesh.torn[t[1]] = 1;
    mesh.torn[t[2]] = 1;
  });
  if (dead.size > 0) {
    mesh.tris = mesh.tris.filter((t) => !dead.has(t));
  }

  const cutDelta = done + dead.size;
  mesh.cuts += cutDelta;

  // Separate any pinch-point vertex whose remaining triangle fan split into multiple pieces
  const incAfter = buildIncidence(mesh.n, mesh.tris);
  for (let v = 0, m = incAfter.length; v < m; v++) {
    if (!mesh.torn[v]) continue;
    const left = incAfter[v].slice();
    let first = true;
    while (left.length > 0) {
      const group: RipTri[] = [left.pop()!];
      for (let i = 0; i < group.length; i++) {
        const cur = group[i];
        for (let j = left.length - 1; j >= 0; j--) {
          const cand = left[j];
          const sharesOther =
            (cand[0] !== v && (cand[0] === cur[0] || cand[0] === cur[1] || cand[0] === cur[2])) ||
            (cand[1] !== v && (cand[1] === cur[0] || cand[1] === cur[1] || cand[1] === cur[2])) ||
            (cand[2] !== v && (cand[2] === cur[0] || cand[2] === cur[1] || cand[2] === cur[2]));
          if (sharesOther) {
            group.push(left.splice(j, 1)[0]);
          }
        }
      }
      if (!first) {
        cloneVertex(mesh, v, group);
      }
      first = false;
    }
  }

  rebuildMeshTopology(mesh);
  return cutDelta;
}

export function grabNearestNodes(
  mesh: RipClothMesh,
  x: number,
  y: number
): Array<[number, number, number]> {
  const pts: Array<[number, number, number]> = [];
  const radius = mesh.cell * 1.6;
  for (let i = 0; i < mesh.n; i++) {
    const dx = mesh.p[i * 2] - x;
    const dy = mesh.p[i * 2 + 1] - y;
    if (Math.hypot(dx, dy) < radius) {
      pts.push([i, dx, dy]);
    }
  }
  return pts;
}

export function stepRipCloth(
  mesh: RipClothMesh,
  grabs: Iterable<RipGrab>,
  target: 'sheet' | 'button',
  opts: RipStepOptions,
  rng: () => number = Math.random
): number {
  const { p, q, r, pin, free, held, limp } = mesh;
  const { falling, windy, tick, hasActiveGrab } = opts;

  for (let i = 0; i < mesh.n; i++) {
    if (held[i] || (pin[i] && !falling)) continue;
    const x = i * 2;
    const y = x + 1;
    const vx = (p[x] - q[x]) * 0.985;
    const vy = (p[y] - q[y]) * 0.985;
    q[x] = p[x];
    q[y] = p[y];
    p[x] += vx;
    p[y] += vy;

    if (windy) {
      p[x] += Math.sin(tick * 0.04 + r[y] * 0.015) * 0.25 * (0.4 + limp[i]);
    }
    p[y] += free[i] ? 0.7 : 0.22;
  }

  for (const g of grabs) {
    if (g.target !== target) continue;
    g.cx += Math.max(-18, Math.min(18, g.x - g.cx));
    g.cy += Math.max(-18, Math.min(18, g.y - g.cy));
    for (let j = 0; j < g.pts.length; j++) {
      const [i, dx, dy] = g.pts[j];
      p[i * 2] = q[i * 2] = g.cx + dx;
      p[i * 2 + 1] = q[i * 2 + 1] = g.cy + dy;
    }
  }

  for (let it = 0; it < 8; it++) {
    for (let ei = 0; ei < mesh.edges.length; ei++) {
      const { a, b, l } = mesh.edges[ei];
      const wa = held[a] || (pin[a] && !falling) ? 0 : 1;
      const wb = held[b] || (pin[b] && !falling) ? 0 : 1;
      if (!wa && !wb) continue;

      const i = a * 2;
      const j = b * 2;
      const dx = p[j] - p[i];
      const dy = p[j + 1] - p[i + 1];
      const d = Math.hypot(dx, dy) || 0.001;
      const f = (d - l) / d / (wa + wb);
      p[i] += dx * f * wa;
      p[i + 1] += dy * f * wa;
      p[j] -= dx * f * wb;
      p[j + 1] -= dy * f * wb;
    }
  }

  if (!falling && hasActiveGrab) {
    return ripCloth(mesh, rng);
  }
  return 0;
}

/**
 * Generates pale jagged paper-fibre triangles protruding from exposed torn edges.
 */
export function buildTornFibreTriangles(mesh: RipClothMesh): number {
  const { p, r, rim, edges } = mesh;
  let count = 0;
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i];
    if (e.k > 1 || (rim[e.a] && rim[e.b])) continue;
    count++;
  }
  const neededFloats = count * 6;
  if (mesh.fibreScratch.length < neededFloats) {
    mesh.fibreScratch = new Float32Array(Math.max(1024, neededFloats * 2));
  }
  let out = 0;
  for (let i = 0; i < edges.length; i++) {
    const { a, b, c, k } = edges[i];
    if (k > 1 || (rim[a] && rim[b])) continue;
    const ax = p[a * 2];
    const ay = p[a * 2 + 1];
    const bx = p[b * 2];
    const by = p[b * 2 + 1];
    const mx = (ax + bx) * 0.5;
    const my = (ay + by) * 0.5;
    const dx = mx - p[c * 2];
    const dy = my - p[c * 2 + 1];
    const len = Math.hypot(dx, dy) || 1;
    const tooth = 1.5 + ((r[a * 2] * 7 + r[b * 2 + 1] * 13) % 3.5);
    mesh.fibreScratch[out++] = ax;
    mesh.fibreScratch[out++] = ay;
    mesh.fibreScratch[out++] = bx;
    mesh.fibreScratch[out++] = by;
    mesh.fibreScratch[out++] = mx + (dx / len) * tooth;
    mesh.fibreScratch[out++] = my + (dy / len) * tooth;
  }
  mesh.fibreVertexCount = out / 2;
  return mesh.fibreVertexCount;
}

export function shouldSheetFall(mesh: RipClothMesh, width: number, height: number): boolean {
  return mesh.loose > 0.3 || mesh.cuts > (1.6 * (width + height)) / mesh.cell;
}
