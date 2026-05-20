import threading
from datetime import datetime
from typing import Dict, List, Optional

from core.logging.logger import alarm_logger
from domain.entities.alarm import Alarm, AlarmSeverity, AlarmState
from domain.entities.tag import Tag


class AlarmService:
    def __init__(self):
        self._active: Dict[str, Alarm] = {}
        self._lock = threading.Lock()
        self._repo = None

    def set_repository(self, repo) -> None:
        self._repo = repo

    async def evaluate(self, tags: List[Tag]) -> None:
        for tag in tags:
            if not tag.is_good or tag.value is None:
                continue
            if not tag.alarm_enabled:
                continue
            await self._check_tag(tag)

    async def acknowledge(self, alarm_id: int, user: str) -> Optional[Alarm]:
        if self._repo:
            return await self._repo.acknowledge(alarm_id, user)
        return None

    def get_active(self) -> List[Alarm]:
        with self._lock:
            return list(self._active.values())

    def get_active_count(self) -> int:
        with self._lock:
            return len(self._active)

    async def _check_tag(self, tag: Tag) -> None:
        try:
            numeric = float(tag.value)
        except (TypeError, ValueError):
            return

        triggered = False
        breach_limit = None
        severity = AlarmSeverity(tag.alarm_severity) if tag.alarm_severity else AlarmSeverity.WARNING

        if tag.alarm_high is not None and numeric > tag.alarm_high:
            triggered = True
            breach_limit = tag.alarm_high
        elif tag.alarm_low is not None and numeric < tag.alarm_low:
            triggered = True
            breach_limit = tag.alarm_low

        with self._lock:
            already_active = tag.tag_id in self._active

        if triggered and not already_active:
            alarm = Alarm(
                tag_id=tag.tag_id,
                device_id=tag.device_id,
                message=f"Tag {tag.tag_name} valor {numeric:.2f} limite {breach_limit}",
                severity=severity,
                trigger_value=numeric,
                limit_value=breach_limit,
            )
            with self._lock:
                self._active[tag.tag_id] = alarm
            if self._repo:
                await self._repo.save(alarm)
            alarm_logger.warning("ALARM | tag=%s value=%.2f limit=%s", tag.tag_id, numeric, breach_limit)

        elif not triggered and already_active:
            with self._lock:
                alarm = self._active.pop(tag.tag_id)
            alarm.clear()
            if self._repo:
                await self._repo.update_cleared(alarm)
            alarm_logger.info("ALARM CLEARED | tag=%s", tag.tag_id)
