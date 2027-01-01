"""Priya female voice identity & emotion-aware speech-style orchestration.

Maps conversational intent to officially supported Sarvam Bulbul TTS parameters
(`pace` 0.5-2.0, `pitch` -0.5-0.5, `temperature` 0.01-1.0, `loudness` 0.1-2.5).
Does NOT claim Sarvam exposes native emotion labels, never injects visible emotion
tags into spoken text, and never infers sensitive personal attributes.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Literal

EmotionLabel = Literal[
    "NEUTRAL",
    "WARM",
    "HAPPY",
    "EXCITED",
    "EMPATHETIC",
    "CALM",
    "SERIOUS",
    "REASSURING",
    "CURIOUS",
    "CONFIDENT",
]


@dataclass(frozen=True, slots=True)
class VoicePersonaCandidate:
    id: str
    model: str
    gender: Literal["female"]
    display_name: str
    notes: str


# Verified female voice candidates from docs.sarvam.ai (live audio comparison pending key).
FEMALE_VOICE_CANDIDATES: tuple[VoicePersonaCandidate, ...] = (
    VoicePersonaCandidate(
        id="simran_en_customer",
        model="bulbul:v4-flash",
        gender="female",
        display_name="Simran (Customer Conversational)",
        notes="Documented v4 Flash conversational female persona; strong EN/code-mix baseline.",
    ),
    VoicePersonaCandidate(
        id="priya",
        model="bulbul:v3",
        gender="female",
        display_name="Priya (Classic v3)",
        notes="Classic Bulbul v3 female speaker; fallback/comparison candidate.",
    ),
    VoicePersonaCandidate(
        id="ishita",
        model="bulbul:v3",
        gender="female",
        display_name="Ishita (Classic v3)",
        notes="Classic Bulbul v3 female speaker; calm explanatory comparison candidate.",
    ),
    VoicePersonaCandidate(
        id="neha",
        model="bulbul:v3",
        gender="female",
        display_name="Neha (Classic v3)",
        notes="Classic Bulbul v3 female speaker; warm conversational comparison candidate.",
    ),
)


@dataclass(frozen=True, slots=True)
class SpeechStyleProfile:
    emotion: EmotionLabel
    pace: float
    pitch: float
    temperature: float
    loudness: float
    delivery_note: str


EMOTION_SPEECH_PROFILES: dict[EmotionLabel, SpeechStyleProfile] = {
    # Loudness calibrated <= 0.96 so Bulbul v4 Flash (simran_en_customer) avoids 0 dBFS clipping.
    "NEUTRAL": SpeechStyleProfile("NEUTRAL", 1.0, 0.0, 0.55, 0.88, "Balanced natural delivery."),
    "WARM": SpeechStyleProfile(
        "WARM", 0.96, 0.04, 0.65, 0.90, "Welcoming greeting and gentle pacing."
    ),
    "HAPPY": SpeechStyleProfile("HAPPY", 1.05, 0.08, 0.72, 0.92, "Bright encouraging tone."),
    "EXCITED": SpeechStyleProfile(
        "EXCITED", 1.09, 0.12, 0.80, 0.95, "Slightly quicker celebration pacing."
    ),
    "EMPATHETIC": SpeechStyleProfile(
        "EMPATHETIC", 0.89, -0.05, 0.58, 0.82, "Patient, supportive response pacing."
    ),
    "CALM": SpeechStyleProfile(
        "CALM", 0.94, -0.02, 0.45, 0.85, "Measured technical explanation pace."
    ),
    "SERIOUS": SpeechStyleProfile(
        "SERIOUS", 0.91, -0.08, 0.35, 0.90, "Steady, controlled warning delivery."
    ),
    "REASSURING": SpeechStyleProfile(
        "REASSURING", 0.94, 0.02, 0.52, 0.86, "Clear, steady reassurance."
    ),
    "CURIOUS": SpeechStyleProfile(
        "CURIOUS", 1.02, 0.06, 0.68, 0.88, "Engaged questioning inflection."
    ),
    "CONFIDENT": SpeechStyleProfile(
        "CONFIDENT", 1.0, 0.0, 0.48, 0.94, "Composed instruction delivery."
    ),
}

_TAG_STRIP_RE = re.compile(r"\[(?:EMOTION|TONE|MOOD):[A-Z_]+\]\s*", re.IGNORECASE)


def strip_spoken_emotion_tags(text: str) -> str:
    """Guarantee internal emotion markers are never read aloud by TTS."""
    return _TAG_STRIP_RE.sub("", text).strip()


def classify_response_emotion(*, user_message: str, assistant_reply: str) -> EmotionLabel:
    """Classify Priya's intended delivery purely from conversational context & message content."""
    u = user_message.lower()
    a = assistant_reply.lower()

    if any(
        w in a for w in ("warning", "blocked", "security", "unauthorized", "critical", "violation")
    ):
        return "SERIOUS"
    if any(w in u for w in ("frustrat", "stuck", "confused", "error", "broken", "fail", "help me")):
        return "EMPATHETIC" if "sorry" in a or "understand" in a else "REASSURING"
    if any(w in a for w in ("congrat", "passed", "all done", "milestone", "celebrat")):
        return "EXCITED"
    if any(w in u for w in ("hi ", "hello", "hey ", "good morning", "good afternoon", "namaste")):
        return "WARM"
    if any(w in u for w in ("bye", "goodbye", "thanks", "thank you")):
        return "WARM"
    if any(w in a for w in ("unicode_codepoint", "schema", "postgres", "architecture", "rls")):
        return "CALM"
    if any(w in a for w in ("recommended next", "step 1", "approve", "confirm")):
        return "CONFIDENT"
    if assistant_reply.strip().endswith("?"):
        return "CURIOUS"
    return "NEUTRAL"


def get_speech_style(emotion: EmotionLabel) -> SpeechStyleProfile:
    return EMOTION_SPEECH_PROFILES.get(emotion, EMOTION_SPEECH_PROFILES["NEUTRAL"])
