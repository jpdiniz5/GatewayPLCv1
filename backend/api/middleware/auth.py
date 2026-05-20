from datetime import datetime, timedelta
from typing import Optional

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt

from core.config.settings import get_settings
from domain.entities.user import User, UserRole

settings = get_settings()

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta or timedelta(minutes=settings.TOKEN_EXPIRE_MINUTES))
    to_encode["exp"] = expire
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm="HS256")


def decode_token(token: str) -> dict:
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=["HS256"])
        return payload
    except JWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token inválido ou expirado",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc


async def get_current_user(token: str = Depends(oauth2_scheme)) -> User:
    from api.dependencies import get_user_repo
    payload = decode_token(token)
    username: str = payload.get("sub", "")
    role: str = payload.get("role", "VIEWER")
    user_id: int = payload.get("user_id", 0)
    if not username:
        raise HTTPException(status_code=401, detail="Token inválido")
    return User(id=user_id, username=username, email="", role=UserRole(role))


async def require_operator(user: User = Depends(get_current_user)) -> User:
    if not user.can_write():
        raise HTTPException(status_code=403, detail="Permissão de operador necessária")
    return user


async def require_admin(user: User = Depends(get_current_user)) -> User:
    if not user.is_admin():
        raise HTTPException(status_code=403, detail="Permissão de administrador necessária")
    return user
