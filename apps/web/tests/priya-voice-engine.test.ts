import { afterEach, describe, expect, it, vi } from "vitest";
import {
  computeRmsEnergy,
  computeVadThresholds,
  encodePcmChunksToWav,
  PriyaLiveVoiceSession,
  transitionPriyaVoiceState,
  type PriyaVoiceState,
} from "@/features/workspace/priya-voice-engine";

describe("Priya hands-free barge-in voice engine", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("supports full-duplex lifecycle and immediate barge-in interruption", () => {
    let st = transitionPriyaVoiceState("IDLE", "SESSION_START");
    expect(st).toBe("LISTENING");

    st = transitionPriyaVoiceState(st, "SPEECH_DETECTED");
    expect(st).toBe("RECORDING");

    st = transitionPriyaVoiceState(st, "UTTERANCE_READY");
    expect(st).toBe("TRANSCRIBING");

    st = transitionPriyaVoiceState(st, "TRANSCRIPT_OK");
    expect(st).toBe("THINKING");

    st = transitionPriyaVoiceState(st, "REPLY_READY");
    expect(st).toBe("SPEAKING");

    // Interrupt mid-sentence -> immediately transitions to INTERRUPTED -> RECORDING without IDLE
    st = transitionPriyaVoiceState(st, "BARGE_IN");
    expect(st).toBe("INTERRUPTED");
    st = transitionPriyaVoiceState(st, "SPEECH_DETECTED");
    expect(st).toBe("RECORDING");

    // Also allow barge-in during THINKING and TRANSCRIBING
    expect(transitionPriyaVoiceState("THINKING", "BARGE_IN")).toBe("INTERRUPTED");
    expect(transitionPriyaVoiceState("TRANSCRIBING", "BARGE_IN")).toBe("INTERRUPTED");
    expect(transitionPriyaVoiceState("SPEAKING", "STOP_SPEAKING")).toBe("LISTENING");
    expect(transitionPriyaVoiceState("THINKING", "STOP_SPEAKING")).toBe("LISTENING");

    // Normal completion returns seamlessly to LISTENING (never forces click again)
    st = transitionPriyaVoiceState("SPEAKING", "AUDIO_ENDED");
    expect(st).toBe("LISTENING");

    // Empty transcript gracefully resumes listening instead of killing the session
    st = transitionPriyaVoiceState("TRANSCRIBING", "TRANSCRIPT_EMPTY");
    expect(st).toBe("LISTENING");

    // Errors recover via RETRY and SESSION_END always returns IDLE
    st = transitionPriyaVoiceState(st, "FAIL");
    expect(st).toBe("ERROR");
    expect(transitionPriyaVoiceState(st, "RETRY")).toBe("LISTENING");
    expect(transitionPriyaVoiceState("SPEAKING", "SESSION_END")).toBe("IDLE");
    expect(transitionPriyaVoiceState("ERROR", "SESSION_END")).toBe("IDLE");
  });

  it("ignores stale/invalid transitions to prevent race conditions", () => {
    expect(transitionPriyaVoiceState("IDLE", "BARGE_IN")).toBe("IDLE");
    expect(transitionPriyaVoiceState("LISTENING", "AUDIO_ENDED")).toBe("LISTENING");
    expect(transitionPriyaVoiceState("RECORDING", "TRANSCRIPT_OK")).toBe("RECORDING");
    expect(transitionPriyaVoiceState("IDLE", "UTTERANCE_READY")).toBe("IDLE");
  });

  it("encodes Float32 PCM chunks into valid 16 kHz mono RIFF/WAVE bytes and handles clipping/empty", async () => {
    const sr = 48_000;
    const chunk = new Float32Array(sr / 2);
    for (let i = 0; i < chunk.length; i++) {
      chunk[i] = Math.sin((2 * Math.PI * 440 * i) / sr) * 1.4; // intentionally > 1.0 to test clamp
    }
    const blob = encodePcmChunksToWav([chunk], sr, 16_000);
    expect(blob.type).toBe("audio/wav");
    const buf = new Uint8Array(await blob.arrayBuffer());
    const header = String.fromCharCode(...buf.slice(0, 4));
    const wave = String.fromCharCode(...buf.slice(8, 12));
    expect(header).toBe("RIFF");
    expect(wave).toBe("WAVE");
    // 0.5s @ 16kHz mono 16-bit PCM = 16000 bytes + 44 header
    expect(buf.byteLength).toBe(16_044);

    // Empty chunks still produce a well-formed minimal WAV header without throwing
    const emptyWav = encodePcmChunksToWav([], 48_000, 16_000);
    expect(emptyWav.size).toBe(46);
  });

  it("computes RMS energy and stricter echo-safe barge-in thresholds", () => {
    expect(computeRmsEnergy(new Float32Array([0, 0, 0]))).toBe(0);
    const rms = computeRmsEnergy(new Float32Array([0.5, -0.5, 0.5, -0.5]));
    expect(rms).toBeCloseTo(0.5, 4);
    const { listenThreshold, bargeInThreshold } = computeVadThresholds(0.01);
    expect(bargeInThreshold).toBeGreaterThan(listenThreshold);
  });

  it("reports clear ERROR state when microphone permission is denied", async () => {
    const states: PriyaVoiceState[] = [];
    const errors: string[] = [];
    Object.defineProperty(globalThis.navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: vi
          .fn()
          .mockRejectedValue(new DOMException("Permission denied", "NotAllowedError")),
      },
    });
    const session = new PriyaLiveVoiceSession({
      onStateChange: (s) => states.push(s),
      onAudioLevel: () => {},
      onDurationMs: () => {},
      onUtteranceReady: () => {},
      onBargeIn: () => {},
      onError: (m) => errors.push(m),
    });
    await session.start();
    expect(session.state).toBe("ERROR");
    expect(errors[0]).toMatch(/permission was denied/i);
    expect(states).toContain("ERROR");
  });

  it("tears down cleanly and emits ERROR if active mic track disconnects mid-session", async () => {
    let endedCb: (() => void) | null = null;
    const stopSpy = vi.fn();
    const fakeTrack = {
      enabled: true,
      stop: stopSpy,
      addEventListener: vi.fn((ev: string, cb: () => void) => {
        if (ev === "ended") endedCb = cb;
      }),
      removeEventListener: vi.fn(),
    };
    const fakeStream = { getAudioTracks: () => [fakeTrack], getTracks: () => [fakeTrack] };
    Object.defineProperty(globalThis.navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: vi.fn().mockResolvedValue(fakeStream) },
    });

    class FakeAudioContext {
      sampleRate = 48_000;
      state = "running";
      destination = {};
      resume = vi.fn().mockResolvedValue(undefined);
      close = vi.fn().mockResolvedValue(undefined);
      createMediaStreamSource = vi.fn(() => ({ connect: vi.fn(), disconnect: vi.fn() }));
      createScriptProcessor = vi.fn(() => ({
        onaudioprocess: null,
        connect: vi.fn(),
        disconnect: vi.fn(),
      }));
      createGain = vi.fn(() => ({ gain: { value: 1 }, connect: vi.fn() }));
    }
    vi.stubGlobal("AudioContext", FakeAudioContext);

    const errors: string[] = [];
    const session = new PriyaLiveVoiceSession({
      onStateChange: () => {},
      onAudioLevel: () => {},
      onDurationMs: () => {},
      onUtteranceReady: () => {},
      onBargeIn: () => {},
      onError: (m) => errors.push(m),
    });
    await session.start();
    expect(session.state).toBe("LISTENING");
    expect(endedCb).toBeTruthy();

    endedCb!();
    expect(stopSpy).toHaveBeenCalled();
    expect(session.state).toBe("ERROR");
    expect(errors[0]).toMatch(/disconnected|revoked/i);
  });
});
