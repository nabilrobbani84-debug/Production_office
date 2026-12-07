from __future__ import annotations

import asyncio
import re
import wave
from abc import ABC, abstractmethod
from pathlib import Path
from typing import Any

from app.core.config import get_settings

SRT_TIMESTAMP_RE = re.compile(
    r"^(?P<h1>\d{2}):(?P<m1>\d{2}):(?P<s1>\d{2}),(?P<ms1>\d{3})\s*-->\s*"
    r"(?P<h2>\d{2}):(?P<m2>\d{2}):(?P<s2>\d{2}),(?P<ms2>\d{3})$"
)


def format_srt_timestamp(seconds: float) -> str:
    ms_total = max(0, int(round(seconds * 1000)))
    hours, rem = divmod(ms_total, 3_600_000)
    minutes, rem = divmod(rem, 60_000)
    secs, ms = divmod(rem, 1000)
    return f"{hours:02d}:{minutes:02d}:{secs:02d},{ms:03d}"


def _parse_ts_ms(h: str, m: str, s: str, ms: str) -> int:
    return ((int(h) * 3600) + (int(m) * 60) + int(s)) * 1000 + int(ms)


def validate_srt_file(srt_path: str | Path) -> dict[str, Any]:
    path = Path(srt_path)
    if not path.exists() or path.stat().st_size == 0:
        return {"valid": False, "cue_count": 0, "errors": ["Subtitle file missing or empty."]}

    content = path.read_text(encoding="utf-8", errors="replace").strip()
    blocks = re.split(r"\r?\n\r?\n+", content)
    errors: list[str] = []
    cue_count = 0
    prev_end_ms = -1

    for idx, block in enumerate(blocks, start=1):
        lines = [ln.strip() for ln in block.splitlines() if ln.strip()]
        if len(lines) < 3:
            errors.append(f"Cue {idx} has fewer than 3 lines.")
            continue
        if not lines[0].isdigit():
            errors.append(f"Cue {idx} missing numeric index.")
        match = SRT_TIMESTAMP_RE.match(lines[1])
        if not match:
            errors.append(f"Cue {idx} has invalid SRT timestamp: {lines[1]}")
            continue
        start_ms = _parse_ts_ms(match["h1"], match["m1"], match["s1"], match["ms1"])
        end_ms = _parse_ts_ms(match["h2"], match["m2"], match["s2"], match["ms2"])
        if end_ms <= start_ms:
            errors.append(f"Cue {idx} end time must be greater than start time.")
        if prev_end_ms > start_ms + 50:
            errors.append(f"Cue {idx} overlaps previous cue.")
        prev_end_ms = end_ms
        cue_count += 1

    return {
        "valid": cue_count > 0 and len(errors) == 0,
        "cue_count": cue_count,
        "errors": errors,
    }


def _measure_wav_duration(audio_path: Path) -> float:
    try:
        with wave.open(str(audio_path), "rb") as wf:
            frames = wf.getnframes()
            rate = wf.getframerate()
            if rate > 0:
                return max(1.0, frames / float(rate))
    except Exception:
        pass
    return 8.0


class SubtitleProvider(ABC):
    provider_name: str = "base"

    @abstractmethod
    async def generate_srt(
        self,
        audio_path: str,
        output_path: str,
        language: str = "en",
        script_hint: str | None = None,
    ) -> str:
        ...


class MockSubtitleProvider(SubtitleProvider):
    """
    Development/mock subtitle generator aligned to measured WAV duration.
    Refused in APP_ENV=production so real local Whisper is required for production runs.
    """

    provider_name = "mock_aligned"

    async def generate_srt(
        self,
        audio_path: str,
        output_path: str,
        language: str = "en",
        script_hint: str | None = None,
    ) -> str:
        settings = get_settings()
        if settings.app_env.lower() == "production":
            raise RuntimeError(
                "Placeholder/mock subtitles are forbidden in production mode. "
                "Install whisper.cpp (ggml-org/whisper.cpp) or faster-whisper (SYSTRAN/faster-whisper)."
            )

        audio = Path(audio_path)
        out = Path(output_path)
        out.parent.mkdir(parents=True, exist_ok=True)
        duration = _measure_wav_duration(audio)

        text = (script_hint or "Virtual AI Production Office automated local subtitle track.").strip()
        raw_clauses = [c.strip() for c in re.split(r"(?<=[.!?])\s+", text) if c.strip()]
        if not raw_clauses:
            raw_clauses = [text]

        # Split long clauses into readable ~8-word chunks
        cues: list[str] = []
        for clause in raw_clauses:
            words = clause.split()
            for i in range(0, len(words), 8):
                cues.append(" ".join(words[i : i + 8]))

        total_chars = sum(max(1, len(c)) for c in cues)
        cursor = 0.0
        srt_lines: list[str] = []
        for index, cue in enumerate(cues, start=1):
            slice_dur = max(0.6, (len(cue) / total_chars) * duration)
            start = cursor
            end = min(duration, cursor + slice_dur)
            if end <= start + 0.15:
                end = start + 0.4
            srt_lines.append(
                f"{index}\n{format_srt_timestamp(start)} --> {format_srt_timestamp(end)}\n{cue}\n"
            )
            cursor = end

        out.write_text("\n".join(srt_lines).strip() + "\n", encoding="utf-8")
        return str(out)


