import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  CONTAINER_DIMS,
  DEPOT_COLORS,
  DEPOT_CONTAINERS,
  SUPPORT_DROPS,
  type DepotContainerDef,
} from './depotData';

export interface CardRect {
  left: number;
  top: number;
  width: number;
  height: number;
  tight: boolean;
}

export interface DepotLayoutInfo {
  k: number;
  n: number;
  tx: number;
  ty: number;
  railScreenY: number;
  railY: number;
  wordFS: number;
  wordX: number;
  wordB: number;
  wordTop: number;
  portrait: boolean;
  cx: number;
  cy: number;
}

export interface DepotCallbacks {
  onLayout?: (layout: DepotLayoutInfo) => void;
  onCardState?: (state: {
    id: DepotContainerDef['id'] | null;
    visible: boolean;
    rect: CardRect | null;
    hidePill: boolean;
  }) => void;
}

interface ContainerRuntime {
  def: DepotContainerDef;
  L: number;
  H: number;
  D: number;
  group: THREE.Group;
  leftDoor: THREE.Group;
  rightDoor: THREE.Group;
  labelMesh: THREE.Mesh;
  labelMat: THREE.MeshBasicMaterial;
  shadowMeshes: THREE.Mesh[];
  homePos: THREE.Vector3;
  homeQuat: THREE.Quaternion;
  homeEuler: THREE.Euler;
  /** Current offset caused by support container lifting */
  supportOffsetY: number;
  supportOffsetRotX: number;
  supportOffsetRotZ: number;
}

const WALL_T = 4;
const FRAME_F = 7;
const REST_CABLE = 118;
const SPREADER_H = 24;
const DEG2RAD = Math.PI / 180;

const _v3 = new THREE.Vector3();
const _v3b = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _identityQuat = new THREE.Quaternion();
const _euler = new THREE.Euler();

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutQuad = (t: number) => 1 - (1 - t) * (1 - t);
const easeInQuad = (t: number) => t * t;
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOutQuad = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

