import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { DifficultySelectScreen } from './components/DifficultySelectScreen';
import { EndModal } from './components/EndModal';
import { GameHUD } from './components/GameHUD';
import { HintPanel } from './components/HintPanel';
import { LevelSelectScreen } from './components/LevelSelectScreen';
import { PauseModal } from './components/PauseModal';
import { PlanimeterCanvas } from './components/PlanimeterCanvas';
import { RulesModal } from './components/RulesModal';
import { TitleScreen } from './components/TitleScreen';
import { soundEngine } from './game/audio';
import { getContextualHints } from './game/hints';
import {
  computePolygonArea,
  findZoneForPoint,
  pointsEqual,
  validateRailMove,
} from './game/geometry';
import {
  getDifficultyProfile,
  getLevelsForDifficulty,
  LEVELS,
} from './game/levels';
import {
  getLevelRecord,
  isLevelUnlocked,
  loadAllProgress,
  recordDifficultyLevelCompletion,
  setSelectedDifficultyInProgress,
} from './game/progression';
import { calculateLiveGameplayScore } from './game/scoring';
import {
  cloneClosedTerritories,
  cloneGridPoints,
  createUndoSnapshot,
  popUndoSnapshot,
  pushUndoSnapshot,
  StatusTone,
  UndoSnapshot,
} from './game/undoHistory';
import {
  ChargedNode,
  ClosedTerritory,
  DifficultyMode,
  GameScreenState,
  GridPoint,
  LevelCompletionSummary,
  MoveValidationResult,
  MultiDifficultyProgressState,
} from './game/types';

