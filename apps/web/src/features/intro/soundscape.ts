import type { SceneId } from "./timeline";

/**
 * Procedural Web Audio API soundscape for Precision.
 * - Zero copyrighted samples or external URLs.
 * - Strictly defaults to muted (honors browser autoplay policies).
 * - Reuses a pre-allocated pink-like noise buffer (zero runtime allocations per transition).
 * - Throttles scene whooshes/chimes during rapid timeline scrubbing.
 */
export class PrecisionSoundscape {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneFilter: BiquadFilterNode | null = null;
  private droneGain: GainNode | null = null;
  private shimmerGain: GainNode | null = null;
  private oscillators: OscillatorNode[] = [];
  private noiseSource: AudioBufferSourceNode | null = null;
  private sharedNoiseBuffer: AudioBuffer | null = null;
  private enabled = false;
  private paused = false;
  private lastScene: SceneId | null = null;
  private lastCueMs = 0;
  private initialized = false;

  private ensureGraph(): boolean {
    if (this.initialized) return this.ctx !== null;
    if (typeof window === "undefined") return false;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;

    const ctx = new AudioCtx();
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    // Warm aubergine ambient pad (D2, A2, D3, F#3 detuned softly — open fifth/tenth)
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = "lowpass";
    droneFilter.frequency.value = 320;
    droneFilter.Q.value = 1.2;

    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.14;
    droneFilter.connect(droneGain);
    droneGain.connect(master);

    const freqs = [73.42, 110.0, 146.83, 185.0];
    const oscs: OscillatorNode[] = freqs.map((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? "sine" : "triangle";
      osc.frequency.value = freq;
      osc.detune.value = (idx - 1.5) * 4.5;
      const g = ctx.createGain();
      g.gain.value = idx === 0 ? 0.42 : 0.18;
      osc.connect(g);
      g.connect(droneFilter);
      osc.start();
      return osc;
    });

    // Pre-allocate reusable filtered pink-like noise buffer (2.5 seconds)
    const bufferLen = Math.floor(ctx.sampleRate * 2.5);
    const noiseBuffer = ctx.createBuffer(1, bufferLen, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufferLen; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.045 * white) / 1.045;
      data[i] = last * 2.0;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = "bandpass";
    bandpass.frequency.value = 2000;
    bandpass.Q.value = 0.9;

    const shimmerGain = ctx.createGain();
    shimmerGain.gain.value = 0.032;
    noise.connect(bandpass);
    bandpass.connect(shimmerGain);
    shimmerGain.connect(master);
    noise.start();

    this.ctx = ctx;
    this.masterGain = master;
    this.droneFilter = droneFilter;
    this.droneGain = droneGain;
    this.shimmerGain = shimmerGain;
    this.oscillators = oscs;
    this.noiseSource = noise;
    this.sharedNoiseBuffer = noiseBuffer;
    this.initialized = true;
    return true;
  }

  private playChime(freq: number, duration: number, volume: number, delay = 0): void {
    if (!this.ctx || !this.masterGain || !this.enabled || this.paused) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(volume, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.08);
  }

