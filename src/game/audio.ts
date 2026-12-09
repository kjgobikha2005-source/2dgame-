const SESSION_MUTE_KEY = 'plaster_planimeter_muted';
const SESSION_MUSIC_ENABLED_KEY = 'plaster_planimeter_music_enabled';
const SESSION_MUSIC_VOLUME_KEY = 'plaster_planimeter_music_volume';

export type MusicPlaybackStatus = 'STOPPED' | 'PLAYING' | 'PAUSED' | 'VICTORY';

// Renaissance D Dorian contemplative chord progression (frequencies in Hz)
const DORIAN_PROGRESSION: { bass: number; pad: number[]; arp: number[] }[] = [
  {
    // Dm9: D3 + A3/F4/C5/E5
    bass: 146.83,
    pad: [220.0, 261.63, 329.63],
    arp: [293.66, 349.23, 440.0, 523.25, 659.25, 440.0],
  },
  {
    // Cmaj7: C3 + G3/E4/B4
    bass: 130.81,
    pad: [196.0, 246.94, 329.63],
    arp: [261.63, 329.63, 392.0, 493.88, 587.33, 392.0],
  },
  {
    // Gm7: G2 + D4/F4/Bb4
    bass: 98.0,
    pad: [174.61, 233.08, 293.66],
    arp: [233.08, 293.66, 349.23, 440.0, 587.33, 349.23],
  },
  {
    // Asus4 -> A7: A2 + E4/G4/C#5 (mysterious modal lift)
    bass: 110.0,
    pad: [196.0, 246.94, 329.63],
    arp: [220.0, 293.66, 329.63, 440.0, 523.25, 329.63],
  },
];

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;

  private muted: boolean = false;
  private musicEnabled: boolean = true;
  private musicVolume: number = 45; // 0 to 100
  private musicStatus: MusicPlaybackStatus = 'STOPPED';
  private userUnlocked: boolean = false;

  private lastPlayedAt: Map<string, number> = new Map();
  private musicTimerId: number | null = null;
  private musicStep: number = 0;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        this.muted = window.sessionStorage.getItem(SESSION_MUTE_KEY) === 'true';
        const storedMusicEnabled = window.sessionStorage.getItem(SESSION_MUSIC_ENABLED_KEY);
        this.musicEnabled = storedMusicEnabled === null ? true : storedMusicEnabled === 'true';
        const storedVol = window.sessionStorage.getItem(SESSION_MUSIC_VOLUME_KEY);
        if (storedVol !== null) {
          const parsed = Number(storedVol);
          if (!Number.isNaN(parsed)) {
            this.musicVolume = Math.max(0, Math.min(100, Math.round(parsed)));
          }
        }
      } catch {
        this.muted = false;
        this.musicEnabled = true;
        this.musicVolume = 45;
      }
    }
  }

  private ensureContext(allowWhenMuted = false): AudioContext | null {
    if (this.muted && !allowWhenMuted) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;

      this.ctx = new AudioCtx();
      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-16, this.ctx.currentTime);
      compressor.knee.setValueAtTime(18, this.ctx.currentTime);
      compressor.ratio.setValueAtTime(4, this.ctx.currentTime);
      compressor.attack.setValueAtTime(0.005, this.ctx.currentTime);
      compressor.release.setValueAtTime(0.15, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.muted ? 0 : 0.9, this.ctx.currentTime);

      // Dedicated SFX sub-bus (keeps sound effects bright & clear above music)
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.setValueAtTime(1.0, this.ctx.currentTime);
      this.sfxGain.connect(this.masterGain);

      // Dedicated Music sub-bus with warm low-pass chamber filter
      this.musicFilter = this.ctx.createBiquadFilter();
      this.musicFilter.type = 'lowpass';
      this.musicFilter.frequency.setValueAtTime(1250, this.ctx.currentTime);
      this.musicFilter.Q.setValueAtTime(0.6, this.ctx.currentTime);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.setValueAtTime(0, this.ctx.currentTime);

      this.musicFilter.connect(this.musicGain);
      this.musicGain.connect(this.masterGain);

      this.masterGain.connect(compressor);
      compressor.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  private getSfxOutput(): { ctx: AudioContext; out: AudioNode } | null {
    const ctx = this.ensureContext(false);
    if (!ctx || !this.sfxGain) return null;
    return { ctx, out: this.sfxGain };
  }

  private canPlay(channel: string, minGapMs: number): boolean {
    const now = performance.now();
    const prev = this.lastPlayedAt.get(channel) ?? 0;
    if (now - prev < minGapMs) {
      return false;
    }
    this.lastPlayedAt.set(channel, now);
    return true;
  }

  private computeTargetMusicGain(): number {
    if (this.muted || !this.musicEnabled || this.musicVolume <= 0) {
      return 0;
    }
    // Keep background music gentle (max 0.25) so SFX & player concentration stay clear
    return (this.musicVolume / 100) * 0.25;
  }

  private rampMusicGain(target: number, timeConstantSec: number): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setTargetAtTime(target, now, timeConstantSec);
  }

  private clearMusicScheduler(): void {
    if (this.musicTimerId !== null && typeof window !== 'undefined') {
      window.clearInterval(this.musicTimerId);
      this.musicTimerId = null;
    }
  }

  private scheduleMusicBeat(): void {
    if (this.musicStatus !== 'PLAYING' || !this.ctx || !this.musicFilter) return;
    if (this.muted || !this.musicEnabled || this.musicVolume <= 0) return;

    const ctx = this.ctx;
    const out = this.musicFilter;
    const now = ctx.currentTime;

    const barIndex = Math.floor(this.musicStep / 6) % DORIAN_PROGRESSION.length;
    const beatInBar = this.musicStep % 6;
    const chord = DORIAN_PROGRESSION[barIndex];

    // On beat 0 of every bar: lay down warm Renaissance organ/string drone pad + bass
    if (beatInBar === 0) {
      const bassOsc = ctx.createOscillator();
      const bassGain = ctx.createGain();
      bassOsc.type = 'sine';
      bassOsc.frequency.setValueAtTime(chord.bass, now);
      bassGain.gain.setValueAtTime(0.001, now);
      bassGain.gain.linearRampToValueAtTime(0.28, now + 0.7);
      bassGain.gain.exponentialRampToValueAtTime(0.001, now + 4.3);
      bassOsc.connect(bassGain);
      bassGain.connect(out);
      bassOsc.start(now);
      bassOsc.stop(now + 4.4);

      chord.pad.forEach((freq, idx) => {
        const padOsc = ctx.createOscillator();
        const padGain = ctx.createGain();
        padOsc.type = idx % 2 === 0 ? 'triangle' : 'sine';
        // Subtle warm Renaissance ensemble detune
        padOsc.frequency.setValueAtTime(freq * (idx === 1 ? 1.0015 : 0.9985), now);
        padGain.gain.setValueAtTime(0.001, now);
        padGain.gain.linearRampToValueAtTime(0.11, now + 0.9);
        padGain.gain.exponentialRampToValueAtTime(0.001, now + 4.4);
        padOsc.connect(padGain);
        padGain.connect(out);
        padOsc.start(now);
        padOsc.stop(now + 4.5);
      });
    }

    // Gentle sparse lute/harp arpeggio note on every step
    const arpFreq = chord.arp[beatInBar % chord.arp.length];
    const luteOsc = ctx.createOscillator();
    const luteGain = ctx.createGain();
    luteOsc.type = 'triangle';
    luteOsc.frequency.setValueAtTime(arpFreq, now);

    // Slight dynamic contour across the 6-beat measure
    const accent = beatInBar === 0 || beatInBar === 3 ? 0.14 : 0.095;
    luteGain.gain.setValueAtTime(0.001, now);
    luteGain.gain.linearRampToValueAtTime(accent, now + 0.025);
    luteGain.gain.exponentialRampToValueAtTime(0.001, now + 1.05);

    luteOsc.connect(luteGain);
    luteGain.connect(out);
    luteOsc.start(now);
    luteOsc.stop(now + 1.1);

    this.musicStep += 1;
  }

  private startSchedulerIfNeeded(): void {
    if (this.musicTimerId !== null || typeof window === 'undefined') return;
    // Play immediately then tick every 740ms (~81 BPM calm chamber pulse)
    this.scheduleMusicBeat();
    this.musicTimerId = window.setInterval(() => {
      this.scheduleMusicBeat();
    }, 740);
  }

  /**
   * Unlocks Web Audio safely inside a user gesture without producing sound.
   */
  public unlock(): void {
    this.userUnlocked = true;
    this.ensureContext(true);
  }

  public isUserUnlocked(): boolean {
    return this.userUnlocked;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem(SESSION_MUTE_KEY, String(muted));
      } catch {
        // Ignore storage restrictions
      }
    }
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.9, now, 0.025);
    }
    if (this.musicStatus === 'PLAYING') {
      this.rampMusicGain(this.computeTargetMusicGain(), 0.2);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  // --- Music Control API ---

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem(SESSION_MUSIC_ENABLED_KEY, String(enabled));
      } catch {
        // Ignore storage restrictions
      }
    }
    if (!this.ctx || !this.musicGain) return;
    if (this.musicStatus === 'PLAYING') {
      if (enabled) {
        this.startSchedulerIfNeeded();
        this.rampMusicGain(this.computeTargetMusicGain(), 0.35);
      } else {
        this.rampMusicGain(0, 0.25);
      }
    }
  }

  public isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  public setMusicVolume(volumePercent: number): void {
    const clamped = Math.max(0, Math.min(100, Math.round(volumePercent)));
    this.musicVolume = clamped;
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem(SESSION_MUSIC_VOLUME_KEY, String(clamped));
      } catch {
        // Ignore storage restrictions
      }
    }
    if (this.musicStatus === 'PLAYING') {
      this.rampMusicGain(this.computeTargetMusicGain(), 0.08);
    }
  }

  public getMusicVolume(): number {
    return this.musicVolume;
  }

  public getMusicStatus(): MusicPlaybackStatus {
    return this.musicStatus;
  }

  /**
   * Starts background music smoothly with fade-in if user has interacted.
   * Safe against duplicate tracks (no-op if already playing).
   */
  public startMusic(): void {
    if (!this.userUnlocked) return;
    if (this.musicStatus === 'PLAYING') {
      this.rampMusicGain(this.computeTargetMusicGain(), 0.35);
      return;
    }

    const ctx = this.ensureContext(true);
    if (!ctx) return;

    this.musicStatus = 'PLAYING';
    this.clearMusicScheduler();
    this.startSchedulerIfNeeded();
    // Gentle 1.1s smooth fade-in
    this.rampMusicGain(this.computeTargetMusicGain(), 0.55);
  }

  /**
   * Pauses background music smoothly with fade-out and halts scheduler.
   */
  public pauseMusic(): void {
    if (this.musicStatus !== 'PLAYING') return;
    this.musicStatus = 'PAUSED';
    this.clearMusicScheduler();
    this.rampMusicGain(0, 0.22);
  }

  /**
   * Resumes background music smoothly from where it paused.
   */
  public resumeMusic(): void {
    if (!this.userUnlocked) return;
    if (this.musicStatus === 'PLAYING') return;

    const ctx = this.ensureContext(true);
    if (!ctx) return;

    this.musicStatus = 'PLAYING';
    this.clearMusicScheduler();
    this.startSchedulerIfNeeded();
    this.rampMusicGain(this.computeTargetMusicGain(), 0.45);
  }

  /**
   * Stops background music smoothly (e.g., returning to Main Menu or Game Over).
   */
  public stopMusic(): void {
    this.musicStatus = 'STOPPED';
    this.musicStep = 0;
    this.clearMusicScheduler();
    this.rampMusicGain(0, 0.3);
  }

  /**
   * Level Completion musical transition: fades out the contemplative Dorian loop
   * and blooms a warm D Major / Lydian Renaissance resolution chord.
   */
  public playLevelCompleteMusicTransition(): void {
    this.musicStatus = 'VICTORY';
    this.clearMusicScheduler();
    this.rampMusicGain(0, 0.25);

    if (this.muted || !this.musicEnabled || this.musicVolume <= 0) return;
    const ctx = this.ensureContext(true);
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const vol = (this.musicVolume / 100) * 0.16;
    const victoryChord = [146.83, 220.0, 293.66, 369.99, 440.0, 587.33]; // D major luminous pad

    victoryChord.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.06;

      osc.type = idx < 2 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(vol * (idx < 2 ? 0.8 : 0.55), start + 0.35);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 2.8);

      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(start);
      osc.stop(start + 2.9);
    });
  }

  // --- Sound Effects (SFX) ---

  public playButtonClick(): void {
    if (!this.canPlay('button', 45)) return;
    const audio = this.getSfxOutput();
    if (!audio) return;
    const { ctx, out } = audio;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(410, now + 0.038);

    gain.gain.setValueAtTime(0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.042);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.048);
  }

  public playNodeSelect(): void {
    if (!this.canPlay('node', 50)) return;
    const audio = this.getSfxOutput();
    if (!audio) return;
    const { ctx, out } = audio;

    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(523.25, now);
    osc1.frequency.exponentialRampToValueAtTime(532, now + 0.07);

    gain1.gain.setValueAtTime(0.14, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc1.connect(gain1);
    gain1.connect(out);
    osc1.start(now);
    osc1.stop(now + 0.12);

    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(1046.5, now);
    gain2.gain.setValueAtTime(0.05, now);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    osc2.connect(gain2);
    gain2.connect(out);
    osc2.start(now);
    osc2.stop(now + 0.085);
  }

  public playRailConnect(stepIndex = 1): void {
    if (!this.canPlay('rail', 55)) return;
    const audio = this.getSfxOutput();
    if (!audio) return;
    const { ctx, out } = audio;

    const now = ctx.currentTime;
    const latch = ctx.createOscillator();
    const latchGain = ctx.createGain();
    latch.type = 'sine';
    latch.frequency.setValueAtTime(210, now);
    latch.frequency.exponentialRampToValueAtTime(115, now + 0.032);
    latchGain.gain.setValueAtTime(0.095, now);
    latchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.036);
    latch.connect(latchGain);
    latchGain.connect(out);
    latch.start(now);
    latch.stop(now + 0.04);

    const scale = [349.23, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99];
    const freq = scale[Math.max(0, stepIndex - 1) % scale.length];

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now + 0.01);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.012, now + 0.09);

    gain.gain.setValueAtTime(0.15, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now + 0.01);
    osc.stop(now + 0.16);
  }

  public playUndo(): void {
    if (!this.canPlay('undo', 55)) return;
    const audio = this.getSfxOutput();
    if (!audio) return;
    const { ctx, out } = audio;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(215, now + 0.09);

    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playRedo(): void {
    if (!this.canPlay('redo', 55)) return;
    const audio = this.getSfxOutput();
    if (!audio) return;
    const { ctx, out } = audio;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(440, now + 0.09);

    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playTerritoryClosed(isExactMatch: boolean): void {
    if (!this.canPlay('close', 120)) return;
    const audio = this.getSfxOutput();
    if (!audio) return;
    const { ctx, out } = audio;

    const now = ctx.currentTime;
    const notes = isExactMatch ? [392.0, 493.88, 587.33, 783.99] : [329.63, 392.0, 466.16];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.045;

      osc.type = isExactMatch ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.12, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.3);

      osc.connect(gain);
      gain.connect(out);
      osc.start(start);
      osc.stop(start + 0.32);
    });
  }

  public playInvalidMove(isChargeArc = false): void {
    if (!this.canPlay('error', 110)) return;
    const audio = this.getSfxOutput();
    if (!audio) return;
    const { ctx, out } = audio;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isChargeArc ? 950 : 480, now);

    osc.type = isChargeArc ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(isChargeArc ? 210 : 155, now);
    osc.frequency.linearRampToValueAtTime(isChargeArc ? 105 : 108, now + 0.16);

    gain.gain.setValueAtTime(isChargeArc ? 0.15 : 0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playLevelWin(): void {
    if (!this.canPlay('win', 300)) return;
    const audio = this.getSfxOutput();
    if (!audio) return;
    const { ctx, out } = audio;

    const now = ctx.currentTime;
    const fanfare = [392.0, 493.88, 587.33, 783.99, 987.77];
    fanfare.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.08;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.15, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.46);

      osc.connect(gain);
      gain.connect(out);
      osc.start(start);
      osc.stop(start + 0.48);
    });
  }

  public playGameOver(): void {
    if (!this.canPlay('gameover', 300)) return;
    const audio = this.getSfxOutput();
    if (!audio) return;
    const { ctx, out } = audio;

    const now = ctx.currentTime;
    const notes = [293.66, 261.63, 220.0, 164.81, 146.83];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      const start = now + idx * 0.11;

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(720, start);

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.1, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.36);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      osc.start(start);
      osc.stop(start + 0.38);
    });
  }

  public playTickUrgency(): void {
    if (!this.canPlay('tick', 700)) return;
    const audio = this.getSfxOutput();
    if (!audio) return;
    const { ctx, out } = audio;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.05);
  }
}

export const soundEngine = new SoundEngine();
