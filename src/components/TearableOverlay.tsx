import { useEffect, useRef, useState } from 'react';
import { RotateCcw, Volume2, VolumeX, Wind } from 'lucide-react';
import {
  createButtonCloth,
  createSheetCloth,
  grabNearestNodes,
  shouldSheetFall,
  stepRipCloth,
  type RipClothMesh,
  type RipGrab,
} from '../physics/ripCloth';
import { buildCoverArtworkCanvas } from '../graphics/coverArtwork';
import { RipWebGLRenderer } from '../graphics/ripWebGLRenderer';
import { paperAudio } from '../utils/paperAudio';

interface TearableOverlayProps {
  /** Incrementing this counter triggers a clean cover restore from outside */
  restoreSignal: number;
  /** Called whenever the sheet transitions between covered and cleared */
  onRevealChange?: (revealed: boolean) => void;
}

const BTN_W = 224;
const BTN_H = 62;
const FIXED_STEP_MS = 16.6;
const FALL_DURATION_TICKS = 110;

function paintClothButtonCanvas(width: number, height: number, dpr: number, label: string): HTMLCanvasElement {
  const safeDpr = Math.min(dpr, 2);
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(width * safeDpr));
  c.height = Math.max(1, Math.round(height * safeDpr));
  const g = c.getContext('2d');
  if (!g) return c;

  g.scale(safeDpr, safeDpr);
  const r = height * 0.5;
  g.fillStyle = '#121210';
  g.beginPath();
  g.moveTo(r, 0);
  g.arc(width - r, r, r, -Math.PI / 2, Math.PI / 2);
  g.arc(r, r, r, Math.PI / 2, Math.PI * 1.5);
  g.closePath();
  g.fill();

  g.fillStyle = '#f6f5f1';
  g.font = `700 18px "Bricolage Grotesque", ui-sans-serif, system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(label, width / 2, height / 2 + 1);
  return c;
}

export function TearableOverlay({ restoreSignal, onRevealChange }: TearableOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<RipWebGLRenderer | null>(null);

  const sheetRef = useRef<RipClothMesh | null>(null);
  const sheetTexRef = useRef<WebGLTexture | null>(null);
  const btnRef = useRef<RipClothMesh | null>(null);
  const btnTexRef = useRef<WebGLTexture | null>(null);

  const grabsRef = useRef<Map<number, RipGrab>>(new Map());
  const sizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
  const dprRef = useRef(1);
  const fallingRef = useRef(0);
  const tickRef = useRef(0);
  const windyRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const lastRestoreSignalRef = useRef(restoreSignal);
  const onRevealChangeRef = useRef(onRevealChange);
  onRevealChangeRef.current = onRevealChange;

  const [windy, setWindy] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [tornRatio, setTornRatio] = useState(0);
  const [looseRatio, setLooseRatio] = useState(0);
  const [isFalling, setIsFalling] = useState(false);
  const [sheetCleared, setSheetCleared] = useState(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  });

  const sheetClearedRef = useRef(sheetCleared);
  sheetClearedRef.current = sheetCleared;

  const rebuildSceneRef = useRef<((w: number, h: number) => void) | null>(null);

  useEffect(() => {
    windyRef.current = windy;
  }, [windy]);

  useEffect(() => {
    paperAudio.enabled = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    const revealed = sheetCleared || looseRatio > 0.25 || isFalling;
    onRevealChangeRef.current?.(revealed);
    document.documentElement.style.overflow = revealed ? '' : 'hidden';
    return () => {
      document.documentElement.style.overflow = '';
    };
  }, [sheetCleared, looseRatio, isFalling]);

  // Handle external restore triggers ("Tear Again" / "Restore cover" in PortfolioView)
  useEffect(() => {
    if (restoreSignal === lastRestoreSignalRef.current) return;
    lastRestoreSignalRef.current = restoreSignal;

    setSheetCleared(false);
    setTornRatio(0);
    setLooseRatio(0);
    setIsFalling(false);
    fallingRef.current = 0;
    grabsRef.current.clear();

    const { w, h } = sizeRef.current;
    if (w > 0 && h > 0) {
      rebuildSceneRef.current?.(w, h);
    }
  }, [restoreSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let renderer: RipWebGLRenderer | null = null;
    try {
      renderer = new RipWebGLRenderer(canvas);
      rendererRef.current = renderer;
    } catch (err) {
      console.error('WebGL unavailable for tearable cover:', err);
      setSheetCleared(true);
      return;
    }

    let cancelled = false;
    let lastTime = performance.now();
    let acc = 0;
    let lastHudSync = 0;

    const releaseTextures = () => {
      renderer?.deleteTexture(sheetTexRef.current);
      renderer?.deleteTexture(btnTexRef.current);
      sheetTexRef.current = null;
      btnTexRef.current = null;
    };

    const rebuildScene = (w: number, h: number) => {
      if (!renderer) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      dprRef.current = dpr;
      sizeRef.current = { w, h };

      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;

      releaseTextures();
      grabsRef.current.clear();
      fallingRef.current = 0;

      const coverCanvas = buildCoverArtworkCanvas(w, h, dpr);
      sheetTexRef.current = renderer.createTexture(coverCanvas);
      sheetRef.current = createSheetCloth(w, h);

      const isNarrow = w < 720;
      const btnY = h * (isNarrow ? 0.65 : 0.67);
      const btnCanvas = paintClothButtonCanvas(BTN_W, BTN_H, dpr, 'Open portfolio');
      btnTexRef.current = renderer.createTexture(btnCanvas);
      btnRef.current = createButtonCloth((w - BTN_W) / 2, btnY, BTN_W, BTN_H);

      setTornRatio(0);
      setLooseRatio(0);
    };
    rebuildSceneRef.current = rebuildScene;

    rebuildScene(window.innerWidth, window.innerHeight);

    // Repaint textures once custom web fonts load so baked display typography is razor sharp
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (cancelled || !renderer) return;
        const { w, h } = sizeRef.current;
        if (w <= 0 || h <= 0) return;
        if (sheetRef.current && sheetRef.current.cuts === 0) {
          renderer.deleteTexture(sheetTexRef.current);
          sheetTexRef.current = renderer.createTexture(buildCoverArtworkCanvas(w, h, dprRef.current));
        }
        if (btnRef.current && btnRef.current.cuts === 0) {
          renderer.deleteTexture(btnTexRef.current);
          btnTexRef.current = renderer.createTexture(
            paintClothButtonCanvas(BTN_W, BTN_H, dprRef.current, 'Open portfolio')
          );
        }
      });
    }

    const handleResize = () => {
      const newW = window.innerWidth;
      const newH = window.innerHeight;
      if (newW !== sizeRef.current.w || Math.abs(newH - sizeRef.current.h) > 120) {
        if (!sheetClearedRef.current) {
          rebuildScene(newW, newH);
        } else {
          sizeRef.current = { w: newW, h: newH };
        }
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (sheetClearedRef.current || fallingRef.current > 0) return;
      const sheet = sheetRef.current;
      const btn = btnRef.current;
      if (!sheet || !btn) return;

      let target: 'sheet' | 'button' = 'button';
      let mesh: RipClothMesh = btn;
      let pts = grabNearestNodes(btn, e.clientX, e.clientY);

      if (pts.length === 0) {
        target = 'sheet';
        mesh = sheet;
        pts = grabNearestNodes(sheet, e.clientX, e.clientY);
      }
      if (pts.length === 0) return;

      e.preventDefault();
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore synthetic pointer capture edge cases
      }

      pts.forEach(([i]) => {
        mesh.held[i] = 1;
      });

      grabsRef.current.set(e.pointerId, {
        target,
        pts,
        x: e.clientX,
        y: e.clientY,
        cx: e.clientX,
        cy: e.clientY,
        sx: e.clientX,
        sy: e.clientY,
        at: e.timeStamp,
      });
    };

    const handlePointerMove = (e: PointerEvent) => {
      const g = grabsRef.current.get(e.pointerId);
      if (!g) return;
      g.x = e.clientX;
      g.y = e.clientY;
    };

    const handlePointerUpOrCancel = (e: PointerEvent) => {
      const g = grabsRef.current.get(e.pointerId);
      if (!g) return;
      grabsRef.current.delete(e.pointerId);

      const mesh = g.target === 'button' ? btnRef.current : sheetRef.current;
      if (!mesh) return;
      g.pts.forEach(([i]) => {
        mesh.held[i] = 0;
      });

      // Quick tap: clicking intact cloth button opens/drops the portfolio;
      // tapping the sheet gives it a playful tactile bounce impulse.
      const quickTap = e.type === 'pointerup' && e.timeStamp - g.at < 300;
      const smallMove = Math.hypot(g.x - g.sx, g.y - g.sy) < 8;
      if (quickTap && smallMove) {
        if (g.target === 'button' && mesh.loose < 0.3) {
          triggerDropCascade();
        } else {
          for (let j = 0; j < g.pts.length; j++) {
            mesh.q[g.pts[j][0] * 2 + 1] -= 7;
          }
        }
      }
    };

    const triggerDropCascade = () => {
      const sheet = sheetRef.current;
      const btn = btnRef.current;
      if (!sheet || fallingRef.current > 0) return;

      fallingRef.current = 1;
      setIsFalling(true);
      sheet.free.fill(1);
      sheet.held.fill(0);
      if (btn) {
        btn.free.fill(1);
        btn.held.fill(0);
      }
      grabsRef.current.clear();
      paperAudio.playBurst();
    };

    canvas.addEventListener('pointerdown', handlePointerDown);
    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('pointerup', handlePointerUpOrCancel);
    canvas.addEventListener('pointercancel', handlePointerUpOrCancel);
    window.addEventListener('resize', handleResize);

    const frame = (now: number) => {
      if (cancelled) return;
      acc += Math.min(now - lastTime, 50);
      lastTime = now;

      const sheet = sheetRef.current;
      const btn = btnRef.current;

      if (!sheetClearedRef.current && sheet && btn && renderer) {
        let brokenThisFrame = 0;

        while (acc >= FIXED_STEP_MS) {
          acc -= FIXED_STEP_MS;
          tickRef.current++;

          if (fallingRef.current === 0 && shouldSheetFall(sheet, sizeRef.current.w, sizeRef.current.h)) {
            triggerDropCascade();
          }

          const isFallingNow = fallingRef.current > 0;
          let hasSheetGrab = false;
          let hasBtnGrab = false;
          for (const g of grabsRef.current.values()) {
            if (g.target === 'sheet') hasSheetGrab = true;
            else hasBtnGrab = true;
          }

          brokenThisFrame += stepRipCloth(sheet, grabsRef.current.values(), 'sheet', {
            falling: isFallingNow,
            windy: windyRef.current,
            tick: tickRef.current,
            hasActiveGrab: hasSheetGrab,
          });
          brokenThisFrame += stepRipCloth(btn, grabsRef.current.values(), 'button', {
            falling: isFallingNow,
            windy: windyRef.current,
            tick: tickRef.current,
            hasActiveGrab: hasBtnGrab,
          });

          if (fallingRef.current > 0) {
            fallingRef.current++;
            if (fallingRef.current > FALL_DURATION_TICKS) {
              fallingRef.current = 0;
              grabsRef.current.clear();
              setIsFalling(false);
              setSheetCleared(true);
              setLooseRatio(1);
              break;
            }
          }
        }

        if (brokenThisFrame > 0) {
          paperAudio.playTear(Math.min(2, 0.5 + brokenThisFrame * 0.14));
        }

        renderer.beginFrame(sizeRef.current.w, sizeRef.current.h);
        if (sheetTexRef.current) renderer.drawMesh(sheet, sheetTexRef.current);
        if (btnTexRef.current) renderer.drawMesh(btn, btnTexRef.current);

        if (now - lastHudSync > 120) {
          lastHudSync = now;
          const cutTarget = Math.max(1, (1.6 * (sizeRef.current.w + sizeRef.current.h)) / sheet.cell);
          setTornRatio(Math.min(1, sheet.cuts / cutTarget));
          setLooseRatio(sheet.loose);
        }
      }

      rafRef.current = requestAnimationFrame(frame);
    };

    rafRef.current = requestAnimationFrame(frame);

    return () => {
      cancelled = true;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      canvas.removeEventListener('pointerdown', handlePointerDown);
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerup', handlePointerUpOrCancel);
      canvas.removeEventListener('pointercancel', handlePointerUpOrCancel);
      window.removeEventListener('resize', handleResize);
      releaseTextures();
      renderer?.dispose();
      rendererRef.current = null;
    };
  }, []);

  const handleMend = () => {
    setSheetCleared(false);
    setTornRatio(0);
    setLooseRatio(0);
    setIsFalling(false);
    fallingRef.current = 0;
    grabsRef.current.clear();
    const { w, h } = sizeRef.current;
    if (w > 0 && h > 0) {
      rebuildSceneRef.current?.(w, h);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 pointer-events-none select-none"
      data-cover-state={sheetCleared ? 'cleared' : tornRatio > 0 ? 'tearing' : 'intact'}
      data-torn-ratio={tornRatio.toFixed(3)}
      data-revealed-ratio={looseRatio.toFixed(3)}
    >
      {!sheetCleared && <h1 className="sr-only">Tear the page to explore my portfolio</h1>}

      <canvas
        ref={canvasRef}
        data-testid="tearable-canvas"
        onContextMenu={(e) => e.preventDefault()}
        className={`fixed inset-0 w-full h-full touch-none transition-opacity duration-300 ${
          sheetCleared
            ? 'opacity-0 pointer-events-none'
            : isFalling
              ? 'opacity-100 pointer-events-none'
              : 'opacity-100 pointer-events-auto cursor-grab active:cursor-grabbing'
        }`}
        aria-label="Tearable cover sheet. Grab anywhere and drag hard to rip the page open, or tap Open portfolio."
      />

      {!sheetCleared && (
        <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={() => setWindy((prev) => !prev)}
            aria-pressed={windy}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full border shadow-sm text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#121210] ${
              windy
                ? 'bg-[#121210] text-[#f6f5f1] border-[#121210]'
                : 'bg-[#f6f5f1]/94 text-[#121210] border-[#d6d3ca] hover:bg-[#eae8e1]'
            }`}
          >
            <Wind className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{windy ? 'Calm' : 'Wind'}</span>
          </button>

          {tornRatio > 0 && (
            <button
              type="button"
              onClick={handleMend}
              className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#121210] text-[#f6f5f1] text-xs font-semibold shadow-sm hover:bg-[#cf442a] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#121210]"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Mend it</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setSoundEnabled((prev) => !prev)}
            aria-label={soundEnabled ? 'Mute tearing sound' : 'Enable tearing sound'}
            aria-pressed={soundEnabled}
            className="flex items-center justify-center w-9 h-9 rounded-full bg-[#f6f5f1]/94 backdrop-blur-sm border border-[#d6d3ca] shadow-sm text-[#121210] hover:bg-[#eae8e1] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#121210] shrink-0"
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4" aria-hidden="true" />
            ) : (
              <VolumeX className="w-4 h-4 text-[#6d6a62]" aria-hidden="true" />
            )}
          </button>
        </div>
      )}
    </div>
  );
}