export default function App() {
  const [screen, setScreen] = useState<GameScreenState>('TITLE_MENU');
  const [levelIndex, setLevelIndex] = useState(0);
  const [draftPath, setDraftPath] = useState<GridPoint[]>([]);
  const [closedTerritories, setClosedTerritories] = useState<ClosedTerritory[]>([]);
  const [remainingTime, setRemainingTime] = useState<number>(LEVELS[0].timeLimitSeconds);
  const [fractures, setFractures] = useState<number>(0);
  const [movesCount, setMovesCount] = useState<number>(0);
  const [loseReason, setLoseReason] = useState<string>('');
  const [statusMessage, setStatusMessage] = useState<string>(
    'Select an anchor peg to begin drafting.'
  );
  const [statusTone, setStatusTone] = useState<StatusTone>('neutral');
  const [undoHistory, setUndoHistory] = useState<UndoSnapshot[]>([]);
  const [redoHistory, setRedoHistory] = useState<UndoSnapshot[]>([]);
  const [showRules, setShowRules] = useState(false);
  const [hintOpen, setHintOpen] = useState(false);
  const [hintIndex, setHintIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [restartConfirmOpen, setRestartConfirmOpen] = useState(false);
  const [muted, setMuted] = useState(() => soundEngine.isMuted());
  const [musicEnabled, setMusicEnabled] = useState(() => soundEngine.isMusicEnabled());
  const [musicVolume, setMusicVolume] = useState(() => soundEngine.getMusicVolume());
  const [allProgress, setAllProgress] = useState<MultiDifficultyProgressState>(() =>
    loadAllProgress()
  );
  const [lastCompletionSummary, setLastCompletionSummary] =
    useState<LevelCompletionSummary | null>(null);
  const [stageAttemptId, setStageAttemptId] = useState(0);
  const [lastFeedback, setLastFeedback] = useState<{
    id: number;
    kind:
      | 'connect'
      | 'close_exact'
      | 'close_mismatch'
      | 'violation'
      | 'charge_arc'
      | 'undo'
      | 'redo';
    point?: GridPoint;
    undonePoint?: GridPoint;
    message?: string;
    conflictingNodes?: ChargedNode[];
  } | null>(null);

  const selectedDifficulty = allProgress.selectedDifficulty;
  const activeLevels = getLevelsForDifficulty(selectedDifficulty);
  const activeDifficultyProfile = getDifficultyProfile(selectedDifficulty);
  const activeProgress = allProgress.byDifficulty[selectedDifficulty];

  const feedbackCounterRef = useRef(0);
  const lastUrgencySecRef = useRef<number>(-1);
  const remainingTimeRef = useRef(remainingTime);
  remainingTimeRef.current = remainingTime;
  const movesCountRef = useRef(movesCount);
  movesCountRef.current = movesCount;
  const draftPathRef = useRef(draftPath);
  draftPathRef.current = draftPath;
  const closedTerritoriesRef = useRef(closedTerritories);
  closedTerritoriesRef.current = closedTerritories;
  const statusMessageRef = useRef(statusMessage);
  statusMessageRef.current = statusMessage;
  const statusToneRef = useRef(statusTone);
  statusToneRef.current = statusTone;
  const undoHistoryRef = useRef(undoHistory);
  undoHistoryRef.current = undoHistory;
  const redoHistoryRef = useRef(redoHistory);
  redoHistoryRef.current = redoHistory;
  const stageAttemptIdRef = useRef(0);
  const completionAwardedAttemptRef = useRef<number | null>(null);
  const level = activeLevels[levelIndex] ?? activeLevels[0];

  const emitFeedback = useCallback(
    (
      kind:
        | 'connect'
        | 'close_exact'
        | 'close_mismatch'
        | 'violation'
        | 'charge_arc'
        | 'undo'
        | 'redo',
      point?: GridPoint,
      message?: string,
      conflictingNodes?: ChargedNode[],
      undonePoint?: GridPoint
    ) => {
      feedbackCounterRef.current += 1;
      setLastFeedback({
        id: feedbackCounterRef.current,
        kind,
        point,
        undonePoint,
        message,
        conflictingNodes,
      });
    },
    []
  );

  const startLevel = useCallback(
    (idx: number) => {
      const targetLevel = activeLevels[idx];
      if (!targetLevel || !isLevelUnlocked(activeProgress, targetLevel.id)) {
        soundEngine.playInvalidMove(false);
        return;
      }

      const initialMessage =
        targetLevel.zones.length > 1
          ? `Enclose ${targetLevel.zones
              .map((z) => `${z.label} (${z.targetArea.toFixed(1)} u²)`)
              .join(' and ')} without duplicate charges.`
          : `Anchor a peg to begin enclosing ${targetLevel.zones[0].targetArea.toFixed(1)} u².`;

      soundEngine.unlock();
      setLevelIndex(idx);
      draftPathRef.current = [];
      setDraftPath([]);
      closedTerritoriesRef.current = [];
      setClosedTerritories([]);
      undoHistoryRef.current = [];
      setUndoHistory([]);
      redoHistoryRef.current = [];
      setRedoHistory([]);
      setRemainingTime(targetLevel.timeLimitSeconds);
      setFractures(0);
      movesCountRef.current = 0;
      setMovesCount(0);
      setLoseReason('');
      setLastCompletionSummary(null);
      setLastFeedback(null);
      stageAttemptIdRef.current += 1;
      completionAwardedAttemptRef.current = null;
      setStageAttemptId(stageAttemptIdRef.current);
      setHintOpen(false);
      setHintIndex(0);
      setShowRules(false);
      setIsPaused(false);
      setRestartConfirmOpen(false);
      statusMessageRef.current = initialMessage;
      setStatusMessage(initialMessage);
      statusToneRef.current = 'neutral';
      setStatusTone('neutral');
      lastUrgencySecRef.current = -1;
      setScreen('PLAYING');
    },
    [activeLevels, activeProgress]
  );

  const handleSelectDifficulty = useCallback(
    (difficulty: DifficultyMode) => {
      soundEngine.unlock();
      setAllProgress((prev) => setSelectedDifficultyInProgress(prev, difficulty));
      setLevelIndex(0);
      draftPathRef.current = [];
      setDraftPath([]);
      closedTerritoriesRef.current = [];
      setClosedTerritories([]);
      undoHistoryRef.current = [];
      setUndoHistory([]);
      redoHistoryRef.current = [];
      setRedoHistory([]);
      setFractures(0);
      movesCountRef.current = 0;
      setMovesCount(0);
      setHintOpen(false);
      setHintIndex(0);
      setScreen('LEVEL_SELECT');
    },
    []
  );

  const handleRequestRestart = useCallback(() => {
    if (screen === 'PLAYING') {
      setRestartConfirmOpen(true);
      setIsPaused(true);
      return;
    }
    startLevel(levelIndex);
  }, [screen, levelIndex, startLevel]);

  const handleConfirmRestart = useCallback(() => {
    startLevel(levelIndex);
  }, [levelIndex, startLevel]);

  // Lime Plaster Drying Timer Loop (pauses cleanly when paused, viewing rules, or outside PLAYING)
  useEffect(() => {
    if (screen !== 'PLAYING' || showRules || isPaused) return;

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      setRemainingTime((prev) => {
        const next = Math.max(0, prev - dt);
        const ceilSec = Math.ceil(next);
        if (ceilSec <= 10 && ceilSec >= 1 && ceilSec !== lastUrgencySecRef.current) {
          lastUrgencySecRef.current = ceilSec;
          soundEngine.playTickUrgency();
        }
        return next;
      });

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [screen, showRules, isPaused]);

  // Trigger Game Over cleanly when timer reaches 0
  useEffect(() => {
    if (screen === 'PLAYING' && remainingTime <= 0) {
      setLoseReason(
        'The lime plaster dried and hardened before all target territories were sealed.'
      );
      setStatusMessage('Plaster hardened — time expired.');
      setStatusTone('danger');
      soundEngine.playGameOver();
      setScreen('GAME_OVER');
    }
  }, [screen, remainingTime]);

  // Auto-pause safely if browser tab loses visibility while playing
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden && screen === 'PLAYING') {
        setRestartConfirmOpen(false);
        setIsPaused(true);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [screen]);

  // Unlock Web Audio on first user interaction & provide subtle button click feedback
  useEffect(() => {
    const handleGestureUnlock = () => {
      soundEngine.unlock();
    };
    const handleButtonClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const btn = target?.closest('button');
      if (!btn || btn.disabled) return;
      if (
        btn.dataset.muteToggle === 'true' ||
        btn.dataset.undoAction === 'true' ||
        btn.dataset.redoAction === 'true'
      ) {
        return;
      }
      soundEngine.playButtonClick();
    };

    window.addEventListener('pointerdown', handleGestureUnlock, { passive: true });
    window.addEventListener('keydown', handleGestureUnlock, { passive: true });
    document.addEventListener('click', handleButtonClick);
    return () => {
      window.removeEventListener('pointerdown', handleGestureUnlock);
      window.removeEventListener('keydown', handleGestureUnlock);
      document.removeEventListener('click', handleButtonClick);
    };
  }, []);

  // Synchronize atmospheric background music with gameplay, pause, rules, victory, and menu states
  useEffect(() => {
    if (
      screen === 'TITLE_MENU' ||
      screen === 'DIFFICULTY_SELECT' ||
      screen === 'LEVEL_SELECT' ||
      screen === 'GAME_OVER'
    ) {
      soundEngine.stopMusic();
      return;
    }

    if (screen === 'LEVEL_COMPLETE') {
      soundEngine.playLevelCompleteMusicTransition();
      return;
    }

    if (screen === 'PLAYING') {
      if (isPaused || showRules) {
        soundEngine.pauseMusic();
      } else if (soundEngine.getMusicStatus() === 'PAUSED') {
        soundEngine.resumeMusic();
      } else {
        soundEngine.startMusic();
      }
    }
  }, [screen, isPaused, showRules]);

  // Clean up background music scheduler on unmount
  useEffect(() => {
    return () => {
      soundEngine.stopMusic();
    };
  }, []);

  const handleToggleMute = () => {
    soundEngine.unlock();
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
    if (!next) {
      soundEngine.playButtonClick();
    }
  };

  const handleToggleMusic = useCallback(() => {
    soundEngine.unlock();
    const next = !musicEnabled;
    setMusicEnabled(next);
    soundEngine.setMusicEnabled(next);
  }, [musicEnabled]);

  const handleChangeMusicVolume = useCallback((volume: number) => {
    soundEngine.unlock();
    const clamped = Math.max(0, Math.min(100, Math.round(volume)));
    setMusicVolume(clamped);
    soundEngine.setMusicVolume(clamped);
  }, []);

  const handleToggleHint = useCallback(() => {
    if (screen !== 'PLAYING' || isPaused || showRules) return;
    setHintOpen((prev) => !prev);
  }, [screen, isPaused, showRules]);

  // Keyboard shortcut 'H' for toggling the optional hint panel
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (screen !== 'PLAYING' || isPaused || showRules) return;
      const targetEl = e.target as HTMLElement | null;
      if (targetEl?.tagName === 'INPUT' || targetEl?.tagName === 'TEXTAREA') return;
      if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        setHintOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, isPaused, showRules]);

  const handleTogglePause = useCallback(() => {
    if (screen !== 'PLAYING') return;
    if (showRules) {
      setShowRules(false);
      return;
    }
    setRestartConfirmOpen(false);
    setIsPaused((prev) => !prev);
  }, [screen, showRules]);

  const handleResumeGame = useCallback(() => {
    setRestartConfirmOpen(false);
    setIsPaused(false);
  }, []);

  const handleAttemptPoint = useCallback(
    (pt: GridPoint, isExplicitCommit: boolean): MoveValidationResult => {
      if (screen !== 'PLAYING' || isPaused) {
        return { valid: false, reason: isPaused ? 'Game is paused.' : 'Game is not active.' };
      }

      const currentDraft = draftPathRef.current;
      const currentClosed = closedTerritoriesRef.current;
      const currentMoves = movesCountRef.current;
      const validation = validateRailMove(level, currentDraft, currentClosed, pt);

      if (!validation.valid) {
        if (isExplicitCommit && validation.violationKind !== 'SAME_POINT') {
          const isChargeArc = Boolean(validation.isChargeViolation);
          soundEngine.playInvalidMove(isChargeArc);
          emitFeedback(
            isChargeArc ? 'charge_arc' : 'violation',
            pt,
            validation.reason,
            validation.conflictingNodes
          );
          const nextMsg = validation.reason ?? 'Invalid rail move.';
          statusMessageRef.current = nextMsg;
          setStatusMessage(nextMsg);
          statusToneRef.current = 'danger';
          setStatusTone('danger');

          if (isChargeArc) {
            const nextFractures = fractures + 1;
            setFractures(nextFractures);
            if (nextFractures >= level.maxFractures) {
              setLoseReason(
                validation.reason ??
                  'Identically charged nodes shorted the same rail, shattering the plaster scaffold.'
              );
              soundEngine.playGameOver();
              setScreen('GAME_OVER');
            }
          }
        }
        return validation;
      }

      // Valid move! Check if closing loop back to draftPath[0]
      const isClosing = currentDraft.length >= 3 && pointsEqual(pt, currentDraft[0]);
      if (isClosing) {
        const zone = findZoneForPoint(level, currentDraft[0]);
        if (!zone) {
          return { valid: false, reason: 'Territory outside active bay.' };
        }

        const snapshot = createUndoSnapshot({
          draftPath: currentDraft,
          closedTerritories: currentClosed,
          movesCount: currentMoves,
          statusMessage: statusMessageRef.current,
          statusTone: statusToneRef.current,
          playerPosition: currentDraft[currentDraft.length - 1],
        });
        const nextHistory = pushUndoSnapshot(undoHistoryRef.current, snapshot);
        undoHistoryRef.current = nextHistory;
        setUndoHistory(nextHistory);
        if (redoHistoryRef.current.length > 0) {
          redoHistoryRef.current = [];
          setRedoHistory([]);
        }

        const area = computePolygonArea(currentDraft);
        const isExactMatch = Math.abs(area - zone.targetArea) < 1e-6;

        const newTerritory: ClosedTerritory = {
          zoneId: zone.id,
          vertices: cloneGridPoints(currentDraft),
          area,
          isExactMatch,
        };

        const updatedTerritories = [
          ...currentClosed.filter((t) => t.zoneId !== zone.id),
          newTerritory,
        ];
        closedTerritoriesRef.current = updatedTerritories;
        setClosedTerritories(updatedTerritories);
        draftPathRef.current = [];
        setDraftPath([]);

        const nextMovesCount = currentMoves + 1;
        movesCountRef.current = nextMovesCount;
        setMovesCount(nextMovesCount);

        if (isExactMatch) {
          emitFeedback('close_exact', pt, `${zone.label} Sealed · ${area.toFixed(1)} u² ✓`);

          // Check if ALL level zones are completed with exact matches
          const allMatched = level.zones.every((z) =>
            updatedTerritories.some((ct) => ct.zoneId === z.id && ct.isExactMatch)
          );
          if (allMatched) {
            if (completionAwardedAttemptRef.current !== stageAttemptIdRef.current) {
              completionAwardedAttemptRef.current = stageAttemptIdRef.current;
              const { nextState, summary } = recordDifficultyLevelCompletion(
                allProgress,
                selectedDifficulty,
                level,
                remainingTimeRef.current,
                nextMovesCount,
                fractures
              );
              setAllProgress(nextState);
              setLastCompletionSummary(summary);
            }
            statusMessageRef.current = 'All target territories matched!';
            setStatusMessage('All target territories matched!');
            statusToneRef.current = 'success';
            setStatusTone('success');
            soundEngine.playLevelWin();
            setScreen('LEVEL_COMPLETE');
          } else {
            soundEngine.playTerritoryClosed(true);
            const remainingZones = level.zones.filter(
              (z) => !updatedTerritories.some((ct) => ct.zoneId === z.id && ct.isExactMatch)
            );
            const msg = `${zone.label} sealed (${area.toFixed(1)} u²)! Now complete ${remainingZones
              .map((z) => `${z.label} (${z.targetArea.toFixed(1)} u²)`)
              .join(', ')}.`;
            statusMessageRef.current = msg;
            setStatusMessage(msg);
            statusToneRef.current = 'success';
            setStatusTone('success');
          }
        } else {
          soundEngine.playTerritoryClosed(false);
          emitFeedback(
            'close_mismatch',
            pt,
            `${zone.label}: ${area.toFixed(1)} u² (Needs ${zone.targetArea.toFixed(1)} u²)`
          );
          const msg = `${zone.label} measured ${area.toFixed(1)} u² (needs ${zone.targetArea.toFixed(
            1
          )} u²). Click its center label or press Undo/Clear to adjust.`;
          statusMessageRef.current = msg;
          setStatusMessage(msg);
          statusToneRef.current = 'warning';
          setStatusTone('warning');
        }
        return validation;
      }

      // Extending draft path or starting fresh: push pre-move snapshot to undo stack
      const snapshot = createUndoSnapshot({
        draftPath: currentDraft,
        closedTerritories: currentClosed,
        movesCount: currentMoves,
        statusMessage: statusMessageRef.current,
        statusTone: statusToneRef.current,
        playerPosition: currentDraft.length > 0 ? currentDraft[currentDraft.length - 1] : null,
      });
      const nextHistory = pushUndoSnapshot(undoHistoryRef.current, snapshot);
      undoHistoryRef.current = nextHistory;
      setUndoHistory(nextHistory);
      if (redoHistoryRef.current.length > 0) {
        redoHistoryRef.current = [];
        setRedoHistory([]);
      }

      const nextDraft = [...currentDraft, pt];
      draftPathRef.current = nextDraft;
      setDraftPath(nextDraft);

      const nextMoves = currentMoves + 1;
      movesCountRef.current = nextMoves;
      setMovesCount(nextMoves);

      if (nextDraft.length === 1) {
        soundEngine.playNodeSelect();
      } else {
        soundEngine.playRailConnect(nextDraft.length - 1);
      }
      emitFeedback('connect', pt);

      let nextMsg = '';
      let nextTone: StatusTone = 'neutral';
      if (nextDraft.length === 1) {
        nextMsg = 'Extend rails across pegs. Return to the green start peg to seal.';
      } else if (nextDraft.length >= 3) {
        if (activeDifficultyProfile.hintMode === 'none') {
          nextMsg = 'Loop ready to close. Return to your start peg to measure.';
        } else {
          const previewArea = computePolygonArea(nextDraft);
          const zone = findZoneForPoint(level, nextDraft[0]);
          if (
            activeDifficultyProfile.hintMode === 'full' &&
            zone &&
            Math.abs(previewArea - zone.targetArea) < 1e-6
          ) {
            nextMsg = `Projected area matches ${zone.targetArea.toFixed(
              1
            )} u²! Return to the green start peg to seal.`;
            nextTone = 'success';
          } else {
            nextMsg = `Projected loop area: ${previewArea.toFixed(1)} u² (Target ${
              zone ? zone.targetArea.toFixed(1) : '—'
            } u²).`;
          }
        }
      } else {
        nextMsg = 'Select at least 3 pegs before closing the planimeter loop.';
      }

      statusMessageRef.current = nextMsg;
      setStatusMessage(nextMsg);
      statusToneRef.current = nextTone;
      setStatusTone(nextTone);

      return validation;
    },
    [
      screen,
      isPaused,
      level,
      fractures,
      allProgress,
      selectedDifficulty,
      activeDifficultyProfile.hintMode,
      emitFeedback,
    ]
  );

  const handleUndoLastSegment = useCallback(() => {
    if (screen !== 'PLAYING' || isPaused) return;
    const popped = popUndoSnapshot(undoHistoryRef.current);
    if (!popped) return;

    const currentDraft = draftPathRef.current;
    const currentClosed = closedTerritoriesRef.current;
    const undonePoint =
      currentDraft.length > 0
        ? currentDraft[currentDraft.length - 1]
        : popped.previous.draftPath.length > 0
          ? popped.previous.draftPath[0]
          : undefined;

    // Push current state onto Redo stack before restoring previous state
    const redoSnap = createUndoSnapshot({
      draftPath: currentDraft,
      closedTerritories: currentClosed,
      movesCount: movesCountRef.current,
      statusMessage: statusMessageRef.current,
      statusTone: statusToneRef.current,
      playerPosition:
        currentDraft.length > 0
          ? currentDraft[currentDraft.length - 1]
          : popped.previous.draftPath.length > 0
            ? popped.previous.draftPath[0]
            : null,
    });
    const nextRedo = pushUndoSnapshot(redoHistoryRef.current, redoSnap);
    redoHistoryRef.current = nextRedo;
    setRedoHistory(nextRedo);

    undoHistoryRef.current = popped.remaining;
    setUndoHistory(popped.remaining);

    const restoredDraft = cloneGridPoints(popped.previous.draftPath);
    const restoredClosed = cloneClosedTerritories(popped.previous.closedTerritories);

    draftPathRef.current = restoredDraft;
    setDraftPath(restoredDraft);
    closedTerritoriesRef.current = restoredClosed;
    setClosedTerritories(restoredClosed);
    movesCountRef.current = popped.previous.movesCount;
    setMovesCount(popped.previous.movesCount);
    statusMessageRef.current = popped.previous.statusMessage;
    setStatusMessage(popped.previous.statusMessage);
    statusToneRef.current = popped.previous.statusTone;
    setStatusTone(popped.previous.statusTone);

    soundEngine.playUndo();
    emitFeedback(
      'undo',
      popped.previous.playerPosition ?? undefined,
      'Previous move undone',
      undefined,
      undonePoint
    );
  }, [screen, isPaused, emitFeedback]);

  const handleRedoLastMove = useCallback(() => {
    if (screen !== 'PLAYING' || isPaused) return;
    const popped = popUndoSnapshot(redoHistoryRef.current);
    if (!popped) return;

    const currentDraft = draftPathRef.current;
    const currentClosed = closedTerritoriesRef.current;

    // Push current state back onto Undo stack before restoring redone state
    const undoSnap = createUndoSnapshot({
      draftPath: currentDraft,
      closedTerritories: currentClosed,
      movesCount: movesCountRef.current,
      statusMessage: statusMessageRef.current,
      statusTone: statusToneRef.current,
      playerPosition: currentDraft.length > 0 ? currentDraft[currentDraft.length - 1] : null,
    });
    const nextUndo = pushUndoSnapshot(undoHistoryRef.current, undoSnap);
    undoHistoryRef.current = nextUndo;
    setUndoHistory(nextUndo);

    redoHistoryRef.current = popped.remaining;
    setRedoHistory(popped.remaining);

    const restoredDraft = cloneGridPoints(popped.previous.draftPath);
    const restoredClosed = cloneClosedTerritories(popped.previous.closedTerritories);

    draftPathRef.current = restoredDraft;
    setDraftPath(restoredDraft);
    closedTerritoriesRef.current = restoredClosed;
    setClosedTerritories(restoredClosed);
    movesCountRef.current = popped.previous.movesCount;
    setMovesCount(popped.previous.movesCount);
    statusMessageRef.current = popped.previous.statusMessage;
    setStatusMessage(popped.previous.statusMessage);
    statusToneRef.current = popped.previous.statusTone;
    setStatusTone(popped.previous.statusTone);

    soundEngine.playRedo();
    const targetPos =
      popped.previous.playerPosition ??
      (restoredDraft.length > 0 ? restoredDraft[restoredDraft.length - 1] : undefined);
    emitFeedback(
      'redo',
      targetPos ?? undefined,
      'Move restored',
      undefined,
      currentDraft.length > 0 ? currentDraft[currentDraft.length - 1] : undefined
    );
  }, [screen, isPaused, emitFeedback]);

  const handleClearDraft = useCallback(() => {
    if (screen !== 'PLAYING' || isPaused) return;
    const currentDraft = draftPathRef.current;
    const currentClosed = closedTerritoriesRef.current;
    if (currentDraft.length === 0 && currentClosed.length === 0) return;

    const snapshot = createUndoSnapshot({
      draftPath: currentDraft,
      closedTerritories: currentClosed,
      movesCount: movesCountRef.current,
      statusMessage: statusMessageRef.current,
      statusTone: statusToneRef.current,
      playerPosition: currentDraft.length > 0 ? currentDraft[currentDraft.length - 1] : null,
    });
    const nextHistory = pushUndoSnapshot(undoHistoryRef.current, snapshot);
    undoHistoryRef.current = nextHistory;
    setUndoHistory(nextHistory);
    if (redoHistoryRef.current.length > 0) {
      redoHistoryRef.current = [];
      setRedoHistory([]);
    }

    soundEngine.playUndo();
    if (currentDraft.length > 0) {
      draftPathRef.current = [];
      setDraftPath([]);
      statusMessageRef.current = 'Active draft path cleared.';
      setStatusMessage('Active draft path cleared.');
    } else {
      const hasMismatch = currentClosed.some((ct) => !ct.isExactMatch);
      if (hasMismatch) {
        const filtered = currentClosed.filter((ct) => ct.isExactMatch);
        closedTerritoriesRef.current = filtered;
        setClosedTerritories(filtered);
        statusMessageRef.current = 'Cleared mismatched territory loop.';
        setStatusMessage('Cleared mismatched territory loop.');
      } else {
        closedTerritoriesRef.current = [];
        setClosedTerritories([]);
        statusMessageRef.current = 'Cleared enclosed territories.';
        setStatusMessage('Cleared enclosed territories.');
      }
    }
    statusToneRef.current = 'neutral';
    setStatusTone('neutral');
  }, [screen, isPaused]);

  const handleClearZone = useCallback(
    (zoneId: string) => {
      if (screen !== 'PLAYING' || isPaused) return;
      const currentClosed = closedTerritoriesRef.current;
      if (!currentClosed.some((ct) => ct.zoneId === zoneId)) return;

      const currentDraft = draftPathRef.current;
      const snapshot = createUndoSnapshot({
        draftPath: currentDraft,
        closedTerritories: currentClosed,
        movesCount: movesCountRef.current,
        statusMessage: statusMessageRef.current,
        statusTone: statusToneRef.current,
        playerPosition: currentDraft.length > 0 ? currentDraft[currentDraft.length - 1] : null,
      });
      const nextHistory = pushUndoSnapshot(undoHistoryRef.current, snapshot);
      undoHistoryRef.current = nextHistory;
      setUndoHistory(nextHistory);
      if (redoHistoryRef.current.length > 0) {
        redoHistoryRef.current = [];
        setRedoHistory([]);
      }

      soundEngine.playUndo();
      const filtered = currentClosed.filter((ct) => ct.zoneId !== zoneId);
      closedTerritoriesRef.current = filtered;
      setClosedTerritories(filtered);
      statusMessageRef.current = 'Territory cleared. Draft a new loop in this bay.';
      setStatusMessage('Territory cleared. Draft a new loop in this bay.');
      statusToneRef.current = 'neutral';
      setStatusTone('neutral');
    },
    [screen, isPaused]
  );

  // Compute live deterministic level score and saved best score
  const liveScoreBreakdown = calculateLiveGameplayScore({
    difficulty: selectedDifficulty,
    level,
    closedTerritories,
    movesCount,
    fractures,
  });
  const currentScore =
    screen === 'LEVEL_COMPLETE' && lastCompletionSummary
      ? lastCompletionSummary.score
      : liveScoreBreakdown.score;
  const bestLevelScore = getLevelRecord(activeProgress, level.id).bestScore;

  // Compute contextual hint payload for the current level, zone, and puzzle state
  const hintPayload = getContextualHints(
    level,
    selectedDifficulty,
    draftPath,
    closedTerritories
  );

  // Reset hint step back to first clue automatically when advancing from one bay to another
  const activeHintZoneLabel = hintPayload.zoneLabel;
  useEffect(() => {
    setHintIndex(0);
  }, [activeHintZoneLabel, level.id, selectedDifficulty]);

  // Determine current guided hint (only active in Easy Mode where hintMode === 'full')
  const currentGuidance = (() => {
    if (activeDifficultyProfile.hintMode !== 'full' || !level.guidanceSteps) return null;
    if (draftPath.length === 0 && closedTerritories.length === 0) {
      return level.guidanceSteps[0];
    }
    if (draftPath.length > 0 && draftPath.length < 3) {
      return level.guidanceSteps[1];
    }
    return level.guidanceSteps[2];
  })();

  if (screen === 'TITLE_MENU') {
    return (
      <TitleScreen
        selectedDifficulty={selectedDifficulty}
        levels={activeLevels}
        progress={activeProgress}
        muted={muted}
        musicEnabled={musicEnabled}
        musicVolume={musicVolume}
        onToggleMute={handleToggleMute}
        onToggleMusic={handleToggleMusic}
        onChangeMusicVolume={handleChangeMusicVolume}
        onStartLevel={startLevel}
        onOpenDifficultySelect={() => setScreen('DIFFICULTY_SELECT')}
        onOpenLevelSelect={() => setScreen('LEVEL_SELECT')}
      />
    );
  }

  if (screen === 'DIFFICULTY_SELECT') {
    return (
      <DifficultySelectScreen
        allProgress={allProgress}
        muted={muted}
        musicEnabled={musicEnabled}
        onToggleMute={handleToggleMute}
        onToggleMusic={handleToggleMusic}
        onSelectDifficulty={handleSelectDifficulty}
        onBackToMainMenu={() => setScreen('TITLE_MENU')}
      />
    );
  }

  if (screen === 'LEVEL_SELECT') {
    return (
      <LevelSelectScreen
        difficulty={selectedDifficulty}
        levels={activeLevels}
        progress={activeProgress}
        muted={muted}
        musicEnabled={musicEnabled}
        onToggleMute={handleToggleMute}
        onToggleMusic={handleToggleMusic}
        onSelectLevel={startLevel}
        onChangeDifficulty={() => setScreen('DIFFICULTY_SELECT')}
        onBackToMainMenu={() => setScreen('TITLE_MENU')}
      />
    );
  }

  return (
    <motion.div
      key={`stage-${selectedDifficulty}-${level.id}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.28, ease: 'easeOut' }}
      className="min-h-screen w-full bg-[#14110f] text-[#f4ede2] flex flex-col"
    >
      <GameHUD
        selectedDifficulty={selectedDifficulty}
        levels={activeLevels}
        hintMode={activeDifficultyProfile.hintMode}
        level={level}
        totalLevels={activeLevels.length}
        unlockedLevelIds={activeProgress.unlockedLevelIds}
        draftPath={draftPath}
        closedTerritories={closedTerritories}
        remainingTime={remainingTime}
        fractures={fractures}
        movesCount={movesCount}
        currentScore={currentScore}
        bestScore={bestLevelScore}
        scoreMeta={liveScoreBreakdown}
        canUndo={undoHistory.length > 0}
        undoCount={undoHistory.length}
        canRedo={redoHistory.length > 0}
        redoCount={redoHistory.length}
        isPaused={isPaused}
        hintOpen={hintOpen}
        statusMessage={statusMessage}
        statusTone={statusTone}
        muted={muted}
        musicEnabled={musicEnabled}
        musicVolume={musicVolume}
        onToggleMute={handleToggleMute}
        onToggleMusic={handleToggleMusic}
        onChangeMusicVolume={handleChangeMusicVolume}
        onToggleHint={handleToggleHint}
        onTogglePause={handleTogglePause}
        onUndo={handleUndoLastSegment}
        onRedo={handleRedoLastMove}
        onClear={handleClearDraft}
        onRestart={handleRequestRestart}
        onOpenRules={() => setShowRules(true)}
        onOpenDifficultySelect={() => setScreen('DIFFICULTY_SELECT')}
        onOpenLevelSelect={() => setScreen('LEVEL_SELECT')}
        onSelectLevel={startLevel}
        onReturnToTitle={() => setScreen('TITLE_MENU')}
      />

      {/* Main Playable 2D Canvas Stage */}
      <main className="flex-1 flex flex-col gap-2.5 p-4 pt-3 max-w-[1440px] w-full mx-auto">
        {currentGuidance && (
          <div className="px-4 py-2 rounded-lg bg-[#1e1a16] border border-[#d4a34a]/15 flex items-center justify-between gap-4 text-xs text-[#e5d9c6]">
            <span>
              <strong className="text-[#eab85d] font-semibold">Apprentice Guide:</strong>{' '}
              {currentGuidance}
            </span>
          </div>
        )}

        <div className="relative flex-1 min-h-[320px] sm:min-h-[430px] lg:min-h-[480px] flex">
          <PlanimeterCanvas
            level={level}
            attemptId={stageAttemptId}
            hintMode={activeDifficultyProfile.hintMode}
            draftPath={draftPath}
            closedTerritories={closedTerritories}
            remainingTime={remainingTime}
            isPlaying={screen === 'PLAYING' && !showRules && !isPaused}
            onAttemptPoint={handleAttemptPoint}
            onUndoLastSegment={handleUndoLastSegment}
            onRedoLastMove={handleRedoLastMove}
            onClearDraft={handleClearDraft}
            onRestartLevel={handleRequestRestart}
            onTogglePause={handleTogglePause}
            onClearZone={handleClearZone}
            lastFeedback={lastFeedback}
          />
        </div>

        {/* Clean Unboxed Symbol Legend Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-4 px-2 py-1 text-xs text-[#b5a792]">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#2563EB] text-white font-mono text-[10px] font-bold">
                +
              </span>
              <span>Cobalt Node</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-flex items-center justify-center w-4 h-4 rotate-45 bg-[#DC4C3E] text-white font-mono text-[10px] font-bold">
                <span className="-rotate-45">−</span>
              </span>
              <span>Vermilion Node</span>
            </span>
            {level.chargedNodes.some((n) => n.charge === 'AMBER') && (
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-flex items-center justify-center w-4 h-4 rounded bg-[#D97706] text-white font-mono text-[10px] font-bold">
                  ⚡
                </span>
                <span>Amber Node</span>
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-3.5 h-3.5 rounded-sm bg-[#3B2D26] border border-[#9C7A54]" />
              <span>Plaster-Mosaic Boss (Blocked)</span>
            </span>
          </div>

          <span className="text-[#9e907c]">
            {level.strictLoopChargeRule
              ? 'Master Rule: Identical charges may not touch the same rail or circuit'
              : 'Rule: Identical charges may not touch the same straight rail'}
          </span>
        </footer>
      </main>

      <HintPanel
        open={hintOpen && screen === 'PLAYING' && !isPaused && !showRules}
        levelId={level.id}
        levelTitle={level.title}
        hintPayload={hintPayload}
        hintIndex={hintIndex}
        onPrevHint={() => setHintIndex((i) => Math.max(0, i - 1))}
        onNextHint={() =>
          setHintIndex((i) => Math.min(hintPayload.hints.length - 1, i + 1))
        }
        onClose={() => setHintOpen(false)}
      />

      <AnimatePresence>
        {screen === 'PLAYING' && isPaused && (
          <PauseModal
            key={restartConfirmOpen ? 'pause-confirm' : 'pause-menu'}
            level={level}
            remainingTime={remainingTime}
            movesCount={movesCount}
            muted={muted}
            musicEnabled={musicEnabled}
            musicVolume={musicVolume}
            initialConfirmRestart={restartConfirmOpen}
            onResume={handleResumeGame}
            onConfirmRestart={handleConfirmRestart}
            onOpenHowToPlay={() => setShowRules(true)}
            onReturnToMainMenu={() => {
              setIsPaused(false);
              setRestartConfirmOpen(false);
              setScreen('TITLE_MENU');
            }}
            onToggleMute={handleToggleMute}
            onToggleMusic={handleToggleMusic}
            onChangeMusicVolume={handleChangeMusicVolume}
          />
        )}
      </AnimatePresence>

      {showRules && (
        <RulesModal
          level={level}
          closeLabel={isPaused ? 'Back to Pause Menu' : 'Resume Drafting'}
          onClose={() => setShowRules(false)}
        />
      )}

      {(screen === 'LEVEL_COMPLETE' || screen === 'GAME_OVER') && (
        <EndModal
          outcome={screen === 'LEVEL_COMPLETE' ? 'WIN' : 'LOSE'}
          selectedDifficulty={selectedDifficulty}
          level={level}
          hasNextLevel={levelIndex < activeLevels.length - 1}
          loseReason={loseReason}
          remainingTime={remainingTime}
          movesCount={movesCount}
          closedTerritories={closedTerritories}
          completionSummary={lastCompletionSummary}
          onRestartLevel={handleConfirmRestart}
          onNextLevel={() => startLevel(levelIndex + 1)}
          onOpenLevelSelect={() => setScreen('LEVEL_SELECT')}
          onReturnToTitle={() => setScreen('TITLE_MENU')}
        />
      )}
    </motion.div>
  );
}
