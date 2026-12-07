from __future__ import annotations

from pathlib import Path
from typing import Any

from app.services.uploaders.base import BaseUploader, UploadResult


class TikTokUploader(BaseUploader):
    platform = "tiktok"
    adapter_name = "TikTokUploader"
    upload_url = "https://www.tiktok.com/tiktokstudio/upload"

    async def _prepare_platform_upload(
        self,
        page: Any,
        video_path: Path,
        title: str,
        description: str,
    ) -> UploadResult:
        if "login" in page.url.lower():
            return UploadResult(
                platform=self.platform,
                status="login_required",
                confirmed=False,
                message="TikTok Studio redirected to login. Sign in manually in the persistent browser profile.",
                requires_manual_action=True,
            )
        return UploadResult(
            platform=self.platform,
            status="manual_confirmation_required",
            confirmed=False,
            message=f"TikTok Studio opened for '{title}'. Complete file confirmation and publish manually to respect platform protections.",
            requires_manual_action=True,
        )


class YouTubeUploader(BaseUploader):
    platform = "youtube"
    adapter_name = "YouTubeUploader"
    upload_url = "https://studio.youtube.com/"

    async def _prepare_platform_upload(
        self,
        page: Any,
        video_path: Path,
        title: str,
        description: str,
    ) -> UploadResult:
        if "accounts.google.com" in page.url.lower():
            return UploadResult(
                platform=self.platform,
                status="login_required",
                confirmed=False,
                message="YouTube Studio requires manual Google sign-in in the local persistent profile (or configure official YouTube Data API v3 OAuth).",
                requires_manual_action=True,
            )
        return UploadResult(
            platform=self.platform,
            status="manual_confirmation_required",
            confirmed=False,
            message=f"YouTube Studio opened for '{title}'. Confirm video metadata and publish manually.",
            requires_manual_action=True,
        )


class InstagramUploader(BaseUploader):
    platform = "instagram"
    adapter_name = "InstagramUploader"
    upload_url = "https://www.instagram.com/"

    async def _prepare_platform_upload(
        self,
        page: Any,
        video_path: Path,
        title: str,
        description: str,
    ) -> UploadResult:
        if "login" in page.url.lower():
            return UploadResult(
                platform=self.platform,
                status="login_required",
                confirmed=False,
                message="Instagram requires manual login in the persistent profile (or official Meta Graph API credentials).",
                requires_manual_action=True,
            )
        return UploadResult(
            platform=self.platform,
            status="manual_confirmation_required",
            confirmed=False,
            message=f"Instagram web opened for '{title}'. Final Reel upload requires manual confirmation.",
            requires_manual_action=True,
        )


class FacebookUploader(BaseUploader):
    platform = "facebook"
    adapter_name = "FacebookUploader"
    upload_url = "https://business.facebook.com/latest/composer"

    async def _prepare_platform_upload(
        self,
        page: Any,
        video_path: Path,
        title: str,
        description: str,
    ) -> UploadResult:
        if "login" in page.url.lower():
            return UploadResult(
                platform=self.platform,
                status="login_required",
                confirmed=False,
                message="Meta Business Suite requires manual sign-in in the local persistent profile.",
                requires_manual_action=True,
            )
        return UploadResult(
            platform=self.platform,
            status="manual_confirmation_required",
            confirmed=False,
            message=f"Meta Business Suite opened for '{title}'. Complete final post confirmation manually.",
            requires_manual_action=True,
        )


UPLOADER_REGISTRY: dict[str, type[BaseUploader]] = {
    "tiktok": TikTokUploader,
    "youtube": YouTubeUploader,
    "instagram": InstagramUploader,
    "facebook": FacebookUploader,
}


def get_uploader(platform: str) -> BaseUploader:
    cls = UPLOADER_REGISTRY.get(platform.lower())
    if cls is None:
        raise ValueError(f"Unsupported distribution platform: {platform}")
    return cls()


def list_all_account_statuses() -> list[dict[str, Any]]:
    return [cls().account_status() for cls in UPLOADER_REGISTRY.values()]
