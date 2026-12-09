import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Compass,
  Lock,
  Music,
  Play,
  SlidersHorizontal,
  Star,
  Unlock,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getDifficultyProfile } from '../game/levels';
import {
  getCampaignStats,
  getLevelRecord,
  isLevelUnlocked,
} from '../game/progression';
import {
  DifficultyMode,
  LevelConfig,
  PlayerProgressState,
} from '../game/types';

interface LevelSelectScreenProps {
  difficulty: DifficultyMode;
  levels: LevelConfig[];
  progress: PlayerProgressState;
  muted: boolean;
  musicEnabled: boolean;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onSelectLevel: (levelIndex: number) => void;
  onChangeDifficulty: () => void;
  onBackToMainMenu: () => void;
}

const LevelBlueprintPreview: React.FC<{
  level: LevelConfig;
  unlocked: boolean;
  completed: boolean;
}> = ({ level, unlocked, completed }) => {
  const padX = 24;
  const padY = 18;
  const viewW = 320;
  const viewH = 160;
  const innerW = viewW - padX * 2;
  const innerH = viewH - padY * 2;
  const stepX = innerW / level.cols;
  const stepY = innerH / level.rows;

  const toX = (gx: number) => padX + gx * stepX;
  const toY = (gy: number) => padY + gy * stepY;

  return (
    <div className="relative w-full h-40 overflow-hidden bg-[#120f0c] border-b border-[#d4a34a]/20">
      <svg
        viewBox={`0 0 ${viewW} ${viewH}`}
        className={`w-full h-full transition-opacity duration-200 ${
          unlocked ? 'opacity-100' : 'opacity-35 grayscale'
        }`}
        aria-hidden="true"
      >
        {/* Subtle Dome Arch Backdrop */}
        <defs>
          <radialGradient id={`bay-glow-${level.id}`} cx="50%" cy="50%" r="60%">
            <stop
              offset="0%"
              stopColor={completed ? '#2fa37c' : '#d4a34a'}
              stopOpacity={completed ? '0.16' : '0.12'}
            />
            <stop offset="100%" stopColor="#120f0c" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect x="0" y="0" width={viewW} height={viewH} fill={`url(#bay-glow-${level.id})`} />

        {/* Target Bay Regions */}
        {level.zones.map((zone) => (
          <rect
            key={zone.id}
            x={toX(zone.minX)}
            y={toY(zone.minY)}
            width={(zone.maxX - zone.minX) * stepX}
            height={(zone.maxY - zone.minY) * stepY}
            fill={completed ? 'rgba(47, 163, 124, 0.08)' : 'rgba(212, 163, 74, 0.05)'}
            stroke={completed ? 'rgba(94, 234, 212, 0.35)' : 'rgba(212, 163, 74, 0.25)'}
            strokeWidth="1"
            strokeDasharray="4 3"
          />
        ))}

        {/* Grid Hairlines */}
        {Array.from({ length: level.cols + 1 }).map((_, col) => (
          <line
            key={`v-${col}`}
            x1={toX(col)}
            y1={padY}
            x2={toX(col)}
            y2={viewH - padY}
            stroke="rgba(212, 163, 74, 0.12)"
            strokeWidth="1"
          />
        ))}
        {Array.from({ length: level.rows + 1 }).map((_, row) => (
          <line
            key={`h-${row}`}
            x1={padX}
            y1={toY(row)}
            x2={viewW - padX}
            y2={toY(row)}
            stroke="rgba(212, 163, 74, 0.12)"
            strokeWidth="1"
          />
        ))}

        {/* Split-Lane Masonry Pier Divider */}
        {typeof level.dividerColumn === 'number' && (
          <line
            x1={toX(level.dividerColumn)}
            y1={padY - 4}
            x2={toX(level.dividerColumn)}
            y2={viewH - padY + 4}
            stroke="#9C7A54"
            strokeWidth="5"
            strokeLinecap="round"
            opacity="0.75"
          />
        )}

        {/* Plaster-Mosaic Obstacles */}
        {level.mosaicStructures.map((obs, idx) => (
          <rect
            key={`obs-${idx}`}
            x={toX(obs.x) - 5}
            y={toY(obs.y) - 5}
            width="10"
            height="10"
            rx="1.5"
            fill="#3B2D26"
            stroke="#9C7A54"
            strokeWidth="1.2"
          />
        ))}

        {/* Brass Scaffold Pegs */}
        {Array.from({ length: level.cols + 1 }).flatMap((_, col) =>
          Array.from({ length: level.rows + 1 }).map((__, row) => {
            if (col === level.dividerColumn) return null;
            const hasObs = level.mosaicStructures.some((m) => m.x === col && m.y === row);
            const hasNode = level.chargedNodes.some((n) => n.x === col && n.y === row);
            if (hasObs || hasNode) return null;
            return (
              <circle
                key={`peg-${col}-${row}`}
                cx={toX(col)}
                cy={toY(row)}
                r="2.2"
                fill="#eab85d"
                opacity="0.65"
              />
            );
          })
        )}

        {/* Charged Nodes */}
        {level.chargedNodes.map((node) => {
          const cx = toX(node.x);
          const cy = toY(node.y);
          if (node.charge === 'COBALT') {
            return (
              <circle
                key={node.id}
                cx={cx}
                cy={cy}
                r="5"
                fill="#2563EB"
                stroke="#93C5FD"
                strokeWidth="1.2"
              />
            );
          }
          if (node.charge === 'VERMILION') {
            return (
              <polygon
                key={node.id}
                points={`${cx},${cy - 5.5} ${cx + 5.5},${cy} ${cx},${cy + 5.5} ${cx - 5.5},${cy}`}
                fill="#DC4C3E"
                stroke="#FCA5A5"
                strokeWidth="1.2"
              />
            );
          }
          return (
            <rect
              key={node.id}
              x={cx - 4.5}
              y={cy - 4.5}
              width="9"
              height="9"
              rx="1.5"
              fill="#D97706"
              stroke="#FDE68A"
              strokeWidth="1.2"
            />
          );
        })}
      </svg>

      {/* Locked Overlay Scrim */}
      {!unlocked && (
        <div className="absolute inset-0 bg-[#0f0c0a]/65 backdrop-blur-[1px] flex flex-col items-center justify-center gap-1.5 px-4 text-center">
          <div className="w-10 h-10 rounded-full border border-[#d4a34a]/35 bg-[#1b1714] flex items-center justify-center text-[#b5a792]">
            <Lock className="w-4 h-4" aria-hidden="true" />
          </div>
          <span className="text-xs font-medium text-[#d8cbb7]">
            Complete Level {level.id - 1} to Unlock
          </span>
        </div>
      )}
    </div>
  );
};

