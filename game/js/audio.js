// Tiny WebAudio synth: launch whoosh, collision thud, tether click, win arpeggio.

export class Synth {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  tone(freqA, freqB, seconds, type = 'sine', gainPeak = 0.16) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    osc.type = type;
    osc.frequency.setValueAtTime(freqA, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqB), now + seconds);
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }

  noise(seconds = 0.18, gainPeak = 0.2) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = gainPeak;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start();
  }

  launch() { this.tone(220, 880, 0.35, 'sawtooth', 0.1); this.noise(0.25, 0.08); }
  crash() { this.noise(0.16, 0.22); this.tone(140, 45, 0.2, 'triangle', 0.2); }
  attach() { this.tone(660, 990, 0.09, 'square', 0.07); }
  place() { this.tone(330, 440, 0.12, 'sine', 0.12); }
  win() {
    this.tone(523, 523, 0.14, 'triangle', 0.14);
    setTimeout(() => this.tone(659, 659, 0.14, 'triangle', 0.14), 110);
    setTimeout(() => this.tone(784, 1046, 0.3, 'triangle', 0.16), 220);
  }
}
