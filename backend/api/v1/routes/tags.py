from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel

from api.dependencies import get_acquisition_service, get_device_manager, get_tag_repo
from api.middleware.auth import get_current_user, require_operator
from core.exceptions.exceptions import TagNotFoundError, WriteProtectionError
from domain.entities.tag import Tag, S7DataType
from domain.entities.user import User

router = APIRouter(prefix="/tags", tags=["tags"])


class WriteRequest(BaseModel):
    value: float | int | bool | str


class TagCreate(BaseModel):
    device_id: str
    tag_name: str
    address: Optional[str] = ""
    db_number: Optional[int] = 0
    byte_offset: Optional[int] = 0
    bit_offset: Optional[int] = 0
    data_type: Optional[str] = "REAL"
    unit: Optional[str] = ""
    description: Optional[str] = ""
    read_only: Optional[bool] = True
    scan_rate_ms: Optional[int] = 500
    alarm_high: Optional[float] = None
    alarm_low: Optional[float] = None


class TagUpdate(BaseModel):
    unit: Optional[str] = None
    description: Optional[str] = None
    read_only: Optional[bool] = None
    scan_rate_ms: Optional[int] = None
    alarm_high: Optional[float] = None
    alarm_low: Optional[float] = None


@router.get("")
async def list_tags(
    device_id: Optional[str] = Query(None),
    service=Depends(get_acquisition_service),
    _: User = Depends(get_current_user),
):
    tags = service.get_all_tags()
    if device_id:
        tags = [t for t in tags if t.device_id == device_id]
    return [t.to_dict() for t in tags]


@router.post("")
async def create_tag(
    body: TagCreate,
    service=Depends(get_acquisition_service),
    manager=Depends(get_device_manager),
    tag_repo=Depends(get_tag_repo),
    _: User = Depends(require_operator),
):
    try:
        device = manager.get_device(body.device_id)
    except KeyError:
        raise HTTPException(404, detail=f"Dispositivo não encontrado: {body.device_id}")

    if not device.db_id:
        raise HTTPException(400, detail="Dispositivo sem ID no banco de dados")

    tag_id = f"{body.device_id}.{body.tag_name}"

    try:
        data_type = S7DataType(body.data_type or "REAL")
    except ValueError:
        data_type = S7DataType.REAL

    db_record = await tag_repo.create({
        "device_id": device.db_id,
        "tag_name": body.tag_name,
        "tag_address": body.address or "",
        "db_number": body.db_number or 0,
        "byte_offset": body.byte_offset or 0,
        "bit_offset": body.bit_offset or 0,
        "data_type": data_type.value,
        "unit": body.unit or "",
        "description": body.description or "",
        "read_only": body.read_only if body.read_only is not None else True,
        "scan_rate_ms": body.scan_rate_ms or 500,
        "alarm_high": body.alarm_high,
        "alarm_low": body.alarm_low,
        "alarm_enabled": body.alarm_high is not None or body.alarm_low is not None,
    })

    tag = Tag(
        tag_id=tag_id,
        device_id=body.device_id,
        tag_name=body.tag_name,
        db_id=db_record.db_id,
        db_number=body.db_number or 0,
        byte_offset=body.byte_offset or 0,
        bit_offset=body.bit_offset or 0,
        data_type=data_type,
        tag_address=body.address or "",
        unit=body.unit or "",
        description=body.description or "",
        read_only=body.read_only if body.read_only is not None else True,
        scan_rate_ms=body.scan_rate_ms or 500,
        alarm_high=body.alarm_high,
        alarm_low=body.alarm_low,
        alarm_enabled=body.alarm_high is not None or body.alarm_low is not None,
    )

    service.register_tag(tag)
    return tag.to_dict()


@router.get("/{tag_id:path}/history")
async def get_history(
    tag_id: str,
    from_dt: datetime = Query(alias="from"),
    to_dt: datetime = Query(alias="to"),
    limit: int = Query(500),
    tag_repo=Depends(get_tag_repo),
    service=Depends(get_acquisition_service),
    _: User = Depends(get_current_user),
):
    try:
        tag = service.get_tag(tag_id)
    except TagNotFoundError:
        raise HTTPException(404, detail=f"Tag não encontrada: {tag_id}")

    if tag.db_id is None:
        return []

    return await tag_repo.get_history(tag.db_id, from_dt, to_dt, limit)


@router.post("/{tag_id:path}/write")
async def write_tag(
    tag_id: str,
    body: WriteRequest,
    service=Depends(get_acquisition_service),
    user: User = Depends(require_operator),
):
    try:
        service.write_tag(tag_id, body.value, requested_by=user.username)
        return {"success": True, "tag_id": tag_id, "value": body.value}
    except TagNotFoundError:
        raise HTTPException(404, detail=f"Tag não encontrada: {tag_id}")
    except WriteProtectionError as exc:
        raise HTTPException(403, detail=str(exc))
    except Exception as exc:
        raise HTTPException(500, detail=str(exc))


@router.get("/{tag_id:path}")
async def get_tag(
    tag_id: str,
    service=Depends(get_acquisition_service),
    _: User = Depends(get_current_user),
):
    try:
        return service.get_tag(tag_id).to_dict()
    except TagNotFoundError:
        raise HTTPException(404, detail=f"Tag não encontrada: {tag_id}")


@router.put("/{tag_id:path}")
async def update_tag(
    tag_id: str,
    body: TagUpdate,
    service=Depends(get_acquisition_service),
    tag_repo=Depends(get_tag_repo),
    _: User = Depends(require_operator),
):
    try:
        tag = service.get_tag(tag_id)
    except TagNotFoundError:
        raise HTTPException(404, detail=f"Tag não encontrada: {tag_id}")

    if body.unit is not None:
        tag.unit = body.unit
    if body.description is not None:
        tag.description = body.description
    if body.read_only is not None:
        tag.read_only = body.read_only
    if body.scan_rate_ms is not None:
        tag.scan_rate_ms = body.scan_rate_ms
    if body.alarm_high is not None:
        tag.alarm_high = body.alarm_high
    if body.alarm_low is not None:
        tag.alarm_low = body.alarm_low

    if tag.db_id:
        update_data = {k: v for k, v in body.model_dump().items() if v is not None}
        if update_data:
            await tag_repo.update(tag.db_id, update_data)

    return tag.to_dict()


@router.delete("/{tag_id:path}")
async def delete_tag(
    tag_id: str,
    service=Depends(get_acquisition_service),
    tag_repo=Depends(get_tag_repo),
    _: User = Depends(require_operator),
):
    try:
        tag = service.get_tag(tag_id)
    except TagNotFoundError:
        raise HTTPException(404, detail=f"Tag não encontrada: {tag_id}")

    if tag.db_id:
        await tag_repo.delete(tag.db_id)

    service.remove_tag(tag_id)
    return {"success": True}
