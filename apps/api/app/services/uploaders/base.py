from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from app.core.config import get_settings


@dataclass
class UploadResult:
    platform: str
    status: str  # manual_confirmation_required | login_required | failed | published
    confirmed: bool
    platform_post_id: str | None = None
    message: str = ""
    requires_manual_action: bool = True


class BaseUploader(ABC):
    platform: str = "generic"
    upload_url: str = ""
    adapter_name: str = "BaseUploader"

    def __init__(self) -> None:
        self.settings = get_settings()

    def _profile_dir(self) -> Path:
        # Kept strictly internal — NEVER returned or exposed through HTTP endpoints.
        path = self.settings.browser_profiles_dir / self.platform
        path.mkdir(parents=True, exist_ok=True)
        return path

    def is_profile_initialized(self) -> bool:
        profile_dir = self._profile_dir()
        # A real Playwright Chromium persistent profile writes Default/ or Local State
        return any(profile_dir.iterdir())

    def account_status(self) -> dict[str, Any]:
        initialized = self.is_profile_initialized()
        mode = self.settings.distribution_uploader_mode.lower()
        return {
            "platform": self.platform,
            "adapter": self.adapter_name,
            "profile_initialized": initialized,
            "auth_status": "manual_profile_ready" if initialized else "manual_login_required",
            "uploader_mode": mode,
            "notes": (
                "Persistent local Playwright profile detected. Manual confirmation is still required if 2FA/CAPTCHA or final publish button appears."
                if initialized
                else f"Run local profile login setup to authenticate {self.platform.title()} manually in Chromium. No passwords are stored by this app."
            ),
        }

    async def upload(
        self,
        video_path: Path,
        title: str,
        description: str,
    ) -> UploadResult:
        if not video_path.exists():
            return UploadResult(
                platform=self.platform,
                status="failed",
                confirmed=False,
                message=f"Final video file missing: {video_path.name}",
                requires_manual_action=False,
            )

        mode = self.settings.distribution_uploader_mode.lower().strip()
        if mode != "playwright":
            # Simulation mode NEVER falsely reports published!
            return UploadResult(
                platform=self.platform,
                status="manual_confirmation_required",
                confirmed=False,
                platform_post_id=None,
                message=(
                    f"[{self.adapter_name} simulation] Approved video '{title}' prepared for {self.platform.title()}. "
                    "Not published automatically — enable DISTRIBUTION_UPLOADER_MODE=playwright with a manually authenticated browser profile or upload manually."
                ),
                requires_manual_action=True,
            )

        return await self._upload_with_playwright(video_path, title, description)

    async def _upload_with_playwright(
        self,
        video_path: Path,
        title: str,
        description: str,
    ) -> UploadResult:
        """
        Launch a local persistent Playwright Chromium profile without any fingerprint spoofing,
        CAPTCHA solving, or 2FA bypass. If authentication or manual publish confirmation is needed,
        returns `manual_confirmation_required` or `login_required` honestly.
        """
        try:
            from playwright.async_api import async_playwright  # type: ignore
        except ImportError:
            return UploadResult(
                platform=self.platform,
                status="manual_confirmation_required",
                confirmed=False,
                message=(
                    "Playwright is not installed in the backend environment. "
                    "Install playwright (`pip install playwright && playwright install chromium`) or upload manually."
                ),
                requires_manual_action=True,
            )

        if not self.is_profile_initialized():
            return UploadResult(
                platform=self.platform,
                status="login_required",
                confirmed=False,
                message=(
                    f"Persistent browser profile for {self.platform.title()} is not yet signed in. "
                    "Authenticate manually in the local profile first; never store passwords in code."
                ),
                requires_manual_action=True,
            )

        try:
            async with async_playwright() as p:
                context = await p.chromium.launch_persistent_context(
                    user_data_dir=str(self._profile_dir()),
                    headless=self.settings.distribution_headless,
                )
                page = context.pages[0] if context.pages else await context.new_page()
                await page.goto(self.upload_url, wait_until="domcontentloaded", timeout=30000)
                result = await self._prepare_platform_upload(page, video_path, title, description)
                await context.close()
                return result
        except Exception as exc:
            return UploadResult(
                platform=self.platform,
                status="manual_confirmation_required",
                confirmed=False,
                message=f"{self.adapter_name} browser workflow paused ({type(exc).__name__}): manual upload fallback required.",
                requires_manual_action=True,
            )

    @abstractmethod
    async def _prepare_platform_upload(
        self,
        page: Any,
        video_path: Path,
        title: str,
        description: str,
    ) -> UploadResult:
        ...
