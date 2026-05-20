import logging
import os
import sys
from logging.handlers import RotatingFileHandler

from core.config.settings import get_settings

settings = get_settings()

os.makedirs(settings.LOG_DIR, exist_ok=True)

_FMT = "%(asctime)s [%(levelname)s] %(name)s | %(message)s"
_DATE_FMT = "%Y-%m-%d %H:%M:%S"


def _make_logger(name: str) -> logging.Logger:
    logger = logging.getLogger(name)
    level = getattr(logging, settings.LOG_LEVEL.upper(), logging.INFO)
    logger.setLevel(level)

    if not logger.handlers:
        # Console
        ch = logging.StreamHandler(sys.stdout)
        ch.setLevel(level)
        ch.setFormatter(logging.Formatter(_FMT, _DATE_FMT))
        logger.addHandler(ch)

        # File
        fh = RotatingFileHandler(
            os.path.join(settings.LOG_DIR, f"{name}.log"),
            maxBytes=settings.LOG_MAX_BYTES,
            backupCount=settings.LOG_BACKUP_COUNT,
            encoding="utf-8",
        )
        fh.setLevel(level)
        fh.setFormatter(logging.Formatter(_FMT, _DATE_FMT))
        logger.addHandler(fh)

    return logger


gateway_logger = _make_logger("gateway")
plc_logger     = _make_logger("plc")
db_logger      = _make_logger("database")
alarm_logger   = _make_logger("alarm")
audit_logger   = _make_logger("audit")
api_logger     = _make_logger("api")
