import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  Compass,
  Layers,
  Lock,
  Music,
  Play,
  Settings,
  SlidersHorizontal,
  Star,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { getDifficultyProfile } from '../game/levels';
import { getLevelRecord, isLevelUnlocked } from '../game/progression';
import {
  DifficultyMode,
  LevelConfig,
  PlayerProgressState,
} from '../game/types';

interface TitleScreenProps {
  selectedDifficulty: DifficultyMode;
  levels: LevelConfig[];
  progress: PlayerProgressState;
  muted: boolean;
  musicEnabled: boolean;
  musicVolume: number;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onChangeMusicVolume: (volume: number) => void;
  onStartLevel: (levelIndex: number) => void;
  onOpenDifficultySelect: () => void;
  onOpenLevelSelect: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  selectedDifficulty,
  levels,
  progress,
  muted,
  musicEnabled,
  musicVolume,
  onToggleMute,
  onToggleMusic,
  onChangeMusicVolume,
  onStartLevel,
  onOpenDifficultySelect,
  onOpenLevelSelect,
}) => {
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [selectedStartLevel, setSelectedStartLevel] = useState(0);
  const [reducedVisualFx, setReducedVisualFx] = useState(false);
  const [isLaunching, setIsLaunching] = useState(false);
  const [launchTargetIndex, setLaunchTargetIndex] = useState(0);
  const difficultyProfile = getDifficultyProfile(selectedDifficulty);

  const launchGame = (levelIdx: number) => {
    const targetLevel = levels[levelIdx];
    if (isLaunching || !targetLevel || !isLevelUnlocked(progress, targetLevel.id)) return;
    setLaunchTargetIndex(levelIdx);
    setIsLaunching(true);
  };

  useEffect(() => {
    if (!isLaunching) return;
    const timer = window.setTimeout(() => {
      onStartLevel(launchTargetIndex);
    }, 480);
    return () => window.clearTimeout(timer);
  }, [isLaunching, launchTargetIndex, onStartLevel]);

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#120f0d] text-[#f4ede2] flex flex-col justify-between">
      {/* Layered Renaissance Dome Background */}
      <div className="pointer-events-none absolute inset-0">
        <img
          src="/src/assets/images/renaissance_dome_fresco_1796314745554.jpg"
          alt="Renaissance cathedral dome fresco restoration scaffold"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover opacity-30 scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#120f0d]/85 via-[#14110f]/75 to-[#120f0d]" />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 42%, rgba(212, 163, 74, 0.14) 0%, rgba(20, 17, 15, 0) 62%)',
          }}
        />

        {/* Subtle Animated Architectural Astrolabe / Planimeter Rings */}
        {!reducedVisualFx && (
          <motion.svg
            viewBox="0 0 600 600"
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[680px] h-[680px] sm:w-[820px] sm:h-[820px] opacity-[0.14]"
            animate={{ rotate: 360 }}
            transition={{ duration: 110, repeat: Infinity, ease: 'linear' }}
            aria-hidden="true"
          >
            <circle
              cx="300"
              cy="300"
              r="270"
              fill="none"
              stroke="#d4a34a"
              strokeWidth="1"
              strokeDasharray="6 10"
            />
            <circle
              cx="300"
              cy="300"
              r="210"
              fill="none"
              stroke="#b8862d"
              strokeWidth="1.2"
            />
            <polygon
              points="300,45 520,172 520,428 300,555 80,428 80,172"
              fill="none"
              stroke="#d4a34a"
              strokeWidth="0.9"
            />
            <circle
              cx="300"
              cy="300"
              r="140"
              fill="none"
              stroke="#eab85d"
              strokeWidth="0.8"
              strokeDasharray="3 6"
            />
          </motion.svg>
        )}
      </div>

      {/* Top Utility Bar */}
      <header className="relative z-10 w-full max-w-6xl mx-auto px-5 sm:px-8 pt-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 text-xs text-[#c7baa6]">
          <Compass className="w-4 h-4 text-[#eab85d]" aria-hidden="true" />
          <span className="font-medium tracking-wide">
            {difficultyProfile.title}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono text-[#eab85d] tabular-nums">
            {levels.length} Levels Available
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onToggleMusic}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#d4a34a]/25 bg-[#1b1714]/85 text-xs font-medium text-[#e5d9c6] hover:border-[#eab85d]/60 hover:text-[#eab85d] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            aria-label={musicEnabled ? 'Turn music off' : 'Turn music on'}
          >
            <Music
              className={`w-3.5 h-3.5 ${musicEnabled && !muted ? 'text-[#eab85d]' : 'text-[#9e907c]'}`}
              aria-hidden="true"
            />
            <span>{musicEnabled ? 'Music: On' : 'Music: Off'}</span>
          </button>

          <button
            type="button"
            data-mute-toggle="true"
            onClick={onToggleMute}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#d4a34a]/25 bg-[#1b1714]/85 text-xs font-medium text-[#e5d9c6] hover:border-[#eab85d]/60 hover:text-[#eab85d] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
          >
            {muted ? (
              <VolumeX className="w-3.5 h-3.5 text-[#f87171]" aria-hidden="true" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-[#eab85d]" aria-hidden="true" />
            )}
            <span>{muted ? 'Muted' : 'Sound: On'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSettings(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#d4a34a]/25 bg-[#1b1714]/85 text-xs font-medium text-[#e5d9c6] hover:border-[#eab85d]/60 hover:text-[#eab85d] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Settings</span>
          </button>
        </div>
      </header>

      {/* Center Hero Welcome Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-5 py-8">
        <motion.div
          initial={reducedVisualFx ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-3xl rounded-2xl border border-[#d4a34a]/30 bg-gradient-to-b from-[#1e1915]/95 to-[#15120f]/95 shadow-[0_24px_80px_rgba(0,0,0,0.65)] p-7 sm:p-10 text-center"
        >
          {/* Ornamental Gilded Divider Motif */}
          <div className="mx-auto flex items-center justify-center gap-3 text-[#d4a34a]/70">
            <span className="h-px w-10 sm:w-16 bg-gradient-to-r from-transparent to-[#d4a34a]/60" />
            <span className="inline-block w-2 h-2 rotate-45 border border-[#eab85d] bg-[#eab85d]/30" />
            <span className="h-px w-10 sm:w-16 bg-gradient-to-l from-transparent to-[#d4a34a]/60" />
          </div>

          <h1 className="mt-5 font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#f4ede2] [text-wrap:balance]">
            Plaster-Mosaic Planimeter
          </h1>

          <p className="mt-3 font-display text-base sm:text-xl text-[#eab85d] tracking-wide">
            Master the Art of Geometric Territory
          </p>

          <p className="mt-4 max-w-xl mx-auto text-sm sm:text-base text-[#c7baa6] leading-relaxed">
            Stretch brass planimeter rails across scaffold pegs to enclose exact
            plaster-mosaic areas before the lime mortar hardens—without ever shorting
            identically charged nodes on the same rail.
          </p>

          {/* Primary Play Action + Secondary Actions */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <motion.button
              type="button"
              onClick={() => launchGame(0)}
              disabled={isLaunching}
              whileHover={isLaunching ? undefined : { scale: 1.03, y: -1 }}
              whileTap={isLaunching ? undefined : { scale: 0.98 }}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-3 px-8 py-4 rounded-xl bg-gradient-to-b from-[#f1c77a] via-[#eab85d] to-[#c79133] text-[#14110f] text-sm sm:text-base font-bold tracking-wider shadow-[0_10px_30px_rgba(234,184,93,0.28)] hover:shadow-[0_14px_38px_rgba(234,184,93,0.42)] transition-shadow whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-90"
            >
              <Play className="w-5 h-5 fill-[#14110f]" aria-hidden="true" />
              <span>PLAY GAME</span>
            </motion.button>

            <motion.button
              type="button"
              onClick={onOpenDifficultySelect}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-4 rounded-xl border border-[#d4a34a]/35 bg-[#231d17] text-[#f4ede2] text-sm font-semibold tracking-wide hover:border-[#eab85d] hover:bg-[#2b231c] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4 text-[#eab85d]" aria-hidden="true" />
              <span>DIFFICULTY · {difficultyProfile.label.toUpperCase()}</span>
            </motion.button>

            <motion.button
              type="button"
              onClick={onOpenLevelSelect}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-4 rounded-xl border border-[#d4a34a]/35 bg-[#231d17] text-[#f4ede2] text-sm font-semibold tracking-wide hover:border-[#eab85d] hover:bg-[#2b231c] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Layers className="w-4 h-4 text-[#eab85d]" aria-hidden="true" />
              <span>LEVEL SELECT</span>
            </motion.button>

            <motion.button
              type="button"
              onClick={() => setShowHowToPlay(true)}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-4 rounded-xl border border-[#d4a34a]/35 bg-[#231d17] text-[#f4ede2] text-sm font-semibold tracking-wide hover:border-[#eab85d] hover:bg-[#2b231c] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen className="w-4 h-4 text-[#eab85d]" aria-hidden="true" />
              <span>HOW TO PLAY</span>
            </motion.button>
          </div>

          {/* Stage Overview Strip */}
          <div className="mt-8 pt-6 border-t border-[#d4a34a]/15 grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
            {levels.map((lvl, idx) => {
              const unlocked = isLevelUnlocked(progress, lvl.id);
              const record = getLevelRecord(progress, lvl.id);

              return (
                <button
                  key={lvl.id}
                  type="button"
                  disabled={!unlocked}
                  aria-disabled={!unlocked}
                  onClick={() => launchGame(idx)}
                  className={`p-4 rounded-xl border transition-colors text-left ${
                    unlocked
                      ? 'border-[#d4a34a]/25 bg-[#1a1511]/90 hover:border-[#eab85d]/70 hover:bg-[#231d17] cursor-pointer group'
                      : 'border-[#d4a34a]/12 bg-[#16120f]/75 opacity-70 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-semibold text-[#f4ede2]">
                      Level {lvl.id} · {lvl.title}
                    </span>
                    {unlocked ? (
                      <ArrowRight
                        className="w-4 h-4 text-[#eab85d] group-hover:translate-x-0.5 transition-transform shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <Lock className="w-4 h-4 text-[#9e907c] shrink-0" aria-hidden="true" />
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#b5a792] tabular-nums">
                    {unlocked ? (
                      <>
                        {difficultyProfile.label} · {lvl.timeLimitSeconds}s · Target{' '}
                        {lvl.zones.map((z) => `${z.targetArea.toFixed(1)} u²`).join(' & ')}
                      </>
                    ) : (
                      `Locked · Complete Level ${lvl.id - 1} to unlock`
                    )}
                  </p>
                  {unlocked && record.completed && (
                    <div className="mt-2 flex items-center gap-2 text-[11px] text-[#eab85d] tabular-nums">
                      <span className="inline-flex items-center gap-0.5">
                        {[1, 2, 3].map((s) => (
                          <Star
                            key={s}
                            className={`w-3 h-3 ${
                              record.stars >= s
                                ? 'text-[#eab85d] fill-[#eab85d]'
                                : 'text-[#5b4e3f]'
                            }`}
                            aria-hidden="true"
                          />
                        ))}
                      </span>
                      <span className="font-mono">
                        {record.bestScore.toLocaleString()} pts · {record.bestCompletionSeconds.toFixed(1)}s
                      </span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </motion.div>
      </main>

      {/* Quiet Footer */}
      <footer className="relative z-10 w-full max-w-6xl mx-auto px-5 sm:px-8 pb-5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#9e907c]">
        <span>Mouse Click / Drag · WASD or Arrow Keys + Space · R to Restart</span>
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <Layers className="w-3.5 h-3.5 text-[#d4a34a]" aria-hidden="true" />
          <span>
            {difficultyProfile.title} · {levels.length} Stages
          </span>
        </span>
      </footer>

      {/* Calibrating Planimeter Loading Transition Overlay */}
      <AnimatePresence>
        {isLaunching && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#120f0d]/95 backdrop-blur-sm px-6"
          >
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 1.4, repeat: Infinity, ease: 'linear' }}
              className="w-14 h-14 rounded-full border-2 border-[#d4a34a]/25 border-t-[#eab85d] flex items-center justify-center"
            >
              <Compass className="w-6 h-6 text-[#eab85d]" aria-hidden="true" />
            </motion.div>
            <p className="mt-4 font-display text-lg font-semibold text-[#f4ede2]">
              Preparing {difficultyProfile.title} · Level {levels[launchTargetIndex].id}
            </p>
            <div className="mt-3 w-52 h-1.5 rounded-full bg-[#2a221b] overflow-hidden">
              <motion.div
                initial={{ width: '0%' }}
                animate={{ width: '100%' }}
                transition={{ duration: 0.45, ease: 'easeOut' }}
                className="h-full bg-gradient-to-r from-[#b8862d] to-[#eab85d]"
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* HOW TO PLAY Tutorial Modal */}
      <AnimatePresence>
        {showHowToPlay && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-40 flex items-center justify-center bg-[#0d0b09]/85 backdrop-blur-sm p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="how-to-play-title"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[#d4a34a]/35 bg-[#1b1714] p-6 sm:p-7 text-[#f4ede2] shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-[#d4a34a]/15 pb-4">
                <div>
                  <h2 id="how-to-play-title" className="font-display text-xl font-bold">
                    How to Play
                  </h2>
                  <p className="text-xs text-[#b5a792] mt-0.5">
                    Scaffold symbols, planimeter rules &amp; timer
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowHowToPlay(false)}
                  className="p-1.5 rounded-lg text-[#b5a792] hover:text-[#f4ede2] hover:bg-[#26201a] transition-colors cursor-pointer"
                  aria-label="Close How to Play"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {/* Visual Key: Pegs & Charged Nodes */}
              <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-xl border border-[#d4a34a]/20 bg-[#231d17] p-3.5 flex items-center gap-3">
                  <span className="inline-block w-4 h-4 rounded-full bg-[#eab85d] ring-2 ring-[#14110f] shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-[#fde68a]">Brass Pegs</div>
                    <div className="text-[11px] text-[#b5a792]">
                      Yellow dots where rails anchor
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-[#3b82f6]/30 bg-[#18202c] p-3.5 flex items-center gap-3">
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#2563EB] border border-[#93C5FD] text-white font-mono text-xs font-bold shrink-0">
                    +
                  </span>
                  <div>
                    <div className="text-xs font-semibold text-[#93c5fd]">
                      Positive (+)
                    </div>
                    <div className="text-[11px] text-[#b5a792]">Blue Cobalt node</div>
                  </div>
                </div>

                <div className="rounded-xl border border-[#e05a47]/30 bg-[#291917] p-3.5 flex items-center gap-3">
                  <span className="inline-flex items-center justify-center w-5 h-5 rotate-45 bg-[#DC4C3E] border border-[#FCA5A5] text-white font-mono text-xs font-bold shrink-0">
                    <span className="-rotate-45">−</span>
                  </span>
                  <div>
                    <div className="text-xs font-semibold text-[#fca5a5]">
                      Negative (−)
                    </div>
                    <div className="text-[11px] text-[#b5a792]">Red Vermilion node</div>
                  </div>
                </div>
              </div>

              {/* Step-by-Step Rules */}
              <ol className="mt-5 space-y-3 text-sm text-[#c7baa6] leading-relaxed">
                <li className="flex gap-3">
                  <span className="font-mono text-xs font-semibold text-[#eab85d] pt-0.5 tabular-nums">
                    01.
                  </span>
                  <span>
                    <strong className="text-[#f4ede2]">Connect Brass Pegs:</strong> Click or drag
                    between yellow brass pegs to stretch rails, then return to your starting peg to
                    create a closed territory boundary.
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="font-mono text-xs font-semibold text-[#eab85d] pt-0.5 tabular-nums">
                    02.
                  </span>
                  <span>
                    <strong className="text-[#f4ede2]">Enclose Exact Target Area:</strong> The
                    planimeter measures your enclosed shape in real time. Seal the exact target
                    square units (<span className="font-mono text-[#eab85d]">u²</span>) for every
                    bay.
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="font-mono text-xs font-semibold text-[#eab85d] pt-0.5 tabular-nums">
                    03.
                  </span>
                  <span>
                    <strong className="text-[#f4ede2]">Prevent Identical Charge Arcs:</strong>{' '}
                    Never connect two Blue Positive (<span className="font-mono">+</span>) nodes or
                    two Red Negative (<span className="font-mono">−</span>) nodes (or Amber{' '}
                    <span className="font-mono">⚡</span> in Level 2) to the same rail.
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="font-mono text-xs font-semibold text-[#eab85d] pt-0.5 tabular-nums">
                    04.
                  </span>
                  <span>
                    <strong className="text-[#f4ede2]">Beat the Lime Plaster Timer:</strong> Finish
                    all required territories before the lime plaster dries or scaffold integrity
                    seals shatter.
                  </span>
                </li>
              </ol>

              <div className="mt-6 pt-4 border-t border-[#d4a34a]/15 flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowHowToPlay(false)}
                  className="px-4 py-2 rounded-lg border border-[#d4a34a]/25 text-xs font-medium text-[#e5d9c6] hover:bg-[#26201a] transition-colors cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowHowToPlay(false);
                    launchGame(0);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#eab85d] text-[#14110f] text-xs font-semibold hover:bg-[#f1c77a] transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-[#14110f]" aria-hidden="true" />
                  <span>Play Level 1</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Settings Modal */}
      <AnimatePresence>
        {showSettings && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-40 flex items-center justify-center bg-[#0d0b09]/85 backdrop-blur-sm p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="settings-title"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-md rounded-2xl border border-[#d4a34a]/35 bg-[#1b1714] p-6 text-[#f4ede2] shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-[#d4a34a]/15 pb-4">
                <h2 id="settings-title" className="font-display text-xl font-bold">
                  Workshop Settings
                </h2>
                <button
                  type="button"
                  onClick={() => setShowSettings(false)}
                  className="p-1.5 rounded-lg text-[#b5a792] hover:text-[#f4ede2] hover:bg-[#26201a] transition-colors cursor-pointer"
                  aria-label="Close Settings"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-5 space-y-5 text-sm">
                {/* Audio Mute Control */}
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="font-medium text-[#f4ede2]">Master Sound</div>
                    <div className="text-xs text-[#b5a792]">
                      Mute or enable all game audio &amp; sound effects
                    </div>
                  </div>
                  <button
                    type="button"
                    data-mute-toggle="true"
                    onClick={onToggleMute}
                    className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                      !muted
                        ? 'border-[#2fa37c]/60 bg-[#2fa37c]/20 text-[#5eead4]'
                        : 'border-[#d4a34a]/25 bg-[#231d17] text-[#b5a792]'
                    }`}
                  >
                    {muted ? 'Muted' : 'On'}
                  </button>
                </div>

                {/* Background Music Control + Volume Slider */}
                <div className="space-y-2 pt-3 border-t border-[#d4a34a]/15">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="font-medium text-[#f4ede2]">Background Music</div>
                      <div className="text-xs text-[#b5a792]">
                        Renaissance chamber score ·{' '}
                        <span className="font-mono text-[#eab85d] tabular-nums">
                          {muted ? 'Muted' : !musicEnabled ? 'Off' : `${musicVolume}%`}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onToggleMusic}
                      className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                        musicEnabled && !muted
                          ? 'border-[#eab85d]/60 bg-[#eab85d]/20 text-[#eab85d]'
                          : 'border-[#d4a34a]/25 bg-[#231d17] text-[#b5a792]'
                      }`}
                    >
                      {musicEnabled ? 'On' : 'Off'}
                    </button>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={musicVolume}
                    onChange={(e) => onChangeMusicVolume(Number(e.target.value))}
                    disabled={!musicEnabled || muted}
                    aria-label="Background Music Volume"
                    className="w-full accent-[#eab85d] cursor-pointer disabled:opacity-40"
                  />
                </div>

                {/* Ambient Motion Control */}
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="font-medium text-[#f4ede2]">Ambient Astrolabe</div>
                    <div className="text-xs text-[#b5a792]">
                      Slow geometric dome rotation behind welcome card
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReducedVisualFx((v) => !v)}
                    className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                      !reducedVisualFx
                        ? 'border-[#eab85d]/60 bg-[#eab85d]/20 text-[#eab85d]'
                        : 'border-[#d4a34a]/25 bg-[#231d17] text-[#b5a792]'
                    }`}
                  >
                    {reducedVisualFx ? 'Reduced' : 'Active'}
                  </button>
                </div>

                {/* Starting Level Selection */}
                <div className="pt-4 border-t border-[#d4a34a]/15">
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="font-medium text-[#f4ede2]">
                      Select Stage ({difficultyProfile.label})
                    </span>
                    <span className="text-xs text-[#9e907c] tabular-nums">
                      {levels.length} total levels
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {levels.map((lvl, idx) => {
                      const unlocked = isLevelUnlocked(progress, lvl.id);
                      return (
                        <button
                          key={lvl.id}
                          type="button"
                          disabled={!unlocked}
                          aria-disabled={!unlocked}
                          onClick={() => unlocked && setSelectedStartLevel(idx)}
                          className={`text-left px-3.5 py-2.5 rounded-lg border text-xs transition-colors ${
                            !unlocked
                              ? 'border-[#d4a34a]/10 bg-[#181410] text-[#7e715f] cursor-not-allowed'
                              : selectedStartLevel === idx
                                ? 'border-[#eab85d] bg-[#2a221b] text-[#f4ede2] cursor-pointer'
                                : 'border-[#d4a34a]/20 bg-[#231d17] text-[#b5a792] hover:border-[#d4a34a]/45 cursor-pointer'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 font-semibold">
                            <span>
                              Level {lvl.id} · {lvl.title}
                            </span>
                            {!unlocked && <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                          </div>
                          <div className="text-[11px] opacity-80 mt-0.5">
                            {unlocked
                              ? `${difficultyProfile.label} · ${lvl.timeLimitSeconds}s limit`
                              : `Locked · Complete Level ${lvl.id - 1} to unlock`}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-[#d4a34a]/15 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowSettings(false)}
                  className="px-4 py-2 rounded-lg border border-[#d4a34a]/25 text-xs font-medium text-[#e5d9c6] hover:bg-[#26201a] transition-colors cursor-pointer"
                >
                  Save &amp; Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const chosen = levels[selectedStartLevel];
                    const safeIdx =
                      chosen && isLevelUnlocked(progress, chosen.id) ? selectedStartLevel : 0;
                    setShowSettings(false);
                    launchGame(safeIdx);
                  }}
                  className="px-4 py-2 rounded-lg bg-[#eab85d] text-[#14110f] text-xs font-semibold hover:bg-[#f1c77a] transition-colors cursor-pointer"
                >
                  Launch Level{' '}
                  {levels[selectedStartLevel] &&
                  isLevelUnlocked(progress, levels[selectedStartLevel].id)
                    ? levels[selectedStartLevel].id
                    : levels[0].id}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
