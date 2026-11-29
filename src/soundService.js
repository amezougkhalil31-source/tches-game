// =============================================================================
// Wizard Chess - Audio & Sound State Service (Graduated Mixer + Calm Music + Stone SFX)
// =============================================================================

const STORAGE_MUTE_KEY = 'wizard_chess_sound_muted';
const STORAGE_MUSIC_KEY = 'wizard_chess_music_enabled';
const STORAGE_MUSIC_VOL_KEY = 'wizard_chess_music_volume';
const STORAGE_SFX_VOL_KEY = 'wizard_chess_sfx_volume';

// D Dorian / A Aeolian contemplative Gothic cathedral chord voicings (Hz)
const CALM_PROGRESSIONS = [
  { bass: 73.42, pad: [146.83, 220.0, 261.63, 329.63], arp: [293.66, 329.63, 440.0, 523.25] }, // Dm9
  { bass: 65.41, pad: [130.81, 196.0, 246.94, 293.66], arp: [261.63, 293.66, 392.0, 493.88] }, // Cmaj9
  { bass: 58.27, pad: [116.54, 174.61, 220.0, 293.66], arp: [233.08, 293.66, 349.23, 440.0] }, // Bbmaj7
  { bass: 55.0, pad: [110.0, 164.81, 196.0, 261.63], arp: [220.0, 261.63, 329.63, 392.0] }     // Am7
];

// High-stakes King Clash urgent cathedral tension voicings (Hz)
const KING_CLASH_PROGRESSIONS = [
  { bass: 73.42, pad: [146.83, 220.0, 277.18, 349.23], arp: [293.66, 440.0, 554.37, 698.46] }, // Dm(maj7)
  { bass: 61.74, pad: [123.47, 185.0, 233.08, 293.66], arp: [246.94, 369.99, 466.16, 587.33] }, // Bb tension
  { bass: 58.27, pad: [116.54, 174.61, 233.08, 277.18], arp: [233.08, 349.23, 466.16, 554.37] },
  { bass: 55.0, pad: [110.0, 164.81, 220.0, 277.18], arp: [220.0, 329.63, 440.0, 554.37] }     // A7sus tension
];

