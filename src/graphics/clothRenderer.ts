import type { ClothQuad, ClothSimulation } from '../physics/tearableCloth';

/**
 * Draws a single affine-mapped textured triangle from `texture` onto `ctx`,
 * expanding the clip triangle slightly from its centroid to eliminate hairline
 * anti-aliasing seams between adjacent quads.
 */
function drawTexturedTriangle(
  ctx: CanvasRenderingContext2D,
  texture: HTMLCanvasElement,
  sx0: number,
  sy0: number,
  sx1: number,
  sy1: number,
  sx2: number,
  sy2: number,
  dx0: number,
  dy0: number,
  dx1: number,
  dy1: number,
  dx2: number,
  dy2: number,
  shade: number,
  backface: boolean
): void {
  // Expand slightly outward from centroid to prevent subpixel cracks
  const cx = (dx0 + dx1 + dx2) / 3;
  const cy = (dy0 + dy1 + dy2) / 3;
  const pad = 0.72;
  const expand = (px: number, py: number) => {
    const vx = px - cx;
    const vy = py - cy;
    const len = Math.hypot(vx, vy) || 1;
    return [px + (vx / len) * pad, py + (vy / len) * pad] as const;
  };
  const [ex0, ey0] = expand(dx0, dy0);
  const [ex1, ey1] = expand(dx1, dy1);
  const [ex2, ey2] = expand(dx2, dy2);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ex0, ey0);
  ctx.lineTo(ex1, ey1);
  ctx.lineTo(ex2, ey2);
  ctx.closePath();
  ctx.clip();

  if (backface) {
    // Underside of curled/flipped paper renders as warm matte cotton reverse
    const lum = Math.max(175, Math.min(242, Math.round(224 + shade * 42)));
    ctx.fillStyle = `rgb(${lum}, ${lum - 3}, ${lum - 9})`;
    ctx.fillRect(
      Math.min(ex0, ex1, ex2) - 1,
      Math.min(ey0, ey1, ey2) - 1,
      Math.max(ex0, ex1, ex2) - Math.min(ex0, ex1, ex2) + 2,
      Math.max(ey0, ey1, ey2) - Math.min(ey0, ey1, ey2) + 2
    );
    ctx.restore();
    return;
  }

  // Exact Cramer's rule affine transform mapping source triangle -> destination triangle:
  // dx = a*sx + c*sy + e,  dy = b*sx + d*sy + f
  const dSx1 = sx1 - sx0;
  const dSy1 = sy1 - sy0;
  const dSx2 = sx2 - sx0;
  const dSy2 = sy2 - sy0;
  const denom = dSx1 * dSy2 - dSx2 * dSy1;
  if (Math.abs(denom) < 1e-4) {
    ctx.restore();
    return;
  }

  const dDx1 = dx1 - dx0;
  const dDy1 = dy1 - dy0;
  const dDx2 = dx2 - dx0;
  const dDy2 = dy2 - dy0;

  const a = (dDx1 * dSy2 - dDx2 * dSy1) / denom;
  const b = (dDy1 * dSy2 - dDy2 * dSy1) / denom;
  const c = (dSx1 * dDx2 - dSx2 * dDx1) / denom;
  const d = (dSx1 * dDy2 - dSx2 * dDy1) / denom;
  const e = dx0 - a * sx0 - c * sy0;
  const f = dy0 - b * sx0 - d * sy0;

  ctx.transform(a, b, c, d, e, f);
  ctx.drawImage(texture, 0, 0);
  ctx.restore();

  // Apply crisp paper fold shading overlay (subtle specular highlight or shadow)
  if (Math.abs(shade) > 0.03) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(ex0, ey0);
    ctx.lineTo(ex1, ey1);
    ctx.lineTo(ex2, ey2);
    ctx.closePath();
    if (shade > 0) {
      ctx.fillStyle = `rgba(255, 253, 248, ${Math.min(0.22, shade * 0.28)})`;
    } else {
      ctx.fillStyle = `rgba(18, 16, 14, ${Math.min(0.32, -shade * 0.42)})`;
    }
    ctx.fill();
    ctx.restore();
  }
}

function drawTornEdgeFibers(
  ctx: CanvasRenderingContext2D,
  sim: ClothSimulation,
  q: ClothQuad
): void {
  const p0 = sim.points[q.tl];
  const p1 = sim.points[q.tr];
  const p2 = sim.points[q.br];
  const p3 = sim.points[q.bl];

  const drawEdge = (
    ax: number,
    ay: number,
    bx: number,
    by: number,
    seed: number
  ) => {
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy);
    if (len < 2) return;
    const nx = -dy / len;
    const ny = dx / len;

    ctx.beginPath();
    ctx.moveTo(ax, ay);
    const steps = 4;
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const jag = (Math.sin(seed * 23.7 + s * 7.1) * 0.5) * 2.8;
      ctx.lineTo(ax + dx * t + nx * jag, ay + dy * t + ny * jag);
    }
    ctx.lineTo(bx, by);
    ctx.stroke();
  };

  ctx.save();
  ctx.strokeStyle = 'rgba(248, 246, 240, 0.9)';
  ctx.lineWidth = 2.0;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (q.tornMask & 1) drawEdge(p0.x, p0.y, p1.x, p1.y, q.fiberSeed + 1);
  if (q.tornMask & 2) drawEdge(p1.x, p1.y, p2.x, p2.y, q.fiberSeed + 2);
  if (q.tornMask & 4) drawEdge(p2.x, p2.y, p3.x, p3.y, q.fiberSeed + 3);
  if (q.tornMask & 8) drawEdge(p3.x, p3.y, p0.x, p0.y, q.fiberSeed + 4);
  ctx.restore();
}

