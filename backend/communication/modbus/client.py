import struct
import threading
import time
from typing import Any

from pymodbus.client import ModbusTcpClient
from pymodbus.exceptions import ModbusException

from communication.base_driver import BaseDriver
from core.exceptions.exceptions import PLCConnectionError, PLCReadError, PLCWriteError
from core.logging.logger import plc_logger
from domain.entities.tag import Tag


def _parse_address(tag_address: str) -> tuple[int, str]:
    """Parse Modbus address like '40001' → (register=0, type='HR')"""
    addr = tag_address.strip()
    if addr.startswith("4"):
        return int(addr[1:]) - 1, "HR"   # Holding Register
    if addr.startswith("1"):
        return int(addr[1:]) - 1, "DI"   # Discrete Input
    if addr.startswith("0"):
        return int(addr[1:]) - 1, "CO"   # Coil
    if addr.startswith("3"):
        return int(addr[1:]) - 1, "IR"   # Input Register
    return int(addr), "HR"


class ModbusDriver(BaseDriver):
    """Modbus TCP driver using pymodbus."""

    def __init__(self, device_id: str, ip: str, port: int = 502):
        self._device_id = device_id
        self._ip = ip
        self._port = port
        self._client: ModbusTcpClient | None = None
        self._lock = threading.RLock()
        self._connected = False

    def connect(self) -> None:
        with self._lock:
            try:
                self._client = ModbusTcpClient(host=self._ip, port=self._port, timeout=5)
                result = self._client.connect()
                if not result:
                    raise PLCConnectionError(f"Modbus connect failed: {self._device_id} ({self._ip}:{self._port})")
                self._connected = True
                plc_logger.info("Modbus connected | device=%s ip=%s", self._device_id, self._ip)
            except ModbusException as exc:
                self._connected = False
                raise PLCConnectionError(f"Modbus error: {exc}") from exc

    def disconnect(self) -> None:
        with self._lock:
            if self._client:
                self._client.close()
            self._connected = False

    def is_connected(self) -> bool:
        with self._lock:
            return self._connected and self._client is not None and self._client.connected

    def read_tag(self, tag: Tag) -> Any:
        with self._lock:
            if not self.is_connected():
                raise PLCConnectionError(f"Modbus {self._device_id} not connected")
            try:
                register, reg_type = _parse_address(tag.tag_address)
                if reg_type == "HR":
                    result = self._client.read_holding_registers(register, count=2)
                    if result.isError():
                        raise PLCReadError(f"Modbus read error: {result}")
                    # Convert two 16-bit registers to float32
                    raw = struct.pack(">HH", result.registers[0], result.registers[1])
                    return round(struct.unpack(">f", raw)[0], 4)
                elif reg_type == "CO":
                    result = self._client.read_coils(register, count=1)
                    if result.isError():
                        raise PLCReadError(f"Modbus read coil error: {result}")
                    return result.bits[0]
                return None
            except ModbusException as exc:
                raise PLCReadError(f"Modbus read failed: {exc}") from exc

    def write_tag(self, tag: Tag, value: Any) -> None:
        with self._lock:
            if not self.is_connected():
                raise PLCConnectionError(f"Modbus {self._device_id} not connected")
            try:
                register, reg_type = _parse_address(tag.tag_address)
                if reg_type == "HR":
                    raw = struct.pack(">f", float(value))
                    regs = struct.unpack(">HH", raw)
                    self._client.write_registers(register, list(regs))
                elif reg_type == "CO":
                    self._client.write_coil(register, bool(value))
            except ModbusException as exc:
                raise PLCWriteError(f"Modbus write failed: {exc}") from exc
