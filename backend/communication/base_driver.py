from abc import ABC, abstractmethod
from typing import Any

from domain.entities.tag import Tag


class BaseDriver(ABC):
    """Abstract base for all protocol drivers."""

    @abstractmethod
    def connect(self) -> None: ...

    @abstractmethod
    def disconnect(self) -> None: ...

    @abstractmethod
    def read_tag(self, tag: Tag) -> Any: ...

    @abstractmethod
    def write_tag(self, tag: Tag, value: Any) -> None: ...

    @abstractmethod
    def is_connected(self) -> bool: ...

    def get_device_info(self) -> dict:
        return {"connected": self.is_connected()}
