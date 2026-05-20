import threading
import time
from typing import Dict

from core.config.settings import get_settings
from core.logging.logger import plc_logger

settings = get_settings()


class PLCWatchdog:
    """Background thread that monitors all Snap7 connections and reconnects on failure."""

    def __init__(self):
        self._clients: Dict[str, "Snap7Driver"] = {}
        self._lock = threading.Lock()
        self._running = False
        self._thread: threading.Thread | None = None

    def register(self, device_id: str, client) -> None:
        with self._lock:
            self._clients[device_id] = client

    def unregister(self, device_id: str) -> None:
        with self._lock:
            self._clients.pop(device_id, None)

    def start(self) -> None:
        self._running = True
        self._thread = threading.Thread(
            target=self._loop, name="PLCWatchdog", daemon=True
        )
        self._thread.start()
        plc_logger.info("PLCWatchdog started (interval=%ds)", settings.PLC_WATCHDOG_INTERVAL_S)

    def stop(self) -> None:
        self._running = False
        if self._thread:
            self._thread.join(timeout=5)

    def _loop(self) -> None:
        while self._running:
            time.sleep(settings.PLC_WATCHDOG_INTERVAL_S)
            with self._lock:
                clients = dict(self._clients)
            for device_id, client in clients.items():
                try:
                    if not client.is_connected():
                        plc_logger.warning("Watchdog: %s disconnected, reconnecting...", device_id)
                        client.connect()
                        plc_logger.info("Watchdog: %s reconnected", device_id)
                except Exception as exc:
                    plc_logger.error("Watchdog: %s reconnect failed: %s", device_id, exc)
