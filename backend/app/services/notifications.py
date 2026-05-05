"""FCM push notifications (additional feature)."""
from __future__ import annotations

import logging

logger = logging.getLogger(__name__)

_initialized = False


def _init() -> None:
    global _initialized
    if _initialized:
        return
    from app.core.config import settings
    if not settings.FIREBASE_CREDENTIALS_PATH:
        return
    try:
        import firebase_admin
        from firebase_admin import credentials
        cred = credentials.Certificate(settings.FIREBASE_CREDENTIALS_PATH)
        firebase_admin.initialize_app(cred)
        _initialized = True
    except Exception as exc:
        logger.warning("Firebase init failed: %s", exc)


async def send_push(token: str, title: str, body: str, data: dict | None = None) -> bool:
    _init()
    if not _initialized:
        logger.debug("Push skipped: Firebase not configured")
        return False
    try:
        from firebase_admin import messaging
        msg = messaging.Message(
            notification=messaging.Notification(title=title, body=body),
            data={k: str(v) for k, v in (data or {}).items()},
            token=token,
        )
        messaging.send(msg)
        return True
    except Exception as exc:
        logger.warning("Push notification failed: %s", exc)
        return False


async def notify_pilot_dispatched(fcm_token: str, mission_title: str, mission_id: str) -> None:
    await send_push(
        token=fcm_token,
        title="Mission Assigned",
        body=f"You have been dispatched to: {mission_title}",
        data={"mission_id": mission_id, "event": "dispatched"},
    )


async def notify_coordinator_pilot_confirmed(
    fcm_token: str, pilot_name: str, mission_title: str, mission_id: str
) -> None:
    await send_push(
        token=fcm_token,
        title="Pilot Confirmed",
        body=f"{pilot_name} confirmed: {mission_title}",
        data={"mission_id": mission_id, "event": "pilot_confirmed"},
    )
