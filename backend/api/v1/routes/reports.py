import json
import os
from datetime import datetime
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel

from api.dependencies import get_report_service, get_tag_repo, get_acquisition_service
from api.middleware.auth import get_current_user, require_operator
from database.connection import get_session
from database.models import ReportModel
from domain.entities.user import User
from sqlalchemy import select

router = APIRouter(prefix="/reports", tags=["reports"])


class ReportRequest(BaseModel):
    title: str
    tag_ids: List[str]
    from_dt: datetime
    to_dt: datetime


@router.get("")
async def list_reports(_: User = Depends(get_current_user)):
    async with get_session() as session:
        result = await session.execute(
            select(ReportModel).order_by(ReportModel.generated_at.desc()).limit(50)
        )
        reports = result.scalars().all()
    return [
        {
            "id": r.id,
            "name": r.name,
            "generated_by": r.generated_by,
            "generated_at": r.generated_at.isoformat(),
            "file_path": r.file_path,
        }
        for r in reports
    ]


@router.post("/generate")
async def generate_report(
    body: ReportRequest,
    report_service=Depends(get_report_service),
    tag_repo=Depends(get_tag_repo),
    service=Depends(get_acquisition_service),
    user: User = Depends(require_operator),
):
    # Fetch history for each tag
    history_data = {}
    for tag_id in body.tag_ids:
        try:
            tag = service.get_tag(tag_id)
            if tag.db_id:
                rows = await tag_repo.get_history(tag.db_id, body.from_dt, body.to_dt, limit=500)
                history_data[tag_id] = [(r["timestamp"], r["value"], r["quality"]) for r in rows]
        except Exception:
            history_data[tag_id] = []

    filepath = report_service.generate_pdf(
        title=body.title,
        generated_by=user.username,
        tag_ids=body.tag_ids,
        from_dt=body.from_dt,
        to_dt=body.to_dt,
        history_data=history_data,
    )

    # Save to DB
    async with get_session() as session:
        r = ReportModel(
            name=body.title,
            generated_by=user.username,
            file_path=filepath,
            parameters=json.dumps({"tag_ids": body.tag_ids, "from": body.from_dt.isoformat(), "to": body.to_dt.isoformat()}),
        )
        session.add(r)
        await session.flush()
        report_id = r.id

    return {"id": report_id, "name": body.title, "file_path": filepath}


@router.delete("/{report_id}")
async def delete_report(report_id: int, _: User = Depends(require_operator)):
    async with get_session() as session:
        r = await session.get(ReportModel, report_id)
        if not r:
            raise HTTPException(404, detail="Relatório não encontrado")
        if r.file_path and os.path.exists(r.file_path):
            os.remove(r.file_path)
        await session.delete(r)
    return {"success": True}


@router.get("/{report_id}/download")
async def download_report(report_id: int, _: User = Depends(get_current_user)):
    async with get_session() as session:
        r = await session.get(ReportModel, report_id)
    if not r or not r.file_path:
        raise HTTPException(404, detail="Relatório não encontrado")
    if not os.path.exists(r.file_path):
        raise HTTPException(404, detail="Arquivo do relatório não encontrado no servidor")
    return FileResponse(r.file_path, media_type="application/pdf", filename=os.path.basename(r.file_path))
