from contextlib import asynccontextmanager
from typing import AsyncGenerator

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase
from sqlalchemy import text

from core.config.settings import get_settings
from core.logging.logger import db_logger

settings = get_settings()


class Base(DeclarativeBase):
    pass


def _build_url() -> str:
    if settings.DB_PROVIDER == "sqlite":
        return f"sqlite+aiosqlite:///{settings.DB_SQLITE_PATH}"
    return (
        f"mysql+aiomysql://{settings.DB_USER}:{settings.DB_PASSWORD}"
        f"@{settings.DB_HOST}:{settings.DB_PORT}/{settings.DB_NAME}"
        f"?charset=utf8mb4"
    )


def _engine_kwargs() -> dict:
    if settings.DB_PROVIDER == "sqlite":
        # SQLite doesn't support pool_size/max_overflow
        return {"echo": settings.DEBUG, "connect_args": {"check_same_thread": False}}
    return {
        "pool_size": settings.DB_POOL_SIZE,
        "max_overflow": settings.DB_MAX_OVERFLOW,
        "pool_timeout": settings.DB_POOL_TIMEOUT,
        "pool_recycle": 3600,
        "echo": settings.DEBUG,
    }


engine = create_async_engine(_build_url(), **_engine_kwargs())

AsyncSessionFactory = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autocommit=False,
    autoflush=False,
)


@asynccontextmanager
async def get_session() -> AsyncGenerator[AsyncSession, None]:
    async with AsyncSessionFactory() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise


async def init_db() -> None:
    from database import models  # noqa: F401 — registers all ORM models
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    db_logger.info("Database tables initialized")


async def health_check() -> bool:
    try:
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        return True
    except Exception as exc:
        db_logger.error("DB health check failed: %s", exc)
        return False
