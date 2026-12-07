from __future__ import annotations

import asyncio
import math
import struct
import wave
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from app.core.config import get_settings

ASPECT_RESOLUTIONS: dict[str, tuple[int, int]] = {
    "9:16": (1080, 1920),
    "16:9": (1920, 1080),
    "1:1": (1080, 1080),
}


def escape_ffmpeg_subtitle_path(path: str | Path) -> str:
    """
    Properly escape a filesystem path (including Windows drive colons and spaces)
    for FFmpeg's libass `subtitles` filter inside a single-quoted value.
    """
    posix = Path(path).resolve().as_posix()
    # Escape backslashes first (if any), then colons (C: -> C\:), then single quotes and brackets
    escaped = posix.replace("\\", "\\\\")
    escaped = escaped.replace(":", "\\:")
    escaped = escaped.replace("'", "\\'")
    escaped = escaped.replace("[", "\\[").replace("]", "\\]")
    return escaped


def ensure_default_bgm(bgm_path: Path, duration_seconds: float = 30.0) -> Path:
    """Create a gentle local zero-cost ambient chord WAV if no BGM file is provided."""
    if bgm_path.exists() and bgm_path.stat().st_size > 1000:
        return bgm_path
    bgm_path.parent.mkdir(parents=True, exist_ok=True)
    sample_rate = 22050
    total = int(duration_seconds * sample_rate)
    # Soft warm A-minor ambient pad (220Hz, 261.63Hz, 329.63Hz)
    frames = bytearray()
    for i in range(total):
        t = i / sample_rate
        lfo = 0.75 + 0.25 * math.sin(2.0 * math.pi * 0.2 * t)
        val = (
            0.40 * math.sin(2.0 * math.pi * 110.0 * t)
            + 0.30 * math.sin(2.0 * math.pi * 220.0 * t)
            + 0.20 * math.sin(2.0 * math.pi * 261.63 * t)
            + 0.15 * math.sin(2.0 * math.pi * 329.63 * t)
        ) * 0.22 * lfo
        frames.extend(struct.pack("<h", int(max(-1.0, min(1.0, val)) * 32767)))

    with wave.open(str(bgm_path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(bytes(frames))
    return bgm_path


@dataclass
class RenderConfig:
    video_path: Path
    voice_path: Path
    subtitle_path: Path
    output_path: Path
    bgm_path: Path | None = None
    aspect_ratio: str = "9:16"
    subtitle_font: str | None = None
    subtitle_font_size: int | None = None
    subtitle_outline: int | None = None
    bgm_weight: float | None = None


class FFmpegRenderer:
    def __init__(self) -> None:
        self.settings = get_settings()

    async def check_capabilities(self) -> dict[str, Any]:
        proc = await asyncio.create_subprocess_exec(
            self.settings.ffmpeg_path,
            "-hide_banner",
            "-filters",
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        stdout, stderr = await proc.communicate()
        text = stdout.decode("utf-8", errors="replace")
        required = ["subtitles", "sidechaincompress", "amix"]
        available = {flt: (f" {flt} " in text) for flt in required}
        return {
            "ffmpeg_executable": self.settings.ffmpeg_path,
            "ok": proc.returncode == 0 and all(available.values()),
            "filters": available,
            "error": stderr.decode("utf-8", errors="replace")[:300] if proc.returncode != 0 else None,
        }

    def build_command(self, cfg: RenderConfig) -> list[str]:
        width, height = ASPECT_RESOLUTIONS.get(cfg.aspect_ratio, (1080, 1920))
        font = cfg.subtitle_font or self.settings.ffmpeg_subtitle_font
        font_size = cfg.subtitle_font_size or self.settings.ffmpeg_subtitle_font_size
        outline = cfg.subtitle_outline if cfg.subtitle_outline is not None else self.settings.ffmpeg_subtitle_outline
        bgm_weight = cfg.bgm_weight if cfg.bgm_weight is not None else self.settings.ffmpeg_bgm_volume

        escaped_srt = escape_ffmpeg_subtitle_path(cfg.subtitle_path)
        force_style = (
            f"FontName={font},FontSize={font_size},Outline={outline},Shadow=1,Alignment=2"
        )
        video_chain = (
            f"[0:v]scale={width}:{height}:force_original_aspect_ratio=decrease,"
            f"pad={width}:{height}:(ow-iw)/2:(oh-ih)/2:color=#071022,"
            f"subtitles='{escaped_srt}':force_style='{force_style}',format=yuv420p[vout]"
        )

        cmd: list[str] = [
            self.settings.ffmpeg_path,
            "-y",
            "-i",
            str(cfg.video_path),
            "-i",
            str(cfg.voice_path),
        ]

        if cfg.bgm_path and cfg.bgm_path.exists():
            cmd.extend(["-stream_loop", "-1", "-i", str(cfg.bgm_path)])
            filter_complex = (
                f"[2:a][1:a]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=500[ducked];"
                f"[1:a][ducked]amix=inputs=2:duration=first:weights='1 {bgm_weight:.2f}':normalize=0[aout];"
                f"{video_chain}"
            )
            audio_map = "[aout]"
        else:
            filter_complex = video_chain
            audio_map = "1:a"

        cmd.extend(
            [
                "-filter_complex",
                filter_complex,
                "-map",
                "[vout]",
                "-map",
                audio_map,
                "-c:v",
                self.settings.ffmpeg_video_codec,
                "-preset",
                self.settings.ffmpeg_preset,
                "-crf",
                str(self.settings.ffmpeg_crf),
                "-c:a",
                "aac",
                "-b:a",
                self.settings.ffmpeg_audio_bitrate,
                "-movflags",
                "+faststart",
                "-shortest",
                str(cfg.output_path),
            ]
        )
        return cmd

    async def render(self, cfg: RenderConfig) -> dict[str, Any]:
        for required_path, label in [
            (cfg.video_path, "video"),
            (cfg.voice_path, "voice audio"),
            (cfg.subtitle_path, "subtitle SRT"),
        ]:
            if not required_path.exists():
                raise FileNotFoundError(f"Missing {label} input file: {required_path}")

        cfg.output_path.parent.mkdir(parents=True, exist_ok=True)
        if cfg.bgm_path is None:
            default_bgm = self.settings.resolved_storage_root / "bgm" / "ambient_studio_pad.wav"
            cfg.bgm_path = ensure_default_bgm(default_bgm)

        cmd = self.build_command(cfg)
        proc = await asyncio.create_subprocess_exec(
            *cmd,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        _, stderr = await proc.communicate()
        if proc.returncode != 0 or not cfg.output_path.exists() or cfg.output_path.stat().st_size == 0:
            raise RuntimeError(
                f"FFmpeg render failed (code {proc.returncode}): "
                f"{stderr.decode('utf-8', errors='replace')[-800:]}"
            )

        return {
            "output_path": str(cfg.output_path),
            "file_size": cfg.output_path.stat().st_size,
            "aspect_ratio": cfg.aspect_ratio,
            "command": cmd,
        }
