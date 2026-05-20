import uuid
from dataclasses import dataclass, field
from datetime import datetime
from enum import Enum
from typing import Optional


class AlarmSeverity(str, Enum):
    INFO = "INFO"
    WARNING = "WARNING"
    CRITICAL = "CRITICAL"
    EMERGENCY = "EMERGENCY"


class AlarmState(str, Enum):
    ACTIVE = "ACTIVE"
    ACKNOWLEDGED = "ACKNOWLEDGED"
    CLEARED = "CLEARED"


@dataclass
class Alarm:
    tag_id: str
    device_id: str
    message: str
    severity: AlarmSeverity = AlarmSeverity.WARNING
    state: AlarmState = AlarmState.ACTIVE
    trigger_value: Optional[float] = None
    limit_value: Optional[float] = None
    alarm_id: str = field(default_factory=lambda: str(uuid.uuid4()))
    triggered_at: datetime = field(default_factory=datetime.utcnow)
    acknowledged_at: Optional[datetime] = None
    cleared_at: Optional[datetime] = None
    acknowledged_by: Optional[str] = None
    db_id: Optional[int] = None

    def acknowledge(self, user: str) -> None:
        self.state = AlarmState.ACKNOWLEDGED
        self.acknowledged_at = datetime.utcnow()
        self.acknowledged_by = user

    def clear(self) -> None:
        self.state = AlarmState.CLEARED
        self.cleared_at = datetime.utcnow()

    def to_dict(self) -> dict:
        return {
            "alarm_id": self.alarm_id,
            "tag_id": self.tag_id,
            "device_id": self.device_id,
            "message": self.message,
            "severity": self.severity.value if hasattr(self.severity, "value") else self.severity,
            "state": self.state.value if hasattr(self.state, "value") else self.state,
            "trigger_value": self.trigger_value,
            "limit_value": self.limit_value,
            "triggered_at": self.triggered_at.isoformat(),
            "acknowledged_at": self.acknowledged_at.isoformat() if self.acknowledged_at else None,
            "cleared_at": self.cleared_at.isoformat() if self.cleared_at else None,
            "acknowledged_by": self.acknowledged_by,
        }
