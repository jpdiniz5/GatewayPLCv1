from typing import Any, Dict, Optional


class GatewayBaseError(Exception):
    def __init__(self, message: str, context: Optional[Dict[str, Any]] = None):
        super().__init__(message)
        self.context = context or {}


class PLCConnectionError(GatewayBaseError):
    pass

class PLCTimeoutError(GatewayBaseError):
    pass

class PLCReadError(GatewayBaseError):
    pass

class PLCWriteError(GatewayBaseError):
    pass

class PLCNotFoundError(GatewayBaseError):
    pass

class TagNotFoundError(GatewayBaseError):
    pass

class TagTypeError(GatewayBaseError):
    pass

class WriteProtectionError(GatewayBaseError):
    pass

class DeviceNotFoundError(GatewayBaseError):
    pass

class DatabaseUnavailableError(GatewayBaseError):
    pass

class DatabaseWriteError(GatewayBaseError):
    pass

class AuthenticationError(GatewayBaseError):
    pass

class AuthorizationError(GatewayBaseError):
    pass

class ConfigurationError(GatewayBaseError):
    pass