function detectSoftwareGl(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function createCorrugatedNormalCanvas(): HTMLCanvasElement {
  const w = 64;
  const h = 4;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  for (let x = 0; x < w; x++) {
    const u = x / w;
    const nx = Math.cos(Math.PI * 2 * u) * 0.62;
    const ny = 0;
    const nz = Math.sqrt(Math.max(0, 1 - nx * nx));
    const r = Math.round((nx * 0.5 + 0.5) * 255);
    const g = Math.round((ny * 0.5 + 0.5) * 255);
    const b = Math.round((nz * 0.5 + 0.5) * 255);
    for (let y = 0; y < h; y++) {
      const idx = (y * w + x) * 4;
      img.data[idx] = r;
      img.data[idx + 1] = g;
      img.data[idx + 2] = b;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

function createLabelCanvas(text: string, ink: string, L: number, H: number): HTMLCanvasElement {
  const cw = 1024;
  const ch = Math.max(256, Math.round((cw * (H - 2 * FRAME_F)) / (L - 2 * FRAME_F)));
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, cw, ch);

  const lines = text.split('\n');
  let fs = Math.round(ch * (lines.length >= 2 ? 0.27 : 0.3));
  ctx.font = `900 ${fs}px "Archivo X", "Archivo", system-ui, sans-serif`;

  let widest = 0;
  for (const line of lines) {
    widest = Math.max(widest, ctx.measureText(line).width);
  }
  const maxW = cw * 0.82;
  if (widest > maxW && widest > 0) {
    fs = Math.floor(fs * (maxW / widest));
    ctx.font = `900 ${fs}px "Archivo X", "Archivo", system-ui, sans-serif`;
  }

  ctx.fillStyle = ink;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const lh = fs * 0.9;
  const x = cw * 0.075;
  const startY = ch * 0.5 - ((lines.length - 1) * lh) * 0.5;
  lines.forEach((line, i) => {
    ctx.fillText(line, x, startY + i * lh);
  });
  return canvas;
}

function measureWordPlacement(
  vw: number,
  vh: number,
  n: number,
  portrait: boolean
): { wordFS: number; wordX: number; wordB: number; wordTop: number } {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const word = 'PROJECTS';
  const refFS = 200;
  ctx.font = `900 ${refFS}px "Archivo X", "Archivo", system-ui, sans-serif`;
  const mRef = ctx.measureText(word);
  // Match letter-spacing -0.035em approximation
  const trackedRefW = mRef.width - word.length * 0.035 * refFS;
  const targetW = vw * 1.005;
  const wordFS = targetW * (refFS / Math.max(1, trackedRefW));
  const wordX = -vw * 0.004;

  ctx.font = `900 ${wordFS}px "Archivo X", "Archivo", system-ui, sans-serif`;
  const m = ctx.measureText(word);
  const fA = m.fontBoundingBoxAscent ?? wordFS * 0.82;
  const fD = m.fontBoundingBoxDescent ?? wordFS * 0.18;
  const aA = m.actualBoundingBoxAscent ?? wordFS * 0.72;

  const baseGap = portrait ? 34 * n : 35 * (Math.min(vw / 1440, vh / 900));
  const wordB = baseGap - ((wordFS - (fA + fD)) / 2 + fD);
  const wordTop = vh - baseGap - aA;
  return { wordFS, wordX, wordB, wordTop };
}

export class DepotSceneController {
  private mount: HTMLElement;
  private callbacks: DepotCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private keyLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private shadowPlane: THREE.Mesh;

  private normalCanvas: HTMLCanvasElement;
  private matCache = new Map<string, THREE.MeshStandardMaterial>();
  private texToDispose: THREE.Texture[] = [];
  private geoToDispose: THREE.BufferGeometry[] = [];
  private matToDispose: THREE.Material[] = [];

  private containers = new Map<DepotContainerDef['id'], ContainerRuntime>();
  private containerList: ContainerRuntime[] = [];
  private pickableMeshes: THREE.Object3D[] = [];

  // Crane assembly
  private railGroup: THREE.Group;
  private railMesh: THREE.Mesh;
  private boltsMesh: THREE.InstancedMesh;
  private trolleyGroup: THREE.Group;
  private cableMesh: THREE.Mesh;
  private spreaderGroup: THREE.Group;

  private trolleyX = 720;
  private cableLen = REST_CABLE;
  private layout!: DepotLayoutInfo;
  private isSoftwareGl: boolean;
  private reducedMotion = false;

  // Interaction & animation state
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private hoveredId: DepotContainerDef['id'] | null = null;
  private openId: DepotContainerDef['id'] | null = null;
  private busy = false;
  private queuedId: DepotContainerDef['id'] | null = null;
  private activeAnims: Array<{
    t: number;
    dur: number;
    update: (u: number) => void;
    done?: () => void;
  }> = [];
  private activeTimeouts = new Set<number>();

  private frameId = 0;
  private disposed = false;
  private lastTs = 0;
  private renderBusy = false;
  private renderDirty = false;
  private pillEl: HTMLElement | null = null;

  constructor(mount: HTMLElement, callbacks: DepotCallbacks = {}) {
    this.mount = mount;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();
    this.reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.setClearColor(0x000000, 0);

    mount.innerHTML = '';
    mount.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(20, 16 / 9, 100, 15000);

    // Lighting rig matching exact spec values
    const ambient = new THREE.AmbientLight('#ffffff', 2.2);
    this.scene.add(ambient);

    const hemi = new THREE.HemisphereLight('#ffffff', '#d27a5e', 0.22);
    this.scene.add(hemi);

    this.keyLight = new THREE.DirectionalLight('#fffaf4', 0.78);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(this.isSoftwareGl ? 1024 : 2048, this.isSoftwareGl ? 1024 : 2048);
    this.keyLight.shadow.radius = 6;
    this.keyLight.shadow.bias = -0.0006;
    this.keyLight.shadow.normalBias = 0.6;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.fillLight = new THREE.DirectionalLight('#ffe6d8', 0.35);
    this.scene.add(this.fillLight);
    this.scene.add(this.fillLight.target);

    // Shadow catcher floor at world y = -742
    const floorGeo = new THREE.PlaneGeometry(6000, 3000);
    const floorMat = new THREE.ShadowMaterial({ opacity: 0.22 });
    this.geoToDispose.push(floorGeo);
    this.matToDispose.push(floorMat);
    this.shadowPlane = new THREE.Mesh(floorGeo, floorMat);
    this.shadowPlane.rotation.x = -Math.PI / 2;
    this.shadowPlane.position.set(720, -742, 0);
    this.shadowPlane.receiveShadow = true;
    this.scene.add(this.shadowPlane);

    this.normalCanvas = createCorrugatedNormalCanvas();

    // Build overhead steel gantry crane
    const crane = this.buildCrane();
    this.railGroup = crane.railGroup;
    this.railMesh = crane.railMesh;
    this.boltsMesh = crane.boltsMesh;
    this.trolleyGroup = crane.trolleyGroup;
    this.cableMesh = crane.cableMesh;
    this.spreaderGroup = crane.spreaderGroup;

    // Build all 7 corrugated shipping containers
    for (const def of DEPOT_CONTAINERS) {
      const rt = this.buildContainer(def);
      this.containers.set(def.id, rt);
      this.containerList.push(rt);
      this.scene.add(rt.group);
    }

    this.resize();
    this.updateCraneTransforms();
    this.bindEvents();
    this.requestRender();
  }

  public setPillElement(el: HTMLElement | null): void {
    this.pillEl = el;
  }

  private getCorrugatedMat(colorHex: string, length: number, rotated = false): THREE.MeshStandardMaterial {
    const rep = Math.max(1, Math.round(length / 10));
    const key = `${colorHex}|${rep}|${rotated ? 1 : 0}`;
    const existing = this.matCache.get(key);
    if (existing) return existing;

    const tex = new THREE.CanvasTexture(this.normalCanvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    if (rotated) {
      tex.center.set(0.5, 0.5);
      tex.rotation = Math.PI / 2;
      tex.repeat.set(1, rep);
    } else {
      tex.repeat.set(rep, 1);
    }
    this.texToDispose.push(tex);

    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.6,
      metalness: 0,
      normalMap: tex,
      normalScale: new THREE.Vector2(0.55, 0.55),
    });
    this.matCache.set(key, mat);
    this.matToDispose.push(mat);
    return mat;
  }

  private getSolidMat(colorHex: string, roughness = 0.45, metalness = 0): THREE.MeshStandardMaterial {
    const key = `solid|${colorHex}|${roughness}|${metalness}`;
    const existing = this.matCache.get(key);
    if (existing) return existing;
    const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness, metalness });
    this.matCache.set(key, mat);
    this.matToDispose.push(mat);
    return mat;
  }

  private buildContainer(def: DepotContainerDef): ContainerRuntime {
    const { L, H, D } = CONTAINER_DIMS[def.size];
    const T = WALL_T;
    const F = FRAME_F;
    const group = new THREE.Group();
    group.name = `container-${def.id}`;
    group.userData.containerId = def.id;

    const outerLong = this.getCorrugatedMat(def.color, L, false);
    const outerShort = this.getCorrugatedMat(def.color, D, false);
    const outerRoof = this.getCorrugatedMat(def.color, L, true);
    const insideLong = this.getCorrugatedMat(DEPOT_COLORS.inside, L, false);
    const insideShort = this.getCorrugatedMat(DEPOT_COLORS.inside, D, false);
    const insideFlat = this.getCorrugatedMat(DEPOT_COLORS.inside, L, true);

    const frameCol = new THREE.Color(def.color).multiplyScalar(0.9).getStyle();
    const frameMat = this.getSolidMat(frameCol, 0.45, 0);
    const lockMat = this.getSolidMat(DEPOT_COLORS.lockRods, 0.35, 0.18);

    const shadowMeshes: THREE.Mesh[] = [];
    const regMesh = (m: THREE.Mesh, pickable = true) => {
      m.castShadow = true;
      m.receiveShadow = true;
      m.userData.containerId = def.id;
      shadowMeshes.push(m);
      if (pickable) this.pickableMeshes.push(m);
      return m;
    };

    // Back wall (z = -D/2 + T/2): +z points inside
    const backGeo = new THREE.BoxGeometry(L, H, T);
    this.geoToDispose.push(backGeo);
    const backMesh = regMesh(
      new THREE.Mesh(backGeo, [outerLong, outerLong, outerRoof, outerRoof, insideLong, outerLong])
    );
    backMesh.position.set(0, 0, -D / 2 + T / 2);
    group.add(backMesh);

    // Roof (y = +H/2 - T/2): -y points inside
    const roofGeo = new THREE.BoxGeometry(L, T, D);
    this.geoToDispose.push(roofGeo);
    const roofMesh = regMesh(
      new THREE.Mesh(roofGeo, [outerShort, outerShort, outerRoof, insideFlat, outerLong, outerLong])
    );
    roofMesh.position.set(0, H / 2 - T / 2, 0);
    group.add(roofMesh);

    // Floor (y = -H/2 + T/2): +y points inside
    const floorMesh = regMesh(
      new THREE.Mesh(roofGeo, [outerShort, outerShort, insideFlat, outerRoof, outerLong, outerLong])
    );
    floorMesh.position.set(0, -H / 2 + T / 2, 0);
    group.add(floorMesh);

    // Left end wall (x = -L/2 + T/2): +x points inside
    const endGeo = new THREE.BoxGeometry(T, H, D);
    this.geoToDispose.push(endGeo);
    const leftWall = regMesh(
      new THREE.Mesh(endGeo, [insideShort, outerShort, outerRoof, outerRoof, outerShort, outerShort])
    );
    leftWall.position.set(-L / 2 + T / 2, 0, 0);
    group.add(leftWall);

    // Right end wall (x = +L/2 - T/2): -x points inside
    const rightWall = regMesh(
      new THREE.Mesh(endGeo, [outerShort, insideShort, outerRoof, outerRoof, outerShort, outerShort])
    );
    rightWall.position.set(L / 2 - T / 2, 0, 0);
    group.add(rightWall);

    // Outer frame bars (proud by 0.5 px)
    const postGeo = new THREE.BoxGeometry(F, H + 1, F);
    const longRailGeo = new THREE.BoxGeometry(L + 1, F, F);
    const shortRailGeo = new THREE.BoxGeometry(F, F, D + 1);
    this.geoToDispose.push(postGeo, longRailGeo, shortRailGeo);

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = regMesh(new THREE.Mesh(postGeo, frameMat));
        post.position.set(sx * (L / 2 - F / 2 + 0.5), 0, sz * (D / 2 - F / 2 + 0.5));
        group.add(post);
      }
      for (const sy of [-1, 1]) {
        const shortRail = regMesh(new THREE.Mesh(shortRailGeo, frameMat));
        shortRail.position.set(sx * (L / 2 - F / 2 + 0.5), sy * (H / 2 - F / 2 + 0.5), 0);
        group.add(shortRail);
      }
    }
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const longRail = regMesh(new THREE.Mesh(longRailGeo, frameMat));
        longRail.position.set(0, sy * (H / 2 - F / 2 + 0.5), sz * (D / 2 - F / 2 + 0.5));
        group.add(longRail);
      }
    }

    // Dual front doors pivoted at outer corners
    const dW = L / 2 - F;
    const dH = H - 2 * F;
    const doorGeo = new THREE.BoxGeometry(dW, dH, T);
    const lockGeo = new THREE.CylinderGeometry(1.4, 1.4, dH * 0.92, 10);
    this.geoToDispose.push(doorGeo, lockGeo);

    const doorOuter = this.getCorrugatedMat(def.color, dW, false);
    const doorInner = this.getCorrugatedMat(DEPOT_COLORS.inside, dW, false);

    const leftDoor = new THREE.Group();
    leftDoor.position.set(-(L / 2 - F), 0, D / 2 - F / 2);
    const leftPanel = regMesh(
      new THREE.Mesh(doorGeo, [doorOuter, doorOuter, doorOuter, doorOuter, doorOuter, doorInner])
    );
    leftPanel.position.set(dW / 2, 0, 0);
    leftDoor.add(leftPanel);
    for (const frac of [0.32, 0.72]) {
      const rod = regMesh(new THREE.Mesh(lockGeo, lockMat), false);
      rod.position.set(dW * frac, 0, -T / 2 - 1.4);
      leftDoor.add(rod);
    }
    group.add(leftDoor);

    const rightDoor = new THREE.Group();
    rightDoor.position.set(L / 2 - F, 0, D / 2 - F / 2);
    const rightPanel = regMesh(
      new THREE.Mesh(doorGeo, [doorOuter, doorOuter, doorOuter, doorOuter, doorOuter, doorInner])
    );
    rightPanel.position.set(-dW / 2, 0, 0);
    rightDoor.add(rightPanel);
    for (const frac of [0.32, 0.72]) {
      const rod = regMesh(new THREE.Mesh(lockGeo, lockMat), false);
      rod.position.set(-dW * frac, 0, -T / 2 - 1.4);
      rightDoor.add(rod);
    }
    group.add(rightDoor);

    // Front stencil label plane
    const labelCanvas = createLabelCanvas(def.label, def.ink, L, H);
    const labelTex = new THREE.CanvasTexture(labelCanvas);
    labelTex.colorSpace = THREE.SRGBColorSpace;
    labelTex.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    this.texToDispose.push(labelTex);

    const labelGeo = new THREE.PlaneGeometry(L - 2 * F, H - 2 * F);
    const labelMat = new THREE.MeshBasicMaterial({
      map: labelTex,
      transparent: true,
      opacity: 1,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      depthWrite: false,
    });
    this.geoToDispose.push(labelGeo);
    this.matToDispose.push(labelMat);
    const labelMesh = new THREE.Mesh(labelGeo, labelMat);
    labelMesh.position.set(0, 0, D / 2 - F / 2 + T / 2 + 2.2);
    labelMesh.userData.containerId = def.id;
    this.pickableMeshes.push(labelMesh);
    group.add(labelMesh);

    const homePos = new THREE.Vector3(def.pos[0], -def.pos[1], def.pos[2]);
    const homeEuler = new THREE.Euler(def.rot[0], def.rot[1], def.rot[2], 'XYZ');
    const homeQuat = new THREE.Quaternion().setFromEuler(homeEuler);

    group.position.copy(homePos);
    group.quaternion.copy(homeQuat);

    return {
      def,
      L,
      H,
      D,
      group,
      leftDoor,
      rightDoor,
      labelMesh,
      labelMat,
      shadowMeshes,
      homePos,
      homeQuat,
      homeEuler,
      supportOffsetY: 0,
      supportOffsetRotX: 0,
      supportOffsetRotZ: 0,
    };
  }

  private buildCrane() {
    const steelMat = this.getSolidMat(DEPOT_COLORS.steel, 0.38, 0.1);
    const boltMat = this.getSolidMat(DEPOT_COLORS.bolts, 0.5, 0.15);
    const cableMat = this.getSolidMat(DEPOT_COLORS.cable, 0.48, 0.2);

    const railGroup = new THREE.Group();
    const railGeo = new THREE.CylinderGeometry(6.5, 6.5, 9000, 16);
    railGeo.rotateZ(Math.PI / 2);
    this.geoToDispose.push(railGeo);
    const railMesh = new THREE.Mesh(railGeo, steelMat);
    railMesh.position.set(720, 0, -10);
    railGroup.add(railMesh);

    // 140 instanced rail bolts every 72 design px
    const boltGeo = new THREE.SphereGeometry(2.2, 8, 8);
    this.geoToDispose.push(boltGeo);
    const boltCount = 140;
    const boltsMesh = new THREE.InstancedMesh(boltGeo, boltMat, boltCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < boltCount; i++) {
      const bx = 720 + (i - boltCount / 2) * 72;
      dummy.position.set(bx, 0, -3.5);
      dummy.updateMatrix();
      boltsMesh.setMatrixAt(i, dummy.matrix);
    }
    boltsMesh.instanceMatrix.needsUpdate = true;
    boltsMesh.computeBoundingSphere();
    railGroup.add(boltsMesh);
    this.scene.add(railGroup);

    // Trolley assembly
    const trolleyGroup = new THREE.Group();
    const trolleyBodyGeo = new RoundedBoxGeometry(62, 30, 30, 3, 7);
    const wheelGeo = new THREE.CylinderGeometry(6, 6, 36, 16);
    wheelGeo.rotateX(Math.PI / 2);
    const hubGeo = new RoundedBoxGeometry(22, 16, 20, 2, 4);
    this.geoToDispose.push(trolleyBodyGeo, wheelGeo, hubGeo);

    const trolleyBody = new THREE.Mesh(trolleyBodyGeo, steelMat);
    trolleyGroup.add(trolleyBody);

    for (const wx of [-17, 17]) {
      const wheel = new THREE.Mesh(wheelGeo, boltMat);
      wheel.position.set(wx, 4, 0);
      trolleyGroup.add(wheel);
    }
    const hub = new THREE.Mesh(hubGeo, steelMat);
    hub.position.set(0, -22, 0);
    trolleyGroup.add(hub);
    this.scene.add(trolleyGroup);

    // Cable (unit cylinder scaled dynamically)
    const cableGeo = new THREE.CylinderGeometry(2.4, 2.4, 1, 10);
    this.geoToDispose.push(cableGeo);
    const cableMesh = new THREE.Mesh(cableGeo, cableMat);
    this.scene.add(cableMesh);

    // Spreader bar
    const spreaderGroup = new THREE.Group();
    const plateGeo = new RoundedBoxGeometry(58, 22, 30, 2, 5);
    const knobGeo = new THREE.CylinderGeometry(7, 7, 10, 14);
    const barGeo = new THREE.BoxGeometry(90, 6, 10);
    this.geoToDispose.push(plateGeo, knobGeo, barGeo);

    const plate = new THREE.Mesh(plateGeo, steelMat);
    spreaderGroup.add(plate);
    const knob = new THREE.Mesh(knobGeo, steelMat);
    knob.position.set(0, 12, 0);
    spreaderGroup.add(knob);
    const bar = new THREE.Mesh(barGeo, steelMat);
    bar.position.set(0, -10, 0);
    spreaderGroup.add(bar);
    this.scene.add(spreaderGroup);

    return { railGroup, railMesh, boltsMesh, trolleyGroup, cableMesh, spreaderGroup };
  }

  public resize(): void {
    if (this.disposed) return;
    const vw = this.mount.clientWidth || window.innerWidth;
    const vh = this.mount.clientHeight || window.innerHeight;
    const portrait = vw / Math.max(1, vh) < 1.05;

    let k: number;
    let n: number;
    let tx: number;
    let ty: number;

    if (!portrait) {
      k = Math.min(vw / 1440, vh / 900);
      n = Math.max(0.62, k);
      tx = (vw - 1440 * k) / 2;
      ty = vh - 900 * k;
    } else {
      n = Math.min(1, Math.max(0.62, vw / 560));
      k = vw / 1130;
      tx = vw / 2 - 768 * k;
      const wpTmp = measureWordPlacement(vw, vh, n, true);
      ty = wpTmp.wordTop - 716 * k;
    }

    const wp = measureWordPlacement(vw, vh, n, portrait);
    const railScreenY = Math.max(73 * k, 73 * n);
    const railY = -(railScreenY - ty) / k;
    const cx = (vw / 2 - tx) / k;
    const cy = -(vh / 2 - ty) / k;

    this.layout = {
      k,
      n,
      tx,
      ty,
      railScreenY,
      railY,
      wordFS: wp.wordFS,
      wordX: wp.wordX,
      wordB: wp.wordB,
      wordTop: wp.wordTop,
      portrait,
      cx,
      cy,
    };

    const D = vh / k / 2 / Math.tan(10 * DEG2RAD);
    const pitch = 8 * DEG2RAD;
    this.camera.aspect = vw / Math.max(1, vh);
    this.camera.near = D * 0.3;
    this.camera.far = D * 3;
    this.camera.position.set(cx, cy + Math.sin(pitch) * D, Math.cos(pitch) * D);
    this.camera.lookAt(cx, cy, 0);
    this.camera.updateProjectionMatrix();

    // Update shadow rig bounds
    const sBound = (Math.max(vw, vh) / k) * 0.75;
    this.keyLight.position.set(cx - 500, cy + 1500, 1100);
    this.keyLight.target.position.set(cx, cy, 0);
    this.keyLight.shadow.camera.left = -sBound;
    this.keyLight.shadow.camera.right = sBound;
    this.keyLight.shadow.camera.top = sBound;
    this.keyLight.shadow.camera.bottom = -sBound;
    this.keyLight.shadow.camera.near = 200;
    this.keyLight.shadow.camera.far = 4200;
    this.keyLight.shadow.camera.updateProjectionMatrix();

    this.fillLight.position.set(cx + 900, cy + 200, 900);
    this.fillLight.target.position.set(cx, cy, 0);

    this.railGroup.position.y = railY;
    this.renderer.setSize(vw, vh, false);
    this.callbacks.onLayout?.(this.layout);

    // If a container is currently open, re-place it and its projected card cleanly
    if (this.openId && !this.busy) {
      const rt = this.containers.get(this.openId);
      if (rt) {
        const hang = this.computeHangTarget(rt);
        rt.group.position.copy(hang.pos);
        rt.group.quaternion.copy(_identityQuat);
        rt.group.scale.setScalar(hang.scale);
        const angle = (this.layout.portrait ? 98 : 122) * DEG2RAD;
        rt.leftDoor.rotation.y = angle;
        rt.rightDoor.rotation.y = -angle;
        rt.labelMat.opacity = 0;

        this.trolleyX = hang.pos.x;
        this.cableLen = Math.max(12, this.layout.railY - 31 - (hang.pos.y + (rt.H * hang.scale) / 2 + SPREADER_H * 0.5));
        this.updateCraneTransforms();

        const rect = this.projectCardRect(rt, hang.pos, hang.scale);
        const hidePill = this.checkPillOverlap(rt, hang.pos, hang.scale);
        this.callbacks.onCardState?.({ id: this.openId, visible: true, rect, hidePill });
      }
    } else {
      this.updateCraneTransforms();
    }

    this.requestRender();
  }

  private updateCraneTransforms(): void {
    const ry = this.layout.railY;
    this.trolleyGroup.position.set(this.trolleyX, ry - 6, 6);

    const cableTop = ry - 31;
    const len = Math.max(8, this.cableLen);
    this.cableMesh.scale.set(1, len, 1);
    this.cableMesh.position.set(this.trolleyX, cableTop - len / 2, 6);
    this.spreaderGroup.position.set(this.trolleyX, cableTop - len - SPREADER_H * 0.35, 6);
  }

  private computeHangTarget(rt: ContainerRuntime): { pos: THREE.Vector3; scale: number } {
    const vw = this.mount.clientWidth || window.innerWidth;
    const vh = this.mount.clientHeight || window.innerHeight;
    const { k, railY, cx, portrait } = this.layout;

    if (!portrait) {
      const bodyH = Math.max(218 * k, Math.min(170, vh * 0.42)) / k;
      const fitH = bodyH;
      const fitW = 2.5 * bodyH;
      const s = Math.min(fitW / rt.L, fitH / rt.H);
      const actualH = rt.H * s;
      const y = railY - 48 * Math.min(1, bodyH / 218) - actualH / 2;
      return { pos: new THREE.Vector3(cx, y, 70), scale: s };
    } else {
      const pileTopY = -362;
      const gap = Math.max(120, railY - 40 - (pileTopY + 30));
      const y = (railY - 40 + (pileTopY + 30)) / 2 + 10;
      const fitW = (vw * (vw < 360 ? 0.93 : 0.86)) / k;
      const fitH = Math.min(0.62 * fitW, gap * 0.8);
      const s = Math.min(fitW / rt.L, fitH / rt.H);
      return { pos: new THREE.Vector3(cx, y, 70), scale: s };
    }
  }

  private getAttachPointWorld(rt: ContainerRuntime, out: THREE.Vector3): THREE.Vector3 {
    out.set(0, rt.H / 2, 0);
    rt.group.localToWorld(out);
    return out;
  }

  private projectCardRect(rt: ContainerRuntime, hangPos: THREE.Vector3, scale: number): CardRect {
    const vw = this.mount.clientWidth || window.innerWidth;
    const vh = this.mount.clientHeight || window.innerHeight;
    const hw = (rt.L / 2 - FRAME_F) * scale;
    const hh = (rt.H / 2 - FRAME_F) * scale;
    const backZ = (-rt.D / 2 + WALL_T) * scale;
    const frontZ = (rt.D / 2 - FRAME_F) * scale;

    const projectPlaneBounds = (zOff: number) => {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          _v3.set(hangPos.x + sx * hw, hangPos.y + sy * hh, hangPos.z + zOff);
          _v3.project(this.camera);
          const px = (_v3.x * 0.5 + 0.5) * vw;
          const py = (-_v3.y * 0.5 + 0.5) * vh;
          if (px < minX) minX = px;
          if (px > maxX) maxX = px;
          if (py < minY) minY = py;
          if (py > maxY) maxY = py;
        }
      }
      return { minX, maxX, minY, maxY };
    };

    const back = projectPlaneBounds(backZ);
    const front = projectPlaneBounds(frontZ);

    const left = Math.max(back.minX, front.minX);
    const right = Math.min(back.maxX, front.maxX);
    const top = Math.max(back.minY, front.minY);
    const bottom = Math.min(back.maxY, front.maxY);

    const width = Math.max(60, right - left);
    const height = Math.max(40, bottom - top);
    return {
      left,
      top,
      width,
      height,
      tight: height < 145,
    };
  }

  private checkPillOverlap(rt: ContainerRuntime, hangPos: THREE.Vector3, scale: number): boolean {
    if (!this.pillEl) return false;
    const pillRect = this.pillEl.getBoundingClientRect();
    const openHalfW = (rt.L / 2 + (rt.L / 2 - FRAME_F) * 0.85) * scale;
    const hh = (rt.H / 2) * scale;
    const vw = this.mount.clientWidth || window.innerWidth;
    const vh = this.mount.clientHeight || window.innerHeight;

    _v3.set(hangPos.x + openHalfW, hangPos.y + hh, hangPos.z + (rt.D / 2) * scale);
    _v3.project(this.camera);
    const rightX = (_v3.x * 0.5 + 0.5) * vw;
    const topY = (-_v3.y * 0.5 + 0.5) * vh;
    return rightX > pillRect.left - 12 && topY < pillRect.bottom + 12;
  }

  private applySupportHomePose(rt: ContainerRuntime): void {
    rt.group.position.set(rt.homePos.x, rt.homePos.y + rt.supportOffsetY, rt.homePos.z);
    _euler.set(
      rt.homeEuler.x + rt.supportOffsetRotX,
      rt.homeEuler.y,
      rt.homeEuler.z + rt.supportOffsetRotZ,
      'XYZ'
    );
    rt.group.quaternion.setFromEuler(_euler);
  }

  private addAnim(dur: number, update: (u: number) => void, done?: () => void): void {
    if (this.reducedMotion || dur <= 0) {
      update(1);
      done?.();
      return;
    }
    this.activeAnims.push({ t: 0, dur, update, done });
    this.ensureLoop();
  }

  private delay(sec: number, fn: () => void): void {
    if (this.reducedMotion || sec <= 0) {
      fn();
      return;
    }
    const id = window.setTimeout(() => {
      this.activeTimeouts.delete(id);
      if (!this.disposed) fn();
    }, sec * 1000);
    this.activeTimeouts.add(id);
  }

  private setShadows(rt: ContainerRuntime, on: boolean): void {
    for (const m of rt.shadowMeshes) m.castShadow = on;
  }

  public pick(id: DepotContainerDef['id']): void {
    if (this.disposed) return;
    if (this.busy) {
      this.queuedId = id;
      return;
    }
    if (this.openId === id) {
      this.closeOpen();
      return;
    }
    if (this.openId) {
      this.queuedId = id;
      this.closeOpen();
      return;
    }
    this.openContainer(id);
  }

  private openContainer(id: DepotContainerDef['id']): void {
    const rt = this.containers.get(id);
    if (!rt) return;
    this.busy = true;
    this.openId = id;

    const attachStart = this.getAttachPointWorld(rt, _v3);
    const targetX = attachStart.x;
    const dist = Math.abs(targetX - this.trolleyX);
    const startTrolleyX = this.trolleyX;
    const travelDur = 0.22 + dist / 2600;

    // 1. Travel along rail
    this.addAnim(
      travelDur,
      (u) => {
        this.trolleyX = startTrolleyX + (targetX - startTrolleyX) * easeInOutCubic(u);
        this.updateCraneTransforms();
      },
      () => {
        // 2. Lower cable onto container
        const attachNow = this.getAttachPointWorld(rt, _v3b);
        const startCable = this.cableLen;
        const targetCable = Math.max(12, this.layout.railY - 31 - attachNow.y - SPREADER_H * 0.45);
        this.addAnim(
          0.36,
          (u) => {
            this.cableLen = startCable + (targetCable - startCable) * easeOutQuad(u);
            this.updateCraneTransforms();
          },
          () => {
            // 3. Pause 0.08s grab, then hoist
            this.delay(0.08, () => {
              const hang = this.computeHangTarget(rt);
              const fromPos = rt.group.position.clone();
              const fromQuat = rt.group.quaternion.clone();
              const fromScale = rt.group.scale.x;
              this.setShadows(rt, false);

              // Trigger resting containers settling drop 0.12s into hoist
              const drops = SUPPORT_DROPS[id] || [];
              if (drops.length > 0) {
                this.delay(0.12, () => {
                  for (const d of drops) {
                    const dep = this.containers.get(d.id);
                    if (!dep) continue;
                    const sY = dep.supportOffsetY;
                    const sRX = dep.supportOffsetRotX;
                    const sRZ = dep.supportOffsetRotZ;
                    this.addAnim(
                      0.38,
                      (u) => {
                        const e = easeInQuad(u);
                        dep.supportOffsetY = sY + (-d.dy - sY) * e;
                        dep.supportOffsetRotX = sRX + ((d.drotX ?? 0) - sRX) * e;
                        dep.supportOffsetRotZ = sRZ + ((d.drotZ ?? 0) - sRZ) * e;
                        this.applySupportHomePose(dep);
                      },
                      () => {
                        this.addAnim(0.18, (u) => {
                          dep.group.position.y =
                            dep.homePos.y + dep.supportOffsetY + Math.sin(Math.PI * u) * (1 - u) * 4;
                        });
                      }
                    );
                  }
                });
              }

              this.addAnim(
                0.55,
                (u) => {
                  const e = easeOutQuad(u);
                  rt.group.position.lerpVectors(fromPos, hang.pos, e);
                  rt.group.quaternion.slerpQuaternions(fromQuat, _identityQuat, e);
                  const sc = fromScale + (hang.scale - fromScale) * e;
                  rt.group.scale.setScalar(sc);

                  const ap = this.getAttachPointWorld(rt, _v3b);
                  this.trolleyX = ap.x;
                  this.cableLen = Math.max(12, this.layout.railY - 31 - ap.y - SPREADER_H * 0.45);
                  this.updateCraneTransforms();
                },
                () => {
                  // 4. Settling swing over 0.7s
                  this.addAnim(0.7, (u) => {
                    rt.group.rotation.z = 0.03 * Math.sin(3 * Math.PI * u) * (1 - u);
                  });

                  // 5. Card placement & staggered fade in
                  const cardRect = this.projectCardRect(rt, hang.pos, hang.scale);
                  const hidePill = this.checkPillOverlap(rt, hang.pos, hang.scale);
                  this.delay(0.05, () => {
                    this.callbacks.onCardState?.({ id, visible: false, rect: cardRect, hidePill });
                    this.delay(0.15, () => {
                      this.callbacks.onCardState?.({ id, visible: true, rect: cardRect, hidePill });
                    });
                  });

                  // 6. Doors swing open (122° desktop, 98° portrait)
                  const maxAngle = (this.layout.portrait ? 98 : 122) * DEG2RAD;
                  this.addAnim(
                    0.42,
                    (u) => {
                      const a = easeOutCubic(u);
                      rt.leftDoor.rotation.y = maxAngle * a;
                      rt.rightDoor.rotation.y = -maxAngle * a;
                      rt.labelMat.opacity = Math.max(0, 1 - 8 * a);
                    },
                    () => {
                      this.busy = false;
                      if (this.queuedId && this.queuedId !== this.openId) {
                        const next = this.queuedId;
                        this.queuedId = null;
                        this.pick(next);
                      } else {
                        this.queuedId = null;
                      }
                    }
                  );
                }
              );
            });
          }
        );
      }
    );
  }

  public closeOpen(): void {
    if (!this.openId) return;
    const id = this.openId;
    const rt = this.containers.get(id);
    if (!rt) return;

    this.busy = true;
    const startAngleL = rt.leftDoor.rotation.y;
    const startAngleR = rt.rightDoor.rotation.y;
    this.callbacks.onCardState?.({ id, visible: false, rect: null, hidePill: false });

    // 1. Close doors over 0.17s ease-in quad
    this.addAnim(
      0.17,
      (u) => {
        const a = easeInQuad(u);
        rt.leftDoor.rotation.y = startAngleL * (1 - a);
        rt.rightDoor.rotation.y = startAngleR * (1 - a);
        rt.labelMat.opacity = Math.min(1, a * 1.4);
      },
      () => {
        rt.labelMat.opacity = 1;
        // 2. Pause 0.06s, then lower home
        this.delay(0.06, () => {
          const fromPos = rt.group.position.clone();
          const fromQuat = rt.group.quaternion.clone();
          const fromScale = rt.group.scale.x;

          const drops = SUPPORT_DROPS[id] || [];
          if (drops.length > 0) {
            this.delay(0.24, () => {
              for (const d of drops) {
                const dep = this.containers.get(d.id);
                if (!dep) continue;
                const sY = dep.supportOffsetY;
                const sRX = dep.supportOffsetRotX;
                const sRZ = dep.supportOffsetRotZ;
                this.addAnim(0.3, (u) => {
                  const e = easeOutQuad(u);
                  dep.supportOffsetY = sY * (1 - e);
                  dep.supportOffsetRotX = sRX * (1 - e);
                  dep.supportOffsetRotZ = sRZ * (1 - e);
                  this.applySupportHomePose(dep);
                });
              }
            });
          }

          const targetPos = new THREE.Vector3(
            rt.homePos.x,
            rt.homePos.y + rt.supportOffsetY,
            rt.homePos.z
          );
          _euler.set(
            rt.homeEuler.x + rt.supportOffsetRotX,
            rt.homeEuler.y,
            rt.homeEuler.z + rt.supportOffsetRotZ,
            'XYZ'
          );
          _q.setFromEuler(_euler);
          const targetQuat = _q.clone();

          this.addAnim(
            0.42,
            (u) => {
              const e = easeInOutQuad(u);
              rt.group.position.lerpVectors(fromPos, targetPos, e);
              rt.group.quaternion.slerpQuaternions(fromQuat, targetQuat, e);
              const sc = fromScale + (1 - fromScale) * e;
              rt.group.scale.setScalar(sc);

              const ap = this.getAttachPointWorld(rt, _v3b);
              this.trolleyX = ap.x;
              this.cableLen = Math.max(12, this.layout.railY - 31 - ap.y - SPREADER_H * 0.45);
              this.updateCraneTransforms();
            },
            () => {
              // 3. Landing bounce over 0.2s
              this.setShadows(rt, true);
              this.addAnim(0.2, (u) => {
                rt.group.position.y = targetPos.y + Math.sin(Math.PI * u) * (1 - u) * 5;
              });

              // 4. Retract empty cable to rest length 118
              const startC = this.cableLen;
              this.addAnim(
                0.3,
                (u) => {
                  this.cableLen = startC + (REST_CABLE - startC) * easeOutQuad(u);
                  this.updateCraneTransforms();
                },
                () => {
                  this.openId = null;
                  this.busy = false;
                  this.callbacks.onCardState?.({ id: null, visible: false, rect: null, hidePill: false });
                  if (this.queuedId) {
                    const next = this.queuedId;
                    this.queuedId = null;
                    this.openContainer(next);
                  }
                }
              );
            }
          );
        });
      }
    );
  }

  private getHitContainerId(clientX: number, clientY: number): DepotContainerDef['id'] | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.pickableMeshes, false);
    if (hits.length === 0) return null;
    return (hits[0].object.userData.containerId as DepotContainerDef['id']) ?? null;
  }

  private handlePointerMove = (e: PointerEvent) => {
    const id = this.getHitContainerId(e.clientX, e.clientY);
    if (id !== this.hoveredId) {
      this.hoveredId = id;
      this.renderer.domElement.style.cursor = id ? 'pointer' : 'default';
    }
  };

  private handleClick = (e: MouseEvent) => {
    const id = this.getHitContainerId(e.clientX, e.clientY);
    if (id) {
      this.pick(id);
    } else if (this.openId && !this.busy) {
      this.closeOpen();
    }
  };

  private handleResize = () => {
    this.resize();
  };

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('click', this.handleClick);
    window.addEventListener('resize', this.handleResize);
  }

  private ensureLoop(): void {
    if (this.frameId || this.disposed) return;
    this.lastTs = performance.now();
    const tick = (now: number) => {
      if (this.disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
      this.lastTs = now;

      const finished: Array<() => void> = [];
      for (let i = this.activeAnims.length - 1; i >= 0; i--) {
        const a = this.activeAnims[i];
        a.t += dt;
        const u = Math.min(1, a.t / a.dur);
        a.update(u);
        if (u >= 1) {
          this.activeAnims.splice(i, 1);
          if (a.done) finished.push(a.done);
        }
      }
      for (const fn of finished) fn();

      this.renderer.render(this.scene, this.camera);

      if (this.activeAnims.length > 0) {
        if (this.isSoftwareGl) {
          this.afterDraw(() => {
            this.frameId = requestAnimationFrame(tick);
          });
          this.frameId = 0;
        } else {
          this.frameId = requestAnimationFrame(tick);
        }
      } else {
        this.frameId = 0;
      }
    };
    this.frameId = requestAnimationFrame(tick);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const st = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (st === gl.UNSIGNALED) {
          window.setTimeout(poll, 4);
        } else {
          if (sync) gl.deleteSync(sync);
          window.setTimeout(cb, 8);
        }
      };
      window.setTimeout(poll, 4);
    } else {
      window.setTimeout(cb, 8);
    }
  }

  public requestRender(): void {
    if (this.disposed || this.activeAnims.length > 0) return;
    if (this.renderBusy) {
      this.renderDirty = true;
      return;
    }
    this.renderBusy = true;
    requestAnimationFrame(() => {
      this.renderBusy = false;
      this.renderDirty = false;
      if (!this.disposed) {
        this.renderer.render(this.scene, this.camera);
        if (this.renderDirty) this.requestRender();
      }
    });
  }

  public dispose(): void {
    this.disposed = true;
    if (this.frameId) cancelAnimationFrame(this.frameId);
    this.activeTimeouts.forEach((id) => clearTimeout(id));
    this.activeTimeouts.clear();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('click', this.handleClick);
    window.removeEventListener('resize', this.handleResize);

    this.geoToDispose.forEach((g) => g.dispose());
    this.matToDispose.forEach((m) => m.dispose());
    this.texToDispose.forEach((t) => t.dispose());
    this.renderer.dispose();
  }
}
