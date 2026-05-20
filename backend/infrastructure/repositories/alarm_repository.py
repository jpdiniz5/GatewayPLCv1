from datetime import datetime
from typing import List, Optional

from sqlalchemy import select, update

from database.connection import get_session
from database.models import AlarmModel
from domain.entities.alarm import Alarm, AlarmSeverity, AlarmState


def _to_entity(m: AlarmModel) -> Alarm:
    return Alarm(
        alarm_id=str(m.id),
        tag_id=m.tag_ref or "",
        device_id=m.device_name or "",
        message=m.message,
        severity=AlarmSeverity(m.severity) if m.severity else AlarmSeverity.WARNING,
        state=AlarmState(m.state) if m.state else AlarmState.ACTIVE,
        trigger_value=m.trigger_value,
        limit_value=m.limit_value,
        triggered_at=m.triggered_at,
        acknowledged_at=m.acknowledged_at,
        cleared_at=m.cleared_at,
        acknowledged_by=m.acknowledged_by,
        db_id=m.id,
    )


class AlarmRepository:
    async def save(self, alarm: Alarm) -> Alarm:
        async with get_session() as session:
            m = AlarmModel(
                tag_ref=alarm.tag_id,
                device_name=alarm.device_id,
                message=alarm.message,
                severity=alarm.severity.value if hasattr(alarm.severity, "value") else alarm.severity,
                state=alarm.state.value if hasattr(alarm.state, "value") else alarm.state,
                trigger_value=alarm.trigger_value,
                limit_value=alarm.limit_value,
                triggered_at=alarm.triggered_at,
            )
            session.add(m)
            await session.flush()
            alarm.db_id = m.id
            return alarm

    async def update_cleared(self, alarm: Alarm) -> None:
        if not alarm.db_id:
            return
        async with get_session() as session:
            await session.execute(
                update(AlarmModel)
                .where(AlarmModel.id == alarm.db_id)
                .values(state="CLEARED", cleared_at=alarm.cleared_at)
            )

    async def acknowledge(self, alarm_id: int, user: str) -> Optional[Alarm]:
        async with get_session() as session:
            m = await session.get(AlarmModel, alarm_id)
            if not m:
                return None
            m.state = "ACKNOWLEDGED"
            m.acknowledged_at = datetime.utcnow()
            m.acknowledged_by = user
            await session.flush()
            return _to_entity(m)

    async def get_active(self) -> List[Alarm]:
        async with get_session() as session:
            result = await session.execute(
                select(AlarmModel)
                .where(AlarmModel.state == "ACTIVE")
                .order_by(AlarmModel.triggered_at.desc())
            )
            return [_to_entity(m) for m in result.scalars().all()]

    async def get_all(self, limit: int = 200) -> List[Alarm]:
        async with get_session() as session:
            result = await session.execute(
                select(AlarmModel)
                .order_by(AlarmModel.triggered_at.desc())
                .limit(limit)
            )
            return [_to_entity(m) for m in result.scalars().all()]
