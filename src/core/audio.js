// Audio manager: named sounds. Uses synthesized placeholder blips until real files are
// registered with LP.Audio.register('name', 'assets/audio/file.ogg').
(function () {
  const SOUNDS = {
    jump: { type: 'square', f: 300, f2: 520, dur: 0.08, vol: 0.07 },
    walljump: { type: 'square', f: 260, f2: 600, dur: 0.1, vol: 0.07 },
    land: { noise: true, f: 400, dur: 0.06, vol: 0.1 },
    dash: { noise: true, f: 1800, dur: 0.15, vol: 0.1 },
    swing: { noise: true, f: 3000, dur: 0.07, vol: 0.09 },
    blade: { type: 'sawtooth', f: 900, f2: 300, dur: 0.12, vol: 0.06 },
    charged: { type: 'sawtooth', f: 200, f2: 900, dur: 0.25, vol: 0.08 },
    ready: { type: 'sine', f: 880, f2: 1320, dur: 0.12, vol: 0.07 },
    hit: { type: 'square', f: 180, f2: 80, dur: 0.08, vol: 0.1 },
    clank: { type: 'triangle', f: 1200, f2: 900, dur: 0.06, vol: 0.09 },
    hurt: { type: 'sawtooth', f: 220, f2: 60, dur: 0.25, vol: 0.12 },
    death: { type: 'sawtooth', f: 300, f2: 40, dur: 0.9, vol: 0.12 },
    telegraph: { type: 'sine', f: 700, f2: 700, dur: 0.12, vol: 0.05 },
    telegraph_big: { type: 'sawtooth', f: 90, f2: 160, dur: 0.5, vol: 0.09 },
    impact: { noise: true, f: 200, dur: 0.35, vol: 0.22 },
    roar: { type: 'sawtooth', f: 70, f2: 50, dur: 1.1, vol: 0.14 },
    zap: { type: 'square', f: 1400, f2: 400, dur: 0.15, vol: 0.05 },
    rest: { type: 'sine', f: 440, f2: 880, dur: 0.5, vol: 0.07 },
    door: { noise: true, f: 300, dur: 0.4, vol: 0.13 },
    ability: { type: 'triangle', f: 330, f2: 1320, dur: 1.0, vol: 0.09 },
    talk: { type: 'square', f: 520, f2: 520, dur: 0.02, vol: 0.02 },
    explode: { noise: true, f: 150, dur: 0.9, vol: 0.25 },
  };

  class AudioManager {
    constructor() { this.ctx = null; this.muted = false; this.buffers = {}; this.noise = null; }
    ensure() {
      if (this.ctx) return this.ctx;
      const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.6; this.master.connect(this.ctx.destination);
      return this.ctx;
    }
    unlock() { const c = this.ensure(); if (c && c.state === 'suspended') c.resume(); }
    toggleMute() { this.muted = !this.muted; return this.muted; }
    register(name, url) {
      const c = this.ensure(); if (!c || typeof fetch === 'undefined') return;
      fetch(url).then((r) => r.arrayBuffer()).then((b) => c.decodeAudioData(b)).then((buf) => { this.buffers[name] = buf; })
        .catch(() => { /* keep synth fallback */ });
    }
    play(name) {
      const c = this.ctx;
      if (this.muted || !c || c.state !== 'running') return;
      if (this.buffers[name]) {
        const src = c.createBufferSource(); src.buffer = this.buffers[name]; src.connect(this.master); src.start(); return;
      }
      const d = SOUNDS[name]; if (d) this.synth(c, d);
    }
    synth(c, d) {
      const t = c.currentTime, g = c.createGain();
      g.gain.setValueAtTime(d.vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d.dur);
      g.connect(this.master);
      let src;
      if (d.noise) {
        if (!this.noise) {
          this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
          const ch = this.noise.getChannelData(0);
          for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
        }
        src = c.createBufferSource(); src.buffer = this.noise;
        const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = d.f;
        src.connect(f); f.connect(g);
      } else {
        src = c.createOscillator(); src.type = d.type;
        src.frequency.setValueAtTime(d.f, t);
        if (d.f2 && d.f2 !== d.f) src.frequency.exponentialRampToValueAtTime(d.f2, t + d.dur);
        src.connect(g);
      }
      src.start(t); src.stop(t + d.dur + 0.02);
    }
  }
  LP.Audio = new AudioManager();
})();
