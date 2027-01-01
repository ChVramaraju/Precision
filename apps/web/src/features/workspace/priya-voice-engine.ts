/**
 * Pure TypeScript voice state machine, PCM-16 WAV encoder, and hands-free VAD helpers
 * for Priya's full-duplex barge-in conversation partner (zero push-to-talk required).
 *
 * Explicit canonical states:
 *   IDLE | LISTENING | RECORDING | TRANSCRIBING | THINKING | SPEAKING | INTERRUPTED | ERROR
 */

export type PriyaVoiceState =
  | "IDLE"
  | "LISTENING"
  | "RECORDING"
  | "TRANSCRIBING"
  | "THINKING"
  | "SPEAKING"
  | "INTERRUPTED"
  | "ERROR";

export type PriyaVoiceEvent =
  | "SESSION_START"
  | "SESSION_END"
  | "SPEECH_DETECTED"
  | "BARGE_IN"
  | "UTTERANCE_READY"
  | "TRANSCRIPT_OK"
  | "TRANSCRIPT_EMPTY"
  | "REPLY_READY"
  | "AUDIO_PLAYING"
  | "AUDIO_ENDED"
  | "STOP_SPEAKING"
  | "FAIL"
  | "RETRY";

/**
 * Deterministic, race-condition-resistant state transition table.
 * Invalid/stale events return the current state untouched rather than corrupting UI.
 */
export function transitionPriyaVoiceState(
  current: PriyaVoiceState,
  event: PriyaVoiceEvent,
): PriyaVoiceState {
  switch (event) {
    case "SESSION_END":
      return "IDLE";
    case "FAIL":
      return "ERROR";
    case "RETRY":
      return "LISTENING";
    case "BARGE_IN":
      if (current === "SPEAKING" || current === "THINKING" || current === "TRANSCRIBING") {
        return "INTERRUPTED";
      }
      return current;
    case "STOP_SPEAKING":
      if (current === "SPEAKING" || current === "THINKING") {
        return "LISTENING";
      }
      return current;
    case "SESSION_START":
      return current === "IDLE" || current === "ERROR" ? "LISTENING" : current;
    case "SPEECH_DETECTED":
      if (current === "LISTENING" || current === "INTERRUPTED") {
        return "RECORDING";
      }
      return current;
    case "UTTERANCE_READY":
      return current === "RECORDING" ? "TRANSCRIBING" : current;
    case "TRANSCRIPT_EMPTY":
      return current === "TRANSCRIBING" ? "LISTENING" : current;
    case "TRANSCRIPT_OK":
      return current === "TRANSCRIBING" ? "THINKING" : current;
    case "REPLY_READY":
      return current === "THINKING" ? "SPEAKING" : current;
    case "AUDIO_PLAYING":
      return current === "THINKING" || current === "SPEAKING" ? "SPEAKING" : current;
    case "AUDIO_ENDED":
      return current === "SPEAKING" ? "LISTENING" : current;
    default:
      return current;
  }
}

export const PRIYA_VOICE_STATE_LABELS: Record<PriyaVoiceState, string> = {
  IDLE: "Voice off",
  LISTENING: "Listening hands-free",
  RECORDING: "Hearing you…",
  TRANSCRIBING: "Transcribing speech…",
  THINKING: "Priya is thinking…",
  SPEAKING: "Priya is speaking… (speak to interrupt)",
  INTERRUPTED: "Interrupted — listening…",
  ERROR: "Voice needs attention",
};

/**
 * Downsample Float32 PCM chunks from AudioContext sample rate (typically 44.1/48 kHz)
 * to 16 kHz mono 16-bit PCM RIFF/WAVE bytes — universally accepted by Sarvam Saaras v4
 * with zero WebM `;codecs=opus` container quirks.
 */
