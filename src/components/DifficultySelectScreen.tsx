import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Compass,
  Flame,
  Layers,
  Music,
  Shield,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  DIFFICULTY_ORDER,
  DIFFICULTY_PROFILES,
  getLevelsForDifficulty,
} from '../game/levels';
import { getCampaignStats, getGlobalCampaignTotals } from '../game/progression';
import { DifficultyMode, MultiDifficultyProgressState } from '../game/types';

interface DifficultySelectScreenProps {
  allProgress: MultiDifficultyProgressState;
  muted: boolean;
  musicEnabled: boolean;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onSelectDifficulty: (difficulty: DifficultyMode) => void;
  onBackToMainMenu: () => void;
}

const MODE_THEMES: Record<
  DifficultyMode,
  {
    borderClass: string;
    activeBorderClass: string;
    accentText: string;
    barActive: string;
    buttonClass: string;
    iconBg: string;
    tierCount: number;
  }
> = {
  easy: {
    borderClass: 'border-[#2fa37c]/30 hover:border-[#5eead4]/70',
    activeBorderClass: 'border-[#5eead4]/80 ring-1 ring-[#2fa37c]/40',
    accentText: 'text-[#5eead4]',
    barActive: 'bg-[#2fa37c]',
    buttonClass:
      'bg-gradient-to-b from-[#3cc093] to-[#248665] text-[#081913] hover:brightness-105',
    iconBg: 'border-[#2fa37c]/40 bg-[#14241e] text-[#5eead4]',
    tierCount: 1,
  },
  medium: {
    borderClass: 'border-[#d4a34a]/35 hover:border-[#eab85d]/80',
    activeBorderClass: 'border-[#eab85d]/85 ring-1 ring-[#eab85d]/35',
    accentText: 'text-[#eab85d]',
    barActive: 'bg-[#eab85d]',
    buttonClass:
      'bg-gradient-to-b from-[#f1c77a] via-[#eab85d] to-[#c79133] text-[#14110f] hover:brightness-105',
    iconBg: 'border-[#d4a34a]/45 bg-[#251d15] text-[#eab85d]',
    tierCount: 2,
  },
  hard: {
    borderClass: 'border-[#e05a47]/35 hover:border-[#fca5a5]/75',
    activeBorderClass: 'border-[#e05a47]/85 ring-1 ring-[#e05a47]/35',
    accentText: 'text-[#fca5a5]',
    barActive: 'bg-[#e05a47]',
    buttonClass:
      'bg-gradient-to-b from-[#eb6b59] to-[#c9412f] text-white hover:brightness-105',
    iconBg: 'border-[#e05a47]/45 bg-[#291715] text-[#fca5a5]',
    tierCount: 3,
  },
};

