import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  BookOpen,
  CheckCircle2,
  Compass,
  Eraser,
  Footprints,
  Hourglass,
  Layers,
  Lightbulb,
  Lock,
  Music,
  Pause,
  Play,
  Redo2,
  RotateCcw,
  Trophy,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { computePolygonArea, findZoneForPoint } from '../game/geometry';
import { getDifficultyProfile } from '../game/levels';
import { LiveScoreBreakdown } from '../game/scoring';
import {
  ClosedTerritory,
  DifficultyMode,
  GridPoint,
  HintMode,
  LevelConfig,
} from '../game/types';

interface GameHUDProps {
  selectedDifficulty: DifficultyMode;
  levels: LevelConfig[];
  hintMode: HintMode;
  level: LevelConfig;
  totalLevels: number;
  unlockedLevelIds: number[];
  draftPath: GridPoint[];
  closedTerritories: ClosedTerritory[];
  remainingTime: number;
  fractures: number;
  movesCount: number;
  currentScore: number;
  bestScore: number;
  scoreMeta: LiveScoreBreakdown;
  canUndo: boolean;
  undoCount: number;
  canRedo: boolean;
  redoCount: number;
  isPaused: boolean;
  hintOpen: boolean;
  statusMessage: string;
  statusTone: 'neutral' | 'success' | 'warning' | 'danger';
  muted: boolean;
  musicEnabled: boolean;
  musicVolume: number;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onChangeMusicVolume: (volume: number) => void;
  onToggleHint: () => void;
  onTogglePause: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
  onRestart: () => void;
  onOpenRules: () => void;
  onOpenDifficultySelect: () => void;
  onOpenLevelSelect: () => void;
  onSelectLevel: (levelIndex: number) => void;
  onReturnToTitle: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  selectedDifficulty,
  levels,
  hintMode,
  level,
  totalLevels,
  unlockedLevelIds,
  draftPath,
  closedTerritories,
  remainingTime,
  fractures,
  movesCount,
  currentScore,
  bestScore,
  scoreMeta,
  canUndo,
  undoCount,
  canRedo,
  redoCount,
  isPaused,
  hintOpen,
  statusMessage,
  statusTone,
  muted,
  musicEnabled,
  musicVolume,
  onToggleMute,
  onToggleMusic,
  onChangeMusicVolume,
  onToggleHint,
  onTogglePause,
  onUndo,
  onRedo,
  onClear,
  onRestart,
  onOpenRules,
  onOpenDifficultySelect,
  onOpenLevelSelect,
  onSelectLevel,
  onReturnToTitle,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const prevMovesRef = React.useRef<number>(movesCount);
  const movesChanged = prevMovesRef.current !== movesCount;
  React.useEffect(() => {
    prevMovesRef.current = movesCount;
  }, [movesCount]);

  const prevScoreRef = React.useRef<number>(currentScore);
  const prevScoreLevelRef = React.useRef<number>(level.id);
  const scoreDeltaCounterRef = React.useRef<number>(0);
  const [scoreDelta, setScoreDelta] = React.useState<{
    id: number;
    delta: number;
  } | null>(null);
  const scoreChanged =
    prevScoreLevelRef.current === level.id && prevScoreRef.current !== currentScore;

  React.useEffect(() => {
    if (prevScoreLevelRef.current !== level.id) {
      prevScoreLevelRef.current = level.id;
      prevScoreRef.current = currentScore;
      setScoreDelta(null);
      return;
    }
    const diff = currentScore - prevScoreRef.current;
    prevScoreRef.current = currentScore;
    if (diff !== 0) {
      scoreDeltaCounterRef.current += 1;
      const nextId = scoreDeltaCounterRef.current;
      setScoreDelta({ id: nextId, delta: diff });
      const timer = window.setTimeout(() => {
        setScoreDelta((cur) => (cur?.id === nextId ? null : cur));
      }, 1300);
      return () => window.clearTimeout(timer);
    }
  }, [currentScore, level.id]);