export function encodePcmChunksToWav(
  chunks: Float32Array[],
  inputSampleRate: number,
  targetSampleRate = 16_000,
): Blob {
  let totalLen = 0;
  for (const c of chunks) totalLen += c.length;
  const merged = new Float32Array(totalLen);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.length;
  }

  const ratio = inputSampleRate / targetSampleRate;
  const outLength = Math.max(1, Math.floor(merged.length / ratio));
  const buffer = new ArrayBuffer(44 + outLength * 2);
  const view = new DataView(buffer);

  const writeAscii = (pos: number, text: string) => {
    for (let i = 0; i < text.length; i++) {
      view.setUint8(pos + i, text.charCodeAt(i));
    }
  };

  writeAscii(0, "RIFF");
  view.setUint32(4, 36 + outLength * 2, true);
  writeAscii(8, "WAVE");
  writeAscii(12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // Linear PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, targetSampleRate, true);
  view.setUint32(28, targetSampleRate * 2, true); // Byte rate
  view.setUint16(32, 2, true); // Block align
  view.setUint16(34, 16, true); // Bits per sample
  writeAscii(36, "data");
  view.setUint32(40, outLength * 2, true);

  let writeOffset = 44;
  for (let i = 0; i < outLength; i++) {
    const idx = Math.min(merged.length - 1, Math.floor(i * ratio));
    const sample = Math.max(-1, Math.min(1, merged[idx] ?? 0));
    view.setInt16(writeOffset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
    writeOffset += 2;
  }

  return new Blob([buffer], { type: "audio/wav" });
}

export function computeRmsEnergy(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i] ?? 0;
    sum += s * s;
  }
  return Math.sqrt(sum / samples.length);
}

/**
 * Adaptive VAD thresholds:
 * - While listening/idle: sensitive to normal speech above ambient floor.
 * - While Priya is speaking: stricter barge-in threshold to avoid speaker echo self-triggering.
 */
export function computeVadThresholds(noiseFloor: number): {
  listenThreshold: number;
  bargeInThreshold: number;
} {
  const clamped = Math.max(0.004, Math.min(0.04, noiseFloor));
  return {
    listenThreshold: Math.max(0.026, clamped * 2.8),
    bargeInThreshold: Math.max(0.062, clamped * 3.8),
  };
}

export interface LiveVoiceSessionCallbacks {
  onStateChange: (next: PriyaVoiceState) => void;
  onAudioLevel: (rms: number) => void;
  onDurationMs: (ms: number) => void;
  onUtteranceReady: (wavBlob: Blob, durationMs: number) => void;
  onBargeIn: () => void;
  onError: (message: string) => void;
}

export interface LiveVoiceSessionOptions {
  /** Ambient silence duration to close an utterance naturally (ms). */
  silenceHangoverMs?: number;
  /** Minimum captured speech to submit to STT (ms). */
  minSpeechMs?: number;
  /** Hard maximum utterance length (ms). */
  maxUtteranceMs?: number;
  /** Sustained speech frames needed to interrupt Priya while speaking (ms). */
  bargeInHoldMs?: number;
}

/**
 * Hands-free, echo-cancelled Web Audio VAD + pre-roll ring buffer controller.
 * Keeps the microphone stream active across turns so users can interrupt Priya naturally
 * mid-sentence and keep speaking without ever holding or re-clicking a button.
 */
export class PriyaLiveVoiceSession {
  private stream: MediaStream | null = null;
  private ctx: AudioContext | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private processor: ScriptProcessorNode | null = null;
  private preRoll: Float32Array[] = [];
  private utteranceChunks: Float32Array[] = [];
  private isRecording = false;
  private muted = false;
  private active = false;
  private noiseFloor = 0.008;
  private speechStartTs = 0;
  private lastVoiceTs = 0;
  private bargeInAccumMs = 0;
  private currentState: PriyaVoiceState = "IDLE";
  private lastUiEmitTs = 0;
  private visibilityHandler: (() => void) | null = null;
  private trackEndedHandler: (() => void) | null = null;

  private readonly silenceHangoverMs: number;
  private readonly minSpeechMs: number;
  private readonly maxUtteranceMs: number;
  private readonly bargeInHoldMs: number;

