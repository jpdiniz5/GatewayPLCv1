"""
PLC Gateway - FastAPI Application
"""

import asyncio
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from api.dependencies import init_dependencies
from api.v1.routes import auth, devices, tags, alarms, dashboard, reports, users, websocket
from communication.device_manager import DeviceManager
from core.config.settings import get_settings
from core.exceptions.exceptions import (
    AuthenticationError, AuthorizationError, DeviceNotFoundError,
    PLCConnectionError, TagNotFoundError,
)
from core.logging.logger import gateway_logger
from database.connection import init_db
from domain.services.acquisition_service import AcquisitionService
from domain.services.alarm_service import AlarmService
from domain.services.report_service import ReportService
from infrastructure.config_loader import load_from_yaml
from infrastructure.repositories.alarm_repository import AlarmRepository
from infrastructure.repositories.device_repository import DeviceRepository
from infrastructure.repositories.tag_repository import TagRepository
from infrastructure.repositories.user_repository import UserRepository

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    gateway_logger.info("=" * 60)
    gateway_logger.info("  %s v%s starting...", settings.APP_NAME, settings.APP_VERSION)
    gateway_logger.info("  Developer: %s", settings.DEVELOPER)
    gateway_logger.info("=" * 60)

    # Initialize DB
    await init_db()

    # Repositories
    device_repo = DeviceRepository()
    tag_repo = TagRepository()
    alarm_repo = AlarmRepository()
    user_repo = UserRepository()

    # Ensure default admin user
    await user_repo.ensure_default_admin()

    # Load config from YAML
    yaml_devices, yaml_tags = load_from_yaml()

    # Sync config devices/tags to DB if not present, and always populate db_id
    db_devices = await device_repo.get_all()
    db_device_map = {d.name: d for d in db_devices}

    for dev in yaml_devices:
        if dev.name in db_device_map:
            # Already in DB — just restore db_id
            dev.db_id = db_device_map[dev.name].db_id
        else:
            # New device from YAML — create in DB
            created = await device_repo.create({
                "name": dev.name,
                "protocol": dev.protocol.value,
                "ip": dev.ip,
                "port": dev.port,
                "rack": dev.rack,
                "slot": dev.slot,
                "enabled": dev.enabled,
                "description": dev.description,
            })
            dev.db_id = created.db_id

        # Sync tags for this device
        db_tags = await tag_repo.get_by_device(dev.db_id) if dev.db_id else []
        db_tag_names = {t.tag_name for t in db_tags}
        db_tag_map = {t.tag_name: t for t in db_tags}

        for tag in yaml_tags:
            if tag.device_id != dev.id:
                continue
            if tag.tag_name in db_tag_map:
                tag.db_id = db_tag_map[tag.tag_name].db_id
            elif dev.db_id and tag.tag_name not in db_tag_names:
                created_tag = await tag_repo.create({
                    "device_id": dev.db_id,
                    "tag_name": tag.tag_name,
                    "tag_address": tag.tag_address,
                    "db_number": tag.db_number,
                    "byte_offset": tag.byte_offset,
                    "bit_offset": tag.bit_offset,
                    "data_type": tag.data_type.value if hasattr(tag.data_type, "value") else tag.data_type,
                    "unit": tag.unit,
                    "description": tag.description,
                    "read_only": tag.read_only,
                    "scan_rate_ms": tag.scan_rate_ms,
                    "alarm_high": tag.alarm_high,
                    "alarm_low": tag.alarm_low,
                    "alarm_enabled": tag.alarm_enabled,
                    "alarm_severity": tag.alarm_severity,
                })
                tag.db_id = created_tag.db_id

    # Use config from YAML (runtime devices/tags)
    device_manager = DeviceManager()
    device_manager.initialize(yaml_devices)

    # Services
    acquisition_service = AcquisitionService(device_manager, yaml_tags)
    alarm_service = AlarmService()
    alarm_service.set_repository(alarm_repo)
    report_service = ReportService()

    # Wire alarm callback — called from background thread, so use run_coroutine_threadsafe
    _loop = asyncio.get_event_loop()

    def _alarm_cb(tags):
        asyncio.run_coroutine_threadsafe(alarm_service.evaluate(tags), _loop)

    acquisition_service.set_alarm_callback(_alarm_cb)

    # Wire WebSocket broadcast callback
    from api.v1.routes.websocket import enqueue_broadcast
    acquisition_service.set_broadcast_callback(enqueue_broadcast)

    # Inject dependencies
    init_dependencies(
        device_manager=device_manager,
        acquisition_service=acquisition_service,
        alarm_service=alarm_service,
        report_service=report_service,
        device_repo=device_repo,
        tag_repo=tag_repo,
        alarm_repo=alarm_repo,
        user_repo=user_repo,
    )

    # Start acquisition loop
    acquisition_service.start()

    # Start WebSocket broadcast task on the asyncio event loop
    asyncio.create_task(_ws_broadcast_task())

    gateway_logger.info("PLC Gateway ready — API: http://%s:%d", settings.API_HOST, settings.API_PORT)
    gateway_logger.info("Swagger UI: http://%s:%d/docs", settings.API_HOST, settings.API_PORT)

    yield

    # Shutdown
    gateway_logger.info("PLC Gateway shutting down...")
    acquisition_service.stop()
    device_manager.shutdown()
    gateway_logger.info("Shutdown complete")


