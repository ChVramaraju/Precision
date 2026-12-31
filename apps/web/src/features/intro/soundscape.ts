import type { SceneId } from "./timeline";

/**
 * Original procedural Web Audio API cinematic soundscape for Precision.
 * - Zero copyrighted samples or external URLs.
 * - Strictly defaults to muted (honors browser autoplay policies).
 * - Evolves smoothly across Scenes 01 -> 05 with crystalline harmonic cues.
 * - Cleanly supports pause, resume, replay, and full resource disposal.
 */
export class PrecisionSoundscape {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneFilter: BiquadFilterNode | null = null;
  private droneGain: GainNode | null = null;
  private shimmerGain: GainNode | null = null;
  private oscillators: OscillatorNode[] = [];
  private noiseSource: AudioBufferSourceNode | null = null;
  private enabled = false;
  private paused = false;
  private lastScene: SceneId | null = null;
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

    // Warm aubergine ambient pad (D2, A2, F#3 detuned softly — open fifth/tenth)
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = "lowpass";
    droneFilter.frequency.value = 340;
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

    // Subtle filtered pink-like particle shimmer bed
    const bufferLen = ctx.sampleRate * 2;
    const noiseBuffer = ctx.createBuffer(1, bufferLen, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufferLen; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 2.1;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = "bandpass";
    bandpass.frequency.value = 2100;
    bandpass.Q.value = 0.9;

    const shimmerGain = ctx.createGain();
    shimmerGain.gain.value = 0.035;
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
  }

  private playWhoosh(duration: number, startFreq: number, endFreq: number): void {
    if (!this.ctx || !this.masterGain || !this.enabled || this.paused) return;
    const now = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.06 * white) / 1.06;
      ch[i] = last * 1.9;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 1.6;
    filter.frequency.setValueAtTime(startFreq, now);
    filter.frequency.exponentialRampToValueAtTime(endFreq, now + duration);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.085, now + duration * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + duration + 0.05);
  }

  public updateScene(scene: SceneId): void {
    if (!this.enabled || this.paused || !this.ctx || !this.droneFilter || !this.shimmerGain) return;
    if (scene === this.lastScene) return;
    const hadPrevious = this.lastScene !== null;
    this.lastScene = scene;

    const now = this.ctx.currentTime;
    switch (scene) {
      case 1:
        this.droneFilter.frequency.setTargetAtTime(300, now, 0.9);
        this.shimmerGain.gain.setTargetAtTime(0.026, now, 0.6);
        this.playChime(293.66, 3.0, 0.055);
        break;
      case 2:
        if (hadPrevious) this.playWhoosh(2.2, 280, 1450);
        this.droneFilter.frequency.setTargetAtTime(460, now, 0.9);
        this.shimmerGain.gain.setTargetAtTime(0.044, now, 0.6);
        this.playChime(440.0, 2.5, 0.06, 0.45);
        this.playChime(554.37, 2.3, 0.042, 0.72);
        break;
      case 3:
        if (hadPrevious) this.playWhoosh(2.0, 1500, 520);
        this.droneFilter.frequency.setTargetAtTime(720, now, 0.8);
        this.shimmerGain.gain.setTargetAtTime(0.055, now, 0.5);
        this.playChime(587.33, 2.2, 0.065, 0.4);
        this.playChime(739.99, 2.1, 0.05, 0.62);
        this.playChime(880.0, 2.0, 0.042, 0.86);
        break;
      case 4:
        if (hadPrevious) this.playWhoosh(2.1, 460, 1280);
        this.droneFilter.frequency.setTargetAtTime(600, now, 0.8);
        this.shimmerGain.gain.setTargetAtTime(0.038, now, 0.6);
        this.playChime(493.88, 2.7, 0.06, 0.42);
        this.playChime(659.25, 2.5, 0.052, 0.68);
        break;
      case 5:
        if (hadPrevious) this.playWhoosh(2.3, 1180, 380);
        // Warm D-major-9th brand resolution bloom
        this.droneFilter.frequency.setTargetAtTime(920, now, 0.9);
        this.droneGain?.gain.setTargetAtTime(0.17, now, 0.6);
        this.shimmerGain.gain.setTargetAtTime(0.022, now, 1.0);
        this.playChime(293.66, 3.8, 0.075, 0.35);
        this.playChime(440.0, 3.6, 0.062, 0.45);
        this.playChime(587.33, 3.4, 0.056, 0.56);
        this.playChime(659.25, 3.6, 0.052, 0.68);
        this.playChime(739.99, 3.8, 0.048, 0.82);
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
