/**
 * Procedural collage cover artwork rendered onto an offscreen canvas matching
 * the viewport aspect ratio. Because the headline and collage cutouts live on
 * the tearable texture itself, every letter and illustration physically rips,
 * curls, and peels apart with the Verlet cloth mesh.
 */

function seeded(n: number): number {
  const x = Math.sin(n * 91.345 + 17.81) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Draws a deckle-edged torn polygon (subtle organic paper edge wobble).
 */
function traceDeckledRect(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  roughness: number,
  seed: number,
  archedTop = false
): void {
  const step = 12;
  ctx.beginPath();

  if (archedTop) {
    const rx = w * 0.5;
    const archSteps = 28;
    for (let i = 0; i <= archSteps; i++) {
      const a = Math.PI + (i / archSteps) * Math.PI;
      const wob = (seeded(seed + i * 1.7) - 0.5) * roughness * 0.8;
      const px = Math.cos(a) * (rx + wob);
      const py = -h * 0.16 + Math.sin(a) * (rx * 0.92 + wob);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    // Right edge down
    for (let y = -h * 0.16; y <= h * 0.5; y += step) {
      const wob = (seeded(seed + 100 + y * 0.13) - 0.5) * roughness;
      ctx.lineTo(w * 0.5 + wob, y);
    }
    // Bottom edge left
    for (let x = w * 0.5; x >= -w * 0.5; x -= step) {
      const wob = (seeded(seed + 200 + x * 0.17) - 0.5) * roughness * 1.4;
      ctx.lineTo(x, h * 0.5 + wob);
    }
    // Left edge up
    for (let y = h * 0.5; y >= -h * 0.16; y -= step) {
      const wob = (seeded(seed + 300 + y * 0.11) - 0.5) * roughness;
      ctx.lineTo(-w * 0.5 + wob, y);
    }
  } else {
    ctx.moveTo(-w * 0.5, -h * 0.5);
    for (let x = -w * 0.5; x <= w * 0.5; x += step) {
      const wob = (seeded(seed + x * 0.19) - 0.5) * roughness;
      ctx.lineTo(x, -h * 0.5 + wob);
    }
    for (let y = -h * 0.5; y <= h * 0.5; y += step) {
      const wob = (seeded(seed + 40 + y * 0.23) - 0.5) * roughness;
      ctx.lineTo(w * 0.5 + wob, y);
    }
    for (let x = w * 0.5; x >= -w * 0.5; x -= step) {
      const wob = (seeded(seed + 80 + x * 0.17) - 0.5) * roughness * 1.3;
      ctx.lineTo(x, h * 0.5 + wob);
    }
    for (let y = h * 0.5; y >= -h * 0.5; y -= step) {
      const wob = (seeded(seed + 120 + y * 0.21) - 0.5) * roughness;
      ctx.lineTo(-w * 0.5 + wob, y);
    }
  }
  ctx.closePath();
}

function drawTornBlob(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string,
  rotation: number,
  seed: number,
  roughness = 7
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotation);
  ctx.beginPath();
  const count = 48;
  for (let i = 0; i <= count; i++) {
    const t = (i / count) * Math.PI * 2;
    const harmonic =
      Math.sin(t * 3 + seed) * roughness +
      Math.cos(t * 5 - seed * 1.4) * (roughness * 0.5) +
      (seeded(seed * 7 + i * 2.1) - 0.5) * (roughness * 0.65);
    const px = Math.cos(t) * (rx + harmonic);
    const py = Math.sin(t) * (ry + harmonic);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();

  ctx.shadowColor = 'rgba(18, 18, 16, 0.08)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function drawSculpturalPebble(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  rotation: number,
  baseColor: string,
  highlightColor: string,
  shadowColor: string,
  shape: 'bean' | 'blob'
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotation);
  ctx.scale(scale, scale);

  const tracePath = () => {
    ctx.beginPath();
    if (shape === 'bean') {
      ctx.moveTo(-46, -4);
      ctx.bezierCurveTo(-52, -38, -8, -42, 16, -24);
      ctx.bezierCurveTo(42, -4, 58, 22, 36, 40);
      ctx.bezierCurveTo(14, 56, -8, 30, -24, 18);
      ctx.bezierCurveTo(-40, 8, -44, 12, -46, -4);
    } else {
      ctx.moveTo(-36, -12);
      ctx.bezierCurveTo(-42, -44, 2, -52, 28, -32);
      ctx.bezierCurveTo(52, -14, 48, 30, 22, 42);
      ctx.bezierCurveTo(-12, 56, -32, 26, -36, -12);
    }
    ctx.closePath();
  };

  // Soft cast shadow
  ctx.save();
  ctx.translate(6, 12);
  tracePath();
  ctx.fillStyle = 'rgba(20, 18, 16, 0.16)';
  ctx.fill();
  ctx.restore();

  // Tactile matte gradient fill
  tracePath();
  const grad = ctx.createRadialGradient(-16, -18, 4, 0, 6, 62);
  grad.addColorStop(0, highlightColor);
  grad.addColorStop(0.55, baseColor);
  grad.addColorStop(1, shadowColor);
  ctx.fillStyle = grad;
  ctx.fill();

  // Subtle hand-inked outline
  ctx.lineWidth = 2.1;
  ctx.strokeStyle = '#1d1c1a';
  ctx.lineJoin = 'round';
  ctx.stroke();

  ctx.restore();
}

function drawTactileGear(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  rotation: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotation);

  const teeth = 8;
  const innerR = outerR * 0.72;
  const holeR = outerR * 0.36;

  const traceGear = () => {
    ctx.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a0 = (i / teeth) * Math.PI * 2;
      const a1 = ((i + 0.16) / teeth) * Math.PI * 2;
      const a2 = ((i + 0.42) / teeth) * Math.PI * 2;
      const a3 = ((i + 0.58) / teeth) * Math.PI * 2;
      if (i === 0) ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
      else ctx.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
      ctx.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
      ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
      ctx.lineTo(Math.cos(a3) * innerR, Math.sin(a3) * innerR);
    }
    ctx.closePath();
    // Punch center hole (counter-clockwise)
    ctx.moveTo(holeR, 0);
    ctx.arc(0, 0, holeR, 0, Math.PI * 2, true);
  };

  ctx.save();
  ctx.translate(-5, 10);
  traceGear();
  ctx.fillStyle = 'rgba(20, 18, 16, 0.15)';
  ctx.fill('evenodd');
  ctx.restore();

  traceGear();
  const grad = ctx.createRadialGradient(-outerR * 0.3, -outerR * 0.3, outerR * 0.1, 0, 0, outerR * 1.15);
  grad.addColorStop(0, '#cfcbe8');
  grad.addColorStop(0.6, '#b1add1');
  grad.addColorStop(1, '#8c87ae');
  ctx.fillStyle = grad;
  ctx.fill('evenodd');

  ctx.lineWidth = 2.0;
  ctx.strokeStyle = '#1d1c1a';
  ctx.lineJoin = 'round';
  ctx.stroke();

  ctx.restore();
}