  private playWhoosh(duration: number, startFreq: number, endFreq: number): void {
    if (!this.ctx || !this.masterGain || !this.sharedNoiseBuffer || !this.enabled || this.paused) {
      return;
    }
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.sharedNoiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 1.6;
    filter.frequency.setValueAtTime(startFreq, now);
    filter.frequency.exponentialRampToValueAtTime(endFreq, now + duration);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.075, now + duration * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + Math.min(duration, 2.45));
  }

  public setEnabled(next: boolean): void {
    this.enabled = next;
    if (next) {
      if (!this.ensureGraph() || !this.ctx || !this.masterGain) return;
      if (this.ctx.state === "suspended" && !this.paused) {
        void this.ctx.resume();
      }
      this.masterGain.gain.setTargetAtTime(0.32, this.ctx.currentTime, 0.25);
    } else if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.16);
    }
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (!this.ctx || !this.masterGain) return;
    if (paused) {
      this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
    } else if (this.enabled) {
      if (this.ctx.state === "suspended") {
        void this.ctx.resume();
      }
      this.masterGain.gain.setTargetAtTime(0.32, this.ctx.currentTime, 0.2);
    }
  }

  public reset(): void {
    this.lastScene = null;
    this.lastCueMs = 0;
  }

  public updateScene(scene: SceneId): void {
    if (!this.enabled || this.paused || !this.ctx || !this.droneFilter || !this.shimmerGain) return;
    if (scene === this.lastScene) return;

    const nowMs = performance.now();
    const allowCues = nowMs - this.lastCueMs > 350;
    const hadPrevious = this.lastScene !== null;
    this.lastScene = scene;
    if (allowCues) this.lastCueMs = nowMs;

    const now = this.ctx.currentTime;
    switch (scene) {
      case 1:
        this.droneFilter.frequency.setTargetAtTime(290, now, 0.9);
        this.shimmerGain.gain.setTargetAtTime(0.024, now, 0.6);
        if (allowCues) this.playChime(293.66, 3.0, 0.052);
        break;
      case 2:
        if (hadPrevious && allowCues) this.playWhoosh(2.1, 280, 1420);
        this.droneFilter.frequency.setTargetAtTime(460, now, 0.9);
        this.shimmerGain.gain.setTargetAtTime(0.042, now, 0.6);
        if (allowCues) {
          this.playChime(440.0, 2.5, 0.058, 0.42);
          this.playChime(554.37, 2.3, 0.04, 0.68);
        }
        break;
      case 3:
        if (hadPrevious && allowCues) this.playWhoosh(1.95, 1480, 520);
        this.droneFilter.frequency.setTargetAtTime(720, now, 0.8);
        this.shimmerGain.gain.setTargetAtTime(0.052, now, 0.5);
        if (allowCues) {
          this.playChime(587.33, 2.2, 0.062, 0.38);
          this.playChime(739.99, 2.1, 0.048, 0.6);
          this.playChime(880.0, 2.0, 0.04, 0.84);
        }
        break;
      case 4:
        if (hadPrevious && allowCues) this.playWhoosh(2.05, 460, 1280);
        this.droneFilter.frequency.setTargetAtTime(600, now, 0.8);
        this.shimmerGain.gain.setTargetAtTime(0.036, now, 0.6);
        if (allowCues) {
          this.playChime(493.88, 2.7, 0.058, 0.4);
          this.playChime(659.25, 2.5, 0.05, 0.66);
        }
        break;
      case 5:
        if (hadPrevious && allowCues) this.playWhoosh(2.25, 1180, 380);
        this.droneFilter.frequency.setTargetAtTime(920, now, 0.9);
        this.droneGain?.gain.setTargetAtTime(0.17, now, 0.6);
        this.shimmerGain.gain.setTargetAtTime(0.022, now, 1.0);
        if (allowCues) {
          this.playChime(293.66, 3.8, 0.072, 0.35);
          this.playChime(440.0, 3.6, 0.06, 0.45);
          this.playChime(587.33, 3.4, 0.054, 0.56);
          this.playChime(659.25, 3.6, 0.05, 0.68);
          this.playChime(739.99, 3.8, 0.046, 0.82);
        }
        break;
    }
  }

  public dispose(): void {
    this.enabled = false;
    this.oscillators.forEach((osc) => {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // Ignore already-stopped nodes.
      }
    });
    this.oscillators = [];
    if (this.noiseSource) {
      try {
        this.noiseSource.stop();
        this.noiseSource.disconnect();
      } catch {
        // Ignore already-stopped source.
      }
      this.noiseSource = null;
    }
    this.sharedNoiseBuffer = null;
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.masterGain = null;
    this.droneFilter = null;
    this.droneGain = null;
    this.shimmerGain = null;
    this.initialized = false;
  }
}
