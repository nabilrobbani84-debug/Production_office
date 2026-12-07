from __future__ import annotations

import asyncio
import json
import re
from pathlib import Path
from typing import Any

from app.core.config import get_settings
from app.services.ffmpeg.renderer import ASPECT_RESOLUTIONS
from app.services.whisper.provider import validate_srt_file

MEAN_VOLUME_RE = re.compile(r"mean_volume:\s*(-?\d+(?:\.\d+)?)\s*dB")

PLATFORM_MAX_DURATION: dict[str, int] = {
    "tiktok": 600,
    "instagram": 90,
    "youtube": 3600,
    "facebook": 1200,
}


class QAValidator:
    """Real FFprobe + FFmpeg audio loudness + SRT subtitle validator."""

    def __init__(self) -> None:
        self.settings = get_settings()

    async def probe_media(self, video_path: Path) -> dict[str, Any]:
        cmd = [
            self.settings.ffprobe_path,
            "-v",
            "quiet",
            "-print_format",
            "json",
            "-show_format",
            "-show_streams",
            str(video_path),
        ]
        proc = await asyncio.create_subprocess_exec(
            *cmd,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        stdout, stderr = await proc.communicate()
        if proc.returncode != 0:
            raise RuntimeError(f"FFprobe failed: {stderr.decode('utf-8', errors='replace')[-300:]}")
        return json.loads(stdout.decode("utf-8", errors="replace"))

    async def measure_mean_volume_db(self, video_path: Path) -> float | None:
        cmd = [
            self.settings.ffmpeg_path,
            "-i",
            str(video_path),
            "-af",
            "volumedetect",
            "-vn",
            "-sn",
            "-dn",
            "-f",
            "null",
            "-",
        ]
        proc = await asyncio.create_subprocess_exec(
            *cmd,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        _, stderr = await proc.communicate()
        output = stderr.decode("utf-8", errors="replace")
        match = MEAN_VOLUME_RE.search(output)
        return float(match.group(1)) if match else None

    async def validate_job_media(
        self,
        job_id: str,
        video_path: Path | None,
        subtitle_path: Path | None,
        aspect_ratio: str,
        target_platforms: list[str],
        min_duration: float = 2.0,
        max_duration: float = 300.0,
    ) -> dict[str, Any]:
        checks: dict[str, bool] = {
            "video_exists": False,
            "video_playable": False,
            "duration_valid": False,
            "resolution_valid": False,
            "audio_exists": False,
            "audio_not_silent": False,
            "subtitles_exist": False,
            "subtitles_valid": False,
            "file_size_valid": False,
            "platform_requirements_valid": False,
        }
        warnings: list[str] = []
        errors: list[str] = []
        metrics: dict[str, Any] = {}

        if video_path and video_path.exists():
            checks["video_exists"] = True
            size_bytes = video_path.stat().st_size
            metrics["file_size_bytes"] = size_bytes
            max_bytes = self.settings.max_upload_size_mb * 1024 * 1024
            if 1024 <= size_bytes <= max_bytes:
                checks["file_size_valid"] = True
            else:
                errors.append(f"Final video size ({size_bytes} bytes) outside valid bounds.")

            try:
                probe = await self.probe_media(video_path)
                streams = probe.get("streams", [])
                fmt = probe.get("format", {})
                video_stream = next((s for s in streams if s.get("codec_type") == "video"), None)
                audio_stream = next((s for s in streams if s.get("codec_type") == "audio"), None)

                duration = float(fmt.get("duration", 0.0) or 0.0)
                metrics["duration_seconds"] = round(duration, 2)
                if video_stream is not None and duration > 0:
                    checks["video_playable"] = True
                    width = int(video_stream.get("width", 0))
                    height = int(video_stream.get("height", 0))
                    metrics["width"] = width
                    metrics["height"] = height
                    metrics["video_codec"] = video_stream.get("codec_name")

                    expected_w, expected_h = ASPECT_RESOLUTIONS.get(aspect_ratio, (1080, 1920))
                    if width == expected_w and height == expected_h:
                        checks["resolution_valid"] = True
                    else:
                        errors.append(
                            f"Resolution {width}x{height} does not match expected {expected_w}x{expected_h} for {aspect_ratio}."
                        )
                else:
                    errors.append("No playable video stream detected by FFprobe.")

                if min_duration <= duration <= max_duration:
                    checks["duration_valid"] = True
                else:
                    errors.append(
                        f"Video duration {duration:.2f}s outside allowed range [{min_duration}s, {max_duration}s]."
                    )

                if audio_stream is not None:
                    checks["audio_exists"] = True
                    metrics["audio_codec"] = audio_stream.get("codec_name")
                    mean_db = await self.measure_mean_volume_db(video_path)
                    metrics["mean_volume_db"] = mean_db
                    if mean_db is not None and mean_db > -65.0:
                        checks["audio_not_silent"] = True
                    else:
                        errors.append(f"Audio appears silent (mean_volume={mean_db} dB).")
                else:
                    errors.append("No audio stream found in final MP4.")

                # Platform requirement checks
                platform_ok = True
                for plat in target_platforms:
                    limit = PLATFORM_MAX_DURATION.get(plat, 600)
                    if duration > limit:
                        platform_ok = False
                        errors.append(f"Duration {duration:.1f}s exceeds {plat} max ({limit}s).")
                    if plat in {"tiktok", "instagram"} and aspect_ratio == "16:9":
                        warnings.append(f"{plat} performs best with 9:16 vertical video rather than 16:9.")
                checks["platform_requirements_valid"] = platform_ok and checks["video_playable"]
            except Exception as exc:
                errors.append(f"FFprobe inspection error: {exc}")
        else:
            errors.append("Final rendered MP4 video file does not exist.")

        if subtitle_path and subtitle_path.exists():
            checks["subtitles_exist"] = True
            srt_result = validate_srt_file(subtitle_path)
            metrics["subtitle_cues"] = srt_result["cue_count"]
            if srt_result["valid"]:
                checks["subtitles_valid"] = True
            else:
                errors.extend(srt_result["errors"])
        else:
            errors.append("Subtitle SRT file is missing.")

        passed = all(checks.values()) and len(errors) == 0
        return {
            "job_id": job_id,
            "status": "qa_pending" if passed else "failed",
            "passed": passed,
            "checks": checks,
            "metrics": metrics,
            "warnings": warnings,
            "errors": errors,
        }
