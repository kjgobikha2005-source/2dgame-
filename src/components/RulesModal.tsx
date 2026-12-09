import React from 'react';
import { X } from 'lucide-react';
import { LevelConfig } from '../game/types';

interface RulesModalProps {
  level: LevelConfig;
  closeLabel?: string;
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({
  level,
  closeLabel = 'Resume Drafting',
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d0b09]/80 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#d4a34a]/30 bg-[#1b1714] p-7 text-[#f4ede2] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#d4a34a]/15 pb-4">
          <h2 className="font-display text-xl font-bold">
            How to Play · Level {level.id}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#b5a792] hover:text-[#f4ede2] hover:bg-[#26201a] transition-colors cursor-pointer"
            aria-label="Close rules"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-sm text-[#c7baa6] leading-relaxed">
          <div>
            <h3 className="font-semibold text-[#eab85d]">1. Enclose Target Area</h3>
            <p className="mt-1">
              Click or drag between yellow brass scaffold pegs to lay rails, then return to your
              starting peg to close the loop. Area is measured live using the exact polygon
              planimeter formula.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-[#93c5fd]">2. Charged Node Polarity</h3>
            <p className="mt-1">
              Never allow two identically charged nodes (Blue Positive + with +, Red Negative − with
              −, or Amber ⚡ with ⚡) to touch the same straight rail span.
              {level.strictLoopChargeRule && (
                <span className="block mt-1 text-[#fde68a]">
                  Strict Circuit Rule: Two identical charges also cannot appear anywhere on the same
                  continuous territory circuit.
                </span>
              )}
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-[#fca5a5]">3. Plaster Curing &amp; Integrity</h3>
            <p className="mt-1">
              Rails cannot cross existing rails, plaster-mosaic bosses, or the central masonry pier.
              Committing a charge-arc fracture reduces scaffold integrity; running out of time or
              shattering all integrity seals ends the attempt.
            </p>
          </div>

          <div className="pt-3 border-t border-[#d4a34a]/15 text-xs text-[#b5a792]">
            Controls: Click/Drag pegs · Right-click or Z to Undo · C to Clear · WASD/Arrows +
            Space/Enter · P or Esc to Pause · R to Restart
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-[#eab85d] text-[#14110f] text-sm font-semibold hover:bg-[#f1c77a] transition-colors cursor-pointer"
          >
            {closeLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
