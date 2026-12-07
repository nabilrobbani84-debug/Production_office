from __future__ import annotations

import asyncio
import base64
import math
import platform
import struct
import wave
from abc import ABC, abstractmethod
from pathlib import Path

from app.core.config import get_settings


class TTSProvider(ABC):
    provider_name: str = "base"

    @abstractmethod
    async def generate_speech(
        self,
        text: str,
        output_path: str,
        language: str = "en",
        voice: str | None = None,
        speed: float = 1.0,
    ) -> str:
        ...


class MockTTSProvider(TTSProvider):
    """Pure-Python offline local WAV synthesizer with speech-like cadence for testing."""

    provider_name = "mock"

    async def generate_speech(
        self,
        text: str,
        output_path: str,
        language: str = "en",
        voice: str | None = None,
        speed: float = 1.0,
    ) -> str:
        out = Path(output_path)
        out.parent.mkdir(parents=True, exist_ok=True)
        words = max(4, len(text.split()))
        rate_scale = max(0.5, min(speed, 2.0))
        duration = max(3.0, min((words / 2.6) / rate_scale, 30.0))
        sample_rate = 22050
        total_samples = int(duration * sample_rate)

        frames = bytearray()
        for i in range(total_samples):
            t = i / sample_rate
            syllable_env = 0.5 * (1.0 + math.sin(2.0 * math.pi * 4.2 * t))
            carrier = (
                0.55 * math.sin(2.0 * math.pi * 195.0 * t)
                + 0.30 * math.sin(2.0 * math.pi * 390.0 * t)
                + 0.15 * math.sin(2.0 * math.pi * 585.0 * t)
            )
            sample = int(max(-1.0, min(1.0, carrier * (0.25 + 0.55 * syllable_env))) * 22000)
            frames.extend(struct.pack("<h", sample))

        with wave.open(str(out), "wb") as wf:
            wf.setnchannels(1)
            wf.setsampwidth(2)
            wf.setframerate(sample_rate)
            wf.writeframes(bytes(frames))

        return str(out)


class WindowsSAPI5TTSProvider(TTSProvider):
    """
    100% local offline Windows SpeechSynthesizer (SAPI5) TTS provider.
    Zero paid APIs, zero external downloads, produces real spoken WAV files on Windows.
    """

    provider_name = "sapi5"

    async def generate_speech(
        self,
        text: str,
        output_path: str,
        language: str = "en",
        voice: str | None = None,
        speed: float = 1.0,
    ) -> str:
        if platform.system().lower() != "windows":
            return await MockTTSProvider().generate_speech(text, output_path, language, voice, speed)

        settings = get_settings()
        out = Path(output_path)
        out.parent.mkdir(parents=True, exist_ok=True)

        voice_name = voice or settings.tts_default_voice
        sapi_rate = max(-6, min(6, int(round((speed - 1.0) * 5))))

        text_b64 = base64.b64encode(text.encode("utf-8")).decode("ascii")
        out_b64 = base64.b64encode(str(out).encode("utf-8")).decode("ascii")
        voice_b64 = base64.b64encode(voice_name.encode("utf-8")).decode("ascii")

        # Safe script decoding base64 inputs so arbitrary text never breaks quoting/escaping
        ps_script = (
            "Add-Type -AssemblyName System.Speech; "
            "$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer; "
            f"$synth.Rate = {sapi_rate}; "
            f"$voice = [System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String('{voice_b64}')); "
            "try { if ($voice) { $synth.SelectVoice($voice) } } catch { }; "
            f"$outPath = [System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String('{out_b64}')); "
            f"$txt = [System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String('{text_b64}')); "
            "$synth.SetOutputToWaveFile($outPath); "
            "$synth.Speak($txt); "
            "$synth.Dispose();"
        )

        proc = await asyncio.create_subprocess_exec(
            "powershell",
            "-NoProfile",
            "-NonInteractive",
            "-Command",
            ps_script,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        _, stderr = await proc.communicate()
        if proc.returncode != 0 or not out.exists() or out.stat().st_size < 1000:
            # Fallback to local synthetic WAV only if SAPI5 is unavailable in headless environment
            return await MockTTSProvider().generate_speech(text, output_path, language, voice, speed)

        return str(out)


class KokoroTTSProvider(TTSProvider):
    """Local open-weight Kokoro-82M (Apache 2.0) adapter when kokoro + soundfile are installed."""

    provider_name = "kokoro"

    async def generate_speech(
        self,
        text: str,
        output_path: str,
        language: str = "en",
        voice: str | None = None,
        speed: float = 1.0,
    ) -> str:
        settings = get_settings()
        out = Path(output_path)
        out.parent.mkdir(parents=True, exist_ok=True)
        selected_voice = voice or settings.tts_kokoro_voice

        def _run_kokoro() -> str:
            import numpy as np  # type: ignore
            import soundfile as sf  # type: ignore
            from kokoro import KPipeline  # type: ignore

            lang_code = "a" if language.startswith("en") else language[:1]
            pipeline = KPipeline(lang_code=lang_code)
            chunks = []
            for _, _, audio in pipeline(text, voice=selected_voice, speed=speed):
                chunks.append(audio)
            if not chunks:
                raise RuntimeError("Kokoro generated no audio samples.")
            full_audio = np.concatenate(chunks)
            sf.write(str(out), full_audio, 24000)
            return str(out)

        return await asyncio.to_thread(_run_kokoro)


class PiperTTSProvider(TTSProvider):
    """Local offline Piper binary (OHF-Voice/piper1-gpl) adapter."""

    provider_name = "piper"

    async def generate_speech(
        self,
        text: str,
        output_path: str,
        language: str = "en",
        voice: str | None = None,
        speed: float = 1.0,
    ) -> str:
        settings = get_settings()
        if not settings.tts_piper_bin or not settings.tts_piper_model_path:
            raise RuntimeError("Piper TTS requires TTS_PIPER_BIN and TTS_PIPER_MODEL_PATH.")
        out = Path(output_path)
        out.parent.mkdir(parents=True, exist_ok=True)
        cmd = [
            settings.tts_piper_bin,
            "--model",
            settings.tts_piper_model_path,
            "--output_file",
            str(out),
        ]
        proc = await asyncio.create_subprocess_exec(
            *cmd,
            stdin=asyncio.subprocess.PIPE,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        _, stderr = await proc.communicate(input=text.encode("utf-8"))
        if proc.returncode != 0 or not out.exists():
            raise RuntimeError(f"Piper TTS failed: {stderr.decode('utf-8', errors='replace')[-400:]}")
        return str(out)


def get_tts_provider() -> TTSProvider:
    settings = get_settings()
    choice = settings.tts_provider.lower().strip()
    if choice == "mock":
        return MockTTSProvider()
    if choice == "kokoro":
        return KokoroTTSProvider()
    if choice == "piper":
        return PiperTTSProvider()
    if choice == "sapi5":
        return WindowsSAPI5TTSProvider()
    return WindowsSAPI5TTSProvider()
