import { buildTornFibreTriangles, type RipClothMesh } from '../physics/ripCloth';

const VERTEX_SHADER = `
  attribute vec2 p;
  attribute vec2 uv;
  attribute float s;
  uniform vec2 res;
  uniform vec2 off;
  varying vec2 v;
  varying float k;
  void main() {
    v = uv;
    k = 1.0 - min(s * 0.35, 0.4);
    gl_Position = vec4((p + off) / res * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  precision mediump float;
  uniform sampler2D tx;
  uniform float sh;
  varying vec2 v;
  varying float k;
  void main() {
    vec4 c = texture2D(tx, v);
    gl_FragColor = sh > 1.5
      ? vec4(1.0, 0.97, 0.9, 1.0)
      : sh > 0.0
        ? vec4(0.0, 0.0, 0.0, 0.25 * c.a)
        : vec4(c.rgb * k, c.a);
  }
`;

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Could not create shader');
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`Shader error: ${info}`);
  }
  return shader;
}

/**
 * 3-pass WebGL renderer matching the fracture-splitting Rip Stack example:
 * offset drop shadow, strain-shaded textured paper cloth, and pale fibrous
 * deckle teeth along torn interior edges.
 */
export class RipWebGLRenderer {
  private gl: WebGLRenderingContext;
  private program: WebGLProgram;
  private posBuf: WebGLBuffer;
  private uvBuf: WebGLBuffer;
  private strainBuf: WebGLBuffer;
  private idxBuf: WebGLBuffer;
  private fibreBuf: WebGLBuffer;
  private locPos: number;
  private locUv: number;
  private locStrain: number;
  private locRes: WebGLUniformLocation | null;
  private locOff: WebGLUniformLocation | null;
  private locSh: WebGLUniformLocation | null;
  private locTx: WebGLUniformLocation | null;

  constructor(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
    });
    if (!gl) throw new Error('WebGL unavailable');
    this.gl = gl;

    const program = gl.createProgram();
    if (!program) throw new Error('Could not create WebGL program');
    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(`Program link error: ${gl.getProgramInfoLog(program)}`);
    }
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    gl.useProgram(program);
    this.program = program;

    this.locPos = gl.getAttribLocation(program, 'p');
    this.locUv = gl.getAttribLocation(program, 'uv');
    this.locStrain = gl.getAttribLocation(program, 's');
    this.locRes = gl.getUniformLocation(program, 'res');
    this.locOff = gl.getUniformLocation(program, 'off');
    this.locSh = gl.getUniformLocation(program, 'sh');
    this.locTx = gl.getUniformLocation(program, 'tx');

    const mk = () => {
      const b = gl.createBuffer();
      if (!b) throw new Error('Could not create buffer');
      return b;
    };
    this.posBuf = mk();
    this.uvBuf = mk();
    this.strainBuf = mk();
    this.idxBuf = mk();
    this.fibreBuf = mk();

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  public createTexture(sourceCanvas: HTMLCanvasElement): WebGLTexture {
    const gl = this.gl;
    const tx = gl.createTexture();
    if (!tx) throw new Error('Could not create texture');
    gl.bindTexture(gl.TEXTURE_2D, tx);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return tx;
  }

  public deleteTexture(tex: WebGLTexture | null): void {
    if (tex) this.gl.deleteTexture(tex);
  }

  public beginFrame(width: number, height: number): void {
    const gl = this.gl;
    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.program);
    gl.uniform2f(this.locRes, width, height);
    gl.uniform1i(this.locTx, 0);
  }

  public drawMesh(mesh: RipClothMesh, tex: WebGLTexture): void {
    const gl = this.gl;
    if (mesh.activeIndexCount === 0) return;

    gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.p.subarray(0, mesh.n * 2), gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(this.locPos);
    gl.vertexAttribPointer(this.locPos, 2, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.uv.subarray(0, mesh.n * 2), gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(this.locUv);
    gl.vertexAttribPointer(this.locUv, 2, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.strainBuf);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.s.subarray(0, mesh.n), gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(this.locStrain);
    gl.vertexAttribPointer(this.locStrain, 1, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.idxBuf);
    gl.bufferData(
      gl.ELEMENT_ARRAY_BUFFER,
      mesh.idxScratch.subarray(0, mesh.activeIndexCount),
      gl.DYNAMIC_DRAW
    );

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);

    // 1. Offset drop shadow pass
    gl.uniform1f(this.locSh, 1.0);
    gl.uniform2f(this.locOff, 6, 10);
    gl.drawElements(gl.TRIANGLES, mesh.activeIndexCount, gl.UNSIGNED_SHORT, 0);

    // 2. Strain-shaded textured cloth pass
    gl.uniform1f(this.locSh, 0.0);
    gl.uniform2f(this.locOff, 0, 0);
    gl.drawElements(gl.TRIANGLES, mesh.activeIndexCount, gl.UNSIGNED_SHORT, 0);

    // 3. Pale fibrous paper teeth along exposed torn interior edges
    const fibreVerts = buildTornFibreTriangles(mesh);
    if (fibreVerts > 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.fibreBuf);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        mesh.fibreScratch.subarray(0, fibreVerts * 2),
        gl.DYNAMIC_DRAW
      );
      gl.vertexAttribPointer(this.locPos, 2, gl.FLOAT, false, 0, 0);
      gl.disableVertexAttribArray(this.locUv);
      gl.disableVertexAttribArray(this.locStrain);
      gl.uniform1f(this.locSh, 2.0);
      gl.drawArrays(gl.TRIANGLES, 0, fibreVerts);
    }
  }

  public dispose(): void {
    const gl = this.gl;
    gl.deleteBuffer(this.posBuf);
    gl.deleteBuffer(this.uvBuf);
    gl.deleteBuffer(this.strainBuf);
    gl.deleteBuffer(this.idxBuf);
    gl.deleteBuffer(this.fibreBuf);
    gl.deleteProgram(this.program);
  }
}