export const DifficultySelectScreen: React.FC<DifficultySelectScreenProps> = ({
  allProgress,
  muted,
  musicEnabled,
  onToggleMute,
  onToggleMusic,
  onSelectDifficulty,
  onBackToMainMenu,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const globalTotals = getGlobalCampaignTotals(allProgress);
  const currentProfile = DIFFICULTY_PROFILES[allProgress.selectedDifficulty];

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#120f0d] text-[#f4ede2] flex flex-col justify-between">
      {/* Renaissance Dome Backdrop */}
      <div className="pointer-events-none absolute inset-0">
        <img
          src="/src/assets/images/renaissance_dome_fresco_1796314745554.jpg"
          alt=""
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover opacity-20"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#120f0d]/90 via-[#120f0d]/85 to-[#120f0d]" />
      </div>

      {/* Top Navigation Bar */}
      <header className="relative z-10 w-full max-w-6xl mx-auto px-5 sm:px-8 py-4 border-b border-[#d4a34a]/20 flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBackToMainMenu}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#d4a34a]/30 bg-[#1b1714]/90 text-xs sm:text-sm font-medium text-[#e5d9c6] hover:border-[#eab85d] hover:text-[#eab85d] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Main Menu</span>
        </button>

        <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-[#c7baa6] tabular-nums">
          <span>
            Active Mode:{' '}
            <strong className="font-semibold text-[#eab85d]">
              {currentProfile.title}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Completed:{' '}
            <strong className="font-mono text-[#f4ede2]">
              {globalTotals.totalCompleted} / {globalTotals.totalPossible}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Total Stars:{' '}
            <strong className="font-mono text-[#eab85d]">
              {globalTotals.totalStars} / {globalTotals.maxStars}
            </strong>
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleMusic}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#d4a34a]/25 bg-[#1b1714]/90 text-xs font-medium text-[#e5d9c6] hover:border-[#eab85d]/60 hover:text-[#eab85d] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            aria-label={musicEnabled ? 'Turn music off' : 'Turn music on'}
          >
            <Music
              className={`w-3.5 h-3.5 ${
                musicEnabled && !muted ? 'text-[#eab85d]' : 'text-[#9e907c]'
              }`}
              aria-hidden="true"
            />
            <span>{musicEnabled ? 'Music: On' : 'Music: Off'}</span>
          </button>

          <button
            type="button"
            data-mute-toggle="true"
            onClick={onToggleMute}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#d4a34a]/25 bg-[#1b1714]/90 text-xs font-medium text-[#e5d9c6] hover:border-[#eab85d]/60 hover:text-[#eab85d] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
          >
            {muted ? (
              <VolumeX className="w-3.5 h-3.5 text-[#f87171]" aria-hidden="true" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-[#eab85d]" aria-hidden="true" />
            )}
            <span>{muted ? 'Muted' : 'Sound: On'}</span>
          </button>
        </div>
      </header>

      {/* Difficulty Cards Grid */}
      <main className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 py-8 sm:py-10 flex flex-col justify-center">
        <div className="text-center max-w-2xl mx-auto mb-8">
          <p className="text-xs font-medium tracking-wider text-[#eab85d]">
            Commission Complexity &amp; Ruleset
          </p>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#f4ede2] [text-wrap:balance]">
            Select Difficulty Mode
          </h1>
          <p className="mt-2.5 text-sm sm:text-base text-[#c7baa6]">
            Each mode adjusts scaffold grid size, lime plaster curing timers, obstacle density,
            polarity restrictions, and canvas hints, with progress tracked separately.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          {DIFFICULTY_ORDER.map((modeId, idx) => {
            const profile = DIFFICULTY_PROFILES[modeId];
            const theme = MODE_THEMES[modeId];
            const modeLevels = getLevelsForDifficulty(modeId);
            const modeStats = getCampaignStats(allProgress.byDifficulty[modeId], modeLevels);
            const isSelected = allProgress.selectedDifficulty === modeId;

            const ModeIcon =
              modeId === 'easy' ? Shield : modeId === 'medium' ? Compass : Flame;

            return (
              <motion.article
                key={modeId}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, delay: idx * 0.06, ease: [0.16, 1, 0.3, 1] }}
                className={`rounded-2xl border bg-gradient-to-b from-[#1e1915]/95 to-[#15120f]/95 p-6 flex flex-col justify-between gap-5 transition-all duration-200 hover:-translate-y-0.5 shadow-[0_18px_50px_rgba(0,0,0,0.48)] ${
                  isSelected ? theme.activeBorderClass : theme.borderClass
                }`}
              >
                <div>
                  {/* Card Header: Emblem + Difficulty Indicator */}
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${theme.iconBg}`}
                    >
                      <ModeIcon className="w-5 h-5" aria-hidden="true" />
                    </div>

                    <div className="text-right">
                      <div
                        className="flex items-center justify-end gap-1"
                        aria-label={`Difficulty level ${theme.tierCount} of 3`}
                      >
                        {[1, 2, 3].map((pip) => (
                          <span
                            key={pip}
                            className={`inline-block w-5 h-1.5 rounded-sm transition-colors ${
                              pip <= theme.tierCount ? theme.barActive : 'bg-[#2c241d]'
                            }`}
                          />
                        ))}
                      </div>
                      <span className={`mt-1.5 block text-[11px] font-medium ${theme.accentText}`}>
                        {profile.tierLabel}
                      </span>
                    </div>
                  </div>

                  {/* Difficulty Name & Active Indicator */}
                  <div className="mt-4 flex items-baseline justify-between gap-2">
                    <h2 className="font-display text-2xl font-bold text-[#f4ede2]">
                      {profile.title}
                    </h2>
                    {isSelected && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#5eead4]">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Active</span>
                      </span>
                    )}
                  </div>

                  {/* Short Description */}
                  <p className="mt-2 text-sm text-[#c7baa6] leading-relaxed">
                    {profile.shortDescription}
                  </p>

                  {/* Estimated Time & Available Levels */}
                  <div className="mt-4 pt-3.5 border-t border-[#d4a34a]/15 grid grid-cols-2 gap-4 text-xs">
                    <div>
                      <span className="inline-flex items-center gap-1 text-[#9e907c]">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Est. Time</span>
                      </span>
                      <span className="mt-0.5 block font-mono text-sm font-semibold text-[#f4ede2] tabular-nums">
                        {profile.estimatedTime}
                      </span>
                    </div>
                    <div>
                      <span className="inline-flex items-center gap-1 text-[#9e907c]">
                        <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Available Levels</span>
                      </span>
                      <span className="mt-0.5 block font-mono text-sm font-semibold text-[#f4ede2] tabular-nums">
                        {modeLevels.length} Levels
                      </span>
                    </div>
                  </div>

                  {/* Gameplay Rule Specifications */}
                  <div className="mt-4 pt-3.5 border-t border-[#d4a34a]/15 space-y-2 text-xs">
                    <div className="flex items-start justify-between gap-3">
                      <span className="text-[#9e907c] shrink-0">Lime Timer</span>
                      <span className="text-right text-[#e5d9c6]">
                        {profile.rulesSummary.timer}
                      </span>
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <span className="text-[#9e907c] shrink-0">Scaffold Grid</span>
                      <span className="text-right text-[#e5d9c6]">
                        {profile.rulesSummary.gridAndObstacles}
                      </span>
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <span className="text-[#9e907c] shrink-0">Node Rules</span>
                      <span className="text-right text-[#e5d9c6]">
                        {profile.rulesSummary.restrictions}
                      </span>
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <span className="text-[#9e907c] shrink-0">Hints</span>
                      <span className={`text-right font-medium ${theme.accentText}`}>
                        {profile.rulesSummary.hints}
                      </span>
                    </div>
                  </div>

                  {/* Saved Progress Summary for This Difficulty */}
                  <div className="mt-4 pt-3.5 border-t border-[#d4a34a]/15 flex items-center justify-between gap-2 text-xs tabular-nums">
                    <span className="text-[#9e907c]">Mode Progress</span>
                    <div className="flex items-center gap-2.5 text-[#e5d9c6]">
                      <span className="font-mono">
                        {modeStats.completedCount}/{modeLevels.length} Done
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-mono text-[#eab85d]">
                        <Star className="w-3.5 h-3.5 fill-[#eab85d]" aria-hidden="true" />
                        <span>
                          {modeStats.earnedStars}/{modeStats.totalStars}
                        </span>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Select Difficulty Action Button */}
                <div className="pt-4 border-t border-[#d4a34a]/15">
                  <button
                    type="button"
                    onClick={() => onSelectDifficulty(modeId)}
                    className={`w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-bold tracking-wide active:scale-[0.99] transition-all whitespace-nowrap cursor-pointer ${theme.buttonClass}`}
                  >
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {isSelected
                        ? `Continue ${profile.label} Mode`
                        : `Select ${profile.label} Mode`}
                    </span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </motion.article>
            );
          })}
        </div>
      </main>

      {/* Quiet Footer */}
      <footer className="relative z-10 w-full max-w-6xl mx-auto px-5 sm:px-8 pb-5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#9e907c]">
        <span>Completion records, best times, and stars are saved separately per difficulty.</span>
        <span className="tabular-nums">
          Current Selection: {currentProfile.title}
        </span>
      </footer>
    </div>
  );
};
