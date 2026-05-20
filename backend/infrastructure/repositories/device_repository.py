from typing import List, Optional

from sqlalchemy import select, update, delete
from sqlalchemy.ext.asyncio import AsyncSession

from database.connection import get_session
from database.models import DeviceModel
from domain.entities.device import Device, DeviceProtocol, DeviceStatus


def _to_entity(m: DeviceModel) -> Device:
    return Device(
        id=str(m.id),
        name=m.name,
        protocol=DeviceProtocol(m.protocol),
        ip=m.ip,
        port=m.port,
        rack=m.rack or 0,
        slot=m.slot or 1,
        enabled=m.enabled,
        description=m.description or "",
        db_id=m.id,
    )


class DeviceRepository:
    async def get_all(self) -> List[Device]:
        async with get_session() as session:
            result = await session.execute(select(DeviceModel))
            return [_to_entity(m) for m in result.scalars().all()]

    async def get_by_id(self, device_id: int) -> Optional[Device]:
        async with get_session() as session:
            m = await session.get(DeviceModel, device_id)
            return _to_entity(m) if m else None

    async def create(self, data: dict) -> Device:
        async with get_session() as session:
            m = DeviceModel(**data)
            session.add(m)
            await session.flush()
            await session.refresh(m)
            return _to_entity(m)

    async def update(self, device_id: int, data: dict) -> Optional[Device]:
        async with get_session() as session:
            await session.execute(
                update(DeviceModel).where(DeviceModel.id == device_id).values(**data)
            )
            m = await session.get(DeviceModel, device_id)
            return _to_entity(m) if m else None

    async def delete(self, device_id: int) -> bool:
        async with get_session() as session:
            result = await session.execute(
                delete(DeviceModel).where(DeviceModel.id == device_id)
            )
            return result.rowcount > 0