  constructor(
    private readonly cb: LiveVoiceSessionCallbacks,
    opts: LiveVoiceSessionOptions = {},
  ) {
    this.silenceHangoverMs = opts.silenceHangoverMs ?? 1150;
    this.minSpeechMs = opts.minSpeechMs ?? 380;
    this.maxUtteranceMs = opts.maxUtteranceMs ?? 22_000;
    this.bargeInHoldMs = opts.bargeInHoldMs ?? 180;
  }

  get state(): PriyaVoiceState {
    return this.currentState;
  }

  setExternalState(next: PriyaVoiceState): void {
    this.currentState = next;
    this.cb.onStateChange(next);
    if (next === "LISTENING") {
      this.bargeInAccumMs = 0;
      this.cb.onDurationMs(0);
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.stream) {
      for (const track of this.stream.getAudioTracks()) {
        track.enabled = !muted;
      }
    }
    if (muted && this.isRecording) {
      this.utteranceChunks = [];
      this.isRecording = false;
      this.cb.onDurationMs(0);
      this.setExternalState("LISTENING");
    }
  }

  async start(): Promise<void> {
    if (this.active) return;
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      this.cb.onError(
        "Live voice requires a browser supporting microphone access (Chrome/Edge/Safari over localhost or HTTPS).",
      );
      this.setExternalState("ERROR");
      return;
    }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });
    } catch (err) {
      const denied = err instanceof DOMException && err.name === "NotAllowedError";
      this.cb.onError(
        denied
          ? "Microphone permission was denied. Allow microphone access in Chrome site settings to talk with Priya hands-free."
          : "No working microphone device was detected. Connect a mic or continue typing below.",
      );
      this.setExternalState("ERROR");
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AudioCtx();
    if (this.ctx.state === "suspended") {
      await this.ctx.resume().catch(() => {});
    }
    this.source = this.ctx.createMediaStreamSource(this.stream);
    // 2048-sample mono buffer (~43ms @ 48kHz) — low latency VAD + clean pre-roll
    this.processor = this.ctx.createScriptProcessor(2048, 1, 1);
    const silentGain = this.ctx.createGain();
    silentGain.gain.value = 0;

    this.processor.onaudioprocess = (ev) => {
      if (!this.active || this.muted) {
        this.cb.onAudioLevel(0);
        return;
      }
      const raw = ev.inputBuffer.getChannelData(0);
      const chunk = new Float32Array(raw);
      const rms = computeRmsEnergy(chunk);
      const now = performance.now();
      const frameMs = (chunk.length / (this.ctx?.sampleRate || 48_000)) * 1000;

      // Always keep ~360ms pre-roll so the first syllable of an interruption is never clipped
      this.preRoll.push(chunk);
      if (this.preRoll.length > 9) this.preRoll.shift();

      if (now - this.lastUiEmitTs > 50) {
        this.lastUiEmitTs = now;
        this.cb.onAudioLevel(Math.min(1, rms * 6));
      }

      const { listenThreshold, bargeInThreshold } = computeVadThresholds(this.noiseFloor);

      // Update ambient noise floor gently only when NOT recording and NOT speaking
      if (this.currentState === "LISTENING" && rms < listenThreshold) {
        this.noiseFloor = this.noiseFloor * 0.94 + rms * 0.06;
      }

      // Immediate full-duplex barge-in detection while Priya is speaking/thinking/transcribing
      if (
        this.currentState === "SPEAKING" ||
        this.currentState === "THINKING" ||
        this.currentState === "TRANSCRIBING"
      ) {
        if (rms >= bargeInThreshold) {
          this.bargeInAccumMs += frameMs;
          if (this.bargeInAccumMs >= this.bargeInHoldMs) {
            this.bargeInAccumMs = 0;
            this.cb.onBargeIn();
            this.beginCapture(now);
          }
        } else {
          this.bargeInAccumMs = Math.max(0, this.bargeInAccumMs - frameMs * 0.6);
        }
        return;
      }

      // Normal hands-free listening -> recording
      if (!this.isRecording) {
        if (
          (this.currentState === "LISTENING" || this.currentState === "INTERRUPTED") &&
          rms >= listenThreshold
        ) {
          this.beginCapture(now);
        }
        return;
      }

      // Currently capturing user utterance
      this.utteranceChunks.push(chunk);
      const elapsedMs = now - this.speechStartTs;
      if (now - this.lastUiEmitTs <= 55) {
        this.cb.onDurationMs(elapsedMs);
      }

      if (rms >= listenThreshold * 0.78) {
        this.lastVoiceTs = now;
      }

      const quietMs = now - this.lastVoiceTs;
      if (quietMs >= this.silenceHangoverMs || elapsedMs >= this.maxUtteranceMs) {
        this.finalizeCapture(elapsedMs);
      }
    };

    this.source.connect(this.processor);
    this.processor.connect(silentGain);
    silentGain.connect(this.ctx.destination);

    this.trackEndedHandler = () => {
      if (!this.active) return;
      this.stop();
      this.cb.onError(
        "Microphone was disconnected or permission was revoked. Reconnect your mic and restart Live Voice.",
      );
      this.setExternalState("ERROR");
    };
    for (const track of this.stream.getAudioTracks()) {
      track.addEventListener("ended", this.trackEndedHandler);
    }

    this.visibilityHandler = () => {
      if (
        document.visibilityState === "visible" &&
        this.active &&
        this.ctx?.state === "suspended"
      ) {
        void this.ctx.resume().catch(() => {});
      }
    };
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", this.visibilityHandler);
    }

    this.active = true;
    this.setExternalState("LISTENING");
  }

  private beginCapture(now: number): void {
    this.isRecording = true;
    this.speechStartTs = now;
    this.lastVoiceTs = now;
    this.utteranceChunks = [...this.preRoll];
    this.setExternalState("RECORDING");
  }

  private finalizeCapture(durationMs: number): void {
    const chunks = this.utteranceChunks;
    const sr = this.ctx?.sampleRate || 48_000;
    this.utteranceChunks = [];
    this.isRecording = false;
    this.cb.onDurationMs(0);

    if (durationMs < this.minSpeechMs || chunks.length < 3) {
      // Ignore tiny accidental bumps/coughs; stay hands-free listening
      this.setExternalState("LISTENING");
      return;
    }

    const wavBlob = encodePcmChunksToWav(chunks, sr, 16_000);
    this.setExternalState("TRANSCRIBING");
    this.cb.onUtteranceReady(wavBlob, durationMs);
  }

  /** Discard any in-progress capture without submitting to STT (e.g., cancel/end). */
  cancelCurrentCapture(): void {
    this.utteranceChunks = [];
    this.isRecording = false;
    this.bargeInAccumMs = 0;
    this.cb.onDurationMs(0);
  }

  stop(): void {
    this.active = false;
    this.isRecording = false;
    this.utteranceChunks = [];
    this.preRoll = [];
    this.bargeInAccumMs = 0;
    if (this.processor) {
      this.processor.onaudioprocess = null;
      try {
        this.processor.disconnect();
      } catch {
        // Ignore teardown error.
      }
      this.processor = null;
    }
    if (this.source) {
      try {
        this.source.disconnect();
      } catch {
        // Ignore teardown error.
      }
      this.source = null;
    }
    if (this.visibilityHandler && typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", this.visibilityHandler);
      this.visibilityHandler = null;
    }
    if (this.stream) {
      for (const track of this.stream.getAudioTracks()) {
        if (this.trackEndedHandler) {
          track.removeEventListener("ended", this.trackEndedHandler);
        }
        track.stop();
      }
      this.stream = null;
    }
    this.trackEndedHandler = null;
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.cb.onAudioLevel(0);
    this.cb.onDurationMs(0);
    this.setExternalState("IDLE");
  }
}
