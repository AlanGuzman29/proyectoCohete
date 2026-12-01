/**
 * Sintetizador de audio procedural Web Audio API para Modo Sandbox.
 * Genera rugido de motores, chispas eléctricas, fugas de presión, alarmas y explosiones RUD
 * sin depender de archivos MP3/WAV externos.
 */
export class SandboxAudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.masterGain = null;
    this.thrusterGain = null;
    this.thrusterFilter = null;
    this.leakGain = null;
    this._lastAlarm = 0;
  }

  ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return true;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.45;
    this.masterGain.connect(this.ctx.destination);

    // Buffer de ruido blanco reutilizable (2s)
    const bufferSize = this.ctx.sampleRate * 2;
    this.noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = this.noiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      output[i] = (b0 + b1 + b2 + white * 0.18) * 0.4;
    }

    // Canal continuo de motor (rugido grave filtrado)
    const thrusterSrc = this.ctx.createBufferSource();
    thrusterSrc.buffer = this.noiseBuffer;
    thrusterSrc.loop = true;
    this.thrusterFilter = this.ctx.createBiquadFilter();
    this.thrusterFilter.type = 'lowpass';
    this.thrusterFilter.frequency.value = 180;
    this.thrusterGain = this.ctx.createGain();
    this.thrusterGain.gain.value = 0;
    thrusterSrc.connect(this.thrusterFilter);
    this.thrusterFilter.connect(this.thrusterGain);
    this.thrusterGain.connect(this.masterGain);
    thrusterSrc.start();

    // Canal continuo de fuga de presión (silbido agudo)
    const leakSrc = this.ctx.createBufferSource();
    leakSrc.buffer = this.noiseBuffer;
    leakSrc.loop = true;
    const leakFilter = this.ctx.createBiquadFilter();
    leakFilter.type = 'bandpass';
    leakFilter.frequency.value = 3400;
    leakFilter.Q.value = 2.5;
    this.leakGain = this.ctx.createGain();
    this.leakGain.gain.value = 0;
    leakSrc.connect(leakFilter);
    leakFilter.connect(this.leakGain);
    this.leakGain.connect(this.masterGain);
    leakSrc.start();

    return true;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.45, this.ctx.currentTime, 0.05);
    }
  }

  updateContinuous(throttle, altitudeMeters, leakRate = 0, isRunning = false) {
    if (!this.ctx || !this.thrusterGain) return;
    const now = this.ctx.currentTime;
    const atmAtten = Math.max(0.15, Math.exp(-Math.max(0, altitudeMeters) / 35000));
    const engineVol = isRunning && throttle > 0.01 ? throttle * 0.55 * atmAtten : 0;
    this.thrusterGain.gain.setTargetAtTime(engineVol, now, 0.08);
    this.thrusterFilter.frequency.setTargetAtTime(110 + throttle * 260 * atmAtten, now, 0.1);

    const leakVol = isRunning && leakRate > 0 ? Math.min(0.22, leakRate * 0.14) : 0;
    this.leakGain.gain.setTargetAtTime(leakVol, now, 0.1);
  }

  playSnap() {
    if (!this.ensureContext() || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.08);
    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playSparks() {
    if (!this.ensureContext() || this.muted) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 4; i++) {
      const t = now + i * 0.055;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 2800 + Math.random() * 2200;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.28, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      src.start(t);
      src.stop(t + 0.05);
    }
  }

  playAlarm() {
    if (!this.ensureContext() || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this._lastAlarm < 1.2) return;
    this._lastAlarm = now;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(740, now);
    osc.frequency.setValueAtTime(520, now + 0.12);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  playExplosion() {
    if (!this.ensureContext() || this.muted) return;
    const now = this.ctx.currentTime;

    // Retumbo sub-grave
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(95, now);
    sub.frequency.exponentialRampToValueAtTime(22, now + 1.4);
    subGain.gain.setValueAtTime(0.9, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 1.6);
    sub.connect(subGain);
    subGain.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 1.65);

    // Onda expansiva de ruido
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(120, now + 1.8);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.85, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.9);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 1.95);
  }

  stopAll() {
    if (!this.ctx || !this.thrusterGain) return;
    const now = this.ctx.currentTime;
    this.thrusterGain.gain.setTargetAtTime(0, now, 0.05);
    this.leakGain.gain.setTargetAtTime(0, now, 0.05);
  }
}
