// audio.js — all sound is synthesised with WebAudio: footsteps, coins, the
// brass key, the gate grinding open, traps, wisps and the finish fanfare.
// No audio files, no network. M toggles mute.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.stepFlip = false;
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, gain = 0.08, freq = 900, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const amp = this.ctx.createGain();
    amp.gain.value = gain;
    src.connect(filter).connect(amp).connect(this.ctx.destination);
    src.start(t0);
  }

  step() { this.stepFlip = !this.stepFlip; this.noise(0.05, 0.025, this.stepFlip ? 500 : 420); }
  bump() { this.tone(90, 0.09, 'triangle', 0.10, 60); }
  coin() { this.tone(1320, 0.09, 'sine', 0.10); this.tone(1760, 0.14, 'sine', 0.10, null, 0.06); }
  gem() { [1046, 1318, 1568, 2093].forEach((f, i) => this.tone(f, 0.16, 'sine', 0.09, null, i * 0.05)); }
  key() { this.tone(880, 0.12, 'triangle', 0.12); this.tone(1174, 0.2, 'triangle', 0.12, null, 0.09); this.noise(0.08, 0.05, 3000, 0.02); }
  gate() { this.noise(0.7, 0.14, 300); this.tone(65, 0.7, 'sawtooth', 0.05, 45); this.tone(523, 0.25, 'triangle', 0.09, null, 0.55); }
  locked() { this.tone(196, 0.12, 'square', 0.06); this.tone(185, 0.16, 'square', 0.06, null, 0.11); }
  trap() { this.noise(0.18, 0.16, 2400); this.tone(220, 0.25, 'sawtooth', 0.10, 110); }
  wisp() { this.tone(740, 0.45, 'sine', 0.11, 1180); this.tone(370, 0.45, 'sine', 0.07, 590, 0.05); }
  flare() { this.noise(0.35, 0.10, 1600); this.tone(1568, 0.3, 'sine', 0.06, 2093); }
  marker() { this.tone(659, 0.1, 'triangle', 0.08); }
  dash() { this.noise(0.16, 0.05, 1200); }
  clear() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.28, 'triangle', 0.11, null, i * 0.11)); }
  fanfare() {
    [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) =>
      this.tone(f, 0.34, 'triangle', 0.12, null, i * 0.13));
    this.noise(0.8, 0.04, 4000, 0.5);
  }
}
