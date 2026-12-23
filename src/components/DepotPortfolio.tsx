import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DEPOT_CONTAINERS,
  type DepotContainerDef,
} from '../depot/depotData';
import {
  DepotSceneController,
  type CardRect,
  type DepotLayoutInfo,
} from '../depot/depotScene';

interface DepotPortfolioProps {
  /** Whether the tearable cover sheet has been opened/revealed */
  revealed: boolean;
  /** Re-displays the interactive tearable paper cover */
  onRequestRestore: () => void;
  /** Smoothly scrolls down to the detailed editorial portfolio below */
  onScrollToDetails: () => void;
}

export function DepotPortfolio({
  revealed,
  onRequestRestore,
  onScrollToDetails,
}: DepotPortfolioProps) {
  const stageRef = useRef<HTMLElement | null>(null);
  const glMountRef = useRef<HTMLDivElement | null>(null);
  const pillRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<DepotSceneController | null>(null);
  const enteredRef = useRef(false);

  const [cardState, setCardState] = useState<{
    id: DepotContainerDef['id'] | null;
    visible: boolean;
    rect: CardRect | null;
    hidePill: boolean;
  }>({ id: null, visible: false, rect: null, hidePill: false });

  const activeDef = useMemo(
    () => (cardState.id ? DEPOT_CONTAINERS.find((c) => c.id === cardState.id) ?? null : null),
    [cardState.id]
  );

  // Initialize Three.js scene once fonts load so canvas stencil labels use Archivo X
  useEffect(() => {
    const mount = glMountRef.current;
    const stage = stageRef.current;
    if (!mount || !stage) return;

    let cancelled = false;
    let ctrl: DepotSceneController | null = null;

    const applyLayoutVars = (layout: DepotLayoutInfo) => {
      const root = document.documentElement;
      root.style.setProperty('--k', String(layout.k));
      root.style.setProperty('--n', String(layout.n));
      root.style.setProperty('--rail', `${layout.railScreenY}px`);
      root.style.setProperty('--wordFS', `${layout.wordFS}px`);
      root.style.setProperty('--wordX', `${layout.wordX}px`);
      root.style.setProperty('--wordB', `${layout.wordB}px`);
    };

    const loadFonts = async () => {
      if (!document.fonts?.load) return;
      await Promise.race([
        Promise.allSettled([
          document.fonts.load('900 40px "Archivo X"'),
          document.fonts.load('800 30px "Manrope"'),
          document.fonts.load('italic 400 30px "Instrument Serif"'),
        ]),
        new Promise((r) => setTimeout(r, 1800)),
      ]);
    };

    loadFonts().then(() => {
      if (cancelled || !glMountRef.current) return;
      ctrl = new DepotSceneController(glMountRef.current, {
        onLayout: applyLayoutVars,
        onCardState: (state) => {
          setCardState(state);
        },
      });
      ctrl.setPillElement(pillRef.current);
      controllerRef.current = ctrl;
    });

    return () => {
      cancelled = true;
      ctrl?.dispose();
      controllerRef.current = null;
    };
  }, []);

  // Run the subtle one-shot entrance stagger once the cover reveals the depot
  useEffect(() => {
    if (!revealed || enteredRef.current) return;
    const stage = stageRef.current;
    if (!stage) return;
    enteredRef.current = true;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const items = Array.from(stage.querySelectorAll<HTMLElement>('.rv'));
    items.forEach((el, i) => {
      const isWord = el.dataset.rv === 'word';
      el.animate?.(
        [
          { opacity: 0, transform: isWord ? 'translateY(18%)' : 'translateY(12px)' },
          { opacity: 1, transform: 'translateY(0)' },
        ],
        {
          duration: isWord ? 1100 : 850,
          delay: 120 + i * 70,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'backwards',
        }
      );
    });
  }, [revealed]);

  const handlePick = (id: DepotContainerDef['id']) => {
    controllerRef.current?.pick(id);
  };

  const handleLogoClick = () => {
    controllerRef.current?.closeOpen();
  };

  const cardStyle = cardState.rect
    ? ({
        left: `${cardState.rect.left}px`,
        top: `${cardState.rect.top}px`,
        width: `${cardState.rect.width}px`,
        height: `${cardState.rect.height}px`,
        '--c': `${Math.min(cardState.rect.height / 200, cardState.rect.width / 480)}px`,
      } as React.CSSProperties)
    : undefined;

  return (
    <section
      ref={stageRef}
      id="depot"
      className="depot-stage"
      aria-label="Shivam Kumar interactive 3D shipping container portfolio depot"
    >
      {/* Layer 1: Giant cream word PROJECTS */}
      <div className="depot-word rv" data-rv="word" aria-hidden="true">
        <span id="word">PROJECTS</span>
      </div>

      {/* Layer 2: Transparent Three.js WebGL stage */}
      <div ref={glMountRef} className="depot-gl" data-testid="depot-canvas-mount" />

      {/* Layer 3: Card projected onto the hanging container's back wall */}
      <div
        className={`depot-card ${cardState.visible ? 'is-visible' : ''} ${
          cardState.rect?.tight ? 'tight' : ''
        }`}
        style={cardStyle}
        role="region"
        aria-live="polite"
        aria-label={activeDef ? activeDef.eyebrow : undefined}
      >
        {activeDef && (
          <>
            <div className="depot-card-item eb">{activeDef.eyebrow}</div>
            <h2 className="depot-card-item">
              {activeDef.titlePrefix}
              <em>{activeDef.titleAccent}</em>
              {activeDef.titleSuffix ?? ''}
            </h2>
            {activeDef.body && <p className="depot-card-item">{activeDef.body}</p>}
            {activeDef.chips && activeDef.chips.length > 0 && (
              <div className="depot-card-item chips">
                {activeDef.chips.map((chip) =>
                  chip.href ? (
                    <a
                      key={chip.label}
                      href={chip.href}
                      target="_blank"
                      rel="noreferrer"
                      className="chip"
                    >
                      {chip.label}
                    </a>
                  ) : (
                    <span key={chip.label} className="chip">
                      {chip.label}
                    </span>
                  )
                )}
              </div>
            )}
            {(activeDef.emailCta || activeDef.secondaryLink) && (
              <div className="depot-card-item mail-row">
                {activeDef.emailCta && (
                  <a href={activeDef.emailCta.href} className="mail">
                    {activeDef.emailCta.label}
                  </a>
                )}
                {activeDef.secondaryLink && (
                  <a
                    href={activeDef.secondaryLink.href}
                    target="_blank"
                    rel="noreferrer"
                    className="chip"
                  >
                    {activeDef.secondaryLink.label}
                  </a>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Layer 4: Minimal Depot Navigation */}
      <header className="depot-nav">
        <button type="button" onClick={handleLogoClick} className="depot-logo rv">
          shivam
        </button>

        <nav className="depot-links" aria-label="Depot container navigation">
          <button type="button" onClick={() => handlePick('work')} className="depot-link rv">
            work
          </button>
          <button type="button" onClick={() => handlePick('about')} className="depot-link rv">
            about
          </button>
          <button type="button" onClick={() => handlePick('process')} className="depot-link rv">
            process
          </button>
          <button type="button" onClick={() => handlePick('hello')} className="depot-link rv">
            contact
          </button>
        </nav>

        <button type="button" onClick={() => handlePick('hello')} className="depot-talk rv">
          Let’s Talk ↗
        </button>
      </header>

      {/* Non-clickable top-right pill cue */}
      <div
        ref={pillRef}
        className={`depot-pill rv ${cardState.hidePill ? 'is-hidden' : ''}`}
        aria-hidden="true"
      >
        PICK A CONTAINER ↓
      </div>

      {/* Bottom-left eyebrow */}
      <div className="depot-eyebrow rv">
        <span className="hidden sm:inline">SHIVAM’S DEPOT · 7 CONTAINERS · 2026</span>
        <span className="sm:hidden">SHIVAM · 2026</span>
      </div>

      {/* Subtle bottom-right links matching eyebrow scale to access full details or re-tear */}
      <div className="depot-corner-actions rv">
        <button type="button" onClick={onScrollToDetails} className="depot-corner-btn">
          <span className="hidden sm:inline">Full portfolio ↓</span>
          <span className="sm:hidden">Full view ↓</span>
        </button>
        <button type="button" onClick={onRequestRestore} className="depot-corner-btn">
          Tear again
        </button>
      </div>

      {/* Visually hidden keyboard/screen-reader menu matching the 7 containers */}
      <div id="menu" className="sr-only">
        {DEPOT_CONTAINERS.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => handlePick(c.id)}
          >
            Open {c.label.replace('\n', ' ').toLowerCase()}
          </button>
        ))}
      </div>
    </section>
  );
}
