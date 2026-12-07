// Every sound is synthesised with WebAudio: no audio files, no copied
// music. The context is created lazily on the first gesture so browsers
// that block autoplay stay quiet instead of throwing.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
  }

  /** Create the context on a user gesture; safe to call repeatedly. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  /** A short burst of filtered noise, the raw material of kicks and cheers. */
  noiseBurst({ seconds, type, from, to, gain, when = 0 }) {
    if (!this.ctx || !this.enabled) return;
    const t0 = this.ctx.currentTime + when;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * seconds));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(from, t0);
    if (to !== undefined) filter.frequency.exponentialRampToValueAtTime(Math.max(30, to), t0 + seconds);
    const amp = this.ctx.createGain();
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    source.connect(filter).connect(amp).connect(this.master);
    source.start(t0);
    source.stop(t0 + seconds);
  }

  /** A tone that slides from `from` to `to` Hz over `seconds`. */
  tone({ wave, from, to, seconds, gain, when = 0 }) {
    if (!this.ctx || !this.enabled) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(from, t0);
    if (to !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + seconds);
    const amp = this.ctx.createGain();
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(amp).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + seconds);
  }

  /** The thump of a boot on the ball; harder kicks thump lower and louder. */
  kick(power = 0.5) {
    this.tone({ wave: 'sine', from: 150 + 60 * power, to: 55, seconds: 0.12, gain: 0.25 + 0.45 * power });
    this.noiseBurst({ seconds: 0.06, type: 'lowpass', from: 900, gain: 0.12 + 0.2 * power });
  }

  /** The referee's whistle: two short blasts, or one long blast to end it. */
  whistle(long = false) {
    this.tone({ wave: 'square', from: 2350, to: 2350, seconds: 0.22, gain: 0.08 });
    this.tone({ wave: 'square', from: 2480, to: 2480, seconds: 0.22, gain: 0.05, when: 0.02 });
    if (long) {
      this.tone({ wave: 'square', from: 2350, to: 2350, seconds: 0.7, gain: 0.08, when: 0.32 });
      this.tone({ wave: 'square', from: 2480, to: 2480, seconds: 0.7, gain: 0.05, when: 0.34 });
    }
  }

  /** The crowd rising as one: a swell of noise that holds, then fades. */
  cheer() {
    this.noiseBurst({ seconds: 1.6, type: 'bandpass', from: 700, to: 1400, gain: 0.32 });
    this.noiseBurst({ seconds: 1.1, type: 'highpass', from: 1800, gain: 0.1, when: 0.15 });
  }

  /** A soft click for the menus. */
  click() {
    this.tone({ wave: 'triangle', from: 660, to: 520, seconds: 0.06, gain: 0.08 });
  }
}