export const LevelSelectScreen: React.FC<LevelSelectScreenProps> = ({
  difficulty,
  levels,
  progress,
  muted,
  musicEnabled,
  onToggleMute,
  onToggleMusic,
  onSelectLevel,
  onChangeDifficulty,
  onBackToMainMenu,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [launchingIndex, setLaunchingIndex] = useState<number | null>(null);
  const campaignStats = getCampaignStats(progress, levels);
  const profile = getDifficultyProfile(difficulty);

  useEffect(() => {
    if (launchingIndex === null) return;
    const timer = window.setTimeout(() => {
      onSelectLevel(launchingIndex);
    }, 380);
    return () => window.clearTimeout(timer);
  }, [launchingIndex, onSelectLevel]);

  const handleCardLaunch = (idx: number, unlocked: boolean) => {
    if (!unlocked || launchingIndex !== null) return;
    setLaunchingIndex(idx);
  };

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#120f0d] text-[#f4ede2] flex flex-col justify-between">
      {/* Subtle Renaissance Dome Backdrop */}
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
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBackToMainMenu}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#d4a34a]/30 bg-[#1b1714]/90 text-xs sm:text-sm font-medium text-[#e5d9c6] hover:border-[#eab85d] hover:text-[#eab85d] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Main Menu</span>
          </button>

          <button
            type="button"
            onClick={onChangeDifficulty}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#d4a34a]/30 bg-[#231d17] text-xs sm:text-sm font-medium text-[#eab85d] hover:border-[#eab85d] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{profile.title}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-[#c7baa6] tabular-nums">
          <span>
            Unlocked:{' '}
            <strong className="font-mono text-[#f4ede2]">
              {campaignStats.unlockedCount} / {levels.length}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Stars:{' '}
            <strong className="font-mono text-[#eab85d]">
              {campaignStats.earnedStars} / {campaignStats.totalStars}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Best Total:{' '}
            <strong className="font-mono text-[#f4ede2]">
              {campaignStats.totalBestScore.toLocaleString()}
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

      {/* Main Level Selection Grid */}
      <main className="relative z-10 flex-1 w-full max-w-5xl mx-auto px-5 sm:px-8 py-8 sm:py-10 flex flex-col justify-center">
        <div className="text-center max-w-2xl mx-auto mb-8">
          <p className="text-xs font-medium tracking-wider text-[#eab85d]">
            {profile.title} · {profile.tierLabel}
          </p>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#f4ede2] [text-wrap:balance]">
            Level Selection
          </h1>
          <p className="mt-2.5 text-sm sm:text-base text-[#c7baa6]">
            {profile.shortDescription}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          {levels.map((lvl, idx) => {
            const unlocked = isLevelUnlocked(progress, lvl.id);
            const record = getLevelRecord(progress, lvl.id);
            const targetAreaSummary = lvl.zones
              .map((z) => `${z.targetArea.toFixed(1)} u²`)
              .join(' + ');

            return (
              <motion.article
                key={lvl.id}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, delay: idx * 0.06, ease: [0.16, 1, 0.3, 1] }}
                className={`rounded-2xl border overflow-hidden flex flex-col transition-all duration-200 ${
                  unlocked
                    ? 'border-[#d4a34a]/35 bg-gradient-to-b from-[#1e1915]/95 to-[#161310]/95 hover:border-[#eab85d]/80 hover:-translate-y-0.5 shadow-[0_18px_50px_rgba(0,0,0,0.5)]'
                    : 'border-[#d4a34a]/15 bg-[#161310]/85 opacity-85'
                }`}
              >
                {/* Unique Architectural Schematic Preview */}
                <LevelBlueprintPreview
                  level={lvl}
                  unlocked={unlocked}
                  completed={record.completed}
                />

                {/* Card Body */}
                <div className="p-6 flex-1 flex flex-col justify-between gap-5">
                  <div>
                    {/* Level Number & Lock / Completion Status Header */}
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="font-mono font-semibold text-[#eab85d] tabular-nums">
                        Level {String(lvl.id).padStart(2, '0')}
                      </span>

                      <div className="flex items-center gap-2 font-medium">
                        {!unlocked ? (
                          <span className="inline-flex items-center gap-1.5 text-[#9e907c]">
                            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Locked</span>
                          </span>
                        ) : record.completed ? (
                          <span className="inline-flex items-center gap-1.5 text-[#5eead4]">
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Unlocked · Completed</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-[#fde68a]">
                            <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Unlocked · Ready</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Title & Subtitle */}
                    <h2 className="mt-2 font-display text-xl sm:text-2xl font-bold text-[#f4ede2]">
                      {lvl.title}
                    </h2>
                    <p className="mt-1 text-xs text-[#b5a792]">
                      {lvl.subtitle} · Difficulty: {profile.label}
                    </p>

                    {/* Target Area & Time Limit (Unboxed Hairline Metadata Row) */}
                    <div className="mt-4 pt-3.5 border-t border-[#d4a34a]/15 grid grid-cols-2 gap-4 text-xs">
                      <div>
                        <span className="text-[#9e907c] block">Target Area</span>
                        <span className="mt-0.5 block font-mono text-sm font-semibold text-[#f4ede2] tabular-nums">
                          {targetAreaSummary}
                        </span>
                      </div>
                      <div>
                        <span className="text-[#9e907c] block">Time Limit</span>
                        <span className="mt-0.5 block font-mono text-sm font-semibold text-[#f4ede2] tabular-nums">
                          {lvl.timeLimitSeconds}s
                        </span>
                      </div>
                    </div>

                    {/* Stars, Best Score, Best Time & Highest Achievement */}
                    <div className="mt-4 pt-3.5 border-t border-[#d4a34a]/15 space-y-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#9e907c]">Stars Earned</span>
                        <div className="flex items-center gap-2">
                          <div
                            className="flex items-center gap-1"
                            aria-label={`${record.stars} out of 3 stars`}
                          >
                            {[1, 2, 3].map((starIdx) => {
                              const earned = record.stars >= starIdx;
                              return (
                                <Star
                                  key={starIdx}
                                  className={`w-4 h-4 ${
                                    earned
                                      ? 'text-[#eab85d] fill-[#eab85d]'
                                      : 'text-[#5b4e3f]'
                                  }`}
                                  aria-hidden="true"
                                />
                              );
                            })}
                          </div>
                          <span className="font-mono text-[#e5d9c6] tabular-nums">
                            {record.stars} / 3
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#9e907c]">Best Score / Time</span>
                        <span className="font-mono font-semibold text-[#f4ede2] tabular-nums">
                          {record.completed && record.bestScore > 0
                            ? `${record.bestScore.toLocaleString()} pts · ${record.bestCompletionSeconds.toFixed(1)}s`
                            : '—'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#9e907c]">Highest Achievement</span>
                        <span
                          className={`inline-flex items-center gap-1.5 font-medium truncate max-w-[60%] ${
                            record.completed ? 'text-[#eab85d]' : 'text-[#9e907c]'
                          }`}
                        >
                          {record.completed && (
                            <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          )}
                          <span className="truncate">
                            {!unlocked
                              ? 'Locked'
                              : record.completed
                                ? record.highestAchievement
                                : 'Not Yet Earned'}
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Card Action Button */}
                  <div className="pt-4 border-t border-[#d4a34a]/15">
                    {unlocked ? (
                      <button
                        type="button"
                        onClick={() => handleCardLaunch(idx, unlocked)}
                        disabled={launchingIndex !== null}
                        className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-xl bg-gradient-to-b from-[#f1c77a] via-[#eab85d] to-[#c79133] text-[#14110f] text-sm font-bold tracking-wide hover:brightness-105 active:scale-[0.99] transition-all whitespace-nowrap cursor-pointer disabled:opacity-75"
                      >
                        <Play className="w-4 h-4 fill-[#14110f]" aria-hidden="true" />
                        <span>
                          {record.completed ? `Replay Level ${lvl.id}` : `Play Level ${lvl.id}`}
                        </span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled
                        aria-disabled="true"
                        className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-[#d4a34a]/20 bg-[#1a1612] text-[#9e907c] text-sm font-semibold cursor-not-allowed whitespace-nowrap"
                      >
                        <Lock className="w-4 h-4" aria-hidden="true" />
                        <span>Locked · Finish Level {lvl.id - 1} First</span>
                      </button>
                    )}
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      </main>

      {/* Quiet Footer */}
      <footer className="relative z-10 w-full max-w-6xl mx-auto px-5 sm:px-8 pb-5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#9e907c]">
        <span>Progress in {profile.title} is saved separately and automatically.</span>
        <span className="tabular-nums">
          {campaignStats.completedCount} of {levels.length} Stages Mastered
        </span>
      </footer>

      {/* Smooth Transition Overlay When Launching Selected Level */}
      {launchingIndex !== null && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#120f0d]/95 backdrop-blur-sm px-6"
        >
          <motion.div
            animate={prefersReducedMotion ? undefined : { rotate: 360 }}
            transition={{ duration: 1.4, repeat: Infinity, ease: 'linear' }}
            className="w-14 h-14 rounded-full border-2 border-[#d4a34a]/25 border-t-[#eab85d] flex items-center justify-center"
          >
            <Compass className="w-6 h-6 text-[#eab85d]" aria-hidden="true" />
          </motion.div>
          <p className="mt-4 font-display text-lg font-semibold text-[#f4ede2]">
            Opening {profile.title} · Level {levels[launchingIndex].id}
          </p>
          <div className="mt-3 w-52 h-1.5 rounded-full bg-[#2a221b] overflow-hidden">
            <motion.div
              initial={{ width: '0%' }}
              animate={{ width: '100%' }}
              transition={{ duration: 0.36, ease: 'easeOut' }}
              className="h-full bg-gradient-to-r from-[#b8862d] to-[#eab85d]"
            />
          </div>
        </motion.div>
      )}
    </div>
  );
};
