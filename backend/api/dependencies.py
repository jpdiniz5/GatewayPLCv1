from typing import Optional

from communication.device_manager import DeviceManager
from domain.services.acquisition_service import AcquisitionService
from domain.services.alarm_service import AlarmService
from domain.services.report_service import ReportService
from infrastructure.repositories.device_repository import DeviceRepository
from infrastructure.repositories.tag_repository import TagRepository
from infrastructure.repositories.alarm_repository import AlarmRepository
from infrastructure.repositories.user_repository import UserRepository

# Singletons — populated by api/main.py lifespan
_device_manager: Optional[DeviceManager] = None
_acquisition_service: Optional[AcquisitionService] = None
_alarm_service: Optional[AlarmService] = None
_report_service: Optional[ReportService] = None

_device_repo: Optional[DeviceRepository] = None
_tag_repo: Optional[TagRepository] = None
_alarm_repo: Optional[AlarmRepository] = None
_user_repo: Optional[UserRepository] = None


def init_dependencies(
    device_manager: DeviceManager,
    acquisition_service: AcquisitionService,
    alarm_service: AlarmService,
    report_service: ReportService,
    device_repo: DeviceRepository,
    tag_repo: TagRepository,
    alarm_repo: AlarmRepository,
    user_repo: UserRepository,
) -> None:
    global _device_manager, _acquisition_service, _alarm_service, _report_service
    global _device_repo, _tag_repo, _alarm_repo, _user_repo
    _device_manager = device_manager
    _acquisition_service = acquisition_service
    _alarm_service = alarm_service
    _report_service = report_service
    _device_repo = device_repo
    _tag_repo = tag_repo
    _alarm_repo = alarm_repo
    _user_repo = user_repo


def get_device_manager() -> DeviceManager:
    return _device_manager

def get_acquisition_service() -> AcquisitionService:
    return _acquisition_service

def get_alarm_service() -> AlarmService:
    return _alarm_service

def get_report_service() -> ReportService:
    return _report_service

def get_device_repo() -> DeviceRepository:
    return _device_repo

def get_tag_repo() -> TagRepository:
    return _tag_repo

def get_alarm_repo() -> AlarmRepository:
    return _alarm_repo

def get_user_repo() -> UserRepository:
    return _user_repo
