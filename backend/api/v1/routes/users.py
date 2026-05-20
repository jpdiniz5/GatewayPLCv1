from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, EmailStr

from api.dependencies import get_user_repo
from api.middleware.auth import get_current_user, require_admin
from domain.entities.user import User

router = APIRouter(prefix="/users", tags=["users"])


class UserCreate(BaseModel):
    username: str
    email: str
    password: str
    role: str = "VIEWER"


class UserUpdate(BaseModel):
    email: Optional[str] = None
    password: Optional[str] = None
    role: Optional[str] = None
    is_active: Optional[bool] = None


@router.get("")
async def list_users(
    user_repo=Depends(get_user_repo),
    _: User = Depends(require_admin),
):
    users = await user_repo.get_all()
    return [u.to_dict() for u in users]


@router.post("")
async def create_user(
    body: UserCreate,
    user_repo=Depends(get_user_repo),
    _: User = Depends(require_admin),
):
    user = await user_repo.create(body.username, body.email, body.password, body.role)
    return user.to_dict()


@router.put("/{user_id}")
async def update_user(
    user_id: int,
    body: UserUpdate,
    user_repo=Depends(get_user_repo),
    _: User = Depends(require_admin),
):
    data = {k: v for k, v in body.model_dump().items() if v is not None}
    user = await user_repo.update(user_id, data)
    if not user:
        raise HTTPException(404, detail="Usuário não encontrado")
    return user.to_dict()


@router.delete("/{user_id}")
async def deactivate_user(
    user_id: int,
    user_repo=Depends(get_user_repo),
    _: User = Depends(require_admin),
):
    await user_repo.deactivate(user_id)
    return {"success": True}
