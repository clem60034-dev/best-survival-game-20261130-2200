// Ember Hollow: Last Lantern — procedural WebAudio, zero audio files.
// Every sound is synthesized; nothing is loaded over the network.
function AudioEngine() {
  this.ctx = null; this.muted = false; this.droneNodes = null; this.started = false;
}
AudioEngine.prototype.ensureStarted = function () {
  if (this.started) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.started = true;
  } catch (e) { this.ctx = null; }
};
AudioEngine.prototype.now = function () { return this.ctx ? this.ctx.currentTime : 0; };
AudioEngine.prototype.tone = function (freq, dur, type, vol, slideTo) {
  if (!this.ctx || this.muted) return;
  try {
    const t = this.now();
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol || 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.ctx.destination);
    o.start(t); o.stop(t + dur + 0.02);
  } catch (e) {}
};
AudioEngine.prototype.noiseBurst = function (dur, vol, lowpass) {
  if (!this.ctx || this.muted) return;
  try {
    const t = this.now(), len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lowpass || 1200;
    const g = this.ctx.createGain(); g.gain.value = vol || 0.15;
    src.connect(f); f.connect(g); g.connect(this.ctx.destination); src.start(t);
  } catch (e) {}
};
AudioEngine.prototype.pickup = function () { this.tone(660, 0.09, 'sine', 0.10, 990); };
AudioEngine.prototype.chop = function () { this.noiseBurst(0.08, 0.20, 900); this.tone(140, 0.08, 'triangle', 0.14, 90); };
AudioEngine.prototype.chime = function () {
  if (!this.ctx || this.muted) return;
  const notes = [523, 659, 784];
  for (let i = 0; i < notes.length; i++) {
    const self = this;
    setTimeout(function () { self.tone(notes[i], 0.22, 'sine', 0.10); }, i * 70);
  }
};
AudioEngine.prototype.hiss = function () { this.noiseBurst(0.35, 0.10, 3200); this.tone(1800, 0.3, 'sawtooth', 0.03, 900); };
AudioEngine.prototype.thud = function () { this.tone(90, 0.18, 'sine', 0.22, 45); this.noiseBurst(0.1, 0.16, 500); };
AudioEngine.prototype.bubble = function () { this.tone(300, 0.12, 'sine', 0.08, 520); this.tone(420, 0.14, 'sine', 0.06, 700); };
AudioEngine.prototype.step = function () { this.noiseBurst(0.04, 0.05, 600); };
AudioEngine.prototype.dawnChord = function () {
  if (!this.ctx || this.muted) return;
  const self = this;
  [261, 329, 392, 523].forEach(function (f, i) {
    setTimeout(function () { self.tone(f, 0.9, 'triangle', 0.07); }, i * 90);
  });
};
AudioEngine.prototype.setNightDrone = function (on) {
  if (!this.ctx) return;
  try {
    if (on && !this.droneNodes) {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = 'sine'; o.frequency.value = 55; g.gain.value = this.muted ? 0 : 0.035;
      o.connect(g); g.connect(this.ctx.destination); o.start();
      this.droneNodes = { o: o, g: g };
    } else if (!on && this.droneNodes) {
      const d = this.droneNodes; this.droneNodes = null;
      d.g.gain.linearRampToValueAtTime(0, this.now() + 0.5);
      setTimeout(function () { try { d.o.stop(); } catch (e) {} }, 600);
    } else if (this.droneNodes) {
      this.droneNodes.g.gain.value = this.muted ? 0 : 0.035;
    }
  } catch (e) {}
};
AudioEngine.prototype.toggleMute = function () {
  this.muted = !this.muted;
  if (this.droneNodes) this.droneNodes.g.gain.value = this.muted ? 0 : 0.035;
  return this.muted;
};
