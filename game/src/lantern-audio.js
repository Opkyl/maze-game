// Synthesized WebAudio sounds for the garden at dusk — soft steps on
// gravel, a chime for each golden leaf, the moon gate swinging open.
// No audio files, no network: every sound is a few oscillators.

export class LanternAudio {
  constructor() {
    this.context = null;
    this.muted = false;
  }

  // Browsers only allow audio after a user gesture; call on first input.
  wake() {
    if (this.context || typeof window === 'undefined') return;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    this.context = new AudioCtor();
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone(frequency, seconds, { type = 'sine', gain = 0.12, slideTo = null, delay = 0 } = {}) {
    if (!this.context || this.muted) return;
    const start = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    const envelope = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(gain, start + 0.015);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    oscillator.connect(envelope).connect(this.context.destination);
    oscillator.start(start);
    oscillator.stop(start + seconds + 0.05);
  }

  stepSound() {
    this.tone(140 + Math.random() * 40, 0.07, { type: 'triangle', gain: 0.035 });
  }

  bumpSound() {
    this.tone(90, 0.1, { type: 'triangle', gain: 0.06, slideTo: 60 });
  }

  leafSound(leavesHeld) {
    const base = 660 * Math.pow(1.335, leavesHeld - 1);
    this.tone(base, 0.35, { gain: 0.1 });
    this.tone(base * 1.5, 0.45, { gain: 0.07, delay: 0.07 });
  }

  flaskSound() {
    this.tone(420, 0.2, { type: 'triangle', gain: 0.09, slideTo: 760 });
  }

  gateOpenSound() {
    for (const [i, freq] of [392, 523.25, 659.25, 783.99].entries()) {
      this.tone(freq, 0.7, { gain: 0.09, delay: i * 0.11 });
    }
  }

  lockedGateSound() {
    this.tone(196, 0.18, { type: 'square', gain: 0.04 });
    this.tone(185, 0.24, { type: 'square', gain: 0.04, delay: 0.13 });
  }

  guideSound() {
    this.tone(1174.66, 0.3, { gain: 0.06 });
    this.tone(1567.98, 0.4, { gain: 0.05, delay: 0.09 });
  }

  winSound() {
    for (const [i, freq] of [523.25, 659.25, 783.99, 1046.5, 1318.5].entries()) {
      this.tone(freq, 0.9, { gain: 0.1, delay: i * 0.13 });
    }
  }
}