async def _ws_broadcast_task():
    """Runs the WebSocket broadcast loop as an asyncio task."""
    from api.v1.routes.websocket import _broadcast_queue, _connections, _connections_lock
    import json
    import threading

    while True:
        try:
            message = await _broadcast_queue.get()
            payload = json.dumps(message)
            dead = set()
            with _connections_lock:
                clients = set(_connections)
            for ws in clients:
                try:
                    await ws.send_text(payload)
                except Exception:
                    dead.add(ws)
            with _connections_lock:
                _connections.difference_update(dead)
        except Exception:
            pass


def create_app() -> FastAPI:
    app = FastAPI(
        title=settings.APP_NAME,
        version=settings.APP_VERSION,
        description="Sistema de Supervisão Industrial (SCADA) — Desenvolvido por João Paulo Diniz",
        lifespan=lifespan,
        docs_url="/docs",
        redoc_url="/redoc",
    )

    # CORS — allow all in development
    cors_origins = ["*"] if settings.DEBUG else settings.CORS_ORIGINS
    app.add_middleware(
        CORSMiddleware,
        allow_origins=cors_origins,
        allow_credentials=False if "*" in cors_origins else True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Exception handlers
    @app.exception_handler(AuthenticationError)
    async def auth_handler(req, exc):
        return JSONResponse(status_code=401, content={"detail": str(exc)})

    @app.exception_handler(AuthorizationError)
    async def authz_handler(req, exc):
        return JSONResponse(status_code=403, content={"detail": str(exc)})

    @app.exception_handler(PLCConnectionError)
    async def plc_handler(req, exc):
        return JSONResponse(status_code=503, content={"detail": str(exc)})

    @app.exception_handler(TagNotFoundError)
    async def tag_handler(req, exc):
        return JSONResponse(status_code=404, content={"detail": str(exc)})

    @app.exception_handler(DeviceNotFoundError)
    async def device_handler(req, exc):
        return JSONResponse(status_code=404, content={"detail": str(exc)})

    # Routes
    prefix = "/api/v1"
    app.include_router(auth.router, prefix=prefix)
    app.include_router(devices.router, prefix=prefix)
    app.include_router(tags.router, prefix=prefix)
    app.include_router(alarms.router, prefix=prefix)
    app.include_router(dashboard.router, prefix=prefix)
    app.include_router(reports.router, prefix=prefix)
    app.include_router(users.router, prefix=prefix)
    app.include_router(websocket.router)

    # Health
    @app.get("/health")
    async def health():
        from database.connection import health_check
        db_ok = await health_check()
        return {
            "status": "ok" if db_ok else "degraded",
            "app": settings.APP_NAME,
            "version": settings.APP_VERSION,
            "db": "ok" if db_ok else "unavailable",
        }

    # Mount frontend static files if built
    static_dir = os.path.join(os.path.dirname(__file__), "..", "static")
    if os.path.isdir(static_dir):
        assets_dir = os.path.join(static_dir, "assets")
        if os.path.isdir(assets_dir):
            app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

        # Catch-all: serve index.html for all non-API routes (SPA routing)
        index_file = os.path.join(static_dir, "index.html")

        @app.get("/{full_path:path}")
        async def serve_spa(full_path: str):
            return FileResponse(index_file)

    return app


app = create_app()
