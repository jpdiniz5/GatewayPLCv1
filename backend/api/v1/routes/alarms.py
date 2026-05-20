from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query

from api.dependencies import get_alarm_service, get_alarm_repo
from api.middleware.auth import get_current_user, require_operator
from domain.entities.user import User

router = APIRouter(prefix="/alarms", tags=["alarms"])


@router.get("")
async def list_alarms(
    state: Optional[str] = Query(None, description="ACTIVE, ACKNOWLEDGED, CLEARED, ou None para todos"),
    alarm_repo=Depends(get_alarm_repo),
    alarm_service=Depends(get_alarm_service),
    _: User = Depends(get_current_user),
):
    if state == "ACTIVE":
        return [a.to_dict() for a in alarm_service.get_active()]
    alarms = await alarm_repo.get_all()
    if state:
        alarms = [a for a in alarms if a.state.value == state]
    return [a.to_dict() for a in alarms]


@router.post("/{alarm_id}/acknowledge")
async def acknowledge_alarm(
    alarm_id: int,
    alarm_service=Depends(get_alarm_service),
    user: User = Depends(require_operator),
):
    result = await alarm_service.acknowledge(alarm_id, user.username)
    if not result:
        raise HTTPException(404, detail=f"Alarme não encontrado: {alarm_id}")
    return result.to_dict()


@router.get("/active/count")
async def active_count(
    alarm_service=Depends(get_alarm_service),
    _: User = Depends(get_current_user),
):
    return {"count": alarm_service.get_active_count()}
