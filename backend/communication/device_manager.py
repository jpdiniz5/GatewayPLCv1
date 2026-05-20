import threading
from typing import Dict, Optional

from communication.base_driver import BaseDriver
from communication.snap7.client import Snap7Driver, PLCConfig
from communication.snap7.watchdog import PLCWatchdog
from communication.modbus.client import ModbusDriver
from communication.mqtt.client import MqttDriver
from core.logging.logger import plc_logger
from domain.entities.device import Device, DeviceProtocol


class DeviceManager:
    """
    Singleton that owns all device driver instances.
    Routes read/write to the correct driver by device_id.
    """

    _instance: Optional["DeviceManager"] = None
    _lock = threading.Lock()

    def __new__(cls) -> "DeviceManager":
        with cls._lock:
            if cls._instance is None:
                cls._instance = super().__new__(cls)
                cls._instance._initialized = False
        return cls._instance

    def initialize(self, devices: list[Device]) -> None:
        if self._initialized:
            return
        self._drivers: Dict[str, BaseDriver] = {}
        self._devices: Dict[str, Device] = {}
        self._watchdog = PLCWatchdog()

        for device in devices:
            if not device.enabled:
                continue
            self._register_device(device)

        self._watchdog.start()
        self._initialized = True

    def _register_device(self, device: Device) -> None:
        try:
            driver = self._create_driver(device)
        except ValueError as exc:
            device.mark_error(str(exc))
            plc_logger.error("Unsupported protocol | id=%s error=%s", device.id, exc)
            return

        self._drivers[device.id] = driver
        self._devices[device.id] = device
        try:
            driver.connect()
            device.mark_connected()
        except Exception as exc:
            device.mark_error(str(exc))
            plc_logger.error("Device connect failed | id=%s error=%s", device.id, exc)

        if device.protocol == DeviceProtocol.SNAP7 and isinstance(driver, Snap7Driver):
            self._watchdog.register(device.id, driver)

    def _create_driver(self, device: Device) -> BaseDriver:
        if device.protocol == DeviceProtocol.SNAP7:
            config = PLCConfig(
                device_id=device.id,
                ip=device.ip,
                port=device.port,
                rack=device.rack,
                slot=device.slot,
            )
            return Snap7Driver(config)
        elif device.protocol == DeviceProtocol.MODBUS:
            return ModbusDriver(device.id, device.ip, device.port)
        elif device.protocol == DeviceProtocol.MQTT:
            return MqttDriver(device.id, device.ip, device.port)
        else:
            raise ValueError(f"Unsupported protocol: {device.protocol}")

    def get_driver(self, device_id: str) -> BaseDriver:
        driver = self._drivers.get(device_id)
        if driver is None:
            raise KeyError(f"No driver registered for device: {device_id}")
        return driver

    def get_device(self, device_id: str) -> Device:
        device = self._devices.get(device_id)
        if device is None:
            raise KeyError(f"Device not found: {device_id}")
        return device

    def list_devices(self) -> list[Device]:
        return list(self._devices.values())

    def add_device(self, device: Device) -> None:
        """Register device without blocking on connection attempt. Watchdog handles reconnect."""
        self._devices[device.id] = device
        if device.enabled:
            try:
                driver = self._create_driver(device)
                self._drivers[device.id] = driver
                if device.protocol == DeviceProtocol.SNAP7 and isinstance(driver, Snap7Driver):
                    self._watchdog.register(device.id, driver)
            except ValueError as exc:
                device.mark_error(str(exc))
                plc_logger.error("Unsupported protocol | id=%s error=%s", device.id, exc)

    def remove_device(self, device_id: str) -> None:
        driver = self._drivers.pop(device_id, None)
        if driver:
            try:
                driver.disconnect()
            except Exception:
                pass
        self._devices.pop(device_id, None)
        self._watchdog.unregister(device_id)

    def reconnect(self, device_id: str) -> None:
        driver = self._drivers.get(device_id)
        device = self._devices.get(device_id)
        if not driver or not device:
            return
        try:
            driver.connect()
            device.mark_connected()
        except Exception as exc:
            device.mark_error(str(exc))

    def update_device_status(self) -> None:
        for device_id, driver in self._drivers.items():
            device = self._devices.get(device_id)
            if not device:
                continue
            if driver.is_connected():
                device.mark_connected()
            else:
                device.mark_disconnected("Not connected")

    def shutdown(self) -> None:
        self._watchdog.stop()
        for device_id, driver in self._drivers.items():
            try:
                driver.disconnect()
            except Exception:
                pass
        plc_logger.info("DeviceManager shutdown complete")