class WhisperCppProvider(SubtitleProvider):
    """Local whisper.cpp CLI (ggml-org/whisper.cpp, MIT) subtitle generator."""

    provider_name = "whispercpp"

    async def generate_srt(
        self,
        audio_path: str,
        output_path: str,
        language: str = "en",
        script_hint: str | None = None,
    ) -> str:
        settings = get_settings()
        binary = Path(settings.whisper_cpp_bin) if settings.whisper_cpp_bin else None
        model = Path(settings.whisper_cpp_model_path) if settings.whisper_cpp_model_path else None

        if not binary or not binary.exists() or not model or not model.exists():
            if settings.app_env.lower() == "production":
                raise RuntimeError(
                    "whisper.cpp binary or model file not found. Configure WHISPER_CPP_BIN and WHISPER_CPP_MODEL_PATH."
                )
            return await MockSubtitleProvider().generate_srt(audio_path, output_path, language, script_hint)

        out = Path(output_path)
        out.parent.mkdir(parents=True, exist_ok=True)
        out_prefix = str(out.with_suffix(""))

        cmd = [
            str(binary),
            "-m",
            str(model),
            "-f",
            str(audio_path),
            "-l",
            language or settings.whisper_language,
            "-osrt",
            "-of",
            out_prefix,
        ]
        if not settings.whisper_use_gpu:
            cmd.append("-ng")

        proc = await asyncio.create_subprocess_exec(
            *cmd,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        _, stderr = await proc.communicate()
        generated = Path(f"{out_prefix}.srt")
        if proc.returncode != 0 or not generated.exists():
            raise RuntimeError(f"whisper.cpp failed: {stderr.decode('utf-8', errors='replace')[-500:]}")
        return str(generated)


class FasterWhisperProvider(SubtitleProvider):
    """Local faster-whisper (SYSTRAN/faster-whisper, MIT) subtitle generator with GPU/CPU fallback."""

    provider_name = "faster_whisper"

    async def generate_srt(
        self,
        audio_path: str,
        output_path: str,
        language: str = "en",
        script_hint: str | None = None,
    ) -> str:
        settings = get_settings()
        out = Path(output_path)
        out.parent.mkdir(parents=True, exist_ok=True)

        def _transcribe() -> str:
            from faster_whisper import WhisperModel  # type: ignore

            device = "cuda" if settings.whisper_use_gpu else "cpu"
            compute_type = "float16" if device == "cuda" else "int8"
            model = WhisperModel(settings.whisper_model, device=device, compute_type=compute_type)
            segments, _ = model.transcribe(str(audio_path), language=language or settings.whisper_language)
            lines: list[str] = []
            for idx, seg in enumerate(segments, start=1):
                lines.append(
                    f"{idx}\n{format_srt_timestamp(seg.start)} --> {format_srt_timestamp(seg.end)}\n{seg.text.strip()}\n"
                )
            out.write_text("\n".join(lines).strip() + "\n", encoding="utf-8")
            return str(out)

        try:
            return await asyncio.to_thread(_transcribe)
        except ImportError:
            if settings.app_env.lower() == "production":
                raise RuntimeError("faster-whisper is not installed.")
            return await MockSubtitleProvider().generate_srt(audio_path, output_path, language, script_hint)


def get_subtitle_provider() -> SubtitleProvider:
    settings = get_settings()
    choice = settings.whisper_provider.lower().strip()
    if choice == "mock":
        return MockSubtitleProvider()
    if choice == "faster_whisper":
        return FasterWhisperProvider()
    return WhisperCppProvider()
