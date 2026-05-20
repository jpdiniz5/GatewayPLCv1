from dataclasses import dataclass
from enum import Enum
from typing import Optional


class DeviceProtocol(str, Enum):
    SNAP7 = "snap7"
    MODBUS = "modbus"
    MQTT = "mqtt"
    OPCUA = "opcua"


class DeviceStatus(str, Enum):
    CONNECTED = "CONNECTED"
    DISCONNECTED = "DISCONNECTED"
    ERROR = "ERROR"
    CONNECTING = "CONNECTING"


@dataclass
class Device:
    id: str
    name: str
    protocol: DeviceProtocol
    ip: str
    port: int
    rack: int = 0
    slot: int = 1
    enabled: bool = True
    description: str = ""
    status: DeviceStatus = DeviceStatus.DISCONNECTED
    tag_count: int = 0
    db_id: Optional[int] = None
    last_error: Optional[str] = None

    def mark_connected(self) -> None:
        self.status = DeviceStatus.CONNECTED
        self.last_error = None

    def mark_disconnected(self, reason: str = "") -> None:
        self.status = DeviceStatus.DISCONNECTED
        self.last_error = reason

    def mark_error(self, reason: str) -> None:
        self.status = DeviceStatus.ERROR
        self.last_error = reason

    def to_dict(self) -> dict:
        _PROTO_MAP = {"snap7": "S7", "modbus": "MODBUS", "mqtt": "MQTT", "opcua": "OPCUA"}
        proto_val = self.protocol.value if hasattr(self.protocol, "value") else str(self.protocol)
        return {
            "id": self.id,
            "name": self.name,
            "protocol": _PROTO_MAP.get(proto_val, proto_val.upper()),
            "ip": self.ip,
            "port": self.port,
            "rack": self.rack,
            "slot": self.slot,
            "enabled": self.enabled,
            "description": self.description,
            "status": self.status.value,
            "tag_count": self.tag_count,
            "last_error": self.last_error,
        }