/**
 * Renders the full tearable cloth sheet onto the viewport canvas.
 * Uses a zero-overhead single-blit fast path when undisturbed, and smoothly
 * upgrades to shaded affine-mapped curling triangles wherever ripped or moved.
 */
export function renderClothSimulation(
  ctx: CanvasRenderingContext2D,
  sim: ClothSimulation,
  coverTexture: HTMLCanvasElement,
  dpr: number
): void {
  const safeDpr = Math.min(dpr, 1.5);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.scale(safeDpr, safeDpr);

  // Fast path: pristine untouched sheet renders in 1 crisp blit
  if (!sim.hasActivity && sim.tornCount === 0) {
    ctx.drawImage(coverTexture, 0, 0, sim.width, sim.height);
    return;
  }

  const texW = coverTexture.width;
  const texH = coverTexture.height;

  // Pass 1: Subtle soft offset drop shadow underneath curled/torn flaps
  if (sim.tornCount > 0) {
    ctx.save();
    ctx.fillStyle = 'rgba(18, 16, 14, 0.14)';
    ctx.beginPath();
    for (let i = 0; i < sim.quads.length; i++) {
      const q = sim.quads[i];
      if (q.tornMask === 0) continue;
      const p0 = sim.points[q.tl];
      const p1 = sim.points[q.tr];
      const p2 = sim.points[q.br];
      const p3 = sim.points[q.bl];
      ctx.moveTo(p0.x + 5, p0.y + 8);
      ctx.lineTo(p1.x + 5, p1.y + 8);
      ctx.lineTo(p2.x + 5, p2.y + 8);
      ctx.lineTo(p3.x + 5, p3.y + 8);
      ctx.closePath();
    }
    ctx.fill();
    ctx.restore();
  }

  // Pass 2: Flat untouched quads drawn fast with generous bleed to guarantee zero hairline cracks
  for (let i = 0; i < sim.quads.length; i++) {
    const q = sim.quads[i];
    if (q.deformed) continue;
    const sx = q.u0 * texW;
    const sy = q.v0 * texH;
    const sw = (q.u1 - q.u0) * texW;
    const sh = (q.v1 - q.v0) * texH;
    const p0 = sim.points[q.tl];
    ctx.drawImage(coverTexture, sx, sy, sw, sh, p0.x - 0.6, p0.y - 0.6, sim.cellW + 1.2, sim.cellH + 1.2);
  }

  // Pass 3: Deformed & torn quads rendered with full affine texture mapping, curl lighting & backfaces
  for (let i = 0; i < sim.quads.length; i++) {
    const q = sim.quads[i];
    if (!q.deformed) continue;

    const p0 = sim.points[q.tl];
    const p1 = sim.points[q.tr];
    const p2 = sim.points[q.br];
    const p3 = sim.points[q.bl];

    const sx0 = q.u0 * texW;
    const sy0 = q.v0 * texH;
    const sx1 = q.u1 * texW;
    const sy1 = q.v1 * texH;

    // Backface winding check using 2D cross product
    const cross1 = (p1.x - p0.x) * (p2.y - p0.y) - (p1.y - p0.y) * (p2.x - p0.x);
    const cross2 = (p2.x - p0.x) * (p3.y - p0.y) - (p2.y - p0.y) * (p3.x - p0.x);

    // Pseudo-3D directional light shading derived from z gradient & skew
    const dzx = (p1.z + p2.z - p0.z - p3.z) / (sim.cellW * 1.6);
    const dzy = (p2.z + p3.z - p0.z - p1.z) / (sim.cellH * 1.6);
    const stretch =
      (Math.hypot(p1.x - p0.x, p1.y - p0.y) + Math.hypot(p3.x - p0.x, p3.y - p0.y)) /
        (sim.cellW + sim.cellH) -
      1;
    const shade = Math.max(-0.7, Math.min(0.65, dzx * -0.75 + dzy * -0.65 - stretch * 0.45));

    ctx.setTransform(safeDpr, 0, 0, safeDpr, 0, 0);
    drawTexturedTriangle(
      ctx,
      coverTexture,
      sx0,
      sy0,
      sx1,
      sy0,
      sx1,
      sy1,
      p0.x,
      p0.y,
      p1.x,
      p1.y,
      p2.x,
      p2.y,
      shade,
      cross1 < 0
    );

    ctx.setTransform(safeDpr, 0, 0, safeDpr, 0, 0);
    drawTexturedTriangle(
      ctx,
      coverTexture,
      sx0,
      sy0,
      sx1,
      sy1,
      sx0,
      sy1,
      p0.x,
      p0.y,
      p2.x,
      p2.y,
      p3.x,
      p3.y,
      shade * 0.85,
      cross2 < 0
    );

    if (q.tornMask !== 0) {
      ctx.setTransform(safeDpr, 0, 0, safeDpr, 0, 0);
      drawTornEdgeFibers(ctx, sim, q);
    }
  }
}
