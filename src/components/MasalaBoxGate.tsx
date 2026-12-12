import { useState } from 'react';
import { motion } from 'motion/react';
import { Sparkles } from 'lucide-react';
import {
  MASALA_BOX_CLOSED_IMAGE_URL,
  MASALA_BOX_IMAGE_URL,
} from '../data/spices';
import { KolamCorner, KolamMedallion } from './KolamOrnament';

interface MasalaBoxGateProps {
  onOpened: () => void;
}

export function MasalaBoxGate({ onOpened }: MasalaBoxGateProps) {
  const [stage, setStage] = useState<'closed' | 'opening'>('closed');

  const handleOpenBox = () => {
    if (stage === 'opening') return;
    setStage('opening');
    window.setTimeout(() => {
      onOpened();
    }, 1150);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.015 }}
      transition={{ duration: 0.48, ease: 'easeOut' }}
      className="min-h-screen kolam-mud-surface text-parchment-light flex flex-col items-center justify-center px-4 sm:px-6 py-8 relative overflow-hidden"
    >
      {/* Perimeter vintage mud-brass & lavender hairline frame */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-3 sm:inset-5 border border-mud-400/25"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-4 sm:inset-6 border border-lavender-300/15"
      />

      {/* Four South Indian Pulli Kolam corners */}
      <KolamCorner className="hidden sm:block w-16 h-16 text-lavender-300/45 absolute top-8 left-8 pointer-events-none" />
      <KolamCorner className="hidden sm:block w-16 h-16 text-lavender-300/45 absolute top-8 right-8 rotate-90 pointer-events-none" />
      <KolamCorner className="hidden sm:block w-16 h-16 text-lavender-300/45 absolute bottom-8 left-8 -rotate-90 pointer-events-none" />
      <KolamCorner className="hidden sm:block w-16 h-16 text-lavender-300/45 absolute bottom-8 right-8 rotate-180 pointer-events-none" />

      <div className="max-w-2xl w-full flex flex-col items-center text-center space-y-6 relative z-10">
        {/* Vintage Wordmark & Kolam Medallion */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
          className="space-y-2.5"
        >
          <div className="inline-flex items-center gap-2.5 text-lavender-200">
            <KolamMedallion className="w-6 h-6 shrink-0 text-lavender-300" />
            <span className="text-[11px] font-mono uppercase tracking-[0.26em]">
              South Indian Anjarai Petti · Indian Spices
            </span>
            <KolamMedallion className="w-6 h-6 shrink-0 text-lavender-300" />
          </div>
          <h1 className="text-5xl sm:text-6xl lg:text-7xl font-semibold text-parchment-light tracking-tight leading-none">
            Dravya AI
          </h1>
          <p className="text-sm sm:text-base italic text-mud-200/95 max-w-md mx-auto leading-relaxed">
            Lift the antique brass lid to open the masala box and enter the spice classifier.
          </p>
        </motion.div>

        {/* Interactive Closed -> Open Brass Masala Box Stage */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.1, ease: 'easeOut' }}
          className="w-full max-w-xl relative"
        >
          {/* Soft antique lavender & warm brass halo behind the box */}
          <div
            aria-hidden="true"
            className="absolute -inset-6 bg-radial from-lavender-400/20 via-mud-600/10 to-transparent blur-2xl pointer-events-none"
          />

          <button
            type="button"
            onClick={handleOpenBox}
            disabled={stage === 'opening'}
            aria-label="Open the South Indian masala box to enter Dravya AI"
            className="group relative w-full p-3 sm:p-3.5 bg-mud-950/85 border border-mud-400/55 hover:border-lavender-300 transition-all duration-300 shadow-[0_24px_60px_-20px_rgba(12,6,3,0.85)] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-lavender-300 disabled:cursor-default"
          >
            {/* Delicate inner hairline mat */}
            <div className="relative overflow-hidden aspect-[4/3] bg-mud-950 border border-mud-600/60">
              {/* Underlying Open Masala Box */}
              <motion.img
                src={MASALA_BOX_IMAGE_URL}
                alt="Opened South Indian brass masala box revealing authentic Indian spices"
                initial={false}
                animate={
                  stage === 'opening'
                    ? { scale: 1.03, opacity: 1 }
                    : { scale: 1, opacity: 1 }
                }
                transition={{ duration: 0.9, ease: 'easeOut' }}
                className="absolute inset-0 w-full h-full object-cover"
              />

              {/* Top Closed Masala Box Lid */}
              <motion.img
                src={MASALA_BOX_CLOSED_IMAGE_URL}
                alt="Closed antique hammered brass South Indian masala box resting on a mud-brown kolam wooden table"
                initial={false}
                animate={
                  stage === 'opening'
                    ? { opacity: 0, y: -16, scale: 1.045 }
                    : { opacity: 1, y: 0, scale: 1 }
                }
                transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
                className="relative z-10 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.018]"
              />

              {/* Subtle warm aroma gleam during opening */}
              <motion.div
                aria-hidden="true"
                initial={false}
                animate={
                  stage === 'opening'
                    ? { opacity: [0, 0.4, 0] }
                    : { opacity: 0 }
                }
                transition={{ duration: 0.95, ease: 'easeInOut' }}
                className="absolute inset-0 z-20 pointer-events-none bg-radial from-lavender-200/45 via-transparent to-transparent"
              />

              {/* Bottom caption ribbon */}
              <div className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-mud-950/90 via-mud-950/45 to-transparent px-4 py-3.5 flex items-center justify-between text-xs font-mono">
                <span className="text-parchment-light/95">
                  {stage === 'opening'
                    ? 'Opening the brass masala box...'
                    : 'Click the brass dabba to lift the lid'}
                </span>
                <span className="text-lavender-200 uppercase tracking-widest">
                  {stage === 'opening' ? 'Opening' : 'Closed'}
                </span>
              </div>
            </div>
          </button>
        </motion.div>

        {/* Primary CTA Button */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.18, ease: 'easeOut' }}
          className="flex flex-col items-center space-y-3 pt-1"
        >
          <button
            type="button"
            onClick={handleOpenBox}
            disabled={stage === 'opening'}
            className="inline-flex items-center gap-2.5 px-8 py-3 bg-lavender-500 hover:bg-lavender-400 disabled:bg-lavender-600 text-parchment-light text-sm font-medium tracking-wide border border-lavender-300/40 shadow-[0_10px_28px_-10px_rgba(157,123,199,0.75)] transition-all cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4" />
            {stage === 'opening' ? 'Opening Masala Box...' : 'Open Masala Box'}
          </button>

          <p className="text-[11px] font-mono uppercase tracking-[0.22em] text-mud-300/90">
            Botanical Vision · Spice Identification · AI Spice Guide
          </p>
        </motion.div>
      </div>
    </motion.div>
  );
}
