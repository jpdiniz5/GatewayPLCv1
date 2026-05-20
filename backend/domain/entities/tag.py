from dataclasses import dataclass
from datetime import datetime
from enum import Enum
from typing import Any, Optional


class S7DataType(str, Enum):
    BOOL = "BOOL"
    BYTE = "BYTE"
    WORD = "WORD"
    DWORD = "DWORD"
    INT = "INT"
    DINT = "DINT"
    REAL = "REAL"
    STRING = "STRING"


@dataclass
class Tag:
    tag_id: str           # unique key: "{device_id}.{tag_name}"
    device_id: str
    tag_name: str
    db_id: Optional[int] = None

    # Siemens addressing
    db_number: int = 0
    byte_offset: int = 0
    bit_offset: int = 0
    data_type: S7DataType = S7DataType.REAL

    # Modbus/generic addressing
    tag_address: str = ""

    # Config
    unit: str = ""
    description: str = ""
    read_only: bool = True
    scan_rate_ms: int = 500
    alarm_high: Optional[float] = None
    alarm_low: Optional[float] = None
    alarm_enabled: bool = True
    alarm_severity: str = "WARNING"

    # Runtime state
    value: Any = None
    quality: str = "UNCERTAIN"
    timestamp: Optional[datetime] = None

    def update(self, value: Any, quality: str = "GOOD") -> None:
        self.value = value
        self.quality = quality
        self.timestamp = datetime.utcnow()

    def mark_bad(self) -> None:
        self.quality = "BAD"
        self.timestamp = datetime.utcnow()

    @property
    def is_good(self) -> bool:
        return self.quality == "GOOD"

    def to_dict(self) -> dict:
        return {
            "id": self.tag_id,
            "tag_id": self.tag_id,
            "device_id": self.device_id,
            "tag_name": self.tag_name,
            "address": self.tag_address,
            "db_id": self.db_id,
            "value": self.value,
            "quality": self.quality,
            "timestamp": self.timestamp.isoformat() if self.timestamp else None,
            "unit": self.unit,
            "description": self.description,
            "data_type": self.data_type.value if hasattr(self.data_type, "value") else self.data_type,
            "alarm_high": self.alarm_high,
            "alarm_low": self.alarm_low,
            "read_only": self.read_only,
        }