  const difficultyProfile = getDifficultyProfile(selectedDifficulty);
  const activeZone =
    draftPath.length > 0 ? findZoneForPoint(level, draftPath[0]) : undefined;
  const projectedDraftArea =
    draftPath.length >= 3 ? computePolygonArea(draftPath) : 0;

  const totalTargetArea = level.zones.reduce((acc, z) => acc + z.targetArea, 0);
  const totalEnclosedArea = closedTerritories.reduce(
    (acc, ct) => acc + ct.area,
    0
  );

  // Exact remaining area needed across zones
  const sealedExactCount = level.zones.filter((z) =>
    closedTerritories.some((ct) => ct.zoneId === z.id && ct.isExactMatch)
  ).length;
  const allExactMatched = sealedExactCount === level.zones.length;

  const singleZoneMismatch =
    level.zones.length === 1 &&
    closedTerritories.length === 1 &&
    !closedTerritories[0].isExactMatch;

  const remainingAreaNeeded = allExactMatched
    ? 0
    : level.zones.reduce((acc, z) => {
        const ct = closedTerritories.find((t) => t.zoneId === z.id);
        if (ct?.isExactMatch) return acc;
        if (ct) return acc + Math.max(0, z.targetArea - ct.area);
        return acc + z.targetArea;
      }, 0);

  const areaOverDelta = singleZoneMismatch
    ? closedTerritories[0].area - level.zones[0].targetArea
    : 0;

  // Lime plaster curing countdown
  const timePercent = Math.max(
    0,
    Math.min(100, (remainingTime / level.timeLimitSeconds) * 100)
  );
  const minutes = Math.floor(Math.max(0, remainingTime) / 60);
  const seconds = Math.floor(Math.max(0, remainingTime) % 60);
  const tenths = Math.floor((Math.max(0, remainingTime) % 1) * 10);
  const formattedTime = `${String(minutes).padStart(2, '0')}:${String(
    seconds
  ).padStart(2, '0')}.${tenths}`;

  const isTimeUrgent = remainingTime <= 15 && remainingTime > 0;
  const plasterStateLabel = isPaused
    ? 'Paused'
    : isTimeUrgent
      ? 'Hardening!'
      : timePercent < 50
        ? 'Setting'
        : 'Pliable';

  // Remaining integrity seals before plaster shatters
  const remainingAttempts = Math.max(0, level.maxFractures - fractures);

  // Dynamic level completion percentage across all target zones
  const completionFraction = level.zones.reduce((acc, zone) => {
    const share = 1 / level.zones.length;
    const closed = closedTerritories.find((ct) => ct.zoneId === zone.id);
    if (closed?.isExactMatch) {
      return acc + share;
    }
    if (closed) {
      const ratio = Math.min(
        0.75,
        1 - Math.min(1, Math.abs(closed.area - zone.targetArea) / zone.targetArea) * 0.75
      );
      return acc + share * Math.max(0.25, ratio);
    }
    if (activeZone?.id === zone.id && draftPath.length > 0) {
      if (draftPath.length < 3) {
        return acc + share * (draftPath.length * 0.12);
      }
      const diffRatio = Math.min(
        1,
        Math.abs(projectedDraftArea - zone.targetArea) / zone.targetArea
      );
      const draftProgress = 0.3 + (1 - diffRatio) * 0.55;
      return acc + share * draftProgress;
    }
    return acc;
  }, 0);

  const completionPercent = Math.round(
    Math.max(0, Math.min(100, completionFraction * 100))
  );

  const statusTextColor =
    statusTone === 'success'
      ? 'text-[#5eead4]'
      : statusTone === 'danger'
        ? 'text-[#fca5a5]'
        : statusTone === 'warning'
          ? 'text-[#fde68a]'
          : 'text-[#e5d9c6]';

