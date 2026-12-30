import type { Cloth3D } from '../physics/cloth3d';

const VERTEX_SHADER = `
  precision mediump float;

  attribute vec3 aPos;
  attribute vec2 aUv;
  attribute vec3 aNormal;
  attribute float aTorn;

  uniform vec2 uResolution;
  uniform vec2 uShadowOffset;
  uniform float uShadowPass;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying float vZ;
  varying float vTorn;

  void main() {
    vec2 p = aPos.xy + uShadowOffset * uShadowPass;
    // Gentle perspective lift so radial folds catch dimensional depth without distorting edges
    float persp = 1.0 + (aPos.z / 1380.0) * (1.0 - uShadowPass);
    vec2 center = uResolution * 0.5;
    vec2 screenP = center + (p - center) * persp;

    vec2 clip = (screenP / uResolution) * 2.0 - 1.0;
    float depth = -clamp(aPos.z / 520.0, -0.85, 0.85) + uShadowPass * 0.08;
    gl_Position = vec4(clip.x, -clip.y, depth, 1.0);

    vUv = aUv;
    vNormal = aNormal;
    vZ = aPos.z;
    vTorn = aTorn;
  }
`;

const FRAGMENT_SHADER = `
  precision mediump float;

  uniform sampler2D uTex;
  uniform float uShadowPass;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying float vZ;
  varying float vTorn;

  void main() {
    if (uShadowPass > 0.5) {
      // Soft ambient drop shadow cast by lifted folds and torn draping lips
      float lift = clamp((abs(vZ) + vTorn * 14.0) / 42.0, 0.0, 1.0);
      float alpha = lift * 0.17;
      if (alpha < 0.008) discard;
      gl_FragColor = vec4(0.08, 0.07, 0.06, alpha);
      return;
    }

    vec3 texColor = texture2D(uTex, vUv).rgb;
    vec3 N = normalize(vNormal);

    // Double-sided silky cotton paper underside with gentle translucent ink bleed-through
    if (!gl_FrontFacing) {
      N = -N;
      vec3 paperBack = vec3(0.915, 0.905, 0.885);
      texColor = mix(paperBack, texColor, 0.24);
    }

    // Crisp studio raking light that turns subtle radial creases into luminous sculptural folds
    // while keeping a flat undisturbed cover sheet clean and faithful to its artwork.
    vec3 keyDir = normalize(vec3(-0.48, -0.52, 0.707));
    vec3 fillDir = normalize(vec3(0.58, 0.35, 0.735));
    float diffKey = max(dot(N, keyDir), 0.0);
    float diffFill = max(dot(N, fillDir), 0.0);

    float light = 0.50 + diffKey * 0.52 + diffFill * 0.19;

    // Soft valley AO enhances deep draping folds without darkening the flat cover
    float foldAO = smoothstep(0.05, 0.92, abs(N.z));
    light *= mix(0.70, 1.0, foldAO);

    // Subtle sheen along steeply curved fold ridges
    float rim = pow(1.0 - max(N.z, 0.0), 2.8) * (gl_FrontFacing ? 0.06 : 0.035);
    vec3 col = texColor * light + vec3(rim * 0.98, rim * 0.96, rim * 0.92);

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;

function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Failed to create shader');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`Shader compile error: ${log}`);
  }
  return shader;
}

export class WebGLClothRenderer {
  private gl: WebGLRenderingContext;
  private program: WebGLProgram;
  private posBuf: WebGLBuffer;
  private uvBuf: WebGLBuffer;
  private normBuf: WebGLBuffer;
  private tornBuf: WebGLBuffer;
  private idxBuf: WebGLBuffer;
  private texture: WebGLTexture;

  private locPos: number;
  private locUv: number;
  private locNorm: number;
  private locTorn: number;
  private locRes: WebGLUniformLocation | null;
  private locShadowOffset: WebGLUniformLocation | null;
  private locShadowPass: WebGLUniformLocation | null;
  private locTex: WebGLUniformLocation | null;
  private tornFloatScratch: Float32Array = new Float32Array(0);

  constructor(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: true,
      premultipliedAlpha: false,
      depth: true,
    });
    if (!gl) {
      throw new Error('WebGL not available');
    }
    this.gl = gl;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);

    const program = gl.createProgram();
    if (!program) throw new Error('Failed to create program');
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(`Program link error: ${gl.getProgramInfoLog(program)}`);
    }
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    this.program = program;

    this.locPos = gl.getAttribLocation(program, 'aPos');
    this.locUv = gl.getAttribLocation(program, 'aUv');
    this.locNorm = gl.getAttribLocation(program, 'aNormal');
    this.locTorn = gl.getAttribLocation(program, 'aTorn');

    this.locRes = gl.getUniformLocation(program, 'uResolution');
    this.locShadowOffset = gl.getUniformLocation(program, 'uShadowOffset');
    this.locShadowPass = gl.getUniformLocation(program, 'uShadowPass');
    this.locTex = gl.getUniformLocation(program, 'uTex');

    const mkBuf = () => {
      const b = gl.createBuffer();
      if (!b) throw new Error('Failed to create buffer');
      return b;
    };
    this.posBuf = mkBuf();
    this.uvBuf = mkBuf();
    this.normBuf = mkBuf();
    this.tornBuf = mkBuf();
    this.idxBuf = mkBuf();

    const tex = gl.createTexture();
    if (!tex) throw new Error('Failed to create texture');
    this.texture = tex;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  }

  public setCoverTexture(coverCanvas: HTMLCanvasElement): void {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, coverCanvas);
  }

  public render(sim: Cloth3D): void {
    const gl = this.gl;
    const count = sim.vertCount;
    const idxCount = sim.activeIndexCount;

    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    if (idxCount === 0) return;

    if (this.tornFloatScratch.length < count) {
      this.tornFloatScratch = new Float32Array(count);
    }
    for (let i = 0; i < count; i++) {
      this.tornFloatScratch[i] = sim.torn[i];
    }

    gl.useProgram(this.program);
    gl.uniform2f(this.locRes, sim.width, sim.height);
    gl.uniform2f(this.locShadowOffset, 10, 14);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.uniform1i(this.locTex, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, sim.pos, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(this.locPos);
    gl.vertexAttribPointer(this.locPos, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, sim.uv, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(this.locUv);
    gl.vertexAttribPointer(this.locUv, 2, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.normBuf);
    gl.bufferData(gl.ARRAY_BUFFER, sim.normals, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(this.locNorm);
    gl.vertexAttribPointer(this.locNorm, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.tornBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.tornFloatScratch.subarray(0, count), gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(this.locTorn);
    gl.vertexAttribPointer(this.locTorn, 1, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.idxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, sim.indices.subarray(0, idxCount), gl.DYNAMIC_DRAW);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    if (sim.hasActivity) {
      gl.disable(gl.DEPTH_TEST);
      gl.uniform1f(this.locShadowPass, 1.0);
      gl.drawElements(gl.TRIANGLES, idxCount, gl.UNSIGNED_SHORT, 0);
    }

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.uniform1f(this.locShadowPass, 0.0);
    gl.drawElements(gl.TRIANGLES, idxCount, gl.UNSIGNED_SHORT, 0);
  }

  public dispose(): void {
    const gl = this.gl;
    gl.deleteBuffer(this.posBuf);
    gl.deleteBuffer(this.uvBuf);
    gl.deleteBuffer(this.normBuf);
    gl.deleteBuffer(this.tornBuf);
    gl.deleteBuffer(this.idxBuf);
    gl.deleteTexture(this.texture);
    gl.deleteProgram(this.program);
  }
}
