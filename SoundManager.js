export class SoundManager {
  constructor() {
    this._ctx = null;
    this._engineNode = null;
    this._engineGain = null;
    this._masterGain = null;
    this._engineRunning = false;
    this._initialized = false;
  }

  _ensureContext() {
    if (this._ctx) return;
    this._ctx = new (window.AudioContext || window.webkitAudioContext)();
    this._masterGain = this._ctx.createGain();
    this._masterGain.gain.value = 0.4;
    this._masterGain.connect(this._ctx.destination);
    this._initialized = true;
  }

  startEngine() {
    this._ensureContext();
    if (this._engineRunning) return;

    // Engine: layered oscillators
    this._engineGain = this._ctx.createGain();
    this._engineGain.gain.value = 0.15;
    this._engineGain.connect(this._masterGain);

    // Low rumble
    this._osc1 = this._ctx.createOscillator();
    this._osc1.type = 'sawtooth';
    this._osc1.frequency.value = 60;

    // Mid growl
    this._osc2 = this._ctx.createOscillator();
    this._osc2.type = 'square';
    this._osc2.frequency.value = 120;

    // Distortion filter
    const distortionFilter = this._ctx.createBiquadFilter();
    distortionFilter.type = 'lowpass';
    distortionFilter.frequency.value = 800;

    this._osc1.connect(distortionFilter);
    this._osc2.connect(distortionFilter);
    distortionFilter.connect(this._engineGain);

    this._osc1.start();
    this._osc2.start();
    this._engineRunning = true;
  }

  updateEngine(speedRatio) {
    if (!this._engineRunning || !this._ctx) return;
    // Map speed to pitch (60-220 Hz) and volume
    const freq1 = 60 + speedRatio * 160;
    const freq2 = 120 + speedRatio * 280;
    const vol = 0.08 + speedRatio * 0.18;

    const t = this._ctx.currentTime;
    this._osc1.frequency.setTargetAtTime(freq1, t, 0.1);
    this._osc2.frequency.setTargetAtTime(freq2, t, 0.1);
    this._engineGain.gain.setTargetAtTime(vol, t, 0.1);
  }

  stopEngine() {
    if (!this._engineRunning) return;
    this._engineGain.gain.setTargetAtTime(0, this._ctx.currentTime, 0.2);
    setTimeout(() => {
      try { this._osc1.stop(); this._osc2.stop(); } catch (_) {}
      this._engineRunning = false;
    }, 400);
  }

  playCrash() {
    this._ensureContext();
    // Noise burst for crash
    const bufferSize = this._ctx.sampleRate * 0.6;
    const buffer = this._ctx.createBuffer(1, bufferSize, this._ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 0.5);
    }
    const source = this._ctx.createBufferSource();
    source.buffer = buffer;

    const gainNode = this._ctx.createGain();
    gainNode.gain.value = 1.0;
    gainNode.gain.setTargetAtTime(0, this._ctx.currentTime + 0.1, 0.2);

    const filter = this._ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 400;

    source.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(this._masterGain);
    source.start();
  }

  pauseAll() {
    if (this._ctx && this._ctx.state === 'running') {
      this._ctx.suspend();
    }
  }

  resumeAll() {
    if (this._ctx && this._ctx.state === 'suspended') {
      this._ctx.resume();
    }
  }
}
