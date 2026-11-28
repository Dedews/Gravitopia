/* Gravitopia — tiny synthesized WebAudio soundscape. No audio files. */
(function () {
  const GV = (window.GV = window.GV || {});

  const Audio = {
    ctx: null,
    master: null,
    noise: null,
    enabled: true,
    musicGain: null,
    musicOn: false,
    musicMuted: false,
    musicTimer: null,
    musicVolume: 0.26,
    musicStep: 0,

    init: function () {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { this.enabled = false; return; }
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);

      // one second of soft noise, reused by every percussive effect
      const len = Math.floor(this.ctx.sampleRate * 1.0);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.04 * white) / 1.04;
        data[i] = last * 3.2;
      }
      this.noise = buf;

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.0001;
      this.musicGain.connect(this.master);
    },

    now: function () { return this.ctx ? this.ctx.currentTime : 0; },

    tone: function (freq, dur, type, gain, glide, delay) {
      if (!this.ctx) return;
      const t = this.now() + (delay || 0);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t);
      if (glide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, glide), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(gain || 0.12, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g).connect(this.master);
      osc.start(t);
      osc.stop(t + dur + 0.03);
    },

    noiseBurst: function (dur, gain, cutoff, sweepTo, delay) {
      if (!this.ctx) return;
      const t = this.now() + (delay || 0);
      const src = this.ctx.createBufferSource();
      src.buffer = this.noise;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(cutoff || 900, t);
      if (sweepTo) filt.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(gain || 0.16, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(filt).connect(g).connect(this.master);
      src.start(t);
      src.stop(t + dur + 0.02);
    },

    break: function () {
      this.noiseBurst(0.13, 0.2, 1700, 380);
      this.tone(150, 0.09, 'triangle', 0.09, 90);
    },
    place: function () {
      this.tone(210, 0.1, 'sine', 0.13, 150);
      this.noiseBurst(0.06, 0.07, 900, 300);
    },
    pickup: function () {
      this.tone(740, 0.16, 'sine', 0.11, 900);
      this.tone(1108, 0.22, 'sine', 0.09, 1320, 0.07);
      this.tone(1480, 0.3, 'triangle', 0.05, 1550, 0.15);
      this.noiseBurst(0.18, 0.05, 4200, 6000, 0.02);
    },
    flip: function (upward) {
      const t = this.now();
      this.tone(upward ? 170 : 620, 0.5, 'sine', 0.13, upward ? 760 : 140);
      this.tone(upward ? 255 : 930, 0.42, 'triangle', 0.06, upward ? 1140 : 210);
      if (this.ctx) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noise;
        const filt = this.ctx.createBiquadFilter();
        filt.type = 'bandpass';
        filt.Q.value = 1.6;
        filt.frequency.setValueAtTime(upward ? 250 : 1600, t);
        filt.frequency.exponentialRampToValueAtTime(upward ? 2200 : 240, t + 0.45);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.22, t + 0.05);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
        src.connect(filt).connect(g).connect(this.master);
        src.start(t); src.stop(t + 0.55);
      }
    },
    hurt: function () {
      this.tone(180, 0.35, 'sawtooth', 0.16, 60);
      this.tone(90, 0.4, 'sine', 0.14, 40);
      this.noiseBurst(0.3, 0.22, 1200, 120);
    },
    jump: function () {
      this.tone(360, 0.08, 'sine', 0.04, 520);
    },
    win: function () {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => this.tone(n, 0.5, 'sine', 0.1, n, i * 0.14));
      notes.forEach((n, i) => this.tone(n * 2, 0.35, 'triangle', 0.03, n * 2, 0.2 + i * 0.14));
    },
    lose: function () {
      const notes = [392, 329.6, 261.6, 196];
      notes.forEach((n, i) => this.tone(n, 0.6, 'sine', 0.1, n * 0.98, i * 0.18));
      this.tone(98, 0.9, 'sawtooth', 0.06, 65, 0.2);
    },

    bark: function () {
      for (let i = 0; i < 2; i++) {
        const d = i * 0.17;
        this.tone(i === 0 ? 250 : 215, 0.17, 'sawtooth', 0.13, i === 0 ? 115 : 100, d);
        this.noiseBurst(0.13, 0.12, 950, 260, d);
      }
      this.tone(420, 0.06, 'triangle', 0.05, 240, 0.02);
    },
    swing: function () {
      this.noiseBurst(0.16, 0.1, 2600, 450);
      this.tone(320, 0.1, 'triangle', 0.035, 170);
    },
    bow: function () {
      this.tone(540, 0.16, 'triangle', 0.075, 240);
      this.noiseBurst(0.12, 0.05, 3200, 900);
    },
    tap: function () {
      this.tone(380, 0.045, 'square', 0.022, 300);
      this.noiseBurst(0.04, 0.035, 1300, 600);
    },
    heal: function () {
      this.tone(660, 0.22, 'sine', 0.1, 700);
      this.tone(880, 0.3, 'sine', 0.08, 920, 0.08);
      this.tone(1320, 0.4, 'triangle', 0.04, 1380, 0.16);
    },

    // ----- soft procedural ambience, mixed low under the effects -----
    applyMusicGain: function () {
      if (!this.musicGain || !this.ctx) return;
      const target = this.musicOn && !this.musicMuted ? this.musicVolume : 0.0001;
      const t = this.now();
      this.musicGain.gain.cancelScheduledValues(t);
      this.musicGain.gain.setTargetAtTime(target, t, 0.35);
    },
    startMusic: function () {
      if (!this.ctx) return;
      if (!this.musicOn) {
        this.musicOn = true;
        this.musicStep = 0;
        this.musicTick();
        this.musicTimer = setInterval(() => this.musicTick(), 2600);
      }
      this.applyMusicGain();
    },
    stopMusic: function () {
      this.musicOn = false;
      if (this.musicTimer) { clearInterval(this.musicTimer); this.musicTimer = null; }
      this.applyMusicGain();
    },
    toggleMusic: function () {
      this.musicMuted = !this.musicMuted;
      this.applyMusicGain();
      return !this.musicMuted;
    },
    musicPad: function (freq, dur, when, gain) {
      for (const detune of [-5, 5]) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;
        osc.detune.value = detune;
        const filt = this.ctx.createBiquadFilter();
        filt.type = 'lowpass';
        filt.frequency.value = 820;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, when);
        g.gain.linearRampToValueAtTime(gain, when + 2.4);
        g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
        osc.connect(filt).connect(g).connect(this.musicGain);
        osc.start(when);
        osc.stop(when + dur + 0.1);
      }
    },
    musicPluck: function (freq, when) {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = 1500;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(0.05, when + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, when + 2.6);
      osc.connect(filt).connect(g).connect(this.musicGain);
      osc.start(when);
      osc.stop(when + 2.7);
    },
    musicTick: function () {
      if (!this.ctx || !this.musicOn || this.musicMuted) return;
      if (this.ctx.state !== 'running') return;
      const t = this.now() + 0.06;
      this.musicStep++;
      const roots = [130.81, 174.61, 146.83, 196.0];
      if (this.musicStep % 3 === 1) {
        const root = roots[Math.floor(this.musicStep / 3) % roots.length];
        this.musicPad(root, 8.2, t, 0.05);
        this.musicPad(root * 1.4983, 8.2, t + 0.14, 0.04);
        this.musicPad(root * 2, 8.2, t + 0.3, 0.028);
      }
      const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
      if (Math.random() < 0.85) {
        const note = scale[Math.floor(Math.random() * scale.length)];
        this.musicPluck(note, t + Math.random() * 1.5);
      }
      if (Math.random() < 0.28) {
        const note = scale[Math.floor(Math.random() * scale.length)] * 2;
        this.musicPluck(note, t + 0.7 + Math.random() * 1.4);
      }
    }
  };

  GV.Audio = Audio;
})();
