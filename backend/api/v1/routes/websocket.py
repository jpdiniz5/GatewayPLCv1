import asyncio
import json
import threading
from typing import Set

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from core.logging.logger import api_logger

router = APIRouter(tags=["websocket"])

# Global set of connected WebSocket clients
_connections: Set[WebSocket] = set()
_connections_lock = threading.Lock()

# Queue for broadcasting — filled by AcquisitionService callback
_broadcast_queue: asyncio.Queue = asyncio.Queue(maxsize=1000)


def enqueue_broadcast(data: list) -> None:
    """Called from AcquisitionService background thread — puts data on queue."""
    try:
        _broadcast_queue.put_nowait({"type": "tag_update", "data": data})
    except asyncio.QueueFull:
        pass


def enqueue_alarm(alarm_dict: dict) -> None:
    """Called when a new alarm fires."""
    try:
        _broadcast_queue.put_nowait({"type": "alarm", "data": alarm_dict})
    except asyncio.QueueFull:
        pass


async def _broadcast_loop() -> None:
    """Async task that reads from queue and sends to all WebSocket clients."""
    while True:
        try:
            message = await _broadcast_queue.get()
            payload = json.dumps(message)
            dead: Set[WebSocket] = set()
            with _connections_lock:
                clients = set(_connections)
            for ws in clients:
                try:
                    await ws.send_text(payload)
                except Exception:
                    dead.add(ws)
            with _connections_lock:
                _connections.difference_update(dead)
        except Exception as exc:
            api_logger.error("WebSocket broadcast error: %s", exc)


def start_broadcast_loop(loop: asyncio.AbstractEventLoop) -> None:
    """Schedule the broadcast loop on the given event loop."""
    asyncio.run_coroutine_threadsafe(_broadcast_loop(), loop)


@router.websocket("/ws")
async def websocket_endpoint(
    ws: WebSocket,
    service=None,  # injected manually below to avoid Depends complexity with WS
):
    await ws.accept()
    with _connections_lock:
        _connections.add(ws)
    api_logger.info("WebSocket client connected (total=%d)", len(_connections))

    # Send current tag snapshot on connect
    from api.dependencies import get_acquisition_service
    acq = get_acquisition_service()
    if acq:
        tags = acq.get_all_tags()
        snapshot = json.dumps({"type": "snapshot", "data": [t.to_dict() for t in tags]})
        await ws.send_text(snapshot)

    try:
        while True:
            # Keep connection alive — client may send pings
            data = await ws.receive_text()
            if data == "ping":
                await ws.send_text(json.dumps({"type": "pong"}))
    except WebSocketDisconnect:
        pass
    finally:
        with _connections_lock:
            _connections.discard(ws)
        api_logger.info("WebSocket client disconnected (total=%d)", len(_connections))
