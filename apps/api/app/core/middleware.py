"""HTTP middleware for correlation IDs, body limits, access logging, and security headers."""

from __future__ import annotations

import logging
import re
import time
import uuid

from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.requests import Request
from starlette.responses import JSONResponse, Response

from app.observability.logging import request_id_ctx
from app.schemas.common import ErrorEnvelope

logger = logging.getLogger("precision.http")

REQUEST_ID_HEADER = "X-Request-ID"
_SAFE_REQUEST_ID_RE = re.compile(r"^[A-Za-z0-9._\-]{1,128}$")


class RequestContextMiddleware(BaseHTTPMiddleware):
    """Assigns a safe correlation ID, enforces declared content length, and logs requests."""

    def __init__(self, app: object, *, max_request_body_bytes: int) -> None:
        super().__init__(app)  # type: ignore[arg-type]
        self._max_request_body_bytes = max_request_body_bytes

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        inbound = request.headers.get(REQUEST_ID_HEADER, "").strip()
        req_id = inbound if _SAFE_REQUEST_ID_RE.match(inbound) else str(uuid.uuid4())
        token = request_id_ctx.set(req_id)
        started = time.perf_counter()

        try:
            content_length = request.headers.get("content-length")
            if content_length is not None:
                try:
                    declared_size = int(content_length)
                except ValueError:
                    envelope = ErrorEnvelope(
                        code="BAD_REQUEST",
                        message="Invalid Content-Length header.",
                        request_id=req_id,
                    )
                    resp = JSONResponse(status_code=400, content=envelope.model_dump(mode="json"))
                    resp.headers[REQUEST_ID_HEADER] = req_id
                    return resp
                if declared_size > self._max_request_body_bytes:
                    envelope = ErrorEnvelope(
                        code="PAYLOAD_TOO_LARGE",
                        message="Request body exceeds configured size limit.",
                        request_id=req_id,
                    )
                    resp = JSONResponse(status_code=413, content=envelope.model_dump(mode="json"))
                    resp.headers[REQUEST_ID_HEADER] = req_id
                    return resp

            response = await call_next(request)
            response.headers[REQUEST_ID_HEADER] = req_id
            duration_ms = round((time.perf_counter() - started) * 1000, 2)
            logger.info(
                "HTTP request completed",
                extra={
                    "method": request.method,
                    "path": request.url.path,
                    "status_code": response.status_code,
                    "duration_ms": duration_ms,
                },
            )
            return response
        finally:
            request_id_ctx.reset(token)


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Applies baseline HTTP security headers without interfering with API clients."""

    def __init__(self, app: object, *, is_production: bool, api_prefix: str) -> None:
        super().__init__(app)  # type: ignore[arg-type]
        self._is_production = is_production
        self._api_prefix = api_prefix

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault(
            "Permissions-Policy",
            "camera=(), microphone=(), geolocation=()",
        )
        if request.url.path.startswith(self._api_prefix):
            response.headers.setdefault("Cache-Control", "no-store")
        if self._is_production:
            response.headers.setdefault(
                "Strict-Transport-Security",
                "max-age=31536000; includeSubDomains",
            )
        return response
