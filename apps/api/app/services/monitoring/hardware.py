from __future__ import annotations

import asyncio
import shutil
import subprocess
from typing import Any

import psutil

from app.core.config import get_settings

_gpu_semaphore: asyncio.Semaphore | None = None
_active_gpu_tasks: int = 0


def get_gpu_semaphore() -> asyncio.Semaphore:
    global _gpu_semaphore
    if _gpu_semaphore is None:
        settings = get_settings()
        _gpu_semaphore = asyncio.Semaphore(max(1, settings.gpu_max_concurrent_jobs))
    return _gpu_semaphore


class GPUWorkloadSlot:
    """Async context manager enforcing local GPU concurrency limits to prevent VRAM OOM."""

    async def __aenter__(self) -> None:
        global _active_gpu_tasks
        await get_gpu_semaphore().acquire()
        _active_gpu_tasks += 1

    async def __aexit__(self, exc_type, exc, tb) -> None:
        global _active_gpu_tasks
        _active_gpu_tasks = max(0, _active_gpu_tasks - 1)
        get_gpu_semaphore().release()


def query_nvidia_gpu() -> dict[str, Any]:
    if not shutil.which("nvidia-smi"):
        return {
            "available": False,
            "name": "No NVIDIA GPU detected (CPU mode)",
            "utilization_percent": None,
            "vram_used_mb": None,
            "vram_total_mb": None,
            "vram_free_mb": None,
            "active_gpu_tasks": _active_gpu_tasks,
            "max_concurrent_gpu_jobs": get_settings().gpu_max_concurrent_jobs,
        }
    try:
        output = subprocess.check_output(
            [
                "nvidia-smi",
                "--query-gpu=name,utilization.gpu,memory.used,memory.total,memory.free",
                "--format=csv,noheader,nounits",
            ],
            stderr=subprocess.DEVNULL,
            timeout=4,
            text=True,
        ).strip()
        first_line = output.splitlines()[0]
        parts = [p.strip() for p in first_line.split(",")]
        return {
            "available": True,
            "name": parts[0],
            "utilization_percent": float(parts[1]) if len(parts) > 1 and parts[1].replace(".", "").isdigit() else 0.0,
            "vram_used_mb": int(float(parts[2])) if len(parts) > 2 else 0,
            "vram_total_mb": int(float(parts[3])) if len(parts) > 3 else 0,
            "vram_free_mb": int(float(parts[4])) if len(parts) > 4 else 0,
            "active_gpu_tasks": _active_gpu_tasks,
            "max_concurrent_gpu_jobs": get_settings().gpu_max_concurrent_jobs,
        }
    except Exception:
        return {
            "available": False,
            "name": "GPU query unavailable",
            "utilization_percent": None,
            "vram_used_mb": None,
            "vram_total_mb": None,
            "vram_free_mb": None,
            "active_gpu_tasks": _active_gpu_tasks,
            "max_concurrent_gpu_jobs": get_settings().gpu_max_concurrent_jobs,
        }


def collect_system_metrics(active_production_jobs: int = 0) -> dict[str, Any]:
    settings = get_settings()
    vm = psutil.virtual_memory()
    disk = psutil.disk_usage(str(settings.resolved_storage_root))
    gpu = query_nvidia_gpu()
    return {
        "cpu_percent": psutil.cpu_percent(interval=0.05),
        "ram_used_gb": round(vm.used / (1024**3), 2),
        "ram_total_gb": round(vm.total / (1024**3), 2),
        "ram_percent": vm.percent,
        "disk_free_gb": round(disk.free / (1024**3), 2),
        "disk_total_gb": round(disk.total / (1024**3), 2),
        "disk_percent": disk.percent,
        "active_production_jobs": active_production_jobs,
        "gpu": gpu,
    }
