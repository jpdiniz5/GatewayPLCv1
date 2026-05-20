from datetime import datetime
from typing import List, Optional

from sqlalchemy import select, delete, and_
from sqlalchemy.orm import selectinload

from database.connection import get_session
from database.models import TagModel, TagHistoryModel, DeviceModel
from domain.entities.tag import Tag, S7DataType


def _to_entity(m: TagModel, device_name: str = "") -> Tag:
    return Tag(
        tag_id=f"{m.device_id}.{m.tag_name}",
        device_id=str(m.device_id),
        tag_name=m.tag_name,
        db_id=m.id,
        db_number=m.db_number or 0,
        byte_offset=m.byte_offset or 0,
        bit_offset=m.bit_offset or 0,
        data_type=S7DataType(m.data_type) if m.data_type else S7DataType.REAL,
        tag_address=m.tag_address or "",
        unit=m.unit or "",
        description=m.description or "",
        read_only=m.read_only,
        scan_rate_ms=m.scan_rate_ms,
        alarm_high=m.alarm_high,
        alarm_low=m.alarm_low,
        alarm_enabled=m.alarm_enabled,
        alarm_severity=m.alarm_severity or "WARNING",
    )


class TagRepository:
    async def get_all(self) -> List[Tag]:
        async with get_session() as session:
            result = await session.execute(select(TagModel))
            return [_to_entity(m) for m in result.scalars().all()]

    async def get_by_device(self, device_id: int) -> List[Tag]:
        async with get_session() as session:
            result = await session.execute(
                select(TagModel).where(TagModel.device_id == device_id)
            )
            return [_to_entity(m) for m in result.scalars().all()]

    async def get_by_id(self, tag_id: int) -> Optional[Tag]:
        async with get_session() as session:
            m = await session.get(TagModel, tag_id)
            return _to_entity(m) if m else None

    async def create(self, data: dict) -> Tag:
        async with get_session() as session:
            m = TagModel(**data)
            session.add(m)
            await session.flush()
            await session.refresh(m)
            return _to_entity(m)

    async def update(self, tag_id: int, data: dict) -> Optional[Tag]:
        async with get_session() as session:
            m = await session.get(TagModel, tag_id)
            if not m:
                return None
            for k, v in data.items():
                setattr(m, k, v)
            await session.flush()
            return _to_entity(m)

    async def delete(self, tag_id: int) -> bool:
        async with get_session() as session:
            result = await session.execute(delete(TagModel).where(TagModel.id == tag_id))
            return result.rowcount > 0

    async def insert_history(self, tag_db_id: int, value: str, quality: str) -> None:
        async with get_session() as session:
            h = TagHistoryModel(tag_id=tag_db_id, value=str(value), quality=quality)
            session.add(h)

    async def get_history(
        self,
        tag_db_id: int,
        from_dt: datetime,
        to_dt: datetime,
        limit: int = 1000,
    ) -> List[dict]:
        async with get_session() as session:
            result = await session.execute(
                select(TagHistoryModel)
                .where(
                    and_(
                        TagHistoryModel.tag_id == tag_db_id,
                        TagHistoryModel.timestamp >= from_dt,
                        TagHistoryModel.timestamp <= to_dt,
                    )
                )
                .order_by(TagHistoryModel.timestamp.desc())
                .limit(limit)
            )
            rows = result.scalars().all()
            return [
                {"timestamp": r.timestamp, "value": r.value, "quality": r.quality}
                for r in rows
            ]