function drawInkScribble(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  rotation: number,
  kind: 'loops' | 'zigzag' | 'arc' | 'rays' | 'scissors'
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotation);
  ctx.scale(scale, scale);
  ctx.strokeStyle = '#181816';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (kind === 'loops') {
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-60, 40);
    for (let i = 0; i < 6; i++) {
      const t = i / 6;
      ctx.bezierCurveTo(
        -55 + t * 110,
        -55 + (i % 2) * 18,
        -15 + t * 110,
        -60 + (i % 2) * 28,
        -40 + t * 115,
        42 - t * 18
      );
    }
    ctx.stroke();
  } else if (kind === 'zigzag') {
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-48, 22);
    for (let i = 0; i < 9; i++) {
      ctx.lineTo(-42 + i * 11, i % 2 === 0 ? -24 : 26);
    }
    ctx.stroke();
  } else if (kind === 'arc') {
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-18, 24);
    ctx.bezierCurveTo(-30, -6, 6, -24, 14, -6);
    ctx.bezierCurveTo(20, 8, -2, 16, -6, 2);
    ctx.stroke();
  } else if (kind === 'rays') {
    ctx.strokeStyle = '#5c6678';
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 5; i++) {
      const spread = (i - 2) * 14;
      ctx.beginPath();
      ctx.moveTo(-36 + i * 8, 28);
      ctx.quadraticCurveTo(4 + spread * 0.4, -4, 48 + spread * 0.5, -26 + i * 6);
      ctx.stroke();
    }
  } else if (kind === 'scissors') {
    ctx.lineWidth = 2.0;
    // Tiny hand-drawn scissor mark echoing a paper-cutting cue
    ctx.beginPath();
    ctx.moveTo(-14, -14);
    ctx.lineTo(14, 14);
    ctx.moveTo(-14, 14);
    ctx.lineTo(14, -14);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-18, -16, 6, 0, Math.PI * 2);
    ctx.moveTo(-12, 16);
    ctx.arc(-18, 16, 6, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

function addPaperGrain(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const tile = document.createElement('canvas');
  tile.width = 160;
  tile.height = 160;
  const tctx = tile.getContext('2d');
  if (!tctx) return;

  const img = tctx.createImageData(160, 160);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = seeded(i * 0.13);
    const v = n > 0.5 ? 255 : 28;
    d[i] = v;
    d[i + 1] = v - 2;
    d[i + 2] = v - 6;
    d[i + 3] = Math.floor(seeded(i * 0.37) * 12);
  }
  tctx.putImageData(img, 0, 0);

  // Add subtle cotton fibers
  tctx.strokeStyle = 'rgba(255, 252, 246, 0.25)';
  tctx.lineWidth = 0.7;
  for (let i = 0; i < 24; i++) {
    const sx = seeded(i * 5.3) * 160;
    const sy = seeded(i * 9.7) * 160;
    const len = 4 + seeded(i * 2.1) * 10;
    const ang = seeded(i * 4.9) * Math.PI * 2;
    tctx.beginPath();
    tctx.moveTo(sx, sy);
    tctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
    tctx.stroke();
  }

  const pattern = ctx.createPattern(tile, 'repeat');
  if (pattern) {
    ctx.save();
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}

/**
 * Generates the high-DPI offscreen cover canvas featuring the collage paper
 * world and the exact requested display copy:
 * "tear the page to explore my portfolio"
 */
export function buildCoverArtworkCanvas(width: number, height: number, dpr: number): HTMLCanvasElement {
  const safeDpr = Math.min(dpr, 1.5);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * safeDpr));
  canvas.height = Math.max(1, Math.round(height * safeDpr));
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.scale(safeDpr, safeDpr);

  const unit = Math.min(width, height) / 900;
  const isNarrow = width < 720;

  // 1. Warm archival paper base
  const bg = ctx.createRadialGradient(width * 0.48, height * 0.42, 40, width * 0.5, height * 0.5, Math.max(width, height) * 0.8);
  bg.addColorStop(0, '#eae8e2');
  bg.addColorStop(1, '#d8d6cf');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // 2. Layered torn-paper collage cutouts
  // Back left periwinkle strip
  ctx.save();
  ctx.translate(width * 0.08, height * 0.42);
  ctx.rotate(-0.14);
  traceDeckledRect(ctx, width * 0.16, height * 0.44, 6, 11);
  ctx.fillStyle = '#b4b0d1';
  ctx.fill();
  ctx.restore();

  // Top-center warm bone cutout
  ctx.save();
  ctx.translate(width * 0.38, height * 0.2);
  ctx.rotate(0.28);
  traceDeckledRect(ctx, width * 0.24, height * 0.42, 7, 23);
  ctx.fillStyle = '#e1ddd4';
  ctx.fill();
  ctx.restore();

  // Right terracotta vertical backing sheet
  ctx.save();
  ctx.translate(width * 0.86, height * 0.58);
  ctx.rotate(0.08);
  traceDeckledRect(ctx, width * 0.18, height * 0.54, 8, 37);
  ctx.fillStyle = '#dc8d73';
  ctx.fill();
  ctx.restore();

  // Hero left terracotta-coral collage band
  ctx.save();
  ctx.translate(width * 0.23, height * 0.36);
  ctx.rotate(0.32);
  ctx.shadowColor = 'rgba(18, 18, 16, 0.08)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 8;
  traceDeckledRect(ctx, width * (isNarrow ? 0.62 : 0.42), height * 0.28, 7, 51);
  ctx.fillStyle = '#df8d74';
  ctx.fill();
  ctx.restore();

  // Center celadon sage organic oval behind headline
  drawTornBlob(
    ctx,
    width * 0.58,
    height * 0.38,
    width * (isNarrow ? 0.19 : 0.098),
    height * 0.24,
    '#9fc3ba',
    0.26,
    73,
    6
  );

  // Lower-left celadon corner blob
  drawTornBlob(
    ctx,
    width * 0.14,
    height * 0.68,
    width * (isNarrow ? 0.2 : 0.105),
    height * 0.15,
    '#9fc3ba',
    0.22,
    89,
    7
  );

  // Right periwinkle arched paper sheet
  ctx.save();
  ctx.translate(width * 0.77, height * 0.46);
  ctx.rotate(0.2);
  ctx.shadowColor = 'rgba(18, 18, 16, 0.09)';
  ctx.shadowBlur = 20;
  ctx.shadowOffsetY = 10;
  traceDeckledRect(ctx, width * (isNarrow ? 0.36 : 0.21), height * 0.52, 6, 107, true);
  ctx.fillStyle = '#b7b3d6';
  ctx.fill();
  ctx.restore();

  // 3. Hand-inked marks & playful tactile objects around the frame (clear of headline core)
  drawInkScribble(ctx, width * (isNarrow ? 0.16 : 0.18), height * (isNarrow ? 0.14 : 0.19), Math.max(0.65, unit * 1.1), 0.18, 'loops');
  if (!isNarrow) {
    drawInkScribble(ctx, width * 0.94, height * 0.5, Math.max(0.65, unit * 0.9), -0.1, 'zigzag');
    drawInkScribble(ctx, width * 0.06, height * 0.49, Math.max(0.75, unit * 1.0), 0.2, 'arc');
  } else {
    drawInkScribble(ctx, width * 0.84, height * 0.72, 0.72, -0.12, 'zigzag');
    drawInkScribble(ctx, width * 0.14, height * 0.72, 0.82, 0.2, 'arc');
  }
  drawInkScribble(ctx, width * 0.64, height * 0.12, Math.max(0.68, unit * 1.0), 0.25, 'rays');
  drawInkScribble(ctx, width * 0.46, height * 0.15, Math.max(0.68, unit * 0.92), -0.35, 'scissors');

  // Sculptural pebbles & gear (positioned clear of headline text!)
  drawSculpturalPebble(ctx, width * 0.31, height * 0.12, Math.max(0.48, unit * 0.72), -0.3, '#97bcb4', '#c5ddd7', '#6c9289', 'bean');
  if (!isNarrow) {
    drawSculpturalPebble(ctx, width * 0.11, height * 0.32, Math.max(0.55, unit * 0.82), 0.25, '#e8e5dd', '#f8f7f3', '#bdb8ac', 'blob');
    drawSculpturalPebble(ctx, width * 0.88, height * 0.56, Math.max(0.42, unit * 0.56), -0.5, '#eae7df', '#faf9f5', '#c1bcb1', 'blob');
    drawTactileGear(ctx, width * 0.91, height * 0.24, Math.max(66, unit * 112), 0.18);
  }
  drawSculpturalPebble(ctx, width * 0.74, height * 0.14, Math.max(0.52, unit * 0.85), 0.35, '#da866c', '#f0b19c', '#a95d46', 'bean');
  drawSculpturalPebble(ctx, width * 0.9, height * 0.82, Math.max(0.5, unit * 0.88), -0.95, '#97bdb5', '#c4dfd9', '#678d84', 'bean');

  // 4. Tactile rag-paper grain over collage shapes before printing crisp ink type
  addPaperGrain(ctx, width, height);

  // 5. Bold display typography baked onto the tearable paper itself
  const cx = width * 0.5;
  const maxTextW = width * (isNarrow ? 0.86 : 0.78);
  const line1 = 'TEAR THE PAGE';
  const line2 = 'TO EXPLORE MY';
  const line3 = 'PORTFOLIO';

  let fontSize = isNarrow ? Math.min(48, width * 0.112) : Math.min(92, Math.max(54, width * 0.064));
  ctx.font = `800 ${fontSize}px "Bricolage Grotesque", ui-sans-serif, system-ui, sans-serif`;

  const widest = Math.max(
    ctx.measureText(line1).width,
    ctx.measureText(line2).width,
    ctx.measureText(line3).width
  );
  if (widest > maxTextW) {
    fontSize = Math.floor(fontSize * (maxTextW / widest));
    ctx.font = `800 ${fontSize}px "Bricolage Grotesque", ui-sans-serif, system-ui, sans-serif`;
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const lines = isNarrow ? [line1, line2, line3] : ['TEAR THE PAGE TO', 'EXPLORE MY PORTFOLIO'];

  // Re-measure two-line desktop headline so it fits effortlessly with generous margin
  if (!isNarrow) {
    fontSize = Math.min(94, Math.max(52, width * 0.063));
    ctx.font = `800 ${fontSize}px "Bricolage Grotesque", ui-sans-serif, system-ui, sans-serif`;
    const maxDesktopW = Math.max(ctx.measureText(lines[0]).width, ctx.measureText(lines[1]).width);
    if (maxDesktopW > width * 0.8) {
      fontSize = Math.floor(fontSize * ((width * 0.8) / maxDesktopW));
      ctx.font = `800 ${fontSize}px "Bricolage Grotesque", ui-sans-serif, system-ui, sans-serif`;
    }
  }

  const lh = fontSize * 1.04;
  const startY = height * (isNarrow ? 0.37 : 0.43) - ((lines.length - 1) * lh) * 0.5;

  // Offset tactile sticker-outline treatment echoing pushmatrix/tearable
  lines.forEach((txt, idx) => {
    const ty = startY + idx * lh;

    ctx.save();
    ctx.fillStyle = 'rgba(18, 18, 16, 0.14)';
    ctx.fillText(txt, cx + 4, ty + 6);
    ctx.restore();

    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.lineWidth = Math.max(5, fontSize * 0.11);
    ctx.strokeStyle = '#f5f3ee';
    ctx.strokeText(txt, cx, ty);

    ctx.fillStyle = '#111110';
    ctx.fillText(txt, cx, ty);
  });

  // Subtle instructional subtitle wrapped cleanly within viewport safe margins
  const subSize = isNarrow ? 15 : 20;
  ctx.font = `600 ${subSize}px "DM Sans", ui-sans-serif, system-ui, sans-serif`;
  ctx.fillStyle = '#312f2b';
  const subBaseY = startY + (lines.length - 1) * lh + fontSize * (isNarrow ? 0.98 : 0.92);
  if (isNarrow) {
    ctx.fillText('Grab it. Rip it. Peel it apart', cx, subBaseY);
    ctx.fillText('to reveal what is underneath.', cx, subBaseY + subSize * 1.38);
  } else {
    ctx.fillText('Grab it. Rip it. Peel it apart to reveal what is underneath.', cx, subBaseY);
  }

  return canvas;
}
