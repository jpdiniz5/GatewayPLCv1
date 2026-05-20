"""
AcquisitionService — cyclic data acquisition engine.

Groups tags by (device_id, db_number) for Snap7 to minimize PDU round-trips.
For Modbus/MQTT, reads each tag individually.
Maintains a thread-safe TagCache and broadcasts updates over WebSocket.
"""

import threading
import time
from collections import defaultdict
from datetime import datetime
from typing import Any, Callable, Dict, List, Optional

from communication.device_manager import DeviceManager
from communication.snap7.client import Snap7Driver
from communication.snap7.data_types import S7DataType, TYPE_SIZES, decode_value
from core.config.settings import get_settings
from core.exceptions.exceptions import PLCConnectionError, PLCReadError, TagNotFoundError
from core.logging.logger import audit_logger, plc_logger
from domain.entities.tag import Tag

settings = get_settings()


class TagCache:
    def __init__(self):
        self._data: Dict[str, Tag] = {}
        self._lock = threading.RLock()

    def set(self, tag: Tag) -> None:
        with self._lock:
            self._data[tag.tag_id] = tag

    def get(self, tag_id: str) -> Optional[Tag]:
        with self._lock:
            return self._data.get(tag_id)

    def get_all(self) -> List[Tag]:
        with self._lock:
            return list(self._data.values())

    def load(self, tags: List[Tag]) -> None:
        with self._lock:
            for tag in tags:
                self._data[tag.tag_id] = tag

    def remove(self, tag_id: str) -> None:
        with self._lock:
            self._data.pop(tag_id, None)


