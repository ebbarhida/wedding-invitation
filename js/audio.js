/**
 * Pengelola Musik Latar Undangan
 * ------------------------------------------------------------------
 * Mendukung file audio MP3/OGG via `musicUrl` di config.js.
 * Jika `musicUrl` belum diisi, otomatis memainkan instrumen piano
 * ambient lembut berbasis Web Audio API agar tombol musik tetap
 * berfungsi elegan tanpa error 404.
 */

export class WeddingAudioPlayer {
  constructor(musicUrl = "") {
    this.musicUrl = (musicUrl || "").trim();
    this.isPlaying = false;
    this.audioEl = null;
    this.audioCtx = null;
    this.synthTimer = null;
    this.stepIndex = 0;
    this.onChange = null;
  }

  setOnChange(callback) {
    this.onChange = callback;
  }

  _notify() {
    if (typeof this.onChange === "function") {
      this.onChange(this.isPlaying);
    }
  }

  async play() {
    if (this.isPlaying) return;

    if (this.musicUrl) {
      if (!this.audioEl) {
        this.audioEl = new Audio(encodeURI(this.musicUrl));
        this.audioEl.loop = true;
        this.audioEl.preload = "auto";
        this.audioEl.volume = 0.7;
      }
      try {
        await this.audioEl.play();
        this.isPlaying = true;
        this._notify();
        return;
      } catch {
        // Fallback ke ambient synth jika file audio gagal diputar
      }
    }

    this._startAmbientSynth();
  }

  pause() {
    if (!this.isPlaying) return;

    if (this.audioEl) {
      this.audioEl.pause();
    }
    if (this.synthTimer) {
      clearInterval(this.synthTimer);
      this.synthTimer = null;
    }
    if (this.audioCtx && this.audioCtx.state === "running") {
      this.audioCtx.suspend().catch(() => {});
    }

    this.isPlaying = false;
    this._notify();
  }

  async toggle() {
    if (this.isPlaying) {
      this.pause();
    } else {
      await this.play();
    }
    return this.isPlaying;
  }

  _startAmbientSynth() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.audioCtx) {
      this.audioCtx = new AudioCtx();
    }
    if (this.audioCtx.state === "suspended") {
      this.audioCtx.resume().catch(() => {});
    }

    // Progresi arpeggio lembut (C major 9 -> F major 7 -> Am7 -> G6)
    const pattern = [
      261.63, 329.63, 392.0, 493.88, 587.33, 493.88,
      349.23, 440.0, 523.25, 659.25, 523.25, 440.0,
      220.0, 329.63, 392.0, 523.25, 392.0, 329.63,
      196.0, 293.66, 392.0, 493.88, 392.0, 293.66,
    ];

    const playNote = (freq) => {
      if (!this.audioCtx || !this.isPlaying) return;
      const now = this.audioCtx.currentTime;
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      const filter = this.audioCtx.createBiquadFilter();

      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now);

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(1100, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.045, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.audioCtx.destination);

      osc.start(now);
      osc.stop(now + 1.5);
    };

    this.isPlaying = true;
    this._notify();
    playNote(pattern[this.stepIndex % pattern.length]);
    this.stepIndex += 1;

    if (this.synthTimer) {
      clearInterval(this.synthTimer);
    }
    this.synthTimer = setInterval(() => {
      if (!this.isPlaying) return;
      playNote(pattern[this.stepIndex % pattern.length]);
      this.stepIndex += 1;
    }, 620);
  }
}
