import os
from typing import List, Tuple

import yaml

from core.config.settings import get_settings
from core.logging.logger import gateway_logger
from domain.entities.device import Device, DeviceProtocol
from domain.entities.tag import Tag, S7DataType

settings = get_settings()


def load_from_yaml() -> Tuple[List[Device], List[Tag]]:
    """Load devices and tags from gateway_config.yaml."""
    config_path = settings.GATEWAY_CONFIG_FILE
    if not os.path.exists(config_path):
        gateway_logger.warning("Config file not found: %s", config_path)
        return [], []

    with open(config_path, "r", encoding="utf-8") as f:
        config = yaml.safe_load(f)

    devices: List[Device] = []
    tags: List[Tag] = []

    for dev_cfg in config.get("devices", []):
        device = Device(
            id=dev_cfg["id"],
            name=dev_cfg["name"],
            protocol=DeviceProtocol(dev_cfg["protocol"]),
            ip=dev_cfg["ip"],
            port=dev_cfg.get("port", 102),
            rack=dev_cfg.get("rack", 0),
            slot=dev_cfg.get("slot", 1),
            enabled=dev_cfg.get("enabled", True),
            description=dev_cfg.get("description", ""),
        )
        devices.append(device)

        for tag_cfg in dev_cfg.get("tags", []):
            tag_name = tag_cfg["tag_name"]
            tag_id = f"{device.id}.{tag_name}"
            tag = Tag(
                tag_id=tag_id,
                device_id=device.id,
                tag_name=tag_name,
                db_number=tag_cfg.get("db_number", 0),
                byte_offset=tag_cfg.get("byte_offset", 0),
                bit_offset=tag_cfg.get("bit_offset", 0),
                data_type=S7DataType(tag_cfg.get("data_type", "REAL")),
                tag_address=str(tag_cfg.get("tag_address", "")),
                unit=tag_cfg.get("unit", ""),
                description=tag_cfg.get("description", ""),
                read_only=tag_cfg.get("read_only", True),
                scan_rate_ms=tag_cfg.get("scan_rate_ms", 500),
                alarm_high=tag_cfg.get("alarm_high"),
                alarm_low=tag_cfg.get("alarm_low"),
                alarm_enabled=tag_cfg.get("alarm_high") is not None or tag_cfg.get("alarm_low") is not None,
                alarm_severity=tag_cfg.get("alarm_severity", "WARNING"),
            )
            tags.append(tag)
        device.tag_count = len([t for t in tags if t.device_id == device.id])

    gateway_logger.info(
        "Config loaded: %d devices, %d tags from %s",
        len(devices), len(tags), config_path
    )
    return devices, tags
