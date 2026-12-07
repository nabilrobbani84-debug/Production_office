#!/usr/bin/env python3
"""
Local Persistent Browser Profile Setup Helper (Playwright, Apache-2.0)

Opens a visible local Chromium window backed by a persistent profile inside:
  storage/browser_profiles/<platform>/

Authenticate manually inside the browser window and close it when signed in.
- Never stores passwords in source code or databases.
- Never bypasses CAPTCHA, 2FA, or rate limits.
- Never uses fingerprint spoofing.
- Browser profile folders are git-ignored and NEVER exposed through the FastAPI API.
"""
from __future__ import annotations

import argparse
import asyncio
import sys
from pathlib import Path

PLATFORMS = {
    "youtube": "https://studio.youtube.com/",
    "tiktok": "https://www.tiktok.com/tiktokstudio/upload",
    "instagram": "https://www.instagram.com/",
    "facebook": "https://business.facebook.com/latest/composer",
}


async def launch_profile(platform: str) -> None:
    try:
        from playwright.async_api import async_playwright  # type: ignore
    except ImportError:
        print(
            "Playwright is not installed. Run:\n"
            "  uv pip install playwright\n"
            "  playwright install chromium",
            file=sys.stderr,
        )
        sys.exit(1)

    repo_root = Path(__file__).resolve().parents[3]
    profile_dir = repo_root / "storage" / "browser_profiles" / platform
    profile_dir.mkdir(parents=True, exist_ok=True)

    url = PLATFORMS[platform]
    print(f"Opening persistent profile for {platform.title()} -> {url}")
    print(f"Profile storage (local only, git-ignored): {profile_dir}")
    print("Sign in manually inside the Chromium window, then close the browser window to save session.")

    async with async_playwright() as p:
        context = await p.chromium.launch_persistent_context(
            user_data_dir=str(profile_dir),
            headless=False,
        )
        page = context.pages[0] if context.pages else await context.new_page()
        await page.goto(url, wait_until="domcontentloaded")
        try:
            await page.wait_for_event("close", timeout=0)
        except Exception:
            pass
        await context.close()
    print(f"Saved local persistent profile for {platform.title()}.")


def main() -> None:
    parser = argparse.ArgumentParser(description="Authenticate a local persistent Playwright browser profile.")
    parser.add_argument("platform", choices=sorted(PLATFORMS.keys()), help="Target social platform")
    args = parser.parse_args()
    asyncio.run(launch_profile(args.platform))


if __name__ == "__main__":
    main()
