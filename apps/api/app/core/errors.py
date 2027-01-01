"""Typed error hierarchy and safe global exception handlers."""

from __future__ import annotations

import logging
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import DataError, IntegrityError, SQLAlchemyError
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.observability.logging import request_id_ctx
from app.schemas.common import ErrorDetail, ErrorEnvelope

logger = logging.getLogger(__name__)


class AppError(Exception):
    """Base domain/application error serialized using ErrorEnvelope."""

    def __init__(
        self,
        *,
        code: str,
        message: str,
        status_code: int,
        details: list[ErrorDetail] | None = None,
    ) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code
        self.details = details or []


class ValidationAppError(AppError):
    def __init__(self, message: str, *, details: list[ErrorDetail] | None = None) -> None:
        super().__init__(
            code="VALIDATION_ERROR",
            message=message,
            status_code=422,
            details=details,
        )


class PayloadTooLargeError(AppError):
    def __init__(self, message: str = "Request payload exceeds the configured limit.") -> None:
        super().__init__(code="PAYLOAD_TOO_LARGE", message=message, status_code=413)


class AuthenticationError(AppError):
    def __init__(self, message: str = "Authentication is required.") -> None:
        super().__init__(code="AUTHENTICATION_REQUIRED", message=message, status_code=401)


class AuthorizationError(AppError):
    def __init__(self, message: str = "You do not have permission for this action.") -> None:
        super().__init__(code="FORBIDDEN", message=message, status_code=403)


class NotFoundError(AppError):
    def __init__(self, message: str = "Requested resource was not found.") -> None:
        super().__init__(code="NOT_FOUND", message=message, status_code=404)


class ConflictError(AppError):
    def __init__(self, message: str = "Request conflicts with the current resource state.") -> None:
        super().__init__(code="CONFLICT", message=message, status_code=409)


class RateLimitedError(AppError):
    def __init__(self, message: str = "Too many requests. Please retry later.") -> None:
        super().__init__(code="RATE_LIMITED", message=message, status_code=429)


class DependencyUnavailableError(AppError):
    def __init__(
        self,
        message: str = "A required backend dependency is currently unavailable.",
        *,
        code: str = "DEPENDENCY_UNAVAILABLE",
    ) -> None:
        super().__init__(code=code, message=message, status_code=503)


class IntegrationNotConfiguredError(AppError):
    def __init__(
        self,
        integration: str,
        *,
        message: str | None = None,
    ) -> None:
        super().__init__(
            code="INTEGRATION_NOT_CONFIGURED",
            message=message or f"{integration} integration is not configured in this environment.",
            status_code=501,
        )


def _error_response(
    *,
    code: str,
    message: str,
    status_code: int,
    details: list[ErrorDetail] | None = None,
) -> JSONResponse:
    envelope = ErrorEnvelope(
        code=code,
        message=message,
        request_id=request_id_ctx.get(),
        details=details or [],
    )
    return JSONResponse(status_code=status_code, content=envelope.model_dump(mode="json"))


def _http_status_code_label(status_code: int) -> str:
    return {
        400: "BAD_REQUEST",
        401: "AUTHENTICATION_REQUIRED",
        403: "FORBIDDEN",
        404: "NOT_FOUND",
        405: "METHOD_NOT_ALLOWED",
        409: "CONFLICT",
        413: "PAYLOAD_TOO_LARGE",
        422: "VALIDATION_ERROR",
        429: "RATE_LIMITED",
        501: "NOT_IMPLEMENTED",
        503: "DEPENDENCY_UNAVAILABLE",
    }.get(status_code, "HTTP_ERROR")


def register_exception_handlers(app: FastAPI) -> None:
    """Attach safe exception handlers that never expose stack traces or secrets."""

    @app.exception_handler(AppError)
    async def handle_app_error(request: Request, exc: AppError) -> JSONResponse:
        logger.warning(
            "Application error returned",
            extra={
                "operation": f"{request.method} {request.url.path}",
                "error_code": exc.code,
                "status_code": exc.status_code,
            },
        )
        return _error_response(
            code=exc.code,
            message=exc.message,
            status_code=exc.status_code,
            details=exc.details,
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(
        request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        safe_details: list[ErrorDetail] = []
        for err in exc.errors():
            loc = ".".join(str(part) for part in err.get("loc", ()))
            safe_details.append(
                ErrorDetail(
                    field=loc or None,
                    code=str(err.get("type", "invalid")),
                    message=str(err.get("msg", "Invalid input.")),
                )
            )
        logger.info(
            "Request validation failed",
            extra={
                "operation": f"{request.method} {request.url.path}",
                "error_count": len(safe_details),
            },
        )
        return _error_response(
            code="VALIDATION_ERROR",
            message="Request validation failed.",
            status_code=422,
            details=safe_details,
        )

    @app.exception_handler(StarletteHTTPException)
    async def handle_http_exception(request: Request, exc: StarletteHTTPException) -> JSONResponse:
        detail: Any = exc.detail
        message = detail if isinstance(detail, str) else "Request could not be completed."
        return _error_response(
            code=_http_status_code_label(exc.status_code),
            message=message,
            status_code=exc.status_code,
        )

    @app.exception_handler(IntegrityError)
    async def handle_integrity_error(request: Request, exc: IntegrityError) -> JSONResponse:
        logger.warning(
            "Database integrity constraint violation",
            extra={
                "operation": f"{request.method} {request.url.path}",
                "error_code": "CONFLICT",
                "sqlstate": getattr(getattr(exc, "orig", None), "sqlstate", None),
            },
        )
        return _error_response(
            code="CONFLICT",
            message=(
                "The requested change violates a database uniqueness, "
                "reference, or invariant constraint."
            ),
            status_code=409,
        )

    @app.exception_handler(DataError)
    async def handle_data_error(request: Request, exc: DataError) -> JSONResponse:
        _ = exc
        logger.warning(
            "Database data validation error",
            extra={
                "operation": f"{request.method} {request.url.path}",
                "error_code": "VALIDATION_ERROR",
            },
        )
        return _error_response(
            code="VALIDATION_ERROR",
            message="One or more input values are invalid for the target field.",
            status_code=422,
        )

    @app.exception_handler(SQLAlchemyError)
    async def handle_sqlalchemy_error(request: Request, exc: SQLAlchemyError) -> JSONResponse:
        logger.error(
            "Database operation failed",
            extra={
                "operation": f"{request.method} {request.url.path}",
                "error_category": "DATABASE",
                "error_class": type(exc).__name__,
            },
        )
        return _error_response(
            code="DEPENDENCY_UNAVAILABLE",
            message="The database is temporarily unavailable. Please retry.",
            status_code=503,
        )

    @app.exception_handler(Exception)
    async def handle_unexpected_error(request: Request, exc: Exception) -> JSONResponse:
        logger.error(
            "Unhandled server exception",
            extra={
                "operation": f"{request.method} {request.url.path}",
                "error_category": "INTERNAL",
            },
            exc_info=(type(exc), exc, exc.__traceback__),
        )
        return _error_response(
            code="INTERNAL_ERROR",
            message="An unexpected server error occurred.",
            status_code=500,
        )
