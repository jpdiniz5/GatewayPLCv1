import json
import queue
import threading
from typing import Any, Callable, Optional

import paho.mqtt.client as mqtt

from communication.base_driver import BaseDriver
from core.logging.logger import plc_logger
from domain.entities.tag import Tag


class MqttDriver(BaseDriver):
    """MQTT broker client driver."""

    def __init__(self, device_id: str, broker_ip: str, port: int = 1883):
        self._device_id = device_id
        self._broker_ip = broker_ip
        self._port = port
        self._client = mqtt.Client(client_id=f"gateway_{device_id}")
        self._connected = False
        self._message_queue: queue.Queue = queue.Queue(maxsize=10_000)
        self._subscriptions: dict = {}
        self._on_message_cb: Optional[Callable] = None

        self._client.on_connect = self._on_connect
        self._client.on_disconnect = self._on_disconnect
        self._client.on_message = self._on_message

    def connect(self) -> None:
        self._client.connect(self._broker_ip, self._port, keepalive=60)
        self._client.loop_start()
        plc_logger.info("MQTT connecting | device=%s broker=%s", self._device_id, self._broker_ip)

    def disconnect(self) -> None:
        self._client.loop_stop()
        self._client.disconnect()
        self._connected = False

    def is_connected(self) -> bool:
        return self._connected

    def subscribe(self, topic: str, tag: Tag) -> None:
        self._subscriptions[topic] = tag
        if self._connected:
            self._client.subscribe(topic)

    def read_tag(self, tag: Tag) -> Any:
        # MQTT is push-based — latest value from queue
        try:
            topic, payload = self._message_queue.get_nowait()
            tag_match = self._subscriptions.get(topic)
            if tag_match and tag_match.tag_id == tag.tag_id:
                return payload
        except queue.Empty:
            pass
        return tag.value

    def write_tag(self, tag: Tag, value: Any) -> None:
        topic = tag.tag_address or f"gateway/{tag.tag_id}/set"
        self._client.publish(topic, json.dumps({"value": value}), qos=1)

    def _on_connect(self, client, userdata, flags, rc) -> None:
        if rc == 0:
            self._connected = True
            plc_logger.info("MQTT connected | device=%s", self._device_id)
            for topic in self._subscriptions:
                client.subscribe(topic)
        else:
            plc_logger.error("MQTT connect failed | device=%s rc=%d", self._device_id, rc)

    def _on_disconnect(self, client, userdata, rc) -> None:
        self._connected = False
        plc_logger.warning("MQTT disconnected | device=%s rc=%d", self._device_id, rc)

    def _on_message(self, client, userdata, msg) -> None:
        try:
            payload = json.loads(msg.payload.decode())
            value = payload.get("value", payload)
            self._message_queue.put_nowait((msg.topic, value))
        except Exception:
            pass
