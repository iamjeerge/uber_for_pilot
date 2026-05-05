"""Phase 4 – WebSocket endpoint: coordinator dashboard subscribes to live pilot locations."""
from __future__ import annotations

import asyncio
import json
import logging
from typing import Any

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

logger = logging.getLogger(__name__)

router = APIRouter(tags=["websocket"])


class LocationBroadcaster:
    """Simple in-process pub/sub for pilot location updates."""

    def __init__(self) -> None:
        self._subscribers: list[WebSocket] = []

    async def subscribe(self, ws: WebSocket) -> None:
        self._subscribers.append(ws)

    def unsubscribe(self, ws: WebSocket) -> None:
        self._subscribers = [s for s in self._subscribers if s is not ws]

    async def broadcast(self, payload: dict[str, Any]) -> None:
        message = json.dumps(payload)
        dead: list[WebSocket] = []
        for ws in list(self._subscribers):
            try:
                await ws.send_text(message)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.unsubscribe(ws)


broadcaster = LocationBroadcaster()


@router.websocket("/ws/pilot-locations")
async def pilot_locations_ws(websocket: WebSocket) -> None:
    """
    Coordinator dashboard subscribes here.
    Receives JSON messages whenever a pilot pings their location:
      { "pilot_id": "…", "latitude": …, "longitude": …, "timestamp": "…", … }
    """
    await websocket.accept()
    await broadcaster.subscribe(websocket)
    try:
        # Keep alive – client can send pings; we echo them back
        while True:
            try:
                data = await asyncio.wait_for(websocket.receive_text(), timeout=30.0)
                await websocket.send_text(json.dumps({"type": "pong", "echo": data}))
            except asyncio.TimeoutError:
                await websocket.send_text(json.dumps({"type": "heartbeat"}))
    except WebSocketDisconnect:
        pass
    finally:
        broadcaster.unsubscribe(websocket)
