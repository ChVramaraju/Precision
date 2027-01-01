"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  AudioLines,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  PhoneOff,
  Plus,
  Send,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import { precisionApi } from "@/lib/api/precision-api";
import { cn } from "@/lib/utils";
import {
  PRIYA_VOICE_STATE_LABELS,
  PriyaLiveVoiceSession,
  transitionPriyaVoiceState,
  type PriyaVoiceState,
} from "./priya-voice-engine";
import { useWorkspaceStore } from "./workspace-store";
import type { WorkspaceProject } from "./workspace-types";

interface PriyaPanelProps {
  activeProject: WorkspaceProject | undefined;
  pathname: string;
  onClose?: () => void;
  expanded?: boolean;
  onToggleExpand?: () => void;
  className?: string;
}

interface ChatMessageItem {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  viaVoice?: boolean;
}

/**
 * Renders inline **bold** and `code` emphasis declaratively in React (zero dangerouslySetInnerHTML).
 */
function renderInlineEmphasis(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[var(--fg)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] px-1 py-0.5 font-mono text-[12px] text-[var(--accent)]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

/**
 * Lightweight structured message formatter supporting paragraphs, bulleted lists,
 * numbered lists, and **bold** emphasis for comfortable long-form assistant replies.
 */
export function FormattedPriyaMessage({ content, isUser }: { content: string; isUser?: boolean }) {
  if (isUser) {
    return <p className="whitespace-pre-wrap break-words">{content}</p>;
  }

  const blocks = content.split(/\n{2,}/).filter((b) => b.trim().length > 0);
  return (
    <div className="space-y-2.5">
      {blocks.map((block, bIdx) => {
        const lines = block.split("\n").map((l) => l.trim());
        const isBullet = lines.every((l) => l.startsWith("- ") || l.startsWith("• "));
        const isOrdered = lines.every((l) => /^\d+\.\s/.test(l));

        if (isBullet) {
          return (
            <ul key={bIdx} className="list-disc space-y-1.5 ps-5">
              {lines.map((line, i) => (
                <li key={i} className="break-words">
                  {renderInlineEmphasis(line.replace(/^[-•]\s+/, ""))}
                </li>
              ))}
            </ul>
          );
        }

        if (isOrdered) {
          return (
            <ol key={bIdx} className="list-decimal space-y-1.5 ps-5">
              {lines.map((line, i) => (
                <li key={i} className="break-words">
                  {renderInlineEmphasis(line.replace(/^\d+\.\s+/, ""))}
                </li>
              ))}
            </ol>
          );
        }

        return (
          <p key={bIdx} className="whitespace-pre-wrap break-words">
            {renderInlineEmphasis(block)}
          </p>
        );
      })}
    </div>
  );
}

function stripMarkdownForSpeech(raw: string): string {
  return raw
    .replace(/\n\n\*[^*]+—[^*]+\*\s*$/s, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^\s*[-•]\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();
}

function formatDuration(ms: number): string {
  const secs = Math.max(0, Math.floor(ms / 1000));
  const m = String(Math.floor(secs / 60)).padStart(2, "0");
  const s = String(secs % 60).padStart(2, "0");
  return `${m}:${s}`;
}

export function buildContextualPriyaReply(
  prompt: string,
  project: WorkspaceProject | undefined,
  pathname: string,
): string {
  const lower = prompt.toLowerCase();
  if (!project) {
    return [
      "You don't have an active project selected yet.",
      "Click **Create New Project** to paste a verbatim client request and generate traceable requirements.",
      "(Interactive demo — live AI backend pending.)",
    ].join("\n\n");
  }

  const confirmed = project.requirements.filter((r) => r.state === "CONFIRMED");
  const unclear = project.requirements.filter((r) => r.state === "UNCLEAR");
  const missing = project.requirements.filter((r) => r.state === "MISSING");
  const openQs = project.clarifications.filter(
    (q) => q.status !== "ANSWERED" && q.status !== "RESOLVED",
  );
  const proposedArch = project.architecture.filter((a) => a.status === "PROPOSED");
  const editedBrief = project.briefSections.filter((s) => s.manuallyEdited).length;

  if (lower.includes("missing") || lower.includes("gap")) {
    const items = missing.map((r) => `- **${r.id} — ${r.title}:** ${r.description}`);
    return [
      `**${project.name}** currently has **${missing.length} MISSING** requirement(s) that were not specified in the original client request.`,
      items.length > 0 ? items.join("\n") : "- No missing items are currently flagged.",
      "**Recommended next steps:**\n1. Open **Requirements** to review downstream impact.\n2. Approve or edit matching questions in **Clarifications**.\n3. Record verified client answers before promoting anything into official scope.",
      "(Interactive demo — live LLM pending.)",
    ].join("\n\n");
  }

  if (lower.includes("question") || lower.includes("clarif")) {
    const items = openQs.slice(0, 4).map((q) => `- **${q.id} (${q.priority}):** ${q.question}`);
    return [
      `There are **${openQs.length} open clarification question(s)** and **${unclear.length} UNCLEAR requirement(s)** in **${project.name}**.`,
      items.length > 0 ? items.join("\n") : "- All questions are answered or resolved.",
      "Remember: drafted questions are never marked sent automatically, and client answers are never fabricated.",
      "(Interactive demo — email delivery & live LLM pending.)",
    ].join("\n\n");
  }

  if (lower.includes("arch") || lower.includes("module") || lower.includes("portal")) {
    const items = proposedArch.map((a) => `- **${a.kind} — ${a.name}:** ${a.summary}`);
    return [
      `**${project.name}** has **${proposedArch.length} proposed architecture item(s)** held strictly separate from confirmed scope:`,
      items.length > 0 ? items.join("\n") : "- No unreviewed architecture proposals remain.",
      "Open **Architecture** to Accept, Mark Edited, or Reject each proposal individually, or inspect sample wireframes inside **Preview Studio**.",
      "(Interactive demo — live LLM pending.)",
    ].join("\n\n");
  }

  if (lower.includes("brief") || lower.includes("export")) {
    return [
      `The **9-section brief baseline** for **${project.name}** tracks **${editedBrief}** manually edited section(s) protected from silent overwrite.`,
      "- **Brief Builder:** Edit and save any section to append a new version snapshot.\n- **Deliverables:** Official checklist includes approved items only.\n- **Export Center:** Copy Markdown or download `.md`, `.json`, `.pdf`, or `.docx` directly.",
      "(Interactive demo — live LLM pending.)",
    ].join("\n\n");
  }

  const routeLabel = pathname.split("/").pop() || "overview";
  return [
    `Here is a full snapshot for **${project.name}** (viewing **${routeLabel}**):`,
    `- **CONFIRMED (${confirmed.length}):** Grounded in verified UNICODE_CODEPOINT source spans.\n- **UNCLEAR (${unclear.length}):** Mentioned in the request but needing stakeholder detail.\n- **MISSING (${missing.length}):** Important omissions not yet specified.\n- **Open Clarifications (${openQs.length}):** Draft or ready-to-send questions.`,
    `**Proposed architecture:** ${proposedArch.length} item(s) await explicit Accept / Edit / Reject review before becoming official scope.`,
    "**Suggested next actions:**\n1. Review flagged gaps in **Requirements**.\n2. Finalize stakeholder questions in **Clarifications**.\n3. Verify traceability in **Blueprint**, then export your brief.",
    "(Interactive demo — live AI & voice backend pending.)",
  ].join("\n\n");
}

const WAVE_HEIGHTS = [0.35, 0.55, 0.85, 1.0, 0.72, 0.92, 0.65, 0.96, 0.78, 0.58, 0.42, 0.3];

/**
 * Official Priya AI Assistant Workspace — real-time, hands-free, full-duplex barge-in partner.
 *
 * Uses echo-cancelled Web Audio VAD (`PriyaLiveVoiceSession`) with a 360ms pre-roll ring buffer
 * and 16 kHz mono PCM WAV encoding (zero push-to-talk required!). Interrupting Priya mid-sentence
 * immediately halts audio playback, aborts pending STT/chat/TTS requests via AbortController,
 * bumps the turn epoch to drop stale responses, and captures the new utterance seamlessly.
 */
export function PriyaPanel({
  activeProject,
  pathname,
  onClose,
  expanded = false,
  onToggleExpand,
  className,
}: PriyaPanelProps) {
  const dataMode = useWorkspaceStore((s) => s.dataMode);
  const messages = useWorkspaceStore((s) => s.priyaMessages);
  const addMessage = useWorkspaceStore((s) => s.addPriyaMessage);
  const inputId = useId();

  const [draft, setDraft] = useState("");
  const [voiceState, setVoiceState] = useState<PriyaVoiceState>("IDLE");
  const [sessionActive, setSessionActive] = useState(false);
  const [muted, setMuted] = useState(false);
  const [audioConsent, setAudioConsent] = useState(false);
  const [speechLang, setSpeechLang] = useState<"unknown" | "en-IN" | "te-IN" | "hi-IN">("unknown");
  const [audioLevel, setAudioLevel] = useState(0);
  const [recordingMs, setRecordingMs] = useState(0);
  const [lastEmotion, setLastEmotion] = useState<string | null>(null);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);

  const [conversations, setConversations] = useState<
    Array<{ id: string; title: string; updated_at: string }>
  >([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [persistedMessages, setPersistedMessages] = useState<ChatMessageItem[]>([]);
  const [loadedConvKey, setLoadedConvKey] = useState<string | null>(null);
  const [providerBadge, setProviderBadge] = useState<{
    status: "checking" | "live" | "partial" | "off" | "error";
    label: string;
  }>({ status: "checking", label: "DB-persisted · Checking AI…" });

  const isLiveUuidProject = Boolean(
    dataMode === "live" &&
    activeProject &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(activeProject.id),
  );
  const convLoading =
    isLiveUuidProject && Boolean(activeProject) && loadedConvKey !== activeProject?.id;

  const displayMessages: ChatMessageItem[] = isLiveUuidProject
    ? persistedMessages.length > 0
      ? persistedMessages
      : [
          {
            id: "priya-live-welcome",
            role: "assistant",
            content: activeProject
              ? `Ready to collaborate on **${activeProject.name}**. Start **Live Voice** for hands-free conversation — interrupt me anytime mid-sentence — or type below.`
              : "Select a project to start a persistent Priya conversation.",
            timestamp: "Now",
          },
        ]
    : messages;

  const sessionRef = useRef<PriyaLiveVoiceSession | null>(null);
  const sessionActiveRef = useRef(false);
  const activeConvIdRef = useRef<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const turnEpochRef = useRef(0);
  const speechLangRef = useRef(speechLang);
  const activeProjectRef = useRef(activeProject);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const nearBottomRef = useRef(true);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const pathnameRef = useRef(pathname);
  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);
  useEffect(() => {
    speechLangRef.current = speechLang;
  }, [speechLang]);
  useEffect(() => {
    activeProjectRef.current = activeProject;
  }, [activeProject]);
  useEffect(() => {
    activeConvIdRef.current = activeConvId;
  }, [activeConvId]);
  useEffect(() => {
    sessionActiveRef.current = sessionActive;
  }, [sessionActive]);

  const setMachineState = useCallback((next: PriyaVoiceState) => {
    setVoiceState(next);
    const sess = sessionRef.current;
    if (sess && sess.state !== next) {
      sess.setExternalState(next);
    }
  }, []);

  const stopPlaybackAndAbort = useCallback(() => {
    turnEpochRef.current += 1;
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    if (audioRef.current) {
      try {
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
        audioRef.current.pause();
        audioRef.current.src = "";
      } catch {
        // Ignore teardown issues.
      }
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    setSpeakingMessageId(null);
    setLastEmotion(null);
    setIsSending(false);
  }, []);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    nearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 100;
  };

  useEffect(() => {
    const el = scrollRef.current;
    if (el && nearBottomRef.current) {
      if (typeof el.scrollTo === "function") {
        el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
      } else {
        el.scrollTop = el.scrollHeight;
      }
    }
  }, [displayMessages.length]);

  useEffect(() => {
    if (!isLiveUuidProject || !activeProject) return;
    const projectId = activeProject.id;
    let cancelled = false;
    void precisionApi
      .listPriyaConversations(projectId)
      .then(async (list) => {
        if (cancelled) return;
        setConversations(list);
        const firstId = list[0]?.id ?? null;
        setActiveConvId(firstId);
        if (firstId) {
          const msgs = await precisionApi.listPriyaMessages(projectId, firstId);
          if (!cancelled) {
            setPersistedMessages(
              msgs.map((m) => ({
                id: m.id,
                role: m.role === "USER" ? "user" : "assistant",
                content: m.content,
                timestamp: new Date(m.created_at).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                }),
              })),
            );
          }
        } else {
          setPersistedMessages([]);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setConversations([]);
          setPersistedMessages([
            {
              id: "priya-load-error",
              role: "assistant",
              content: `Unable to load saved conversations: ${err instanceof Error ? err.message : "unknown error"}. You can retry or send a new message below.`,
              timestamp: "Now",
            },
          ]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadedConvKey(projectId);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLiveUuidProject, activeProject?.id]);

  useEffect(() => {
    if (!isLiveUuidProject) return;
    let cancelled = false;
    void precisionApi
      .getAiStatus()
      .then((st) => {
        if (cancelled) return;
        if (st.llm_configured && st.voice_configured) {
          setProviderBadge({
            status: "live",
            label:
              st.llm_provider === st.voice_provider
                ? `${st.llm_provider} LLM & voice live`
                : `${st.llm_provider} LLM · ${st.voice_provider} voice`,
          });
        } else if (st.llm_configured) {
          setProviderBadge({ status: "partial", label: `${st.llm_provider} LLM · Voice off` });
        } else if (st.voice_configured) {
          setProviderBadge({ status: "partial", label: `LLM off · ${st.voice_provider} voice` });
        } else {
          setProviderBadge({ status: "off", label: "LLM & voice off" });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setProviderBadge({ status: "error", label: "Status unavailable" });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isLiveUuidProject]);

  useEffect(() => {
    const handlePageHide = () => {
      stopPlaybackAndAbort();
      sessionRef.current?.stop();
      sessionRef.current = null;
    };
    window.addEventListener("pagehide", handlePageHide);
    return () => {
      window.removeEventListener("pagehide", handlePageHide);
      handlePageHide();
    };
  }, [stopPlaybackAndAbort]);

  const speakTextWithCancellation = useCallback(
    async (
      messageId: string,
      rawContent: string,
      userMessageContext: string | undefined,
      epoch: number,
      signal: AbortSignal,
    ) => {
      const proj = activeProjectRef.current;
      if (!proj) return;
      const { blob, emotion } = await precisionApi.synthesizeVoice(
        proj.id,
        {
          text: stripMarkdownForSpeech(rawContent).slice(0, 2500),
          language_code: speechLangRef.current === "unknown" ? "en-IN" : speechLangRef.current,
          user_message: userMessageContext,
          consent_confirmed: true,
        },
        signal,
      );
      if (epoch !== turnEpochRef.current || signal.aborted) return;

      const url = URL.createObjectURL(blob);
      audioUrlRef.current = url;
      const audio = new Audio(url);
      audioRef.current = audio;
      setSpeakingMessageId(messageId);
      setLastEmotion(emotion);
      setMachineState("SPEAKING");

      audio.onended = () => {
        if (epoch !== turnEpochRef.current) return;
        if (audioUrlRef.current === url) {
          URL.revokeObjectURL(url);
          audioUrlRef.current = null;
        }
        audioRef.current = null;
        setSpeakingMessageId(null);
        setLastEmotion(null);
        setMachineState(sessionActiveRef.current ? "LISTENING" : "IDLE");
      };
      audio.onerror = () => {
        if (epoch !== turnEpochRef.current) return;
        stopPlaybackAndAbort();
        setVoiceError("Audio playback failed in this browser. You can still read the reply above.");
        setMachineState(sessionActiveRef.current ? "LISTENING" : "ERROR");
      };

      await audio.play();
    },
    [setMachineState, stopPlaybackAndAbort],
  );

  const runLiveChatTurn = useCallback(
    async (rawText: string, viaVoice: boolean, speakReply: boolean) => {
      const text = rawText.trim();
      const proj = activeProjectRef.current;
      if (!text || !proj) return;

      const epoch = ++turnEpochRef.current;
      if (abortRef.current) abortRef.current.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;

      nearBottomRef.current = true;
      const nowLabel = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      setPersistedMessages((prev) => [
        ...prev,
        {
          id: `u-${Date.now()}-${epoch}`,
          role: "user",
          content: text,
          timestamp: nowLabel,
          viaVoice,
        },
      ]);
      setIsSending(true);
      setVoiceError(null);
      if (speakReply) setMachineState("THINKING");

      try {
        const res = await precisionApi.priyaChat(
          proj.id,
          text,
          activeConvIdRef.current,
          ctrl.signal,
          pathnameRef.current,
        );
        if (epoch !== turnEpochRef.current || ctrl.signal.aborted) return;

        if (res.conversation_id) {
          setActiveConvId(res.conversation_id);
          activeConvIdRef.current = res.conversation_id;
          setConversations((prev) =>
            prev.some((c) => c.id === res.conversation_id)
              ? prev
              : [
                  {
                    id: res.conversation_id as string,
                    title: text.slice(0, 60),
                    updated_at: new Date().toISOString(),
                  },
                  ...prev,
                ],
          );
        }

        const modeLabel =
          res.mode === "live_llm"
            ? `Live LLM (${res.provider})`
            : "Persisted Grounded DB Snapshot (LLM unconfigured)";
        const msgId = res.assistant_message_id ?? `a-${Date.now()}-${epoch}`;
        const formattedReply = `${res.reply}\n\n*${modeLabel} — ${res.disclaimer}*`;
        setPersistedMessages((prev) => [
          ...prev,
          { id: msgId, role: "assistant", content: formattedReply, timestamp: nowLabel },
        ]);

        if (speakReply && audioConsent) {
          try {
            await speakTextWithCancellation(msgId, res.reply, text, epoch, ctrl.signal);
          } catch (ttsErr: unknown) {
            if (ctrl.signal.aborted || epoch !== turnEpochRef.current) return;
            const ttsMsg =
              ttsErr instanceof Error ? ttsErr.message : "Voice playback failed in this browser.";
            setVoiceError(`Reply saved above, but audio playback failed: ${ttsMsg}`);
            setMachineState(sessionActiveRef.current ? "LISTENING" : "ERROR");
          }
        } else if (sessionActiveRef.current) {
          setMachineState("LISTENING");
        }
      } catch (err: unknown) {
        if (ctrl.signal.aborted || epoch !== turnEpochRef.current) return;
        const msg = err instanceof Error ? err.message : "Could not reach Priya assistant.";
        setPersistedMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}-${epoch}`,
            role: "assistant",
            content: `Unable to complete that turn: ${msg}`,
            timestamp: nowLabel,
          },
        ]);
        if (speakReply) {
          setVoiceError(msg);
          setMachineState(sessionActiveRef.current ? "LISTENING" : "ERROR");
        }
      } finally {
        if (epoch === turnEpochRef.current) {
          setIsSending(false);
        }
      }
    },
    [audioConsent, setMachineState, speakTextWithCancellation],
  );

  const handleUtteranceReady = useCallback(
    async (wavBlob: Blob) => {
      const proj = activeProjectRef.current;
      if (!proj) return;
      const epoch = ++turnEpochRef.current;
      if (abortRef.current) abortRef.current.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;

      setVoiceError(null);
      setMachineState("TRANSCRIBING");
      try {
        const res = await precisionApi.transcribeVoice(
          proj.id,
          wavBlob,
          true,
          speechLangRef.current,
          "codemix",
          ctrl.signal,
        );
        if (epoch !== turnEpochRef.current || ctrl.signal.aborted) return;
        const transcript = res.transcript.trim();
        if (!transcript) {
          setMachineState(transitionPriyaVoiceState("TRANSCRIBING", "TRANSCRIPT_EMPTY"));
          return;
        }
        await runLiveChatTurn(transcript, true, true);
      } catch (err: unknown) {
        if (ctrl.signal.aborted || epoch !== turnEpochRef.current) return;
        const msg = err instanceof Error ? err.message : "Speech transcription failed.";
        if (/no clear speech|too short|empty/i.test(msg)) {
          setVoiceError(null);
          setMachineState(sessionActiveRef.current ? "LISTENING" : "IDLE");
          return;
        }
        setVoiceError(msg);
        setMachineState(sessionActiveRef.current ? "LISTENING" : "ERROR");
      }
    },
    [runLiveChatTurn, setMachineState],
  );

  const handleStartLiveVoice = async () => {
    setVoiceError(null);
    if (!isLiveUuidProject || !activeProject) {
      setVoiceError("Sign in to a PostgreSQL-backed project to start hands-free voice.");
      return;
    }
    if (!audioConsent) {
      setVoiceError("Check the audio consent box below to enable hands-free conversation.");
      setMachineState("ERROR");
      return;
    }
    if (sessionActive) {
      stopPlaybackAndAbort();
      sessionRef.current?.stop();
      sessionRef.current = null;
      setSessionActive(false);
      setMuted(false);
      setVoiceState("IDLE");
      return;
    }

    stopPlaybackAndAbort();
    const sess = new PriyaLiveVoiceSession({
      onStateChange: (next) => setVoiceState(next),
      onAudioLevel: (lvl) => setAudioLevel(lvl),
      onDurationMs: (ms) => setRecordingMs(ms),
      onBargeIn: () => {
        stopPlaybackAndAbort();
        setIsSending(false);
        setVoiceState("INTERRUPTED");
      },
      onUtteranceReady: (wavBlob) => {
        void handleUtteranceReady(wavBlob);
      },
      onError: (msg) => {
        setVoiceError(msg);
        setSessionActive(false);
        setVoiceState("ERROR");
      },
    });
    sessionRef.current = sess;
    setSessionActive(true);
    setMuted(false);
    await sess.start();
    if (sess.state === "ERROR") {
      setSessionActive(false);
      sessionRef.current = null;
    }
  };

  const handleSpeakReply = async (messageId: string, rawContent: string) => {
    setVoiceError(null);
    if (!isLiveUuidProject || !activeProject) {
      setVoiceError("Sign in to a live project to synthesize Priya's voice.");
      return;
    }
    if (!audioConsent) {
      setVoiceError("Check the audio consent box below before synthesizing speech.");
      return;
    }
    if (speakingMessageId === messageId) {
      stopPlaybackAndAbort();
      setMachineState(sessionActiveRef.current ? "LISTENING" : "IDLE");
      return;
    }
    stopPlaybackAndAbort();
    const epoch = turnEpochRef.current;
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    const lastUserMsg = [...displayMessages].reverse().find((m) => m.role === "user")?.content;
    setMachineState("THINKING");
    try {
      await speakTextWithCancellation(messageId, rawContent, lastUserMsg, epoch, ctrl.signal);
    } catch (err: unknown) {
      if (ctrl.signal.aborted || epoch !== turnEpochRef.current) return;
      stopPlaybackAndAbort();
      setVoiceError(err instanceof Error ? err.message : "Voice synthesis failed.");
      setMachineState(sessionActiveRef.current ? "LISTENING" : "ERROR");
    }
  };

  const handleStopSpeaking = () => {
    stopPlaybackAndAbort();
    setIsSending(false);
    setVoiceError(null);
    if (sessionActiveRef.current) {
      sessionRef.current?.cancelCurrentCapture();
      setMachineState("LISTENING");
    } else {
      setVoiceState("IDLE");
    }
  };

  const sendMessage = (rawText: string) => {
    const text = rawText.trim();
    if (!text || isSending) return;
    setDraft("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";
    if (isLiveUuidProject && activeProject) {
      void runLiveChatTurn(text, false, sessionActiveRef.current && audioConsent);
      return;
    }
    nearBottomRef.current = true;
    addMessage("user", text);
    const reply = buildContextualPriyaReply(text, activeProject, pathname);
    window.setTimeout(() => addMessage("assistant", reply), 160);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(draft);
  };

  const handleComposerKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (e.nativeEvent.isComposing || e.keyCode === 229) return;
      sendMessage(draft);
    }
  };

  const stateTone: Record<PriyaVoiceState, string> = {
    IDLE: "border-[var(--ws-border)] bg-[var(--ws-panel-bg)] text-[var(--fg-secondary)]",
    LISTENING:
      "border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] text-[var(--status-confirmed-fg)]",
    RECORDING:
      "border-[#e845c4]/70 bg-[#e845c4]/15 text-[#c82da6] dark:text-[#ffb4ed] font-semibold",
    TRANSCRIBING:
      "border-[var(--accent)]/60 bg-[var(--accent-soft)] text-[var(--accent)] font-medium",
    THINKING:
      "border-[var(--status-proposed-border)] bg-[var(--status-proposed-bg)] text-[var(--status-proposed-fg)] font-medium",
    SPEAKING:
      "border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] text-[var(--status-confirmed-fg)] font-semibold",
    INTERRUPTED:
      "border-[var(--status-unclear-border)] bg-[var(--status-unclear-bg)] text-[var(--status-unclear-fg)] font-semibold",
    ERROR:
      "border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] text-[var(--status-missing-fg)] font-medium",
  };

  const isSpeakingOrBusy =
    voiceState === "SPEAKING" || voiceState === "THINKING" || voiceState === "TRANSCRIBING";

  return (
    <aside
      aria-label="Priya AI Assistant"
      data-voice-state={voiceState}
      className={cn(
        "flex h-full min-h-0 flex-col border-s border-[var(--ws-border)] bg-[var(--ws-priya-bg)] pb-[env(safe-area-inset-bottom)] backdrop-blur-md",
        className,
      )}
    >
      {/* 1. Compact Editorial Header */}
      <div className="flex shrink-0 items-center justify-between gap-2.5 border-b border-[var(--ws-border)] px-3.5 py-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="relative h-10 w-9 shrink-0 overflow-hidden rounded-lg border border-[var(--ws-border-strong)] bg-[#1b051e]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/priya-portrait.jpg"
              alt="Priya — Official Precision AI Assistant"
              className="h-full w-full object-cover object-top"
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-display text-[17px] font-medium leading-none text-[var(--fg)]">
                Priya
              </span>
              <Sparkles className="size-3 shrink-0 text-[var(--accent)]" aria-hidden="true" />
              <span className="hidden rounded-full border border-[var(--ws-border)] px-1.5 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.08em] text-[var(--fg-muted)] sm:inline">
                Hands-free
              </span>
            </div>
            <span
              data-testid="priya-status-badge"
              className="mt-0.5 inline-flex items-center gap-1.5 font-mono text-[9.5px] text-[var(--fg-muted)]"
            >
              <span
                aria-hidden="true"
                className={cn(
                  "size-1.5 shrink-0 rounded-full",
                  !isLiveUuidProject
                    ? "bg-[var(--status-unclear-border)]"
                    : providerBadge.status === "live"
                      ? "bg-[var(--status-confirmed-border)]"
                      : providerBadge.status === "error"
                        ? "bg-[var(--status-missing-border)]"
                        : "bg-[var(--status-unclear-border)]",
                )}
              />
              <span className="truncate">
                {isLiveUuidProject ? providerBadge.label : "Demo · AI & voice pending"}
              </span>
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {onToggleExpand ? (
            <button
              type="button"
              onClick={onToggleExpand}
              aria-label={expanded ? "Dock Priya assistant" : "Expand Priya assistant"}
              aria-pressed={expanded}
              className="hidden size-8 items-center justify-center rounded-full border border-[var(--ws-border)] text-[var(--fg-secondary)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--fg)] xl:inline-flex"
            >
              {expanded ? (
                <Minimize2 className="size-3.5" aria-hidden="true" />
              ) : (
                <Maximize2 className="size-3.5" aria-hidden="true" />
              )}
            </button>
          ) : null}
          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Minimize Priya assistant"
              className="inline-flex size-8 items-center justify-center rounded-full border border-[var(--ws-border)] text-[var(--fg-secondary)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--fg)]"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Saved Conversation Selector (Live PostgreSQL mode) */}
      {isLiveUuidProject && activeProject ? (
        <div className="flex shrink-0 items-center gap-1.5 border-b border-[var(--ws-border)] px-3.5 py-1.5 text-[11px]">
          <AudioLines className="size-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
          <select
            id={`${inputId}-conv-select`}
            name="priya_conversation"
            aria-label="Saved Priya conversations"
            disabled={convLoading}
            value={activeConvId ?? ""}
            onChange={(e) => {
              const cid = e.target.value || null;
              stopPlaybackAndAbort();
              setActiveConvId(cid);
              if (!cid) {
                setPersistedMessages([]);
                return;
              }
              void precisionApi
                .listPriyaMessages(activeProject.id, cid)
                .then((msgs) => {
                  setPersistedMessages(
                    msgs.map((m) => ({
                      id: m.id,
                      role: m.role === "USER" ? "user" : "assistant",
                      content: m.content,
                      timestamp: new Date(m.created_at).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      }),
                    })),
                  );
                })
                .catch((err: unknown) => {
                  setVoiceError(
                    err instanceof Error ? err.message : "Could not load conversation messages.",
                  );
                });
            }}
            className="min-h-7 min-w-0 flex-1 rounded-lg border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] px-2 text-[11px] text-[var(--fg)]"
          >
            <option value="">New conversation</option>
            {conversations.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
          <button
            type="button"
            aria-label="Start new Priya conversation"
            onClick={() => {
              stopPlaybackAndAbort();
              setActiveConvId(null);
              setPersistedMessages([]);
            }}
            className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg border border-[var(--ws-border)] text-[var(--fg-secondary)] hover:text-[var(--fg)]"
          >
            <Plus className="size-3.5" aria-hidden="true" />
          </button>
          {activeConvId ? (
            <button
              type="button"
              aria-label="Delete current conversation"
              onClick={() => {
                const toDelete = activeConvId;
                stopPlaybackAndAbort();
                void precisionApi
                  .deletePriyaConversation(activeProject.id, toDelete)
                  .then(() => {
                    setConversations((prev) => prev.filter((c) => c.id !== toDelete));
                    setActiveConvId(null);
                    setPersistedMessages([]);
                  })
                  .catch((err: unknown) => {
                    setVoiceError(
                      err instanceof Error ? err.message : "Could not delete conversation.",
                    );
                  });
              }}
              className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg border border-[var(--ws-border)] text-[var(--status-missing-fg)]"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      ) : null}

      {/* 2. Generous Conversation Thread */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        data-testid="priya-conversation"
        role="region"
        tabIndex={0}
        aria-live="polite"
        aria-label="Conversation history with Priya"
        className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-4 py-4 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--focus-ring)]"
      >
        {displayMessages.map((m) => (
          <article
            key={m.id}
            data-role={m.role}
            className={cn(
              "rounded-2xl px-4 py-3.5 text-[14px] leading-[1.65]",
              m.role === "assistant"
                ? "border border-[var(--ws-border)] bg-[var(--ws-panel-bg)] text-[var(--fg)] shadow-sm"
                : "ms-8 bg-[var(--primary)] text-[var(--primary-fg)]",
            )}
          >
            <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] font-medium opacity-80">
              <span className="inline-flex items-center gap-1.5">
                <span>{m.role === "assistant" ? "Priya" : "You"}</span>
                {m.viaVoice ? (
                  <span className="rounded-full bg-white/15 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.06em]">
                    Voice transcript
                  </span>
                ) : null}
              </span>
              <div className="flex items-center gap-1.5">
                {m.role === "assistant" && isLiveUuidProject ? (
                  <button
                    type="button"
                    aria-label={
                      speakingMessageId === m.id ? "Stop speaking Priya reply" : "Speak Priya reply"
                    }
                    onClick={() => void handleSpeakReply(m.id, m.content)}
                    className="inline-flex size-6 items-center justify-center rounded-full border border-[var(--ws-border)] text-[var(--fg-secondary)] transition-colors hover:text-[var(--accent)]"
                  >
                    <Volume2 className="size-3" aria-hidden="true" />
                  </button>
                ) : null}
                <span className="font-mono text-[10px]">{m.timestamp}</span>
              </div>
            </div>
            <FormattedPriyaMessage content={m.content} isUser={m.role === "user"} />
          </article>
        ))}
        {isSending && voiceState !== "SPEAKING" ? (
          <div className="flex items-center gap-2 px-2 text-xs text-[var(--fg-muted)]">
            <span className="size-2 animate-pulse rounded-full bg-[var(--accent)] motion-reduce:animate-none" />
            <span>
              {voiceState === "TRANSCRIBING" ? "Transcribing via Saaras v4…" : "Priya is thinking…"}
            </span>
          </div>
        ) : null}
      </div>

      {/* 3. Compact Real-Time Hands-Free Voice Studio (ZERO Push-to-Talk!) */}
      <div className="shrink-0 space-y-1.5 border-t border-[var(--ws-border)] bg-[var(--ws-panel-subtle)]/80 px-3.5 py-2">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            data-testid="priya-live-voice-btn"
            onClick={() => void handleStartLiveVoice()}
            aria-label={sessionActive ? "End hands-free voice session" : "Start live voice chat"}
            aria-pressed={sessionActive}
            className={cn(
              "flex size-10 shrink-0 items-center justify-center rounded-full border transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]",
              sessionActive
                ? voiceState === "RECORDING"
                  ? "border-[#ffd27a] bg-gradient-to-br from-[#e845c4] to-[#c9a86a] text-[#fff6e2] shadow-[0_0_18px_rgba(232,69,196,0.45)]"
                  : "border-[var(--status-confirmed-border)] bg-gradient-to-br from-[#5a1c55] to-[#2b1130] text-[#fff6e2]"
                : "border-[#ffd27a]/65 bg-gradient-to-br from-[#6d1f66] to-[#301434] text-[#fff6e2] hover:brightness-110",
            )}
          >
            {sessionActive ? (
              <PhoneOff className="size-4" aria-hidden="true" />
            ) : (
              <Mic className="size-4.5" aria-hidden="true" />
            )}
          </button>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span
                data-testid="priya-voice-state"
                role="status"
                aria-live="polite"
                aria-atomic="true"
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px]",
                  stateTone[voiceState],
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "size-1.5 rounded-full bg-current",
                    (voiceState === "RECORDING" ||
                      voiceState === "SPEAKING" ||
                      voiceState === "LISTENING") &&
                      "animate-pulse motion-reduce:animate-none",
                  )}
                />
                <span className="truncate">{PRIYA_VOICE_STATE_LABELS[voiceState]}</span>
              </span>
              {recordingMs > 0 ? (
                <span className="font-mono text-[10px] font-semibold text-[var(--accent)]">
                  {formatDuration(recordingMs)}
                </span>
              ) : lastEmotion ? (
                <span className="rounded-full border border-[var(--ws-border)] px-1.5 py-0.5 font-mono text-[9px] text-[var(--accent)]">
                  Tone: {lastEmotion}
                </span>
              ) : null}
            </div>
            <div
              aria-hidden="true"
              className="flex h-4.5 items-center justify-between gap-1 rounded-md border border-[var(--ws-border)] bg-[var(--ws-panel-bg)] px-2"
            >
              {WAVE_HEIGHTS.map((base, idx) => {
                const activeScale =
                  voiceState === "RECORDING" || voiceState === "LISTENING"
                    ? Math.max(0.22, Math.min(1, base * (0.3 + audioLevel * 1.4)))
                    : voiceState === "SPEAKING"
                      ? 0.45 + (idx % 3) * 0.18
                      : 0.2;
                return (
                  <span
                    key={idx}
                    className={cn(
                      "w-1 rounded-full transition-[height] duration-75 motion-reduce:transition-none",
                      voiceState === "RECORDING"
                        ? "bg-[#e845c4]"
                        : voiceState === "SPEAKING"
                          ? "bg-[var(--status-confirmed-border)] priya-eq-bar"
                          : "bg-[var(--accent)]/60",
                    )}
                    style={{
                      height: `${Math.round(activeScale * 14)}px`,
                      animationDelay: `${idx * 0.08}s`,
                    }}
                  />
                );
              })}
            </div>
          </div>
        </div>

        {/* Utility Controls */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px]">
          <select
            id={`${inputId}-speech-lang`}
            name="priya_speech_language"
            aria-label="Priya speech language"
            value={speechLang}
            onChange={(e) =>
              setSpeechLang(e.target.value as "unknown" | "en-IN" | "te-IN" | "hi-IN")
            }
            className="min-h-6 rounded-md border border-[var(--ws-border)] bg-[var(--ws-panel-bg)] px-1.5 text-[10px] text-[var(--fg)]"
          >
            <option value="unknown">Auto / Code-mix (TE+EN)</option>
            <option value="en-IN">English (India)</option>
            <option value="te-IN">Telugu (te-IN)</option>
            <option value="hi-IN">Hindi (hi-IN)</option>
          </select>

          <div className="flex items-center gap-1.5">
            {sessionActive ? (
              <button
                type="button"
                onClick={() => {
                  const next = !muted;
                  setMuted(next);
                  sessionRef.current?.setMuted(next);
                }}
                aria-pressed={muted}
                className="inline-flex min-h-6 items-center gap-1 rounded-full border border-[var(--ws-border)] bg-[var(--ws-panel-bg)] px-2 text-[10px] font-medium text-[var(--fg-secondary)] hover:text-[var(--fg)]"
              >
                {muted ? (
                  <MicOff className="size-3 text-[var(--status-missing-fg)]" aria-hidden="true" />
                ) : (
                  <Mic className="size-3 text-[var(--accent)]" aria-hidden="true" />
                )}
                <span>{muted ? "Muted" : "Mute"}</span>
              </button>
            ) : null}
            <button
              type="button"
              disabled={!isSpeakingOrBusy && !speakingMessageId}
              onClick={handleStopSpeaking}
              className="inline-flex min-h-6 items-center gap-1 rounded-full border border-[var(--ws-border)] bg-[var(--ws-panel-bg)] px-2 text-[10px] text-[var(--fg-secondary)] hover:text-[var(--fg)] disabled:opacity-45"
            >
              <Square className="size-2.5 fill-current" aria-hidden="true" />
              <span>Stop</span>
            </button>
          </div>
        </div>

        <label
          htmlFor={`${inputId}-audio-consent`}
          className="flex cursor-pointer items-start gap-1.5 text-[10px] leading-tight text-[var(--fg-muted)]"
        >
          <input
            id={`${inputId}-audio-consent`}
            name="priya_audio_consent"
            type="checkbox"
            checked={audioConsent}
            onChange={(e) => {
              const checked = e.target.checked;
              setAudioConsent(checked);
              if (!checked && (sessionActiveRef.current || speakingMessageId)) {
                stopPlaybackAndAbort();
                sessionRef.current?.stop();
                sessionRef.current = null;
                setSessionActive(false);
                setMuted(false);
                setVoiceState("IDLE");
                setVoiceError(
                  "Audio consent revoked. Live microphone capture stopped immediately.",
                );
              } else if (checked) {
                setVoiceError(null);
              }
            }}
            className="mt-0.5 size-3 shrink-0 rounded accent-[var(--accent)]"
          />
          <span>
            {sessionActive
              ? "Mic consent active — speak anytime to interrupt Priya (REST transcript after pause)."
              : "Consent to temporary mic capture for Sarvam speech (REST transcript after pause)."}
          </span>
        </label>

        {voiceError ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] px-2.5 py-1.5 text-[10.5px] text-[var(--status-missing-fg)]"
          >
            <span className="min-w-0 flex-1">{voiceError}</span>
            {sessionActive ? (
              <button
                type="button"
                onClick={() => {
                  setVoiceError(null);
                  setMachineState("LISTENING");
                }}
                className="shrink-0 font-semibold underline"
              >
                Resume
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* 4. Compact Multiline Text Composer */}
      <form
        onSubmit={handleSubmit}
        className="shrink-0 border-t border-[var(--ws-border)] px-3.5 py-2.5"
      >
        <div className="flex items-end gap-2">
          <label htmlFor={inputId} className="visually-hidden">
            Ask Priya about your active project
          </label>
          <textarea
            ref={textareaRef}
            id={inputId}
            name="priya_message"
            rows={1}
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              e.currentTarget.style.height = "auto";
              e.currentTarget.style.height = `${Math.min(110, e.currentTarget.scrollHeight)}px`;
            }}
            onKeyDown={handleComposerKeyDown}
            placeholder="Message Priya…"
            className="max-h-[110px] min-h-[40px] flex-1 resize-none rounded-xl border border-[var(--ws-border-strong)] bg-[var(--ws-panel-bg)] px-3 py-2 text-[13.5px] leading-snug text-[var(--fg)] placeholder:text-[var(--fg-muted)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--focus-ring)]"
          />
          <button
            type="submit"
            disabled={!draft.trim() || isSending}
            aria-label="Send message to Priya"
            className="ws-primary-cta inline-flex size-10 shrink-0 items-center justify-center rounded-xl transition-all hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Send className="size-4" aria-hidden="true" />
          </button>
        </div>
      </form>
    </aside>
  );
}
