from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import OAuth2PasswordRequestForm

from api.dependencies import get_user_repo
from api.middleware.auth import create_access_token, get_current_user
from domain.entities.user import User

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login")
async def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    user_repo=Depends(get_user_repo),
):
    user = await user_repo.authenticate(form_data.username, form_data.password)
    if not user:
        raise HTTPException(status_code=401, detail="Usuário ou senha incorretos")

    token = create_access_token({
        "sub": user.username,
        "role": user.role.value if hasattr(user.role, "value") else user.role,
        "user_id": user.id,
    })
    return {"access_token": token, "token_type": "bearer", "user": user.to_dict()}


@router.get("/me")
async def get_me(current_user: User = Depends(get_current_user)):
    return current_user.to_dict()