class AcquisitionService:
    def __init__(self, device_manager: DeviceManager, tags: List[Tag]):
        self._manager = device_manager
        self._cache = TagCache()
        self._cache.load(tags)

        # Group Snap7 tags by (device_id, db_number) for bulk reads
        self._snap7_groups: Dict[str, Dict[int, List[Tag]]] = defaultdict(lambda: defaultdict(list))
        # Non-Snap7 tags read individually
        self._other_tags: List[Tag] = []

        self._broadcast_cb: Optional[Callable[[List[dict]], None]] = None
        self._alarm_cb: Optional[Callable[[List[Tag]], None]] = None
        self._history_cb: Optional[Callable[[List[Tag]], None]] = None

        self._running = False
        self._thread: Optional[threading.Thread] = None

        self._rebuild_groups(tags)

    def _rebuild_groups(self, tags: List[Tag]) -> None:
        self._snap7_groups.clear()
        self._other_tags.clear()
        for tag in tags:
            if tag.scan_rate_ms <= 0:
                continue
            device = self._manager._devices.get(tag.device_id)
            if device and device.protocol.value == "snap7":
                self._snap7_groups[tag.device_id][tag.db_number].append(tag)
            else:
                self._other_tags.append(tag)

    # ── Lifecycle ─────────────────────────────────────────────────────────────

    def start(self) -> None:
        self._running = True
        self._thread = threading.Thread(target=self._cyclic_loop, name="AcquisitionLoop", daemon=True)
        self._thread.start()
        plc_logger.info("AcquisitionService started (poll=%dms)", settings.PLC_READ_POLL_INTERVAL_MS)

    def stop(self) -> None:
        self._running = False
        if self._thread:
            self._thread.join(timeout=10)

    # ── Callbacks ─────────────────────────────────────────────────────────────

    def set_broadcast_callback(self, cb: Callable[[List[dict]], None]) -> None:
        self._broadcast_cb = cb

    def set_alarm_callback(self, cb: Callable[[List[Tag]], None]) -> None:
        self._alarm_cb = cb

    def set_history_callback(self, cb: Callable[[List[Tag]], None]) -> None:
        self._history_cb = cb

    # ── Public API ────────────────────────────────────────────────────────────

    def get_tag(self, tag_id: str) -> Tag:
        tag = self._cache.get(tag_id)
        if tag is None:
            raise TagNotFoundError(f"Tag not found: {tag_id}")
        return tag

    def get_all_tags(self) -> List[Tag]:
        return self._cache.get_all()

    def get_tags_by_device(self, device_id: str) -> List[Tag]:
        return [t for t in self._cache.get_all() if t.device_id == device_id]

    def write_tag(self, tag_id: str, value: Any, requested_by: str) -> None:
        tag = self._cache.get(tag_id)
        if tag is None:
            raise TagNotFoundError(f"Tag not found: {tag_id}")
        driver = self._manager.get_driver(tag.device_id)
        driver.write_tag(tag, value)
        tag.update(value)
        self._cache.set(tag)
        audit_logger.info("WRITE | tag=%s value=%s user=%s", tag_id, value, requested_by)

    def register_tag(self, tag: Tag) -> None:
        self._cache.set(tag)
        device = self._manager._devices.get(tag.device_id)
        if device and device.protocol.value == "snap7" and tag.scan_rate_ms > 0:
            self._snap7_groups[tag.device_id][tag.db_number].append(tag)
        elif tag.scan_rate_ms > 0:
            self._other_tags.append(tag)

    def remove_tag(self, tag_id: str) -> None:
        self._cache.remove(tag_id)
        for db_tags in self._snap7_groups.values():
            for tags in db_tags.values():
                tags[:] = [t for t in tags if t.tag_id != tag_id]
        self._other_tags[:] = [t for t in self._other_tags if t.tag_id != tag_id]

    # ── Cyclic loop ────────────────────────────────────────────────────────────

    def _cyclic_loop(self) -> None:
        interval = settings.PLC_READ_POLL_INTERVAL_MS / 1000.0
        while self._running:
            start = time.monotonic()
            updated = self._read_cycle()
            if updated and self._broadcast_cb:
                self._broadcast_cb([t.to_dict() for t in updated])
            if updated and self._alarm_cb:
                self._alarm_cb(updated)
            if updated and self._history_cb:
                self._history_cb(updated)
            elapsed = time.monotonic() - start
            time.sleep(max(0.0, interval - elapsed))

    def _read_cycle(self) -> List[Tag]:
        updated: List[Tag] = []

        # Snap7 bulk reads
        for device_id, db_groups in self._snap7_groups.items():
            try:
                driver = self._manager.get_driver(device_id)
            except KeyError:
                continue
            if not driver.is_connected():
                self._mark_device_bad(device_id)
                continue
            for db_number, tags in db_groups.items():
                if not tags:
                    continue
                updated.extend(self._read_snap7_group(driver, db_number, tags))

        # Other protocols — individual reads
        for tag in self._other_tags:
            try:
                driver = self._manager.get_driver(tag.device_id)
                if not driver.is_connected():
                    tag.mark_bad()
                    continue
                value = driver.read_tag(tag)
                tag.update(value)
                self._cache.set(tag)
                updated.append(tag)
            except Exception as exc:
                tag.mark_bad()
                plc_logger.debug("Read error tag=%s: %s", tag.tag_id, exc)

        return updated

    def _read_snap7_group(self, driver: Snap7Driver, db_number: int, tags: List[Tag]) -> List[Tag]:
        min_byte = min(t.byte_offset for t in tags)
        max_tag = max(tags, key=lambda t: t.byte_offset)
        max_byte = max_tag.byte_offset + TYPE_SIZES.get(S7DataType(max_tag.data_type), 4)
        size = max_byte - min_byte

        try:
            raw = driver.read_db(db_number, min_byte, size)
        except (PLCReadError, PLCConnectionError) as exc:
            plc_logger.error("DB read error DB%d: %s", db_number, exc)
            for tag in tags:
                tag.mark_bad()
            return []

        updated = []
        for tag in tags:
            relative = tag.byte_offset - min_byte
            try:
                value = decode_value(raw, S7DataType(tag.data_type), relative, tag.bit_offset)
                tag.update(value)
                self._cache.set(tag)
                updated.append(tag)
            except Exception as exc:
                plc_logger.error("Decode error tag=%s: %s", tag.tag_id, exc)
                tag.mark_bad()
        return updated

    def _mark_device_bad(self, device_id: str) -> None:
        for tag in self._cache.get_all():
            if tag.device_id == device_id:
                tag.mark_bad()
