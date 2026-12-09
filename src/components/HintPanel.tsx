import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ChevronLeft, ChevronRight, Lightbulb, X } from 'lucide-react';
import { ContextualHintPayload } from '../game/hints';

interface HintPanelProps {
  open: boolean;
  levelId: number;
  levelTitle: string;
  hintPayload: ContextualHintPayload;
  hintIndex: number;
  onPrevHint: () => void;
  onNextHint: () => void;
  onClose: () => void;
}

export const HintPanel: React.FC<HintPanelProps> = ({
  open,
  levelId,
  levelTitle,
  hintPayload,
  hintIndex,
  onPrevHint,
  onNextHint,
  onClose,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const totalHints = hintPayload.hints.length;
  const safeIndex = Math.max(0, Math.min(totalHints - 1, hintIndex));
  const currentHint = hintPayload.hints[safeIndex];

  return (
    <AnimatePresence>
      {open && currentHint && (
        <motion.aside
          key="puzzle-hint-panel"
          role="region"
          aria-label="Puzzle Hint Panel"
          initial={
            shouldReduceMotion
              ? { opacity: 0 }
              : { opacity: 0, y: 14, scale: 0.98 }
          }
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={
            shouldReduceMotion
              ? { opacity: 0 }
              : { opacity: 0, y: 10, scale: 0.98 }
          }
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="fixed bottom-4 left-3 right-3 sm:left-auto sm:right-5 sm:bottom-5 sm:w-[400px] z-30 rounded-2xl border border-[#eab85d]/40 bg-gradient-to-b from-[#241d17]/98 to-[#171310]/98 backdrop-blur-md p-4 sm:p-5 text-[#f4ede2] shadow-[0_18px_50px_rgba(0,0,0,0.72)]"
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#d4a34a]/15">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg border border-[#eab85d]/35 bg-[#2d231a] flex items-center justify-center text-[#eab85d] shrink-0">
                <Lightbulb className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-[#b5a792] truncate">
                  Level {levelId} · {levelTitle}
                </p>
                <h3 className="font-display text-sm sm:text-base font-bold text-[#f4ede2] truncate">
                  Architect&apos;s Hint · {hintPayload.zoneLabel}
                </h3>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#b5a792] hover:text-[#f4ede2] hover:bg-[#2c241d] transition-colors shrink-0 cursor-pointer"
              aria-label="Close hint"
              title="Dismiss hint (H)"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Live State Observation (when player has an open draft or mismatched closed bay) */}
          {hintPayload.liveObservation && (
            <p className="mt-3 text-xs text-[#5eead4] leading-relaxed">
              {hintPayload.liveObservation}
            </p>
          )}

          {/* Progressive Hint Content */}
          <div className="mt-3">
            <div className="flex items-center justify-between gap-2 text-[11px] text-[#eab85d]">
              <span className="font-semibold">{currentHint.title}</span>
              <span className="font-mono text-[#9e907c] tabular-nums">
                Hint {safeIndex + 1} of {totalHints}
              </span>
            </div>
            <p className="mt-1.5 text-xs sm:text-sm text-[#e5d9c6] leading-relaxed">
              {currentHint.body}
            </p>
          </div>

          {/* Navigation & Dismiss Footer */}
          <div className="mt-4 pt-3 border-t border-[#d4a34a]/15 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onPrevHint}
                disabled={safeIndex <= 0}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#d4a34a]/25 text-xs font-medium text-[#e5d9c6] hover:bg-[#2c241d] disabled:opacity-35 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                onClick={onNextHint}
                disabled={safeIndex >= totalHints - 1}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#d4a34a]/35 bg-[#2a221b] text-xs font-medium text-[#eab85d] hover:bg-[#342a21] disabled:opacity-35 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Next Hint</span>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-[#b5a792] hover:text-[#f4ede2] hover:bg-[#2c241d] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Close
            </button>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
};
