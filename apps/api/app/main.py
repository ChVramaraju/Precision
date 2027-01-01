"""Precision FastAPI application factory and ASGI entrypoint."""

from __future__ import annotations

import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.router import build_root_router
from app.core.config import Settings, get_settings
from app.core.errors import register_exception_handlers
from app.core.middleware import RequestContextMiddleware, SecurityHeadersMiddleware
from app.core.supabase_jwt import SupabaseJwtVerifier
from app.db.session import DatabaseManager
from app.observability.logging import configure_logging
from app.schemas.common import ErrorEnvelope

logger = logging.getLogger(__name__)


def create_app(settings: Settings | None = None) -> FastAPI:
    """Create a configured Precision FastAPI application instance."""
    resolved_settings = settings or get_settings()
    configure_logging(
        level=resolved_settings.log_level,
        service=f"{resolved_settings.app_name.lower()}-api",
        environment=resolved_settings.app_env,
    )

    db_manager = DatabaseManager(resolved_settings)
    jwt_verifier = SupabaseJwtVerifier(settings=resolved_settings)

    @asynccontextmanager
    async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
        logger.info(
            "Starting Precision API",
            extra={
                "app_env": resolved_settings.app_env,
                "version": resolved_settings.app_version,
                "database_configured": db_manager.is_configured,
                "auth_live_enabled": resolved_settings.auth_live_enabled,
            },
        )
        try:
            yield
        finally:
            await db_manager.dispose()
            logger.info("Precision API shutdown complete")

    expose_docs = bool(resolved_settings.expose_docs)
    application = FastAPI(
        title=f"{resolved_settings.app_name} API",
        version=resolved_settings.app_version,
        description=(
            "Precision backend modular monolith foundation. Provides validated configuration, "
            "structured logging, safe error envelopes, health/readiness probes, fail-closed "
            "integration boundaries, and authoritative visual-spec-v1 validation."
        ),
        openapi_url=f"{resolved_settings.api_v1_prefix}/openapi.json" if expose_docs else None,
        docs_url="/docs" if expose_docs else None,
        redoc_url="/redoc" if expose_docs else None,
        lifespan=lifespan,
        responses={
            422: {"model": ErrorEnvelope, "description": "Validation error envelope."},
            500: {"model": ErrorEnvelope, "description": "Safe internal server error envelope."},
        },
    )

    application.state.settings = resolved_settings
    application.state.db_manager = db_manager
    application.state.jwt_verifier = jwt_verifier

    # Middleware runs LIFO: add SecurityHeaders first, RequestContext next, CORS outermost
    # so even error/413/preflight responses carry consistent CORS + security headers.
    application.add_middleware(
        SecurityHeadersMiddleware,
        is_production=resolved_settings.app_env == "production",
        api_prefix=resolved_settings.api_v1_prefix,
    )
    application.add_middleware(
        RequestContextMiddleware,
        max_request_body_bytes=resolved_settings.max_request_body_bytes,
    )
    if resolved_settings.cors_origins:
        application.add_middleware(
            CORSMiddleware,
            allow_origins=resolved_settings.cors_origins,
            allow_credentials=resolved_settings.cors_allow_credentials,
            allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
            allow_headers=["Authorization", "Content-Type", "X-Request-ID", "X-CSRF-Token"],
            expose_headers=[
                "X-Request-ID",
                "Content-Disposition",
                "X-Precision-Export-Id",
                "X-Precision-SHA256",
                "X-Priya-Emotion",
                "X-Priya-Speaker",
            ],
        )

    register_exception_handlers(application)
    application.include_router(build_root_router(api_v1_prefix=resolved_settings.api_v1_prefix))
    return application


app = create_app()