  return (
    <div className="w-full flex flex-col gap-2.5">
      {/* Top Bar Contract: Brand wordmark — Level / Utility Links — Primary Action */}
      <header className="flex flex-wrap items-center justify-between gap-3 sm:gap-6 px-4 sm:px-6 py-2.5 border-b border-[#d4a34a]/20 bg-gradient-to-b from-[#211b16] to-[#191512]">
        <button
          type="button"
          onClick={onReturnToTitle}
          className="font-display text-base sm:text-lg font-bold tracking-wide text-[#f4ede2] hover:text-[#eab85d] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Plaster-Mosaic Planimeter
        </button>

        <nav className="flex flex-wrap items-center gap-4 sm:gap-5 text-xs sm:text-sm text-[#c7baa6]">
          <button
            type="button"
            onClick={onOpenLevelSelect}
            className="inline-flex items-center gap-1.5 hover:text-[#eab85d] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5 text-[#eab85d]" aria-hidden="true" />
            <span>Levels</span>
          </button>
          {levels.map((lvl, idx) => {
            const unlocked = unlockedLevelIds.includes(lvl.id);
            const active = level.id === lvl.id;
            return (
              <button
                key={lvl.id}
                type="button"
                disabled={!unlocked}
                aria-disabled={!unlocked}
                onClick={() => unlocked && onSelectLevel(idx)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors pb-0.5 ${
                  !unlocked
                    ? 'text-[#7b6f5e] cursor-not-allowed'
                    : active
                      ? 'text-[#eab85d] border-b border-[#eab85d] font-semibold cursor-pointer'
                      : 'hover:text-[#f4ede2] cursor-pointer'
                }`}
                title={
                  unlocked
                    ? `Switch to Level ${lvl.id}`
                    : `Complete Level ${lvl.id - 1} to unlock Level ${lvl.id}`
                }
              >
                {!unlocked && <Lock className="w-3 h-3" aria-hidden="true" />}
                <span>Level {lvl.id}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={onOpenRules}
            className="inline-flex items-center gap-1.5 hover:text-[#f4ede2] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Rules</span>
          </button>
          <button
            type="button"
            data-mute-toggle="true"
            onClick={onToggleMute}
            className="inline-flex items-center gap-1.5 hover:text-[#f4ede2] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            aria-label={muted ? 'Unmute All Audio' : 'Mute All Audio'}
          >
            {muted ? (
              <VolumeX className="w-3.5 h-3.5 text-[#f87171]" aria-hidden="true" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-[#eab85d]" aria-hidden="true" />
            )}
            <span>{muted ? 'Muted' : 'Audio'}</span>
          </button>

          {/* Inline Music Toggle + 0–100% Volume Slider + Status */}
          <div className="inline-flex items-center gap-2 pl-2 border-l border-[#d4a34a]/20">
            <button
              type="button"
              onClick={onToggleMusic}
              className={`inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                musicEnabled && !muted
                  ? 'text-[#eab85d] hover:text-[#f1c77a]'
                  : 'text-[#9e907c] hover:text-[#e5d9c6]'
              }`}
              aria-label={musicEnabled ? 'Turn Music Off' : 'Turn Music On'}
            >
              <Music className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{musicEnabled ? 'Music: On' : 'Music: Off'}</span>
            </button>
            <input
              type="range"
              min={0}
              max={100}
              value={musicVolume}
              onChange={(e) => onChangeMusicVolume(Number(e.target.value))}
              disabled={!musicEnabled || muted}
              aria-label="Music Volume"
              className="w-16 sm:w-20 accent-[#eab85d] cursor-pointer disabled:opacity-40"
            />
            <span className="font-mono text-[11px] text-[#9e907c] tabular-nums w-8 text-right">
              {muted ? 'Mute' : !musicEnabled ? 'Off' : isPaused ? 'Pause' : `${musicVolume}%`}
            </span>
          </div>
        </nav>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            data-undo-action="true"
            onClick={onUndo}
            disabled={isPaused || !canUndo}
            aria-disabled={isPaused || !canUndo}
            aria-label={
              canUndo
                ? `Undo previous move (${undoCount} available)`
                : 'Undo (no previous moves)'
            }
            title={
              canUndo
                ? `Undo previous move (Z) · ${undoCount} ${undoCount === 1 ? 'step' : 'steps'} in history`
                : 'No previous moves to undo'
            }
            className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 text-xs font-semibold text-[#eab85d] border border-[#d4a34a]/45 bg-[#2a221b] rounded-lg hover:border-[#eab85d] hover:bg-[#342a21] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Undo</span>
          </button>
          <button
            type="button"
            data-redo-action="true"
            onClick={onRedo}
            disabled={isPaused || !canRedo}
            aria-disabled={isPaused || !canRedo}
            aria-label={
              canRedo
                ? `Redo undone move (${redoCount} available)`
                : 'Redo (no undone moves)'
            }
            title={
              canRedo
                ? `Redo undone move (Y) · ${redoCount} ${redoCount === 1 ? 'step' : 'steps'} available`
                : 'No undone moves to redo'
            }
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 text-xs font-semibold text-[#eab85d] border border-[#d4a34a]/45 bg-[#2a221b] rounded-lg hover:border-[#eab85d] hover:bg-[#342a21] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Redo</span>
          </button>
          <button
            type="button"
            onClick={onToggleHint}
            aria-pressed={hintOpen}
            aria-label={hintOpen ? 'Hide Hint' : 'Show Hint'}
            title="Toggle puzzle hint (H)"
            className={`inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              hintOpen
                ? 'border-[#eab85d] bg-[#3b2e21] text-[#fef08a]'
                : 'border-[#d4a34a]/45 bg-[#2a221b] text-[#eab85d] hover:border-[#eab85d] hover:bg-[#342a21]'
            }`}
          >
            <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Hint</span>
          </button>
          <button
            type="button"
            onClick={onTogglePause}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#eab85d] border border-[#d4a34a]/45 bg-[#2a221b] rounded-lg hover:border-[#eab85d] hover:bg-[#342a21] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            aria-label={isPaused ? 'Resume Game' : 'Pause Game'}
          >
            {isPaused ? (
              <Play className="w-3.5 h-3.5 fill-[#eab85d]" aria-hidden="true" />
            ) : (
              <Pause className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{isPaused ? 'Resume' : 'Pause'}</span>
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 text-xs font-semibold text-[#14110f] bg-[#eab85d] rounded-lg hover:bg-[#f1c77a] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Restart</span>
          </button>
        </div>
      </header>

      {/* Level Progress HUD Container */}
      <section
        aria-label="Level Progress HUD"
        className="max-w-[1440px] w-full mx-auto px-3 sm:px-4 flex flex-col gap-2.5"
      >
        {/* 6-Column Responsive Telemetry Strip (2×3 mobile, 3×2 tablet, 1×6 desktop) */}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5">
          {/* 1. Current Level Number, Difficulty Mode & Total Available Levels */}
          <div className="relative rounded-lg border border-[#d4a34a]/25 bg-gradient-to-b from-[#231d17] to-[#1a1612] px-3.5 py-2.5 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2 text-[11px] text-[#b5a792]">
              <button
                type="button"
                onClick={onOpenDifficultySelect}
                className={`font-semibold hover:underline cursor-pointer ${
                  selectedDifficulty === 'easy'
                    ? 'text-[#5eead4]'
                    : selectedDifficulty === 'hard'
                      ? 'text-[#fca5a5]'
                      : 'text-[#eab85d]'
                }`}
                title="Change difficulty mode"
              >
                {difficultyProfile.title}
              </button>
              <span className="font-mono text-[#eab85d] tabular-nums">
                Level {level.id} of {totalLevels}
              </span>
            </div>
            <div className="mt-1 flex items-baseline gap-1.5 truncate">
              <span className="font-display text-sm sm:text-base font-bold text-[#f4ede2] truncate">
                {level.title}
              </span>
            </div>
            <span className="text-[11px] text-[#9e907c] mt-0.5 truncate">
              {level.subtitle}
            </span>
          </div>

          {/* 2. Target Area, Enclosed Area & Remaining Area Needed */}
          <div className="relative rounded-lg border border-[#d4a34a]/25 bg-gradient-to-b from-[#231d17] to-[#1a1612] px-3.5 py-2.5 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2 text-[11px] text-[#b5a792]">
              <span className="inline-flex items-center gap-1">
                <Compass className="w-3 h-3 text-[#eab85d]" aria-hidden="true" />
                <span>Enclosed / Target</span>
              </span>
              {hintMode !== 'none' && draftPath.length >= 3 && (
                <span className="font-mono text-[#eab85d] tabular-nums">
                  +{projectedDraftArea.toFixed(1)} draft
                </span>
              )}
            </div>
            <div className="mt-1 flex items-baseline justify-between gap-2 font-mono tabular-nums">
              <div className="flex items-baseline gap-1">
                <span
                  className={`text-base sm:text-lg font-semibold ${
                    allExactMatched ? 'text-[#5eead4]' : 'text-[#f4ede2]'
                  }`}
                >
                  {totalEnclosedArea.toFixed(1)}
                </span>
                <span className="text-xs text-[#9e907c]">/</span>
                <span className="text-sm sm:text-base font-semibold text-[#eab85d]">
                  {totalTargetArea.toFixed(1)} u²
                </span>
              </div>
              <span
                className={`text-[11px] font-medium ${
                  allExactMatched
                    ? 'text-[#5eead4]'
                    : areaOverDelta > 0
                      ? 'text-[#fde68a]'
                      : 'text-[#c7baa6]'
                }`}
              >
                {allExactMatched
                  ? '0.0 left'
                  : areaOverDelta > 0
                    ? `+${areaOverDelta.toFixed(1)} over`
                    : `${remainingAreaNeeded.toFixed(1)} left`}
              </span>
            </div>
            <span className="text-[11px] text-[#9e907c] mt-0.5 truncate">
              {level.zones
                .map((z) => {
                  const ct = closedTerritories.find((t) => t.zoneId === z.id);
                  const val = ct ? ct.area.toFixed(1) : '0.0';
                  return `${z.label}: ${val}/${z.targetArea.toFixed(1)}${
                    ct?.isExactMatch ? ' ✓' : ''
                  }`;
                })
                .join(' · ')}
            </span>
          </div>

          {/* 3. Drying Lime Plaster Countdown Timer with Low-Time Warning Animation */}
          <div
            className={`relative rounded-lg border px-3.5 py-2.5 flex flex-col justify-between transition-colors ${
              isTimeUrgent && !isPaused
                ? 'border-[#e05a47]/80 bg-gradient-to-b from-[#2c1916] to-[#1d1210] motion-safe:animate-pulse'
                : 'border-[#d4a34a]/25 bg-gradient-to-b from-[#231d17] to-[#1a1612]'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1 text-[#b5a792]">
                <Hourglass
                  className={`w-3 h-3 ${
                    isTimeUrgent && !isPaused
                      ? 'text-[#f87171] motion-safe:animate-bounce'
                      : 'text-[#eab85d]'
                  }`}
                  aria-hidden="true"
                />
                <span>Lime Plaster</span>
              </span>
              <span
                className={`font-medium ${
                  isPaused
                    ? 'text-[#eab85d]'
                    : isTimeUrgent
                      ? 'text-[#fca5a5]'
                      : timePercent < 50
                        ? 'text-[#fde68a]'
                        : 'text-[#5eead4]'
                }`}
              >
                {plasterStateLabel}
              </span>
            </div>
            <div
              className={`mt-1 font-mono text-base sm:text-lg font-semibold tabular-nums ${
                isTimeUrgent && !isPaused ? 'text-[#f87171]' : 'text-[#f4ede2]'
              }`}
            >
              {formattedTime}
            </div>
            <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#2e261e] overflow-hidden">
              <div
                className={`h-full transition-[width] duration-150 ${
                  isTimeUrgent
                    ? 'bg-[#e05a47]'
                    : timePercent < 50
                      ? 'bg-[#d4a34a]'
                      : 'bg-[#2fa37c]'
                }`}
                style={{ width: `${timePercent}%` }}
              />
            </div>
          </div>

          {/* 4. Move Counter & Integrity Seals */}
          <div className="relative rounded-lg border border-[#d4a34a]/25 bg-gradient-to-b from-[#231d17] to-[#1a1612] px-3.5 py-2.5 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2 text-[11px] text-[#b5a792]">
              <span className="inline-flex items-center gap-1">
                <Footprints className="w-3 h-3 text-[#eab85d]" aria-hidden="true" />
                <span>Total Moves</span>
              </span>
              <span className="font-mono text-[#9e907c] tabular-nums">
                {remainingAttempts}/{level.maxFractures} seals
              </span>
            </div>

            <div
              className="mt-1 flex items-center justify-between gap-2"
              aria-live="polite"
              aria-label={`Moves: ${movesCount}`}
            >
              <div className="flex items-baseline gap-1.5 font-mono tabular-nums">
                <motion.span
                  key={`${level.id}-${movesCount}`}
                  initial={
                    (movesCount > 0 || movesChanged) && !shouldReduceMotion
                      ? { scale: 1.2, color: '#eab85d' }
                      : false
                  }
                  animate={{ scale: 1, color: '#f4ede2' }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className="inline-block origin-left text-base sm:text-lg font-semibold text-[#f4ede2]"
                >
                  {movesCount}
                </motion.span>
                <span className="text-xs text-[#9e907c]">
                  {movesCount === 1 ? 'move' : 'moves'}
                </span>
              </div>

              {/* Visual Renaissance Seal Diamonds */}
              <div
                className="flex items-center gap-1.5"
                aria-label={`${remainingAttempts} of ${level.maxFractures} plaster seals intact`}
              >
                {Array.from({ length: level.maxFractures }).map((_, idx) => {
                  const intact = idx < remainingAttempts;
                  return (
                    <span
                      key={idx}
                      className={`inline-block w-2.5 h-2.5 rotate-45 border transition-colors ${
                        intact
                          ? 'bg-[#eab85d] border-[#fde68a]'
                          : 'bg-[#2a221b] border-[#e05a47]/50'
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            <span className="text-[11px] text-[#9e907c] mt-0.5 truncate">
              {remainingAttempts === 1 && level.maxFractures === 1
                ? 'Strict Seal · 0 faults allowed'
                : `${remainingAttempts} integrity ${
                    remainingAttempts === 1 ? 'seal' : 'seals'
                  } remaining`}
            </span>
          </div>

          {/* 5. Live Dynamic Score & Best Score */}
          <div className="relative rounded-lg border border-[#d4a34a]/25 bg-gradient-to-b from-[#231d17] to-[#1a1612] px-3.5 py-2.5 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2 text-[11px] text-[#b5a792]">
              <span className="inline-flex items-center gap-1">
                <Trophy className="w-3 h-3 text-[#eab85d]" aria-hidden="true" />
                <span>Score</span>
              </span>
              <span className="font-mono text-[#9e907c] tabular-nums">
                Best {bestScore > 0 ? bestScore.toLocaleString() : '—'}
              </span>
            </div>

            <div
              className="mt-1 flex items-center justify-between gap-2"
              aria-live="polite"
              aria-label={`Score: ${currentScore} points`}
            >
              <div className="flex items-baseline gap-1 font-mono tabular-nums">
                <motion.span
                  key={`${level.id}-${currentScore}`}
                  initial={
                    scoreChanged && !shouldReduceMotion
                      ? { scale: 1.18, color: '#eab85d' }
                      : false
                  }
                  animate={{
                    scale: 1,
                    color: currentScore > 0 ? '#5eead4' : '#f4ede2',
                  }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  className="inline-block origin-left text-base sm:text-lg font-semibold"
                >
                  {currentScore.toLocaleString()}
                </motion.span>
                <span className="text-xs text-[#9e907c]">pts</span>
              </div>

              <AnimatePresence mode="popLayout">
                {scoreDelta && (
                  <motion.span
                    key={scoreDelta.id}
                    initial={
                      shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.9 }
                    }
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                    className={`font-mono text-xs font-semibold tabular-nums ${
                      scoreDelta.delta > 0 ? 'text-[#5eead4]' : 'text-[#fca5a5]'
                    }`}
                  >
                    {scoreDelta.delta > 0 ? `+${scoreDelta.delta}` : scoreDelta.delta}
                  </motion.span>
                )}
              </AnimatePresence>
            </div>

            <span className="text-[11px] text-[#9e907c] mt-0.5 truncate">
              {allExactMatched
                ? 'Completion bonuses awarded'
                : scoreMeta.extraMoveDeduction > 0
                  ? `${scoreMeta.extraMoves} extra move${scoreMeta.extraMoves === 1 ? '' : 's'} (-${scoreMeta.extraMoveDeduction})`
                  : scoreMeta.mismatchedBayCount > 0
                    ? 'Inaccurate loop penalty'
                    : `Par ≤ ${scoreMeta.parMoves} moves`}
            </span>
          </div>

          {/* 6. Puzzle Status & Draft Actions */}
          <div className="rounded-lg border border-[#d4a34a]/25 bg-gradient-to-b from-[#231d17] to-[#1a1612] px-3.5 py-2.5 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-[#b5a792]">Scaffold Status</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onClear}
                  disabled={
                    isPaused || (draftPath.length === 0 && closedTerritories.length === 0)
                  }
                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded border border-[#d4a34a]/25 text-[#e5d9c6] hover:bg-[#2d251d] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  title="Clear active path (C)"
                >
                  <Eraser className="w-3 h-3" aria-hidden="true" />
                  <span>Clear</span>
                </button>
              </div>
            </div>
            <p className={`mt-1.5 text-xs font-medium leading-snug ${statusTextColor}`}>
              {statusMessage}
            </p>
          </div>
        </div>

        {/* Dedicated Animated Level Completion Progress Bar */}
        <div
          className={`rounded-lg border px-3.5 py-2 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 transition-colors ${
            allExactMatched
              ? 'border-[#2fa37c]/60 bg-[#15221d]'
              : 'border-[#d4a34a]/25 bg-[#1b1612]'
          }`}
        >
          <div className="flex items-center justify-between sm:justify-start gap-3 shrink-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#e5d9c6]">
              <CheckCircle2
                className={`w-3.5 h-3.5 transition-colors ${
                  allExactMatched ? 'text-[#5eead4]' : 'text-[#eab85d]'
                }`}
                aria-hidden="true"
              />
              <span className="font-display tracking-wide">
                {allExactMatched ? 'Target Achieved' : 'Level Progress'}
              </span>
            </span>
            <span className="text-xs text-[#9e907c] tabular-nums">
              {sealedExactCount} / {level.zones.length}{' '}
              {level.zones.length === 1 ? 'bay sealed' : 'bays sealed'}
            </span>
          </div>

          <div
            className="relative flex-1 h-2.5 rounded-full bg-[#2a221b] border border-[#d4a34a]/20 overflow-hidden"
            role="progressbar"
            aria-valuenow={completionPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Level Completion Progress"
          >
            <div
              className={`h-full transition-[width] duration-300 ease-out ${
                allExactMatched
                  ? 'bg-[#2fa37c]'
                  : 'bg-gradient-to-r from-[#9c6f24] via-[#eab85d] to-[#34d399]'
              }`}
              style={{ width: `${completionPercent}%` }}
            />
            {level.zones.length > 1 && (
              <div
                className="absolute inset-y-0 left-1/2 w-0.5 bg-[#14110f]/80"
                aria-hidden="true"
              />
            )}
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
            <span className="text-[11px] text-[#b5a792] truncate">
              {allExactMatched
                ? 'All territories sealed'
                : activeZone
                  ? `Drafting ${activeZone.label}`
                  : `${remainingAreaNeeded.toFixed(1)} u² remaining`}
            </span>
            <span
              className={`font-mono text-xs font-semibold tabular-nums ${
                allExactMatched ? 'text-[#5eead4]' : 'text-[#eab85d]'
              }`}
            >
              {completionPercent}%
            </span>
          </div>
        </div>
      </section>
    </div>
  );
};
