// Procedural sound: synthesized effects plus a generative ambient melody per dimension.
// Uses Phaser's own Web Audio context (unlocked by Phaser on the first tap).
const Sfx = {
  ctx: null, out: null, music: null, step: 0, noiseBuf: null,

  init(scene) {
    if (this.ctx || !scene.sound || !scene.sound.context) return;
    const c = (this.ctx = scene.sound.context);
    this.out = c.createGain(); this.out.connect(c.destination);
    this.music = c.createGain(); this.music.gain.value = 0.5; this.music.connect(this.out);
    const delay = c.createDelay(), fb = c.createGain();
    delay.delayTime.value = 0.36; fb.gain.value = 0.35;
    this.music.connect(delay); delay.connect(fb); fb.connect(delay); delay.connect(this.out);
    this.setMuted(Save.data.muted);
  },

  setMuted(m) { if (this.out) this.out.gain.value = m ? 0 : 0.55; },

  ready() {
    if (!this.ctx) return false;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx.state === 'running';
  },

  tone(f, dur, { type = 'sine', vol = 0.15, to = null, delay = 0, dest = null } = {}) {
    if (!this.ready()) return;
    const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || this.out);
    o.start(t); o.stop(t + dur + 0.02);
  },

  noise(dur, { vol = 0.2, freq = 1200, to = null } = {}) {
    if (!this.ready()) return;
    const c = this.ctx, t = c.currentTime;
    if (!this.noiseBuf) {
      this.noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = this.noiseBuf; f.type = 'lowpass';
    f.frequency.setValueAtTime(freq, t);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.out);
    src.start(t); src.stop(t + dur);
  },

  arp(base, steps, gap, vol = 0.09) { steps.forEach((s, i) => this.tone(base * 2 ** (s / 12), 0.3, { type: 'triangle', vol, delay: i * gap })); },

  flap() { this.tone(260, 0.14, { type: 'triangle', vol: 0.11, to: 520 }); this.noise(0.07, { vol: 0.04, freq: 3000 }); },
  flip() { this.tone(640, 0.2, { vol: 0.12, to: 180 }); this.tone(320, 0.2, { type: 'triangle', vol: 0.06, to: 900, delay: 0.03 }); },
  gate() { this.tone(520, 0.08, { type: 'triangle', vol: 0.04 }); },
  shard(combo) { const f = 880 * 2 ** (Math.min(combo, 14) / 12); this.tone(f, 0.18, { vol: 0.09 }); this.tone(f * 1.5, 0.12, { vol: 0.04, delay: 0.04 }); },
  graze() { this.tone(1800, 0.3, { vol: 0.05, to: 2600 }); this.noise(0.15, { vol: 0.05, freq: 6000 }); },
  power() { this.arp(440, [0, 4, 7, 12], 0.06); },
  overdrive() { this.tone(110, 0.9, { type: 'sawtooth', vol: 0.1, to: 880 }); this.arp(523.25, [0, 7, 12, 19], 0.07, 0.07); },
  smash() { this.noise(0.35, { vol: 0.22, freq: 5000, to: 400 }); this.tone(1200, 0.25, { type: 'square', vol: 0.04, to: 300 }); },
  shieldBreak() { this.noise(0.3, { vol: 0.18, freq: 8000, to: 1000 }); this.tone(900, 0.3, { vol: 0.08, to: 200 }); },
  crash() { this.noise(0.6, { vol: 0.32, freq: 1500, to: 120 }); this.tone(140, 0.5, { type: 'sawtooth', vol: 0.1, to: 40 }); },
  rift() {
    this.tone(120, 1.4, { vol: 0.16, to: 960 });
    this.tone(180, 1.4, { type: 'triangle', vol: 0.07, to: 1440, delay: 0.05 });
    this.noise(1.2, { vol: 0.1, freq: 400, to: 8000 });
  },
  level() { this.arp(523.25, [0, 4, 7, 12, 16], 0.09, 0.1); },
  click() { this.tone(700, 0.06, { type: 'square', vol: 0.035 }); },
  deny() { this.tone(160, 0.18, { type: 'square', vol: 0.05 }); },

  // One beat of ambient music: a soft drone every 8 beats, sparse notes from the dimension's scale.
  beat(dim) {
    const m = dim.music;
    this.step++;
    if (this.step % 8 === 0) this.tone(m.root / 2, 2.6, { vol: 0.06, dest: this.music });
    if (Math.random() < 0.5) {
      const deg = m.scale[Math.floor(Math.random() * m.scale.length)], oct = Math.random() < 0.3 ? 2 : 1;
      this.tone(m.root * oct * 2 ** (deg / 12), 1.1, { type: m.wave, vol: 0.04, dest: this.music });
    }
  },
};
