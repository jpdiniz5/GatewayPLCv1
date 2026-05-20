from datetime import datetime
from typing import List, Optional

import bcrypt
from sqlalchemy import select, update

from database.connection import get_session
from database.models import UserModel, AuditLogModel
from domain.entities.user import User, UserRole


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))


def _to_entity(m: UserModel) -> User:
    return User(
        id=m.id,
        username=m.username,
        email=m.email,
        role=UserRole(m.role) if m.role else UserRole.VIEWER,
        is_active=m.is_active,
        created_at=m.created_at,
        last_login=m.last_login,
    )


class UserRepository:
    async def get_all(self) -> List[User]:
        async with get_session() as session:
            result = await session.execute(select(UserModel).where(UserModel.is_active == True))
            return [_to_entity(m) for m in result.scalars().all()]

    async def get_by_id(self, user_id: int) -> Optional[User]:
        async with get_session() as session:
            m = await session.get(UserModel, user_id)
            return _to_entity(m) if m else None

    async def get_by_username(self, username: str) -> Optional[UserModel]:
        async with get_session() as session:
            result = await session.execute(
                select(UserModel).where(UserModel.username == username)
            )
            return result.scalar_one_or_none()

    async def authenticate(self, username: str, password: str) -> Optional[User]:
        m = await self.get_by_username(username)
        if not m or not m.is_active:
            return None
        if not verify_password(password, m.hashed_password):
            return None
        # Update last login
        async with get_session() as session:
            await session.execute(
                update(UserModel)
                .where(UserModel.id == m.id)
                .values(last_login=datetime.utcnow())
            )
        return _to_entity(m)

    async def create(self, username: str, email: str, password: str, role: str = "VIEWER") -> User:
        async with get_session() as session:
            m = UserModel(
                username=username,
                email=email,
                hashed_password=hash_password(password),
                role=role,
            )
            session.add(m)
            await session.flush()
            await session.refresh(m)
            return _to_entity(m)

    async def update(self, user_id: int, data: dict) -> Optional[User]:
        async with get_session() as session:
            if "password" in data:
                data["hashed_password"] = hash_password(data.pop("password"))
            await session.execute(
                update(UserModel).where(UserModel.id == user_id).values(**data)
            )
            m = await session.get(UserModel, user_id)
            return _to_entity(m) if m else None

    async def deactivate(self, user_id: int) -> None:
        async with get_session() as session:
            await session.execute(
                update(UserModel).where(UserModel.id == user_id).values(is_active=False)
            )

    async def ensure_default_admin(self) -> None:
        existing = await self.get_by_username("admin")
        if not existing:
            await self.create("admin", "admin@plcgateway.local", "admin123", "ADMIN")

    async def log_audit(self, username: str, action: str, resource: str, details: str = "", ip: str = "") -> None:
        async with get_session() as session:
            log = AuditLogModel(
                username=username,
                action=action,
                resource=resource,
                details=details,
                ip_address=ip,
            )
            session.add(log)
