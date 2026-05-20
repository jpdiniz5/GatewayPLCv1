from enum import Enum
from functools import lru_cache
from typing import List

from pydantic import Field
from pydantic_settings import BaseSettings


class Environment(str, Enum):
    DEVELOPMENT = "development"
    STAGING = "staging"
    PRODUCTION = "production"


class Settings(BaseSettings):
    # Application
    APP_NAME: str = "PLC Gateway"
    APP_VERSION: str = "1.0.0"
    DEVELOPER: str = "João Paulo Diniz Guedes dos Santos"
    DEVELOPER_EMAIL: str = "jpdiniz5@gmail.com"
    DEVELOPER_WHATSAPP: str = "49 991208836"
    ENVIRONMENT: Environment = Environment.DEVELOPMENT
    DEBUG: bool = True

    # API
    API_HOST: str = "0.0.0.0"
    API_PORT: int = 8000
    SECRET_KEY: str = "change-me-to-a-32-char-random-string-in-production"
    TOKEN_EXPIRE_MINUTES: int = 60

    # Database — DB_PROVIDER: "sqlite" (sem instalação) ou "mysql"
    DB_PROVIDER: str = "sqlite"
    DB_HOST: str = "localhost"
    DB_PORT: int = 3306
    DB_NAME: str = "gateway_plc"
    DB_USER: str = "gateway"
    DB_PASSWORD: str = "gateway123"
    DB_SQLITE_PATH: str = "./gateway.db"
    DB_POOL_SIZE: int = 5
    DB_MAX_OVERFLOW: int = 10
    DB_POOL_TIMEOUT: int = 30

    # Gateway Config
    GATEWAY_CONFIG_FILE: str = "gateway_config.yaml"

    # PLC Communication
    PLC_DEFAULT_TIMEOUT_MS: int = 5000
    PLC_RECONNECT_INTERVAL_S: int = 10
    PLC_WATCHDOG_INTERVAL_S: int = 30
    PLC_READ_POLL_INTERVAL_MS: int = 500
    PLC_MAX_RETRY: int = 5

    # Logging
    LOG_LEVEL: str = "INFO"
    LOG_DIR: str = "./logs"
    LOG_MAX_BYTES: int = 50 * 1024 * 1024
    LOG_BACKUP_COUNT: int = 30

    # Security
    CORS_ORIGINS: List[str] = ["http://localhost:3000", "http://localhost:5173", "http://localhost:8000"]

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        case_sensitive = True
        extra = "ignore"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