class SoundService {
  constructor() {
    this.muted = this.loadBool(STORAGE_MUTE_KEY, false);
    this.musicEnabled = this.loadBool(STORAGE_MUSIC_KEY, true);
    this.musicVolume = this.loadVolume(STORAGE_MUSIC_VOL_KEY, 70); // 0..100
    this.sfxVolume = this.loadVolume(STORAGE_SFX_VOL_KEY, 85);     // 0..100
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.musicFilter = null;
    this.musicPlaying = false;
    this.highStakesMusic = false;
    this.musicTimer = null;
    this.progressionIdx = 0;
    this.noiseBuffer = null;
    this.listeners = new Set();

    if (typeof window !== 'undefined') {
      const unlockHandler = () => {
        const ctx = this.ensureContext();
        if (ctx && ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        if (!this.muted && this.musicEnabled && this.musicVolume > 0 && !this.musicPlaying) {
          this.startMusic();
        }
      };
      window.addEventListener('pointerdown', unlockHandler, { passive: true, once: true });
      window.addEventListener('keydown', unlockHandler, { passive: true, once: true });
    }
  }

  loadBool(key, defaultVal) {
    try {
      if (typeof localStorage === 'undefined') return defaultVal;
      const val = localStorage.getItem(key);
      if (val === 'true') return true;
      if (val === 'false') return false;
      return defaultVal;
    } catch {
      return defaultVal;
    }
  }

  saveBool(key, value) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(key, value ? 'true' : 'false');
      }
    } catch {
      // ignore
    }
  }

  loadVolume(key, defaultPct) {
    try {
      if (typeof localStorage === 'undefined') return defaultPct;
      const raw = localStorage.getItem(key);
      if (raw === null) return defaultPct;
      const num = Number(raw);
      if (Number.isFinite(num)) return Math.max(0, Math.min(100, Math.round(num)));
      return defaultPct;
    } catch {
      return defaultPct;
    }
  }

  saveVolume(key, pct) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(key, String(Math.max(0, Math.min(100, Math.round(pct)))));
      }
    } catch {
      // ignore
    }
  }

  ensureContext() {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.92;
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.muted ? 0 : (this.sfxVolume / 100);
      this.sfxGain.connect(this.masterGain);

      this.musicGain = this.ctx.createGain();
      const targetMusicGain =
        this.muted || !this.musicEnabled ? 0 : (this.musicVolume / 100) * 0.45;
      this.musicGain.gain.value = targetMusicGain;
      this.musicFilter = this.ctx.createBiquadFilter();
      this.musicFilter.type = 'lowpass';
      this.musicFilter.frequency.value = 1150;
      this.musicFilter.Q.value = 0.7;
      this.musicFilter.connect(this.musicGain);
      this.musicGain.connect(this.masterGain);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  getSfxOutputNode() {
    this.ensureContext();
    return this.sfxGain || this.masterGain;
  }

  getNoiseBuffer(ctx) {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 1.2);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  playNoiseBurst({
    delay = 0,
    duration = 0.14,
    gain = 0.12,
    filterType = 'bandpass',
    freqStart = 900,
    freqEnd = 450,
    q = 2.0
  }) {
    if (this.muted || this.sfxVolume <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    const startAt = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.setValueAtTime(q, startAt);
    filter.frequency.setValueAtTime(Math.max(40, freqStart), startAt);
    if (freqEnd && freqEnd !== freqStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), startAt + duration);
    }

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startAt);
    env.gain.linearRampToValueAtTime(gain, startAt + Math.min(0.015, duration * 0.25));
    env.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

    src.connect(filter);
    filter.connect(env);
    env.connect(this.getSfxOutputNode());

    src.start(startAt, Math.random() * 0.35, duration + 0.02);
    src.stop(startAt + duration + 0.03);
  }

  isMuted() {
    return this.muted;
  }

  isMusicEnabled() {
    return this.musicEnabled;
  }

  getMusicVolume() {
    return this.musicVolume;
  }

  getSfxVolume() {
    return this.sfxVolume;
  }

  setMusicVolume(pct) {
    const clamped = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
    this.musicVolume = clamped;
    this.saveVolume(STORAGE_MUSIC_VOL_KEY, clamped);

    if (clamped === 0) {
      this.musicEnabled = false;
      this.saveBool(STORAGE_MUSIC_KEY, false);
      this.stopMusic();
    } else {
      if (!this.musicEnabled) {
        this.musicEnabled = true;
        this.saveBool(STORAGE_MUSIC_KEY, true);
      }
      if (this.muted && this.sfxVolume === 0) {
        // leave master muted only if user explicitly muted all, otherwise unmute master so slider works smoothly
      }
      if (this.muted) {
        this.muted = false;
        this.saveBool(STORAGE_MUTE_KEY, false);
      }
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setValueAtTime(0.92, this.ctx.currentTime);
      }
      if (this.musicGain && this.ctx) {
        this.musicGain.gain.setTargetAtTime((clamped / 100) * 0.45, this.ctx.currentTime, 0.06);
      }
      if (!this.musicPlaying) {
        this.startMusic();
      }
    }
    this.notify();
    return this.musicVolume;
  }

  setSfxVolume(pct) {
    const clamped = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
    this.sfxVolume = clamped;
    this.saveVolume(STORAGE_SFX_VOL_KEY, clamped);
    if (clamped > 0 && this.muted) {
      this.muted = false;
      this.saveBool(STORAGE_MUTE_KEY, false);
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this.muted ? 0 : 0.92, this.ctx.currentTime);
    }
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.muted ? 0 : clamped / 100, this.ctx.currentTime, 0.04);
    }
    this.notify();
    return this.sfxVolume;
  }

  setMuted(nextMuted) {
    this.muted = Boolean(nextMuted);
    this.saveBool(STORAGE_MUTE_KEY, this.muted);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this.muted ? 0 : 0.92, this.ctx.currentTime);
    }
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setValueAtTime(this.muted ? 0 : this.sfxVolume / 100, this.ctx.currentTime);
    }
    if (this.muted) {
      this.stopMusic();
    } else if (this.musicEnabled && this.musicVolume > 0) {
      this.startMusic();
    }
    this.notify();
    return this.muted;
  }

  toggleMute() {
    return this.setMuted(!this.muted);
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = Boolean(enabled);
    this.saveBool(STORAGE_MUSIC_KEY, this.musicEnabled);
    if (this.musicEnabled && this.musicVolume === 0) {
      this.musicVolume = 60;
      this.saveVolume(STORAGE_MUSIC_VOL_KEY, 60);
    }
    if (this.musicEnabled && !this.muted && this.musicVolume > 0) {
      this.startMusic();
    } else {
      this.stopMusic();
    }
    this.notify();
    return this.musicEnabled;
  }

  toggleMusic() {
    return this.setMusicEnabled(!this.musicEnabled);
  }

  subscribe(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  notify() {
    this.listeners.forEach((cb) => {
      try {
        cb(this.muted, this.musicEnabled, this.musicVolume, this.sfxVolume);
      } catch {
        // ignore listener errors
      }
    });
  }

  // =========================================================================
  // Calm Ambient Cathedral Background Music Engine
  // =========================================================================

  startMusic() {
    if (this.muted || !this.musicEnabled || this.musicVolume <= 0 || this.musicPlaying) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain || !this.musicFilter) return;

    this.musicPlaying = true;
    const targetGain = (this.musicVolume / 100) * 0.45;
    this.musicGain.gain.cancelScheduledValues(ctx.currentTime);
    this.musicGain.gain.setValueAtTime(Math.max(0.0001, this.musicGain.gain.value), ctx.currentTime);
    this.musicGain.gain.linearRampToValueAtTime(targetGain, ctx.currentTime + 1.8);

    this.scheduleCalmPhrase();
  }

  stopMusic() {
    this.musicPlaying = false;
    if (this.musicTimer) {
      clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx && this.musicGain) {
      const now = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(0.0001, now, 0.28);
    }
  }

  setHighStakesMusic(active) {
    const next = Boolean(active);
    if (this.highStakesMusic === next) return;
    this.highStakesMusic = next;
    if (this.ctx && this.musicFilter) {
      this.musicFilter.frequency.setTargetAtTime(
        next ? 1850 : 1150,
        this.ctx.currentTime,
        0.35
      );
    }
    if (this.musicPlaying && this.musicTimer) {
      clearTimeout(this.musicTimer);
      this.musicTimer = null;
      this.scheduleCalmPhrase();
    }
  }

  scheduleCalmPhrase() {
    if (!this.musicPlaying || this.muted || !this.musicEnabled || this.musicVolume <= 0 || !this.ctx) {
      return;
    }

    const activeSet = this.highStakesMusic ? KING_CLASH_PROGRESSIONS : CALM_PROGRESSIONS;
    const chord = activeSet[this.progressionIdx % activeSet.length];
    this.progressionIdx += 1;
    const phraseDuration = this.highStakesMusic ? 3.8 : 6.4;

    this.playPadVoice(chord.bass, 0, phraseDuration, this.highStakesMusic ? 0.17 : 0.14, this.highStakesMusic ? 'triangle' : 'sine');

    chord.pad.forEach((freq, i) => {
      this.playPadVoice(freq, i * 0.11, phraseDuration - 0.25, this.highStakesMusic ? 0.065 : 0.055, i % 2 === 0 ? 'triangle' : 'sine');
    });

    const arpOffsets = this.highStakesMusic ? [0.25, 1.15, 2.05, 2.95] : [0.6, 2.0, 3.5, 4.9];
    arpOffsets.forEach((offset, idx) => {
      const noteFreq = chord.arp[idx % chord.arp.length];
      this.playCalmBellNote(noteFreq, offset, this.highStakesMusic ? 1.5 : 2.2, this.highStakesMusic ? 0.06 : 0.045);
    });

    this.musicTimer = setTimeout(() => {
      this.scheduleCalmPhrase();
    }, phraseDuration * 1000);
  }

  playPadVoice(freq, delay, duration, peakGain, type = 'sine') {
    if (!this.ctx || !this.musicFilter || !this.musicPlaying) return;
    const ctx = this.ctx;
    const startAt = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startAt);

    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.linearRampToValueAtTime(peakGain, startAt + 1.4);
    gain.gain.setValueAtTime(peakGain, startAt + Math.max(1.5, duration - 1.6));
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

    osc.connect(gain);
    gain.connect(this.musicFilter);
    osc.start(startAt);
    osc.stop(startAt + duration + 0.08);
  }

  playCalmBellNote(freq, delay, duration, peakGain) {
    if (!this.ctx || !this.musicFilter || !this.musicPlaying) return;
    const ctx = this.ctx;
    const startAt = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const harmonic = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startAt);

    harmonic.type = 'sine';
    harmonic.frequency.setValueAtTime(freq * 2, startAt);

    const harmGain = ctx.createGain();
    harmGain.gain.value = 0.18;

    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.linearRampToValueAtTime(peakGain, startAt + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

    osc.connect(gain);
    harmonic.connect(harmGain);
    harmGain.connect(gain);
    gain.connect(this.musicFilter);

    osc.start(startAt);
    harmonic.start(startAt);
    osc.stop(startAt + duration + 0.05);
    harmonic.stop(startAt + duration + 0.05);
  }

  playTone({
    freq = 440,
    endFreq = null,
    duration = 0.12,
    type = 'sine',
    gain = 0.12,
    delay = 0
  }) {
    if (this.muted || this.sfxVolume <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    const startAt = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startAt);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startAt + duration);
    }

    amp.gain.setValueAtTime(0.0001, startAt);
    amp.gain.linearRampToValueAtTime(gain, startAt + 0.015);
    amp.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

    osc.connect(amp);
    amp.connect(this.getSfxOutputNode());

    osc.start(startAt);
    osc.stop(startAt + duration + 0.02);
  }

  playSelect() {
    this.playNoiseBurst({ duration: 0.035, gain: 0.05, filterType: 'bandpass', freqStart: 1650, freqEnd: 950, q: 3.0 });
    this.playTone({ freq: 520, endFreq: 720, duration: 0.075, type: 'triangle', gain: 0.075 });
  }

  playStoneSlide() {
    this.playNoiseBurst({
      duration: 0.24,
      gain: 0.14,
      filterType: 'bandpass',
      freqStart: 420,
      freqEnd: 240,
      q: 1.6
    });
    this.playTone({ freq: 118, endFreq: 86, duration: 0.22, type: 'triangle', gain: 0.1 });
  }

  playMove() {
    this.playTone({ freq: 155, endFreq: 68, duration: 0.12, type: 'triangle', gain: 0.22 });
    this.playTone({ freq: 410, endFreq: 190, duration: 0.065, type: 'sine', gain: 0.09 });
    this.playNoiseBurst({
      duration: 0.065,
      gain: 0.13,
      filterType: 'bandpass',
      freqStart: 920,
      freqEnd: 380,
      q: 2.2
    });
  }

  playStoneCrack() {
    this.playNoiseBurst({
      duration: 0.08,
      gain: 0.22,
      filterType: 'highpass',
      freqStart: 1950,
      freqEnd: 820,
      q: 1.8
    });
    this.playTone({ freq: 620, endFreq: 175, duration: 0.085, type: 'sawtooth', gain: 0.14 });
    this.playTone({ freq: 1480, endFreq: 540, duration: 0.055, type: 'triangle', gain: 0.11 });
  }

  playCapture() {
    this.playTone({ freq: 120, endFreq: 38, duration: 0.34, type: 'triangle', gain: 0.32 });
    this.playTone({ freq: 240, endFreq: 64, duration: 0.22, type: 'sawtooth', gain: 0.17 });
    this.playNoiseBurst({
      duration: 0.28,
      gain: 0.3,
      filterType: 'lowpass',
      freqStart: 2200,
      freqEnd: 340,
      q: 0.9
    });
    this.playNoiseBurst({
      delay: 0.02,
      duration: 0.18,
      gain: 0.2,
      filterType: 'bandpass',
      freqStart: 2800,
      freqEnd: 1100,
      q: 2.4
    });

    const shardDelays = [0.06, 0.12, 0.19, 0.27, 0.36];
    const shardFreqs = [1320, 960, 1580, 780, 1140];
    shardDelays.forEach((d, idx) => {
      const f = shardFreqs[idx];
      this.playNoiseBurst({
        delay: d,
        duration: 0.05,
        gain: 0.11 - idx * 0.015,
        filterType: 'bandpass',
        freqStart: f * 1.4,
        freqEnd: f * 0.7,
        q: 3.2
      });
      this.playTone({
        freq: f,
        endFreq: f * 0.62,
        duration: 0.055,
        type: 'triangle',
        gain: 0.08 - idx * 0.01,
        delay: d
      });
    });
  }

  playCheck() {
    this.playTone({ freq: 587.33, duration: 0.14, type: 'triangle', gain: 0.12, delay: 0 });
    this.playTone({ freq: 783.99, duration: 0.22, type: 'sine', gain: 0.12, delay: 0.09 });
  }

  playCheckmate(isVictory = true) {
    if (isVictory) {
      const fanfare = [293.66, 369.99, 440, 587.33];
      fanfare.forEach((freq, idx) => {
        this.playTone({
          freq,
          endFreq: freq * 1.005,
          duration: 0.32 + idx * 0.08,
          type: idx === fanfare.length - 1 ? 'triangle' : 'sine',
          gain: 0.14,
          delay: idx * 0.09
        });
      });
    } else {
      const toll = [293.66, 246.94, 220, 146.83];
      toll.forEach((freq, idx) => {
        this.playTone({
          freq,
          endFreq: freq * 0.985,
          duration: 0.36 + idx * 0.08,
          type: 'triangle',
          gain: 0.13,
          delay: idx * 0.11
        });
      });
    }
  }

  playChallenge() {
    this.playTone({ freq: 440, duration: 0.14, type: 'triangle', gain: 0.14, delay: 0 });
    this.playTone({ freq: 554.37, duration: 0.16, type: 'triangle', gain: 0.14, delay: 0.1 });
    this.playTone({ freq: 659.25, duration: 0.28, type: 'sine', gain: 0.16, delay: 0.2 });
  }

  playReaction() {
    this.playTone({ freq: 680, endFreq: 960, duration: 0.1, type: 'sine', gain: 0.08 });
  }

  playReward() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone({ freq: n, duration: 0.2, type: 'triangle', gain: 0.12, delay: idx * 0.08 });
    });
  }

  playCountdownTick(isFinal = false) {
    if (isFinal) {
      this.playTone({ freq: 659.25, endFreq: 880, duration: 0.28, type: 'triangle', gain: 0.2 });
    } else {
      this.playTone({ freq: 392, endFreq: 330, duration: 0.12, type: 'triangle', gain: 0.14 });
    }
  }

  playBoardActivate(rarity = 'rare') {
    const tier = String(rarity || 'rare').toLowerCase();
    const rootNotes =
      tier === 'mythic'
        ? [293.66, 440, 587.33, 880, 1174.66]
        : tier === 'legendary'
        ? [261.63, 392, 523.25, 783.99]
        : tier === 'epic'
        ? [246.94, 369.99, 493.88, 739.99]
        : [220, 329.63, 440, 659.25];
    rootNotes.forEach((n, idx) => {
      this.playTone({
        freq: n,
        endFreq: n * 1.015,
        duration: 0.24 + idx * 0.04,
        type: idx % 2 === 0 ? 'triangle' : 'sine',
        gain: 0.11,
        delay: idx * 0.055
      });
    });
    this.playNoiseBurst({
      delay: 0.06,
      duration: 0.18,
      gain: 0.08,
      filterType: 'bandpass',
      freqStart: 2200,
      freqEnd: 4200,
      q: 2.5
    });
  }

  playLightningImpact(isKingKill = false) {
    this.playNoiseBurst({
      duration: isKingKill ? 0.26 : 0.17,
      gain: isKingKill ? 0.28 : 0.2,
      filterType: 'highpass',
      freqStart: 2600,
      freqEnd: 900,
      q: 1.5
    });
    this.playTone({
      freq: isKingKill ? 1480 : 1220,
      endFreq: 180,
      duration: 0.16,
      type: 'sawtooth',
      gain: isKingKill ? 0.16 : 0.12
    });
    this.playTone({
      freq: isKingKill ? 88 : 105,
      endFreq: 34,
      duration: isKingKill ? 0.42 : 0.28,
      type: 'triangle',
      gain: isKingKill ? 0.3 : 0.22,
      delay: 0.02
    });
  }

  playEpicFinisher() {
    // 1. Massive seismic rift bass drop (half-board fracture shock)
    this.playTone({ freq: 92, endFreq: 22, duration: 1.18, type: 'triangle', gain: 0.40 });
    this.playTone({ freq: 148, endFreq: 34, duration: 0.72, type: 'sawtooth', gain: 0.24 });
    this.playTone({ delay: 0.09, freq: 64, endFreq: 20, duration: 0.95, type: 'sine', gain: 0.32 });

    // 2. Deep stone-splitting explosion + cascading collapsing half-board rubble
    this.playNoiseBurst({
      duration: 0.58,
      gain: 0.36,
      filterType: 'lowpass',
      freqStart: 3200,
      freqEnd: 110,
      q: 0.85
    });
    const slabCrumbles = [0.08, 0.17, 0.27, 0.39, 0.52];
    slabCrumbles.forEach((delay, idx) => {
      this.playNoiseBurst({
        delay,
        duration: 0.16,
        gain: 0.22 - idx * 0.025,
        filterType: 'bandpass',
        freqStart: 1200 - idx * 140,
        freqEnd: 240,
        q: 1.1
      });
    });

    // 3. Staggered triple sky-to-board lightning thunder snaps
    const boltDelays = [0.02, 0.14, 0.28];
    boltDelays.forEach((delay, idx) => {
      this.playNoiseBurst({
        delay,
        duration: 0.22,
        gain: 0.28 - idx * 0.04,
        filterType: 'highpass',
        freqStart: 2700,
        freqEnd: 880,
        q: 1.5
      });
      this.playTone({
        delay,
        freq: 1750 - idx * 240,
        endFreq: 190,
        duration: 0.16,
        type: 'sawtooth',
        gain: 0.15 - idx * 0.02
      });
    });

    // 4. Dramatic Sanctum Cathedral brass-bell final chord bloom
    const finisherChord = [146.83, 220, 293.66, 440, 587.33];
    finisherChord.forEach((freq, idx) => {
      this.playTone({
        freq,
        endFreq: freq * 0.992,
        duration: 0.86 + idx * 0.09,
        type: idx < 2 ? 'triangle' : 'sine',
        gain: 0.14 - idx * 0.014,
        delay: 0.12 + idx * 0.06
      });
    });
  }

  playKingClashStinger() {
    this.playTone({ freq: 110, endFreq: 73.42, duration: 0.55, type: 'triangle', gain: 0.24 });
    this.playTone({ freq: 293.66, duration: 0.32, type: 'triangle', gain: 0.14, delay: 0.04 });
    this.playTone({ freq: 440, duration: 0.42, type: 'sine', gain: 0.13, delay: 0.14 });
    this.playTone({ freq: 554.37, duration: 0.48, type: 'triangle', gain: 0.12, delay: 0.22 });
  }

  playEnergyCharged() {
    const notes = [587.33, 739.99, 880, 1174.66];
    notes.forEach((freq, idx) => {
      this.playTone({
        freq,
        endFreq: freq * 1.01,
        duration: 0.18 + idx * 0.04,
        type: 'sine',
        gain: 0.1,
        delay: idx * 0.045
      });
    });
  }

  playAbilityActivate(abilityId = 'threat_radar') {
    if (abilityId === 'guardian_aura') {
      this.playTone({ freq: 392, endFreq: 587.33, duration: 0.28, type: 'triangle', gain: 0.16 });
      this.playTone({ freq: 783.99, endFreq: 1046.5, duration: 0.36, type: 'sine', gain: 0.14, delay: 0.07 });
      return;
    }
    if (abilityId === 'shockwave_ward') {
      this.playTone({ freq: 146.83, endFreq: 65.41, duration: 0.38, type: 'sawtooth', gain: 0.16 });
      this.playTone({ freq: 659.25, endFreq: 987.77, duration: 0.32, type: 'sine', gain: 0.12, delay: 0.06 });
      return;
    }
    const base =
      abilityId === 'safe_path_pulse'
        ? [440, 554.37, 659.25]
        : abilityId === 'sentry_beacon'
        ? [523.25, 698.46, 987.77]
        : abilityId === 'champions_surge'
        ? [392, 587.33, 783.99]
        : [349.23, 523.25, 783.99];
    base.forEach((freq, idx) => {
      this.playTone({ freq, duration: 0.22, type: 'triangle', gain: 0.12, delay: idx * 0.055 });
    });
  }

  playGuardianDeflect() {
    this.playNoiseBurst({
      duration: 0.22,
      gain: 0.26,
      filterType: 'bandpass',
      freqStart: 2400,
      freqEnd: 780,
      q: 2.2
    });
    this.playTone({ freq: 880, endFreq: 440, duration: 0.24, type: 'triangle', gain: 0.2 });
    this.playTone({ freq: 1318.5, endFreq: 987.77, duration: 0.3, type: 'sine', gain: 0.14, delay: 0.04 });
    this.playTone({ freq: 185, endFreq: 72, duration: 0.28, type: 'triangle', gain: 0.22, delay: 0.02 });
  }
}

export const soundService = new SoundService();
