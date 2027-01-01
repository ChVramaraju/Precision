"""Sarvam AI voice adapter (Saaras v4 STT + Bulbul v4 Flash/v3 emotion-aware female TTS).

Aligned to verified docs.sarvam.ai contracts:
- STT REST (<=30s): POST https://api.sarvam.ai/speech-to-text (model=`saaras:v4`, mode=`codemix`)
- STT Realtime WS: wss://api.sarvam.ai/speech-to-text-realtime/ws
- TTS REST: POST https://api.sarvam.ai/text-to-speech (`language_code`, `speaker`, tuning params)
- TTS WS Streaming: wss://api.sarvam.ai/text-to-speech/ws?model=bulbul:v4-flash
"""

from __future__ import annotations

import base64
import time
from typing import Any

import httpx

from app.core.config import Settings
from app.core.errors import (
    DependencyUnavailableError,
    IntegrationNotConfiguredError,
    ValidationAppError,
)
from app.integrations.ai.telemetry import UsageEvent, global_provider_telemetry
from app.integrations.ports import UnconfiguredVoiceProvider, VoiceProviderPort
from app.integrations.voice.emotion import (
    EmotionLabel,
    get_speech_style,
    strip_spoken_emotion_tags,
)
from app.observability.logging import request_id_ctx

_SARVAM_BASE_URL = "https://api.sarvam.ai"
_STT_WS_URL = "wss://api.sarvam.ai/speech-to-text-realtime/ws"
_TTS_WS_URL = "wss://api.sarvam.ai/text-to-speech/ws"

SUPPORTED_STT_MODES = frozenset({"transcribe", "translate", "verbatim", "translit", "codemix"})
SUPPORTED_INDIAN_LANGUAGES = frozenset(
    {
        "unknown",
        "en-IN",
        "te-IN",
        "hi-IN",
        "ta-IN",
        "kn-IN",
        "ml-IN",
        "mr-IN",
        "bn-IN",
        "gu-IN",
        "pa-IN",
        "auto",
    }
)
_SARVAM_ALLOWED_AUDIO_MIMES = frozenset(
    {
        "audio/wav",
        "audio/x-wav",
        "audio/wave",
        "audio/webm",
        "audio/mpeg",
        "audio/mp3",
        "audio/ogg",
        "audio/flac",
        "audio/mp4",
        "audio/x-m4a",
        "audio/pcm_s16le",
    }
)


def normalize_stt_mime(raw_mime: str, audio_bytes: bytes = b"") -> tuple[str, str]:
    """Normalize browser MIME (strip `;codecs=...`) and reject non-audio uploads."""
    base = raw_mime.split(";", 1)[0].strip().lower()
    if audio_bytes.startswith(b"RIFF") and audio_bytes[8:12] == b"WAVE":
        return "audio/wav", "wav"
    if audio_bytes.startswith(b"\x1a\x45\xdf\xa3"):
        return "audio/webm", "webm"
    if audio_bytes.startswith(b"OggS"):
        return "audio/ogg", "ogg"
    if audio_bytes.startswith(b"fLaC"):
        return "audio/flac", "flac"
    if audio_bytes.startswith(b"ID3") or (
        len(audio_bytes) >= 2 and audio_bytes[0] == 0xFF and (audio_bytes[1] & 0xE0) == 0xE0
    ):
        return "audio/mpeg", "mp3"
    if base in _SARVAM_ALLOWED_AUDIO_MIMES:
        ext = (
            "webm"
            if "webm" in base
            else "mp3"
            if ("mpeg" in base or "mp3" in base)
            else "ogg"
            if "ogg" in base
            else "flac"
            if "flac" in base
            else "wav"
        )
        return base, ext
    raise ValidationAppError(
        f"Unsupported audio format '{base or 'unknown'}'. Upload WAV, WebM, OGG, MP3, FLAC, or MP4."
    )


def normalize_stt_language(language_code: str) -> str:
    """Map UI `auto` to Sarvam Saaras v4's required `unknown` auto-detect token."""
    cleaned = language_code.strip()
    if not cleaned or cleaned.lower() == "auto":
        return "unknown"
    if cleaned in SUPPORTED_INDIAN_LANGUAGES:
        return cleaned
    return "unknown"


