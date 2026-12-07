from __future__ import annotations

import os
import secrets
from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


def _find_repo_root() -> Path:
    current = Path(__file__).resolve()
    for parent in current.parents:
        if (parent / "config").exists() or (parent / ".env.example").exists():
            return parent
    return current.parents[3]


REPO_ROOT = _find_repo_root()
ENV_FILE = REPO_ROOT / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(ENV_FILE) if ENV_FILE.exists() else None,
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "Virtual AI Production Office"
    app_env: str = Field(default="development", alias="APP_ENV")
    app_host: str = Field(default="127.0.0.1", alias="APP_HOST")
    app_port: int = Field(default=8000, alias="APP_PORT")
    cors_origins: str = Field(
        default="http://localhost:5173,http://127.0.0.1:5173",
        alias="CORS_ORIGINS",
    )

    # Auth & Security
    jwt_secret_key: str = Field(
        default_factory=lambda: os.environ.get("JWT_SECRET_KEY") or secrets.token_hex(32),
        alias="JWT_SECRET_KEY",
    )
    jwt_algorithm: str = Field(default="HS256", alias="JWT_ALGORITHM")
    jwt_expire_minutes: int = Field(default=480, alias="JWT_EXPIRE_MINUTES")
    seed_admin_username: str = Field(default="admin", alias="SEED_ADMIN_USERNAME")
    seed_admin_password: str = Field(
        default="vaipo-local-dev-only",
        alias="SEED_ADMIN_PASSWORD",
    )

    # Database
    database_url: str = Field(default="sqlite:///./vaipo.db", alias="DATABASE_URL")

    # Gemini Planning Adapter
    gemini_provider: str = Field(default="auto", alias="GEMINI_PROVIDER")
    gemini_api_key: str = Field(default="", alias="GEMINI_API_KEY")
    gemini_model: str = Field(default="gemini-4-neon", alias="GEMINI_MODEL")
    gemini_api_base_url: str = Field(
        default="https://generativelanguage.googleapis.com/v1beta",
        alias="GEMINI_API_BASE_URL",
    )

    # Muse AI Video Adapter
    muse_provider: str = Field(default="mock", alias="MUSE_PROVIDER")
    muse_api_key: str = Field(default="", alias="MUSE_API_KEY")
    muse_api_base_url: str = Field(default="", alias="MUSE_API_BASE_URL")
    muse_video_model: str = Field(default="", alias="MUSE_VIDEO_MODEL")
    muse_generate_path: str = Field(default="/api/v1/generate", alias="MUSE_GENERATE_PATH")
    muse_status_path: str = Field(default="/api/v1/status", alias="MUSE_STATUS_PATH")
    muse_balance_path: str = Field(default="", alias="MUSE_BALANCE_PATH")
    muse_initial_balance_tokens: int = Field(default=1_700_000, alias="MUSE_INITIAL_BALANCE_TOKENS")
    muse_max_concurrent_tasks: int = Field(default=2, alias="MUSE_MAX_CONCURRENT_TASKS")
    muse_poll_interval_seconds: int = Field(default=5, alias="MUSE_POLL_INTERVAL_SECONDS")
    muse_max_poll_attempts: int = Field(default=120, alias="MUSE_MAX_POLL_ATTEMPTS")
    muse_request_timeout_seconds: int = Field(default=60, alias="MUSE_REQUEST_TIMEOUT_SECONDS")

    # Local TTS
    tts_provider: str = Field(default="sapi5", alias="TTS_PROVIDER")
    tts_default_voice: str = Field(default="Microsoft Zira Desktop", alias="TTS_DEFAULT_VOICE")
    tts_default_speed: float = Field(default=1.0, alias="TTS_DEFAULT_SPEED")
    tts_kokoro_voice: str = Field(default="af_heart", alias="TTS_KOKORO_VOICE")
    tts_piper_bin: str = Field(default="", alias="TTS_PIPER_BIN")
    tts_piper_model_path: str = Field(default="", alias="TTS_PIPER_MODEL_PATH")

    # Local Whisper
    whisper_provider: str = Field(default="whispercpp", alias="WHISPER_PROVIDER")
    whisper_model: str = Field(default="tiny", alias="WHISPER_MODEL")
    whisper_language: str = Field(default="en", alias="WHISPER_LANGUAGE")
    whisper_cpp_bin: str = Field(default="", alias="WHISPER_CPP_BIN")
    whisper_cpp_model_path: str = Field(default="", alias="WHISPER_CPP_MODEL_PATH")
    whisper_use_gpu: bool = Field(default=False, alias="WHISPER_USE_GPU")

    # FFmpeg / FFprobe
    ffmpeg_path: str = Field(default="ffmpeg", alias="FFMPEG_PATH")
    ffprobe_path: str = Field(default="ffprobe", alias="FFPROBE_PATH")
    ffmpeg_video_codec: str = Field(default="libx264", alias="FFMPEG_VIDEO_CODEC")
    ffmpeg_preset: str = Field(default="medium", alias="FFMPEG_PRESET")
    ffmpeg_crf: int = Field(default=23, alias="FFMPEG_CRF")
    ffmpeg_audio_bitrate: str = Field(default="192k", alias="FFMPEG_AUDIO_BITRATE")
    ffmpeg_bgm_volume: float = Field(default=0.25, alias="FFMPEG_BGM_VOLUME")
    ffmpeg_subtitle_font: str = Field(default="Arial", alias="FFMPEG_SUBTITLE_FONT")
    ffmpeg_subtitle_font_size: int = Field(default=18, alias="FFMPEG_SUBTITLE_FONT_SIZE")
    ffmpeg_subtitle_outline: int = Field(default=2, alias="FFMPEG_SUBTITLE_OUTLINE")
    ffmpeg_subtitle_margin_v: int = Field(default=90, alias="FFMPEG_SUBTITLE_MARGIN_V")

    # n8n Webhook
    n8n_base_url: str = Field(default="http://127.0.0.1:5678", alias="N8N_BASE_URL")
    n8n_webhook_secret: str = Field(
        default_factory=lambda: os.environ.get("N8N_WEBHOOK_SECRET") or secrets.token_hex(24),
        alias="N8N_WEBHOOK_SECRET",
    )
    n8n_production_webhook_path: str = Field(
        default="/webhook/vaipo-production",
        alias="N8N_PRODUCTION_WEBHOOK_PATH",
    )
    n8n_qa_webhook_path: str = Field(
        default="/webhook/vaipo-qa-approval",
        alias="N8N_QA_WEBHOOK_PATH",
    )
    pipeline_executor: str = Field(default="auto", alias="PIPELINE_EXECUTOR")

    # Storage & Hardware
    storage_root: str = Field(default="./storage", alias="STORAGE_ROOT")
    gpu_max_concurrent_jobs: int = Field(default=1, alias="GPU_MAX_CONCURRENT_JOBS")
    max_upload_size_mb: int = Field(default=250, alias="MAX_UPLOAD_SIZE_MB")

    # Distribution
    distribution_uploader_mode: str = Field(default="simulation", alias="DISTRIBUTION_UPLOADER_MODE")
    distribution_headless: bool = Field(default=False, alias="DISTRIBUTION_HEADLESS")

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def resolved_storage_root(self) -> Path:
        raw = Path(self.storage_root)
        if not raw.is_absolute():
            raw = (REPO_ROOT / raw).resolve()
        return raw

    @property
    def resolved_database_url(self) -> str:
        if self.database_url.startswith("sqlite:///./"):
            db_name = self.database_url.replace("sqlite:///./", "")
            db_path = (REPO_ROOT / "apps" / "api" / db_name).resolve()
            return f"sqlite:///{db_path.as_posix()}"
        return self.database_url

    @property
    def browser_profiles_dir(self) -> Path:
        return self.resolved_storage_root / "browser_profiles"

    def ensure_storage_dirs(self) -> None:
        root = self.resolved_storage_root
        subdirs = [
            "generated_videos",
            "audio",
            "subtitles",
            "final_videos",
            "bgm",
            "models",
            "browser_profiles/youtube",
            "browser_profiles/tiktok",
            "browser_profiles/instagram",
            "browser_profiles/facebook",
        ]
        for sub in subdirs:
            (root / sub).mkdir(parents=True, exist_ok=True)


@lru_cache
def get_settings() -> Settings:
    settings = Settings()
    settings.ensure_storage_dirs()
    return settings
