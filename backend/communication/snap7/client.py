import threading
import time
from dataclasses import dataclass
from typing import Any, Optional

import snap7
from snap7.error import S7Error

from communication.base_driver import BaseDriver
from communication.snap7.data_types import S7DataType, TYPE_SIZES, decode_value
from core.config.settings import get_settings
from core.exceptions.exceptions import (
    PLCConnectionError, PLCReadError, PLCWriteError, TagTypeError, WriteProtectionError,
)
from core.logging.logger import plc_logger
from domain.entities.tag import Tag

settings = get_settings()


@dataclass(frozen=True)
class PLCConfig:
    device_id: str
    ip: str
    rack: int = 0
    slot: int = 1
    port: int = 102
    timeout_ms: int = 5000


class Snap7Driver(BaseDriver):
    """Thread-safe Snap7 driver — one instance per Siemens PLC."""

    def __init__(self, config: PLCConfig):
        self._config = config
        self._client: snap7.Client = snap7.Client()
        self._lock = threading.RLock()
        self._connected = False

    def connect(self) -> None:
        with self._lock:
            if self._connected:
                return
            try:
                self._client.connect(
                    self._config.ip,
                    self._config.rack,
                    self._config.slot,
                    tcp_port=self._config.port,
                )
                self._connected = True
                plc_logger.info("Snap7 connected | device=%s ip=%s", self._config.device_id, self._config.ip)
            except S7Error as exc:
                self._connected = False
                raise PLCConnectionError(
                    f"Cannot connect to {self._config.device_id} ({self._config.ip}): {exc}"
                ) from exc
            except Exception as exc:
                self._connected = False
                raise PLCConnectionError(f"Snap7 connect error: {exc}") from exc

    def disconnect(self) -> None:
        with self._lock:
            try:
                self._client.disconnect()
            finally:
                self._connected = False

    def reconnect(self) -> None:
        self.disconnect()
        time.sleep(1)
        self.connect()

    def is_connected(self) -> bool:
        with self._lock:
            try:
                return self._connected and self._client.get_connected()
            except Exception:
                self._connected = False
                return False

    def read_db(self, db_number: int, start_byte: int, size: int) -> bytearray:
        with self._lock:
            self._ensure_connected()
            try:
                return self._client.db_read(db_number, start_byte, size)
            except S7Error as exc:
                raise PLCReadError(f"DB read failed DB{db_number}.{start_byte}: {exc}") from exc

    def write_db(self, db_number: int, start_byte: int, data: bytearray) -> None:
        with self._lock:
            self._ensure_connected()
            try:
                self._client.db_write(db_number, start_byte, data)
            except S7Error as exc:
                raise PLCWriteError(f"DB write failed DB{db_number}.{start_byte}: {exc}") from exc

    def read_tag(self, tag: Tag) -> Any:
        size = TYPE_SIZES.get(S7DataType(tag.data_type), 4)
        raw = self.read_db(tag.db_number, tag.byte_offset, size)
        try:
            return decode_value(raw, S7DataType(tag.data_type), 0, tag.bit_offset)
        except Exception as exc:
            raise TagTypeError(f"Decode error tag={tag.tag_id}: {exc}") from exc

    def write_tag(self, tag: Tag, value: Any) -> None:
        if tag.read_only:
            raise WriteProtectionError(f"Tag {tag.tag_id} is read-only")

        data_type = S7DataType(tag.data_type)
        size = TYPE_SIZES.get(data_type, 4)
        existing = self.read_db(tag.db_number, tag.byte_offset, size)
        buf = bytearray(existing)

        from communication.snap7 import data_types as dt
        writers = {
            S7DataType.BOOL:   lambda: dt.write_bool(buf, 0, tag.bit_offset, bool(value)),
            S7DataType.INT:    lambda: dt.write_int(buf, 0, int(value)),
            S7DataType.DINT:   lambda: dt.write_dint(buf, 0, int(value)),
            S7DataType.WORD:   lambda: dt.write_word(buf, 0, int(value)),
            S7DataType.DWORD:  lambda: dt.write_dword(buf, 0, int(value)),
            S7DataType.REAL:   lambda: dt.write_real(buf, 0, float(value)),
            S7DataType.STRING: lambda: dt.write_string(buf, 0, str(value)),
        }
        writers[data_type]()
        self.write_db(tag.db_number, tag.byte_offset, buf)

    def ping(self) -> bool:
        try:
            with self._lock:
                self._client.get_cpu_info()
            return True
        except Exception:
            return False

    def get_device_info(self) -> dict:
        info = {"connected": self.is_connected()}
        try:
            if self.is_connected():
                cpu = self._client.get_cpu_info()
                info["cpu_name"] = cpu.ModuleName.decode() if hasattr(cpu, "ModuleName") else "S7"
        except Exception:
            pass
        return info

    def _ensure_connected(self) -> None:
        if not self._connected:
            raise PLCConnectionError(f"PLC {self._config.device_id} not connected")
