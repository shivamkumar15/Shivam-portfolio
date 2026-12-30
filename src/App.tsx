import { useRef, useState } from 'react';
import { DepotPortfolio } from './components/DepotPortfolio';
import { PortfolioView } from './components/PortfolioView';
import { TearableOverlay } from './components/TearableOverlay';

export default function App() {
  const [restoreSignal, setRestoreSignal] = useState(0);
  const [revealed, setRevealed] = useState(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  });
  const detailsRef = useRef<HTMLDivElement | null>(null);

  const handleRestore = () => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    setRestoreSignal((prev) => prev + 1);
  };

  const handleScrollToDetails = () => {
    detailsRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="relative min-h-screen bg-[#e27657]">
      <DepotPortfolio
        revealed={revealed}
        onRequestRestore={handleRestore}
        onScrollToDetails={handleScrollToDetails}
      />

      <div ref={detailsRef}>
        <PortfolioView onRequestRestore={handleRestore} />
      </div>

      <TearableOverlay
        restoreSignal={restoreSignal}
        onRevealChange={setRevealed}
      />
    </div>
  );
}
