import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { RotateCcw, Sparkles } from 'lucide-react';
import { ClassifierStudio } from './components/ClassifierStudio';
import { DravyaAdvisor } from './components/DravyaAdvisor';
import { KolamCorner, KolamDivider, KolamMedallion } from './components/KolamOrnament';
import { MasalaBoxGate } from './components/MasalaBoxGate';
import type { SpiceClassKey } from './data/spices';

export default function App() {
  const [isBoxOpened, setIsBoxOpened] = useState(false);
  const [advisorMode, setAdvisorMode] = useState<'chat' | 'blend'>('chat');
  const [activeSpiceContext, setActiveSpiceContext] = useState<SpiceClassKey | null>(null);
  const [blendSpices, setBlendSpices] = useState<SpiceClassKey[]>([]);
  const [uploadTriggerCount, setUploadTriggerCount] = useState(0);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleConsultAI = (spiceKey: SpiceClassKey) => {
    setActiveSpiceContext(spiceKey);
    setAdvisorMode('chat');
    scrollToSection('apothecary');
  };

  const handleAddToBlend = (spiceKey: SpiceClassKey) => {
    setBlendSpices((prev) => (prev.includes(spiceKey) ? prev : [spiceKey, ...prev]));
    setAdvisorMode('blend');
    scrollToSection('apothecary');
  };

  const handleTopIdentifyClick = () => {
    scrollToSection('classifier');
    setTimeout(() => setUploadTriggerCount((c) => c + 1), 300);
  };

  const handleCloseBox = () => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    setIsBoxOpened(false);
  };

  return (
    <AnimatePresence mode="wait">
      {!isBoxOpened ? (
        <MasalaBoxGate
          key="closed-box-gate"
          onOpened={() => {
            window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
            setIsBoxOpened(true);
          }}
        />
      ) : (
        <motion.div
          key="main-webpage"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
          className="min-h-screen flex flex-col bg-parchment text-mud-ink"
        >
          {/* Crisp 3-Zone Vintage Mud-Brown Top Bar */}
          <header className="sticky top-0 z-30 kolam-mud-surface border-b border-mud-800 text-parchment-light shadow-[0_8px_24px_-16px_rgba(24,12,6,0.75)]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
              {/* Zone 1: Brand with South Indian Kolam emblem */}
              <button
                type="button"
                onClick={handleCloseBox}
                className="flex items-center gap-2.5 text-left shrink-0 cursor-pointer"
                title="Return to closed masala box"
              >
                <KolamMedallion className="w-8 h-8 text-lavender-300 shrink-0" />
                <div>
                  <span className="block font-display text-2xl font-bold leading-none text-parchment-light tracking-tight">
                    Dravya AI
                  </span>
                  <span className="hidden sm:block text-[10px] font-mono uppercase tracking-[0.22em] text-mud-300 mt-0.5">
                    Indian Spice Intelligence
                  </span>
                </div>
              </button>

              {/* Zone 2: Minimal Navigation */}
              <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7">
                <a
                  href="#classifier"
                  className="text-sm text-mud-200 hover:text-lavender-200 transition-colors whitespace-nowrap"
                >
                  Identify Spice
                </a>
                <a
                  href="#apothecary"
                  className="text-sm text-mud-200 hover:text-lavender-200 transition-colors whitespace-nowrap"
                >
                  AI Spice Guide
                </a>
                <button
                  type="button"
                  onClick={handleCloseBox}
                  className="inline-flex items-center gap-1.5 text-xs font-mono text-mud-300 hover:text-lavender-200 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3 h-3" />
                  Close Box
                </button>
              </nav>

              {/* Zone 3: Single Primary CTA */}
              <button
                type="button"
                onClick={handleTopIdentifyClick}
                className="inline-flex items-center gap-2 px-4 py-2 bg-lavender-500 hover:bg-lavender-400 border border-lavender-300/35 text-parchment-light text-xs font-mono uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Identify Spice
              </button>
            </div>
            <div className="kolam-lace-border opacity-85" aria-hidden="true" />
          </header>

          {/* Compact Vintage Editorial Masthead Band */}
          <div className="border-b border-mud-300/80 bg-parchment-light/70 relative overflow-hidden">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <KolamCorner className="hidden xl:block w-10 h-10 text-mud-400/45 absolute top-2.5 left-2 pointer-events-none" />
              <KolamCorner className="hidden xl:block w-10 h-10 text-mud-400/45 absolute top-2.5 right-2 rotate-90 pointer-events-none" />

              <div className="flex items-center gap-3.5">
                <KolamMedallion className="w-10 h-10 text-lavender-600/80 shrink-0" />
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-[0.24em] text-mud-600">
                    Heritage Indian Spice Studio
                  </p>
                  <h1 className="text-2xl sm:text-3xl font-semibold text-mud-ink leading-tight">
                    Indian Spice Recognition &amp; Culinary Lore
                  </h1>
                </div>
              </div>

              <p className="text-sm italic text-mud-700 max-w-sm sm:text-right leading-relaxed">
                “Every aroma carries a harvest, a region, and a kitchen tradition.”
              </p>
            </div>
          </div>

          {/* Main Content: Strictly Identifying & AI Apothecary Only */}
          <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14 space-y-16">
            <ClassifierStudio
              onConsultAI={handleConsultAI}
              onAddToBlend={handleAddToBlend}
              uploadTriggerCount={uploadTriggerCount}
            />

            <KolamDivider />

            <DravyaAdvisor
              initialMode={advisorMode}
              activeSpice={activeSpiceContext}
              preselectedBlendSpices={blendSpices}
              onClearActiveSpice={() => setActiveSpiceContext(null)}
            />
          </main>

          {/* Crisp Vintage Mud-Brown Kolam Footer */}
          <footer className="kolam-mud-surface border-t border-mud-800 text-mud-200 mt-10">
            <div className="kolam-lace-border opacity-85" aria-hidden="true" />
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <KolamMedallion className="w-7 h-7 text-lavender-300 shrink-0" />
                <p className="font-display text-xl text-parchment-light">
                  Dravya AI — Vintage Indian Spice Classifier
                </p>
              </div>
              <p className="font-mono text-[11px] tracking-[0.18em] uppercase text-mud-300 text-center sm:text-right">
                Vintage Indian Spice Identification · AI Spice Guide
              </p>
            </div>
          </footer>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
