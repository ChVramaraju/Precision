"""Provider usage, latency, health circuit breaker, and safe bounded TTL cache.

Never stores raw prompts, personal data, audio payloads, or API credentials.
"""

from __future__ import annotations

import threading
import time
from collections import deque
from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True, slots=True)
class UsageEvent:
    provider: str
    model: str
    operation: str
    request_id: str | None
    latency_ms: int
    success: bool
    input_tokens: int = 0
    output_tokens: int = 0
    audio_seconds: float = 0.0
    fallback_triggered: bool = False
    fallback_reason: str | None = None
    timestamp: float = 0.0


class ProviderCircuitBreaker:
    """Thread-safe per-provider circuit breaker (`CLOSED` -> `OPEN` -> `HALF_OPEN`)."""

    def __init__(self, *, failure_threshold: int = 3, reset_seconds: float = 60.0) -> None:
        self._threshold = failure_threshold
        self._reset_seconds = reset_seconds
        self._lock = threading.Lock()
        self._failures: dict[str, int] = {}
        self._opened_at: dict[str, float] = {}

    def state(self, provider: str) -> str:
        with self._lock:
            opened = self._opened_at.get(provider)
            if opened is None:
                return "CLOSED"
            if time.monotonic() - opened >= self._reset_seconds:
                return "HALF_OPEN"
            return "OPEN"

    def allow_request(self, provider: str) -> bool:
        return self.state(provider) != "OPEN"

    def record_success(self, provider: str) -> None:
        with self._lock:
            self._failures.pop(provider, None)
            self._opened_at.pop(provider, None)

    def record_failure(self, provider: str) -> None:
        with self._lock:
            count = self._failures.get(provider, 0) + 1
            self._failures[provider] = count
            if count >= self._threshold:
                self._opened_at[provider] = time.monotonic()

    def snapshot(self) -> dict[str, dict[str, Any]]:
        with self._lock:
            providers = set(self._failures) | set(self._opened_at)
            now = time.monotonic()
            out: dict[str, dict[str, Any]] = {}
            for p in providers:
                opened = self._opened_at.get(p)
                st = (
                    "CLOSED"
                    if opened is None
                    else ("HALF_OPEN" if now - opened >= self._reset_seconds else "OPEN")
                )
                out[p] = {"state": st, "consecutive_failures": self._failures.get(p, 0)}
            return out


class ProviderTelemetryStore:
    """In-memory bounded telemetry collector for owner usage/latency dashboards."""

    def __init__(self, *, max_events: int = 500) -> None:
        self._lock = threading.Lock()
        self._events: deque[UsageEvent] = deque(maxlen=max_events)
        self._totals: dict[str, dict[str, Any]] = {}
        self._cache: dict[str, tuple[float, Any]] = {}
        self.breaker = ProviderCircuitBreaker()

    def record(self, event: UsageEvent) -> None:
        stamped = UsageEvent(
            provider=event.provider,
            model=event.model,
            operation=event.operation,
            request_id=event.request_id,
            latency_ms=event.latency_ms,
            success=event.success,
            input_tokens=event.input_tokens,
            output_tokens=event.output_tokens,
            audio_seconds=event.audio_seconds,
            fallback_triggered=event.fallback_triggered,
            fallback_reason=event.fallback_reason,
            timestamp=event.timestamp or time.time(),
        )
        with self._lock:
            self._events.append(stamped)
            bucket = self._totals.setdefault(
                stamped.provider,
                {
                    "requests": 0,
                    "successes": 0,
                    "failures": 0,
                    "fallbacks_from_here": 0,
                    "input_tokens": 0,
                    "output_tokens": 0,
                    "audio_seconds": 0.0,
                    "total_latency_ms": 0,
                },
            )
            bucket["requests"] += 1
            if stamped.success:
                bucket["successes"] += 1
            else:
                bucket["failures"] += 1
            if stamped.fallback_triggered:
                bucket["fallbacks_from_here"] += 1
            bucket["input_tokens"] += stamped.input_tokens
            bucket["output_tokens"] += stamped.output_tokens
            bucket["audio_seconds"] = round(bucket["audio_seconds"] + stamped.audio_seconds, 2)
            bucket["total_latency_ms"] += stamped.latency_ms

    def get_cached(self, key: str, ttl_seconds: float) -> Any | None:
        if ttl_seconds <= 0:
            return None
        with self._lock:
            item = self._cache.get(key)
            if item is None:
                return None
            ts, val = item
            if time.monotonic() - ts > ttl_seconds:
                self._cache.pop(key, None)
                return None
            return val

    def set_cached(self, key: str, value: Any) -> None:
        with self._lock:
            if len(self._cache) >= 200:
                oldest = next(iter(self._cache))
                self._cache.pop(oldest, None)
            self._cache[key] = (time.monotonic(), value)

    def summary(self) -> dict[str, Any]:
        with self._lock:
            by_provider: dict[str, dict[str, Any]] = {}
            for prov, b in self._totals.items():
                reqs = b["requests"]
                by_provider[prov] = {
                    **b,
                    "avg_latency_ms": round(b["total_latency_ms"] / reqs, 1) if reqs else 0.0,
                }
            recent = [
                {
                    "provider": e.provider,
                    "model": e.model,
                    "operation": e.operation,
                    "request_id": e.request_id,
                    "latency_ms": e.latency_ms,
                    "success": e.success,
                    "input_tokens": e.input_tokens,
                    "output_tokens": e.output_tokens,
                    "audio_seconds": e.audio_seconds,
                    "fallback_triggered": e.fallback_triggered,
                    "fallback_reason": e.fallback_reason,
                }
                for e in list(self._events)[-20:]
            ]
        return {
            "providers": by_provider,
            "circuit_breakers": self.breaker.snapshot(),
            "recent_events": recent,
            "cache_entries": len(self._cache),
        }


global_provider_telemetry = ProviderTelemetryStore()
