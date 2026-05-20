from fastapi import APIRouter, Depends

from api.dependencies import get_acquisition_service, get_alarm_service, get_device_manager
from api.middleware.auth import get_current_user
from core.config.settings import get_settings
from domain.entities.user import User

router = APIRouter(prefix="/dashboard", tags=["dashboard"])
settings = get_settings()


@router.get("/summary")
async def summary(
    service=Depends(get_acquisition_service),
    alarm_service=Depends(get_alarm_service),
    manager=Depends(get_device_manager),
    _: User = Depends(get_current_user),
):
    manager.update_device_status()
    devices = manager.list_devices()
    tags = service.get_all_tags()
    active_alarms = alarm_service.get_active()

    online = sum(1 for d in devices if d.status.value == "CONNECTED")
    critical = sum(1 for a in active_alarms if a.severity.value in ("CRITICAL", "EMERGENCY"))

    top_tags = [t.to_dict() for t in tags[:20]]

    return {
        "online_devices": online,
        "total_devices": len(devices),
        "total_tags": len(tags),
        "active_alarms": len(active_alarms),
        "critical_alarms": critical,
        "tag_values": top_tags,
        "devices": [d.to_dict() for d in devices],
        "recent_alarms": [a.to_dict() for a in active_alarms[:5]],
    }


@router.get("/system-info")
async def system_info(_: User = Depends(get_current_user)):
    return {
        "app_name": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "developer": settings.DEVELOPER,
        "email": settings.DEVELOPER_EMAIL,
        "whatsapp": settings.DEVELOPER_WHATSAPP,
        "environment": settings.ENVIRONMENT.value,
        "description": (
            "O PLC Gateway é uma plataforma de supervisão industrial (SCADA) moderna, "
            "desenvolvida para monitoramento e controle de processos industriais em tempo real. "
            "O sistema integra PLCs Siemens S7-1200/S7-1500 via protocolo Snap7, dispositivos "
            "Modbus TCP, brokers MQTT e outros protocolos industriais.\n\n"
            "Arquitetura: SPA React com backend Python/FastAPI e servidor de aquisição de dados dedicado.\n"
            "Banco de dados: MySQL para configurações e histórico de dados.\n"
            "Protocolos suportados: Siemens S7 (Snap7), Modbus TCP, MQTT, OPC UA, EtherNet/IP."
        ),
        "protocols": ["Siemens S7 (Snap7)", "Modbus TCP", "MQTT", "OPC UA", "EtherNet/IP"],
        "technologies": {
            "frontend": "React + TypeScript + Vite + Recharts",
            "backend": "Python + FastAPI + SQLAlchemy",
            "plc": "python-snap7 (S7-1200/S7-1500)",
            "database": "MySQL 8.0",
            "realtime": "WebSocket",
            "auth": "JWT",
        },
    }