class SarvamVoiceAdapter:
    """Server-side Sarvam AI Saaras v4 + Bulbul v4 Flash female voice adapter."""

    provider_name = "sarvam"
    is_configured = True

    def __init__(
        self,
        *,
        api_key: str,
        stt_model: str = "saaras:v4",
        tts_model: str = "bulbul:v4-flash",
        default_speaker: str = "simran_en_customer",
        fallback_speaker: str = "priya",
        timeout_seconds: float = 30.0,
    ) -> None:
        self._api_key = api_key
        self._stt_model = stt_model
        self._tts_model = tts_model
        self._default_speaker = default_speaker
        self._fallback_speaker = fallback_speaker
        self._timeout = timeout_seconds

    @property
    def stt_model(self) -> str:
        return self._stt_model

    @property
    def tts_model(self) -> str:
        return self._tts_model

    @property
    def default_speaker(self) -> str:
        return self._default_speaker

    def streaming_metadata(self) -> dict[str, str]:
        """Non-secret endpoint metadata (NEVER returns the API key)."""
        return {
            "stt_ws_url": f"{_STT_WS_URL}?model={self._stt_model}",
            "tts_ws_url": f"{_TTS_WS_URL}?model={self._tts_model}",
            "default_speaker": self._default_speaker,
            "fallback_speaker": self._fallback_speaker,
            "audio_formats": "wav,pcm_s16le",
        }

    async def transcribe(
        self,
        *,
        audio_bytes: bytes,
        mime_type: str,
        language_code: str = "auto",
        mode: str = "codemix",
        keyterms: list[str] | None = None,
    ) -> str:
        if not audio_bytes or len(audio_bytes) < 64:
            raise ValidationAppError("Audio recording was too short or empty. Please speak again.")
        if len(audio_bytes) > 10 * 1024 * 1024:
            raise ValidationAppError("Audio payload exceeds 10 MB safety limit.")
        safe_mode = mode if mode in SUPPORTED_STT_MODES else "codemix"
        safe_lang = normalize_stt_language(language_code)
        safe_mime, ext = normalize_stt_mime(mime_type, audio_bytes)
        form_data: dict[str, str] = {
            "model": self._stt_model,
            "mode": safe_mode,
            "language_code": safe_lang,
        }
        if keyterms:
            form_data["prompt"] = ", ".join(k.strip() for k in keyterms[:50] if k.strip())

        t0 = time.monotonic()
        try:
            async with httpx.AsyncClient(timeout=self._timeout) as client:
                resp = await client.post(
                    f"{_SARVAM_BASE_URL}/speech-to-text",
                    headers={"api-subscription-key": self._api_key},
                    files={"file": (f"speech.{ext}", audio_bytes, safe_mime)},
                    data=form_data,
                )
        except (httpx.TimeoutException, httpx.RequestError) as exc:
            latency_ms = int((time.monotonic() - t0) * 1000)
            global_provider_telemetry.record(
                UsageEvent(
                    provider="sarvam",
                    model=self._stt_model,
                    operation="stt_rest",
                    request_id=request_id_ctx.get(),
                    latency_ms=latency_ms,
                    success=False,
                    fallback_reason=f"network_{type(exc).__name__}",
                )
            )
            raise DependencyUnavailableError(
                "Sarvam STT timed out or could not be reached. Please try again."
            ) from exc
        latency_ms = int((time.monotonic() - t0) * 1000)
        if resp.status_code >= 400:
            global_provider_telemetry.record(
                UsageEvent(
                    provider="sarvam",
                    model=self._stt_model,
                    operation="stt_rest",
                    request_id=request_id_ctx.get(),
                    latency_ms=latency_ms,
                    success=False,
                    fallback_reason=f"http_{resp.status_code}",
                )
            )
            detail_msg = ""
            try:
                err_json = resp.json()
                raw_msg = (err_json.get("error") or {}).get("message") or ""
                detail_msg = str(raw_msg)[:180]
            except Exception:
                detail_msg = ""
            if 400 <= resp.status_code < 500 and resp.status_code not in {401, 403, 429}:
                raise ValidationAppError(
                    f"Speech audio could not be transcribed (HTTP {resp.status_code}"
                    + (f": {detail_msg}" if detail_msg else "")
                    + ")."
                )
            if resp.status_code in {401, 403}:
                raise IntegrationNotConfiguredError(
                    "Sarvam STT",
                    message=f"Sarvam STT authentication failed (HTTP {resp.status_code}).",
                )
            raise DependencyUnavailableError(
                f"Sarvam STT request failed (HTTP {resp.status_code})."
            )
        try:
            data = resp.json()
        except ValueError as exc:
            raise DependencyUnavailableError(
                "Sarvam STT returned an invalid non-JSON response."
            ) from exc
        transcript = str(data.get("transcript", "")).strip()
        if not transcript:
            raise ValidationAppError(
                "No clear speech detected in that clip. Please speak naturally and try again."
            )
        global_provider_telemetry.record(
            UsageEvent(
                provider="sarvam",
                model=self._stt_model,
                operation="stt_rest",
                request_id=request_id_ctx.get(),
                latency_ms=latency_ms,
                success=True,
            )
        )
        return transcript

    async def synthesize(
        self,
        *,
        text: str,
        voice_id: str | None = None,
        language_code: str = "en-IN",
        emotion: EmotionLabel = "NEUTRAL",
    ) -> bytes:
        clean = strip_spoken_emotion_tags(text)
        if not clean:
            raise ValidationAppError("Text for speech synthesis must not be empty.")
        safe_lang = language_code if language_code in SUPPORTED_INDIAN_LANGUAGES else "en-IN"
        if safe_lang in {"auto", "unknown"}:
            safe_lang = "en-IN"
        style = get_speech_style(emotion)
        payload: dict[str, Any] = {
            "text": clean[:2500],
            "language_code": safe_lang,
            "model": self._tts_model,
            "speaker": voice_id or self._default_speaker,
            "pace": style.pace,
            "pitch": style.pitch,
            "temperature": style.temperature,
            "loudness": style.loudness,
        }
        t0 = time.monotonic()
        try:
            async with httpx.AsyncClient(timeout=self._timeout) as client:
                resp = await client.post(
                    f"{_SARVAM_BASE_URL}/text-to-speech",
                    headers={
                        "api-subscription-key": self._api_key,
                        "Content-Type": "application/json",
                    },
                    json=payload,
                )
        except (httpx.TimeoutException, httpx.RequestError) as exc:
            latency_ms = int((time.monotonic() - t0) * 1000)
            global_provider_telemetry.record(
                UsageEvent(
                    provider="sarvam",
                    model=self._tts_model,
                    operation="tts_emotion_aware",
                    request_id=request_id_ctx.get(),
                    latency_ms=latency_ms,
                    success=False,
                    fallback_reason=f"network_{type(exc).__name__}",
                )
            )
            raise DependencyUnavailableError(
                "Sarvam TTS timed out or could not be reached. Please try again."
            ) from exc
        latency_ms = int((time.monotonic() - t0) * 1000)
        if resp.status_code >= 400:
            global_provider_telemetry.record(
                UsageEvent(
                    provider="sarvam",
                    model=self._tts_model,
                    operation="tts_emotion_aware",
                    request_id=request_id_ctx.get(),
                    latency_ms=latency_ms,
                    success=False,
                    fallback_reason=f"http_{resp.status_code}",
                )
            )
            if 400 <= resp.status_code < 500 and resp.status_code not in {401, 403, 429}:
                raise ValidationAppError(
                    f"Speech synthesis rejected text or voice settings (HTTP {resp.status_code})."
                )
            if resp.status_code in {401, 403}:
                raise IntegrationNotConfiguredError(
                    "Sarvam TTS",
                    message=f"Sarvam TTS authentication failed (HTTP {resp.status_code}).",
                )
            raise DependencyUnavailableError(
                f"Sarvam TTS request failed (HTTP {resp.status_code})."
            )
        try:
            body_json = resp.json()
        except ValueError as exc:
            raise DependencyUnavailableError(
                "Sarvam TTS returned an invalid non-JSON response."
            ) from exc
        audios = body_json.get("audios") or []
        if not audios:
            raise ValidationAppError("Speech provider returned no audio payload.")
        try:
            raw_audio = base64.b64decode("".join(str(a) for a in audios), validate=True)
        except Exception as exc:
            raise DependencyUnavailableError(
                "Speech provider returned malformed base64 audio."
            ) from exc
        global_provider_telemetry.record(
            UsageEvent(
                provider="sarvam",
                model=self._tts_model,
                operation="tts_emotion_aware",
                request_id=request_id_ctx.get(),
                latency_ms=latency_ms,
                success=True,
                audio_seconds=round(len(raw_audio) / 44100.0, 2),
            )
        )
        return raw_audio


def build_voice_provider(settings: Settings) -> VoiceProviderPort:
    """Resolve the voice STT/TTS adapter (fails closed unless enabled and keyed)."""
    if settings.sarvam_enabled and settings.sarvam_api_key:
        raw = settings.sarvam_api_key.get_secret_value().strip()
        if raw:
            return SarvamVoiceAdapter(
                api_key=raw,
                stt_model=settings.sarvam_stt_model,
                tts_model=settings.sarvam_tts_model,
                default_speaker=settings.sarvam_tts_speaker,
                fallback_speaker=settings.sarvam_tts_fallback_speaker,
            )
    return UnconfiguredVoiceProvider()
