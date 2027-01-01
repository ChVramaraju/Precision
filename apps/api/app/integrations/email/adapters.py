"""Transactional email adapters (SMTP TLS/STARTTLS and honest fail-closed default)."""

from __future__ import annotations

import asyncio
import smtplib
from email.message import EmailMessage

from app.core.config import Settings
from app.core.errors import IntegrationNotConfiguredError
from app.integrations.ports import EmailSenderPort


class UnconfiguredEmailSender:
    """Honest fail-closed transactional email sender when SMTP is unconfigured."""

    is_configured = False

    async def send_email(
        self,
        *,
        to_email: str,
        subject: str,
        text_body: str,
        html_body: str | None = None,
    ) -> bool:
        _ = (to_email, subject, text_body, html_body)
        raise IntegrationNotConfiguredError(
            "Transactional SMTP email",
            message=(
                "Custom SMTP is not configured. Configure SMTP_HOST, SMTP_PORT, SMTP_USER, "
                "SMTP_PASSWORD, and SMTP_FROM_EMAIL (plus Supabase Auth SMTP for identity emails)."
            ),
        )


class SmtpEmailAdapter:
    """TLS/STARTTLS SMTP sender running blocking socket I/O inside a worker thread."""

    is_configured = True

    def __init__(
        self,
        *,
        host: str,
        port: int,
        username: str | None,
        password: str | None,
        from_email: str,
        use_tls: bool = True,
    ) -> None:
        self._host = host
        self._port = port
        self._username = username
        self._password = password
        self._from_email = from_email
        self._use_tls = use_tls

    def _send_sync(
        self, *, to_email: str, subject: str, text_body: str, html_body: str | None
    ) -> bool:
        msg = EmailMessage()
        msg["From"] = self._from_email
        msg["To"] = to_email
        msg["Subject"] = subject
        msg.set_content(text_body)
        if html_body:
            msg.add_alternative(html_body, subtype="html")

        with smtplib.SMTP(self._host, self._port, timeout=15) as server:
            if self._use_tls:
                server.starttls()
            if self._username and self._password:
                server.login(self._username, self._password)
            server.send_message(msg)
        return True

    async def send_email(
        self,
        *,
        to_email: str,
        subject: str,
        text_body: str,
        html_body: str | None = None,
    ) -> bool:
        return await asyncio.to_thread(
            self._send_sync,
            to_email=to_email,
            subject=subject,
            text_body=text_body,
            html_body=html_body,
        )


def build_email_sender(settings: Settings) -> EmailSenderPort:
    if settings.smtp_host and settings.smtp_from_email:
        return SmtpEmailAdapter(
            host=settings.smtp_host,
            port=settings.smtp_port,
            username=settings.smtp_user,
            password=settings.smtp_password.get_secret_value() if settings.smtp_password else None,
            from_email=settings.smtp_from_email,
            use_tls=settings.smtp_use_tls,
        )
    return UnconfiguredEmailSender()
