// Embergrid — synthesized WebAudio sound. No audio files: every effect is a
// short oscillator/noise envelope, created lazily on the first user gesture
// so browsers never block it.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return true;
  }

  tone(freq, dur, { type = 'sine', gain = 0.2, slideTo = null, delay = 0 } = {}) {
    if (!this.enabled || !this.ensure()) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, { gain = 0.2, freq = 1200, delay = 0 } = {}) {
    if (!this.enabled || !this.ensure()) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter).connect(g).connect(this.master);
    src.start(t0);
  }

  click() { this.tone(660, 0.06, { type: 'triangle', gain: 0.12 }); }
  select() { this.tone(520, 0.08, { type: 'triangle', gain: 0.14, slideTo: 780 }); }
  step() { this.noise(0.07, { gain: 0.06, freq: 500 }); }
  swing() { this.noise(0.16, { gain: 0.16, freq: 1800 }); }
  bow() { this.tone(300, 0.14, { type: 'sawtooth', gain: 0.05, slideTo: 90 }); this.noise(0.12, { gain: 0.1, freq: 2600 }); }
  magic() { this.tone(880, 0.28, { type: 'sine', gain: 0.14, slideTo: 1560 }); this.tone(1320, 0.22, { gain: 0.07, delay: 0.05 }); }
  hit() { this.noise(0.14, { gain: 0.24, freq: 700 }); this.tone(140, 0.16, { type: 'square', gain: 0.12, slideTo: 70 }); }
  crit() { this.hit(); this.tone(1180, 0.2, { type: 'triangle', gain: 0.18, slideTo: 1900 }); this.noise(0.25, { gain: 0.2, freq: 3200 }); }
  miss() { this.noise(0.18, { gain: 0.1, freq: 2400 }); }
  block() { this.tone(240, 0.18, { type: 'square', gain: 0.14, slideTo: 180 }); this.noise(0.1, { gain: 0.12, freq: 1500 }); }
  heal() { [523, 659, 784].forEach((f, i) => this.tone(f, 0.24, { type: 'sine', gain: 0.12, delay: i * 0.09 })); }
  nova() { this.noise(0.5, { gain: 0.3, freq: 400 }); this.tone(90, 0.5, { type: 'sine', gain: 0.3, slideTo: 40 }); }
  telegraph() { this.tone(196, 0.4, { type: 'sawtooth', gain: 0.1, slideTo: 147 }); this.tone(147, 0.4, { type: 'sawtooth', gain: 0.08, delay: 0.22 }); }
  combo() { [440, 554, 659, 880].forEach((f, i) => this.tone(f, 0.16, { type: 'triangle', gain: 0.13, delay: i * 0.06 })); }
  ultimate() { this.nova(); [392, 523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.3, { type: 'triangle', gain: 0.14, delay: i * 0.08 })); }
  death() { this.tone(220, 0.45, { type: 'triangle', gain: 0.16, slideTo: 55 }); }
  victory() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.4, { type: 'triangle', gain: 0.16, delay: i * 0.14 })); }
  defeat() { [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.45, { type: 'triangle', gain: 0.15, delay: i * 0.18 })); }
  turn() { this.tone(440, 0.09, { type: 'triangle', gain: 0.1, slideTo: 587 }); }
}
