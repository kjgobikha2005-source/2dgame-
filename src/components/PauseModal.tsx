import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  Home,
  Music,
  Pause,
  Play,
  RotateCcw,
  TriangleAlert,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { LevelConfig } from '../game/types';

interface PauseModalProps {
  level: LevelConfig;
  remainingTime: number;
  movesCount: number;
  muted: boolean;
  musicEnabled: boolean;
  musicVolume: number;
  initialConfirmRestart?: boolean;
  onResume: () => void;
  onConfirmRestart: () => void;
  onOpenHowToPlay: () => void;
  onReturnToMainMenu: () => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onChangeMusicVolume: (volume: number) => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  level,
  remainingTime,
  movesCount,
  muted,
  musicEnabled,
  musicVolume,
  initialConfirmRestart = false,
  onResume,
  onConfirmRestart,
  onOpenHowToPlay,
  onReturnToMainMenu,
  onToggleMute,
  onToggleMusic,
  onChangeMusicVolume,
}) => {
  const [confirmingRestart, setConfirmingRestart] = useState(initialConfirmRestart);

  const minutes = Math.floor(Math.max(0, remainingTime) / 60);
  const seconds = Math.floor(Math.max(0, remainingTime) % 60);
  const formattedTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0d0b09]/75 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-menu-title"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 8 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-md rounded-2xl border border-[#d4a34a]/35 bg-gradient-to-b from-[#211b16] to-[#171310] p-6 sm:p-7 text-[#f4ede2] shadow-[0_24px_70px_rgba(0,0,0,0.75)]"
      >
        <AnimatePresence mode="wait">
          {!confirmingRestart ? (
            <motion.div
              key="pause-main"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.15 }}
            >
              {/* Header */}
              <div className="flex items-center gap-3 pb-4 border-b border-[#d4a34a]/15">
                <div className="w-10 h-10 rounded-xl border border-[#d4a34a]/35 bg-[#2a221b] flex items-center justify-center text-[#eab85d] shrink-0">
                  <Pause className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-[#b5a792] truncate">
                    Level {level.id} · {level.title}
                  </p>
                  <h2
                    id="pause-menu-title"
                    className="font-display text-2xl font-bold text-[#f4ede2]"
                  >
                    Game Paused
                  </h2>
                </div>
              </div>

              {/* Preserved State Snapshot */}
              <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-[#d4a34a]/15 bg-[#14110f]/75 px-4 py-3 text-xs">
                <div>
                  <span className="text-[#9e907c] block">Plaster Timer</span>
                  <span className="font-mono text-sm font-semibold text-[#eab85d] tabular-nums">
                    {formattedTime}
                  </span>
                </div>
                <div>
                  <span className="text-[#9e907c] block">Moves Preserved</span>
                  <span className="font-mono text-sm font-semibold text-[#f4ede2] tabular-nums">
                    {movesCount} {movesCount === 1 ? 'move' : 'moves'}
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="mt-5 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={onResume}
                  className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-xl bg-gradient-to-b from-[#f1c77a] via-[#eab85d] to-[#c79133] text-[#14110f] text-sm font-bold tracking-wide hover:brightness-105 active:scale-[0.99] transition-all cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-[#14110f]" aria-hidden="true" />
                  <span>RESUME GAME</span>
                </button>

                <button
                  type="button"
                  onClick={() => setConfirmingRestart(true)}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-[#d4a34a]/30 bg-[#231d17] text-[#f4ede2] text-sm font-semibold hover:border-[#eab85d] hover:bg-[#2c241d] transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4 text-[#eab85d]" aria-hidden="true" />
                  <span>RESTART LEVEL</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenHowToPlay}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-[#d4a34a]/30 bg-[#231d17] text-[#f4ede2] text-sm font-semibold hover:border-[#eab85d] hover:bg-[#2c241d] transition-colors cursor-pointer"
                >
                  <BookOpen className="w-4 h-4 text-[#eab85d]" aria-hidden="true" />
                  <span>HOW TO PLAY</span>
                </button>

                {/* Music Volume & Toggle Card */}
                <div className="rounded-xl border border-[#d4a34a]/20 bg-[#14110f]/75 px-4 py-3 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#e5d9c6]">
                      <Music className="w-3.5 h-3.5 text-[#eab85d]" aria-hidden="true" />
                      <span>Background Music</span>
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] text-[#9e907c] tabular-nums">
                        {muted
                          ? 'Muted'
                          : !musicEnabled
                            ? 'Off'
                            : `Paused · ${musicVolume}%`}
                      </span>
                      <button
                        type="button"
                        onClick={onToggleMusic}
                        className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer ${
                          musicEnabled && !muted
                            ? 'border-[#eab85d]/50 bg-[#eab85d]/20 text-[#eab85d]'
                            : 'border-[#d4a34a]/25 bg-[#231d17] text-[#b5a792]'
                        }`}
                      >
                        {musicEnabled ? 'ON' : 'OFF'}
                      </button>
                    </div>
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    data-mute-toggle="true"
                    onClick={onToggleMute}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#d4a34a]/25 bg-[#1b1612] text-[#e5d9c6] text-xs font-semibold hover:border-[#eab85d]/60 transition-colors cursor-pointer"
                  >
                    {muted ? (
                      <VolumeX className="w-4 h-4 text-[#f87171]" aria-hidden="true" />
                    ) : (
                      <Volume2 className="w-4 h-4 text-[#2fa37c]" aria-hidden="true" />
                    )}
                    <span>{muted ? 'MUTE: ON' : 'SOUND: ON'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={onReturnToMainMenu}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#d4a34a]/25 bg-[#1b1612] text-[#e5d9c6] text-xs font-semibold hover:border-[#eab85d]/60 transition-colors cursor-pointer"
                  >
                    <Home className="w-4 h-4 text-[#b5a792]" aria-hidden="true" />
                    <span>MAIN MENU</span>
                  </button>
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="pause-confirm-restart"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.15 }}
            >
              <div className="flex items-center gap-3 pb-4 border-b border-[#d4a34a]/15">
                <div className="w-10 h-10 rounded-xl border border-[#e05a47]/40 bg-[#2b1815] flex items-center justify-center text-[#fca5a5] shrink-0">
                  <TriangleAlert className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs text-[#b5a792]">
                    Level {level.id} · {level.title}
                  </p>
                  <h2
                    id="pause-menu-title"
                    className="font-display text-xl font-bold text-[#f4ede2]"
                  >
                    Confirm Level Restart
                  </h2>
                </div>
              </div>

              <p className="mt-4 text-sm text-[#c7baa6] leading-relaxed">
                Restarting will clear all connected brass rails, reset your enclosed area and move
                count, and restore the lime plaster curing timer to {level.timeLimitSeconds} seconds.
              </p>

              <div className="mt-6 flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={() => setConfirmingRestart(false)}
                  className="flex-1 px-4 py-2.5 rounded-xl border border-[#d4a34a]/30 bg-[#231d17] text-sm font-semibold text-[#e5d9c6] hover:bg-[#2c241d] transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={onConfirmRestart}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#e05a47] text-white text-sm font-semibold hover:bg-[#eb6b59] transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>Restart Level</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
};
