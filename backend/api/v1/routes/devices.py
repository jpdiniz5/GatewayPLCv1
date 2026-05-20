import asyncio
import re
import time
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from api.dependencies import get_device_manager, get_device_repo
from api.middleware.auth import get_current_user, require_admin
from domain.entities.device import Device, DeviceProtocol
from domain.entities.user import User

router = APIRouter(prefix="/devices", tags=["devices"])

_PROTO_RMAP = {"S7": "snap7", "MODBUS": "modbus", "MQTT": "mqtt", "OPCUA": "opcua", "ETHERNETIP": "opcua"}


class DeviceCreate(BaseModel):
    name: str
    protocol: str
    ip: str
    port: int = 102
    rack: int = 0
    slot: int = 1
    enabled: bool = True
    description: Optional[str] = ""


class DeviceUpdate(BaseModel):
    name: Optional[str] = None
    ip: Optional[str] = None
    port: Optional[int] = None
    rack: Optional[int] = None
    slot: Optional[int] = None
    description: Optional[str] = None
    enabled: Optional[bool] = None


@router.get("")
async def list_devices(
    manager=Depends(get_device_manager),
    _: User = Depends(get_current_user),
):
    manager.update_device_status()
    return [d.to_dict() for d in manager.list_devices()]


@router.post("")
async def create_device(
    body: DeviceCreate,
    manager=Depends(get_device_manager),
    device_repo=Depends(get_device_repo),
    _: User = Depends(require_admin),
):
    protocol_internal = _PROTO_RMAP.get(body.protocol, body.protocol.lower())
    try:
        protocol_enum = DeviceProtocol(protocol_internal)
    except ValueError:
        raise HTTPException(400, detail=f"Protocolo inválido: {body.protocol}")

    slug = re.sub(r"\W+", "_", body.name.lower()).strip("_") or "device"
    device_id = f"{slug}_{int(time.time())}"

    device = Device(
        id=device_id,
        name=body.name,
        protocol=protocol_enum,
        ip=body.ip,
        port=body.port,
        rack=body.rack,
        slot=body.slot,
        enabled=body.enabled,
        description=body.description or "",
    )

    db_record = await device_repo.create({
        "name": device.name,
        "protocol": device.protocol.value,
        "ip": device.ip,
        "port": device.port,
        "rack": device.rack,
        "slot": device.slot,
        "enabled": device.enabled,
        "description": device.description,
    })
    device.db_id = db_record.db_id

    manager.add_device(device)
    return device.to_dict()


@router.get("/{device_id}")
async def get_device(
    device_id: str,
    manager=Depends(get_device_manager),
    _: User = Depends(get_current_user),
):
    try:
        return manager.get_device(device_id).to_dict()
    except KeyError:
        raise HTTPException(404, detail=f"Dispositivo não encontrado: {device_id}")


@router.put("/{device_id}")
async def update_device(
    device_id: str,
    body: DeviceUpdate,
    manager=Depends(get_device_manager),
    device_repo=Depends(get_device_repo),
    _: User = Depends(require_admin),
):
    try:
        device = manager.get_device(device_id)
    except KeyError:
        raise HTTPException(404, detail=f"Dispositivo não encontrado: {device_id}")

    if body.name is not None:
        device.name = body.name
    if body.ip is not None:
        device.ip = body.ip
    if body.port is not None:
        device.port = body.port
    if body.rack is not None:
        device.rack = body.rack
    if body.slot is not None:
        device.slot = body.slot
    if body.description is not None:
        device.description = body.description
    if body.enabled is not None:
        device.enabled = body.enabled

    if device.db_id:
        update_data = {k: v for k, v in body.model_dump().items() if v is not None}
        if update_data:
            await device_repo.update(device.db_id, update_data)

    return device.to_dict()


@router.delete("/{device_id}")
async def delete_device(
    device_id: str,
    manager=Depends(get_device_manager),
    device_repo=Depends(get_device_repo),
    _: User = Depends(require_admin),
):
    try:
        device = manager.get_device(device_id)
    except KeyError:
        raise HTTPException(404, detail=f"Dispositivo não encontrado: {device_id}")

    if device.db_id:
        await device_repo.delete(device.db_id)

    manager.remove_device(device_id)
    return {"success": True}


@router.post("/{device_id}/connect")
async def connect_device(
    device_id: str,
    manager=Depends(get_device_manager),
    _: User = Depends(require_admin),
):
    try:
        loop = asyncio.get_event_loop()
        await loop.run_in_executor(None, manager.reconnect, device_id)
        device = manager.get_device(device_id)
        return {"status": device.status.value, "message": f"Reconexão iniciada para {device_id}"}
    except KeyError:
        raise HTTPException(404, detail=f"Dispositivo não encontrado: {device_id}")


@router.post("/{device_id}/disconnect")
async def disconnect_device(
    device_id: str,
    manager=Depends(get_device_manager),
    _: User = Depends(require_admin),
):
    try:
        driver = manager.get_driver(device_id)
        loop = asyncio.get_event_loop()
        await loop.run_in_executor(None, driver.disconnect)
        manager.get_device(device_id).mark_disconnected("Manual disconnect")
        return {"status": "DISCONNECTED"}
    except KeyError:
        raise HTTPException(404, detail=f"Dispositivo não encontrado: {device_id}")
