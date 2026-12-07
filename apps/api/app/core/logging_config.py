from __future__ import annotations

import logging
from logging.handlers import RotatingFileHandler
from pathlib import Path

from app.core.config import get_settings


def setup_structured_logging() -> logging.Logger:
    settings = get_settings()
    log_dir = settings.resolved_storage_root / "logs"
    log_dir.mkdir(parents=True, exist_ok=True)
    log_file = log_dir / "vaipo.log"

    logger = logging.getLogger("vaipo")
    if logger.handlers:
        return logger

    logger.setLevel(logging.INFO)
    formatter = logging.Formatter(
        '{"ts":"%(asctime)s","level":"%(levelname)s","logger":"%(name)s","msg":"%(message)s"}'
    )

    file_handler = RotatingFileHandler(
        log_file,
        maxBytes=2 * 1024 * 1024,
        backupCount=3,
        encoding="utf-8",
    )
    file_handler.setFormatter(formatter)
    logger.addHandler(file_handler)

    return logger


def get_recent_logs(limit: int = 120) -> list[str]:
    settings = get_settings()
    log_file = settings.resolved_storage_root / "logs" / "vaipo.log"
    if not log_file.exists():
        return []
    lines = log_file.read_text(encoding="utf-8", errors="replace").splitlines()
    return lines[-limit:]
