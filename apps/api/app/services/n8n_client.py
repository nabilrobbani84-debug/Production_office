from __future__ import annotations

from typing import Any

import httpx

from app.core.config import get_settings


class N8NWebhookClient:
    """Dispatches authenticated server-to-server webhooks to local self-hosted n8n."""

    def __init__(self) -> None:
        self.settings = get_settings()

    async def trigger(self, webhook_path: str, payload: dict[str, Any]) -> dict[str, Any]:
        url = f"{self.settings.n8n_base_url.rstrip('/')}/{webhook_path.lstrip('/')}"
        headers = {
            "Content-Type": "application/json",
            "X-Webhook-Secret": self.settings.n8n_webhook_secret,
        }
        try:
            async with httpx.AsyncClient(timeout=4.0) as client:
                resp = await client.post(url, json=payload, headers=headers)
                return {
                    "dispatched": resp.status_code < 400,
                    "status_code": resp.status_code,
                    "n8n_reachable": True,
                    "detail": resp.text[:200] if resp.text else "ok",
                }
        except Exception as exc:
            return {
                "dispatched": False,
                "status_code": None,
                "n8n_reachable": False,
                "detail": f"n8n webhook unreachable ({type(exc).__name__}); local backend pipeline remains authoritative.",
            }

    async def check_health(self) -> bool:
        url = f"{self.settings.n8n_base_url.rstrip('/')}/healthz"
        try:
            async with httpx.AsyncClient(timeout=2.0) as client:
                resp = await client.get(url)
                return resp.status_code < 500
        except Exception:
            return False


n8n_client = N8NWebhookClient()
