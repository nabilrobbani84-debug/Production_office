from __future__ import annotations

import asyncio
from abc import ABC, abstractmethod
from pathlib import Path
from typing import Any

import httpx

from app.core.config import get_settings

ASPECT_DIMENSIONS: dict[str, tuple[int, int]] = {
    "9:16": (1080, 1920),
    "16:9": (1920, 1080),
    "1:1": (1080, 1080),
}


class MuseAIProvider(ABC):
    @abstractmethod
    async def generate_video(
        self,
        prompt: str,
        duration: int,
        aspect_ratio: str,
        output_path: str | None = None,
    ) -> dict[str, Any]:
        ...

    @abstractmethod
    async def get_balance(self) -> dict[str, Any]:
        ...


class MockMuseAIProvider(MuseAIProvider):
    """
    Zero-cost mock Muse AI adapter that synthesizes a real, playable MP4 via local FFmpeg.
    Protects the user's Muse AI token balance during local development and automated testing.
    """

    async def generate_video(
        self,
        prompt: str,
        duration: int,
        aspect_ratio: str,
        output_path: str | None = None,
    ) -> dict[str, Any]:
        settings = get_settings()
        width, height = ASPECT_DIMENSIONS.get(aspect_ratio, (1080, 1920))
        # Use half-res for fast dev synthesis if needed, then FFmpeg renderer scales to final target,
        # OR render exact dimensions right away so QA resolution checks match natively.
        target_path = Path(
            output_path
            or (settings.resolved_storage_root / "generated_videos" / "mock_muse_video.mp4")
        )
        target_path.parent.mkdir(parents=True, exist_ok=True)

        safe_duration = max(3, min(duration, 60))
        # Generate crisp animated color pattern video using FFmpeg testsrc2 scaled to exact dimensions
        # Uses argument list (no shell concatenation).
        cmd = [
            settings.ffmpeg_path,
            "-y",
            "-f",
            "lavfi",
            "-i",
            f"testsrc2=size={width}x{height}:rate=24:duration={safe_duration}",
            "-vf",
            "format=yuv420p",
            "-c:v",
            "libx264",
            "-preset",
            "ultrafast",
            "-crf",
            "26",
            "-pix_fmt",
            "yuv420p",
            "-movflags",
            "+faststart",
            str(target_path),
        ]

        proc = await asyncio.create_subprocess_exec(
            *cmd,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        _, stderr = await proc.communicate()
        if proc.returncode != 0 or not target_path.exists():
            raise RuntimeError(
                f"MockMuseAIProvider FFmpeg video generation failed: {stderr.decode('utf-8', errors='replace')[-500:]}"
            )

        return {
            "provider": "muse_mock",
            "mock": True,
            "task_id": f"mock-muse-{target_path.stem}",
            "prompt": prompt,
            "duration": safe_duration,
            "aspect_ratio": aspect_ratio,
            "width": width,
            "height": height,
            "file_path": str(target_path),
            "tokens_consumed": 0,
        }

    async def get_balance(self) -> dict[str, Any]:
        settings = get_settings()
        return {
            "provider": "muse_mock",
            "mode": "mock",
            "configured": bool(settings.muse_api_key and settings.muse_api_base_url),
            "balance_tokens": settings.muse_initial_balance_tokens,
            "source": "configured_estimate",
            "note": "Running in mock mode to protect Muse AI token balance (~1,700,000 tokens). Set MUSE_PROVIDER=http with official Muse AI credentials to enable live generation.",
        }


class HttpMuseAIProvider(MuseAIProvider):
    """Configurable HTTP adapter for Muse AI. Does not fabricate undocumented endpoints."""

    def __init__(self) -> None:
        self.settings = get_settings()

    def _headers(self) -> dict[str, str]:
        return {
            "Authorization": f"Bearer {self.settings.muse_api_key}",
            "Content-Type": "application/json",
        }

    async def generate_video(
        self,
        prompt: str,
        duration: int,
        aspect_ratio: str,
        output_path: str | None = None,
    ) -> dict[str, Any]:
        if not self.settings.muse_api_base_url or not self.settings.muse_api_key:
            raise RuntimeError(
                "Muse AI HTTP adapter requires MUSE_API_BASE_URL and MUSE_API_KEY in .env."
            )

        base = self.settings.muse_api_base_url.rstrip("/")
        gen_url = f"{base}/{self.settings.muse_generate_path.lstrip('/')}"
        status_base = f"{base}/{self.settings.muse_status_path.lstrip('/')}"

        target_path = Path(
            output_path
            or (self.settings.resolved_storage_root / "generated_videos" / "muse_video.mp4")
        )
        target_path.parent.mkdir(parents=True, exist_ok=True)

        payload = {
            "prompt": prompt,
            "duration": duration,
            "aspect_ratio": aspect_ratio,
        }
        if self.settings.muse_video_model:
            payload["model"] = self.settings.muse_video_model

        timeout = httpx.Timeout(self.settings.muse_request_timeout_seconds)
        async with httpx.AsyncClient(timeout=timeout) as client:
            submit_resp = await client.post(gen_url, headers=self._headers(), json=payload)
            submit_resp.raise_for_status()
            submit_data = submit_resp.json()
            task_id = submit_data.get("task_id") or submit_data.get("id")
            if not task_id:
                raise RuntimeError("Muse AI response missing task_id.")

            video_url = submit_data.get("video_url")
            tokens_consumed = submit_data.get("tokens_consumed", 0)

            for _ in range(self.settings.muse_max_poll_attempts):
                if video_url:
                    break
                await asyncio.sleep(self.settings.muse_poll_interval_seconds)
                poll_resp = await client.get(f"{status_base}/{task_id}", headers=self._headers())
                poll_resp.raise_for_status()
                poll_data = poll_resp.json()
                state = str(poll_data.get("status", "")).lower()
                if state in {"completed", "succeeded", "done"}:
                    video_url = poll_data.get("video_url") or poll_data.get("output_url")
                    tokens_consumed = poll_data.get("tokens_consumed", tokens_consumed)
                    break
                if state in {"failed", "error", "cancelled"}:
                    raise RuntimeError(f"Muse AI generation failed: {poll_data.get('error', state)}")

            if not video_url:
                raise TimeoutError(f"Muse AI job {task_id} timed out before returning video_url.")

            dl_resp = await client.get(video_url)
            dl_resp.raise_for_status()
            target_path.write_bytes(dl_resp.content)

        return {
            "provider": "muse_http",
            "mock": False,
            "task_id": task_id,
            "prompt": prompt,
            "duration": duration,
            "aspect_ratio": aspect_ratio,
            "file_path": str(target_path),
            "tokens_consumed": tokens_consumed,
        }

    async def get_balance(self) -> dict[str, Any]:
        if (
            self.settings.muse_api_base_url
            and self.settings.muse_api_key
            and self.settings.muse_balance_path
        ):
            url = f"{self.settings.muse_api_base_url.rstrip('/')}/{self.settings.muse_balance_path.lstrip('/')}"
            try:
                async with httpx.AsyncClient(timeout=15.0) as client:
                    resp = await client.get(url, headers=self._headers())
                    resp.raise_for_status()
                    data = resp.json()
                    return {
                        "provider": "muse_http",
                        "mode": "live",
                        "configured": True,
                        "balance_tokens": data.get("balance", self.settings.muse_initial_balance_tokens),
                        "source": "muse_api",
                        "note": "Live balance queried from configured Muse AI endpoint.",
                    }
            except Exception as exc:
                return {
                    "provider": "muse_http",
                    "mode": "live",
                    "configured": True,
                    "balance_tokens": self.settings.muse_initial_balance_tokens,
                    "source": "configured_estimate_fallback",
                    "note": f"Could not query live balance endpoint ({type(exc).__name__}); displaying configured estimate.",
                }
        return await MockMuseAIProvider().get_balance()


def get_muse_provider() -> MuseAIProvider:
    settings = get_settings()
    if (
        settings.muse_provider.lower() == "http"
        and settings.muse_api_base_url
        and settings.muse_api_key
    ):
        return HttpMuseAIProvider()
    return MockMuseAIProvider()
