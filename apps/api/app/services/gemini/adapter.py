from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Any

import httpx

from app.core.config import get_settings


class PlanningProvider(ABC):
    @abstractmethod
    async def create_plan_and_script(
        self,
        title: str,
        description: str,
        target_platforms: list[str],
        duration_seconds: int,
        aspect_ratio: str,
        existing_script: str = "",
    ) -> dict[str, Any]:
        ...


class LocalDeterministicPlanningAdapter(PlanningProvider):
    """Deterministic zero-cost local planning and script adapter used when Gemini is not configured."""

    async def create_plan_and_script(
        self,
        title: str,
        description: str,
        target_platforms: list[str],
        duration_seconds: int,
        aspect_ratio: str,
        existing_script: str = "",
    ) -> dict[str, Any]:
        clean_title = title.strip()
        clean_desc = description.strip() or f"Automated visual story exploring {clean_title}."
        platforms_label = ", ".join(target_platforms) if target_platforms else "youtube"

        if existing_script.strip():
            script = existing_script.strip()
        else:
            script = (
                f"Welcome to Virtual AI Production Office. "
                f"Today we spotlight {clean_title}. "
                f"{clean_desc} "
                f"Crafted for {platforms_label} in {aspect_ratio} format, "
                f"built locally with full quality assurance and human approval."
            )

        visual_prompt = (
            f"Cinematic {aspect_ratio} visual sequence for '{clean_title}'. "
            f"{clean_desc} Crisp composition, smooth motion, atmospheric studio lighting."
        )

        return {
            "provider": "local_deterministic",
            "model": "deterministic-local-v1",
            "plan": {
                "hook": f"Opening visual hook introducing {clean_title}",
                "pacing": f"{duration_seconds}s tight cadence for {platforms_label}",
                "aspect_ratio": aspect_ratio,
                "shots": [
                    {"index": 1, "beat": "Hook", "duration_ratio": 0.25},
                    {"index": 2, "beat": "Core narrative", "duration_ratio": 0.5},
                    {"index": 3, "beat": "Closing call-to-action", "duration_ratio": 0.25},
                ],
            },
            "visual_prompt": visual_prompt,
            "script": script,
        }


class GeminiPlanningAdapter(PlanningProvider):
    """Configurable Gemini planning adapter. Never silently substitutes another paid API."""

    def __init__(self, api_key: str, model: str, base_url: str) -> None:
        self.api_key = api_key
        self.model = model
        self.base_url = base_url.rstrip("/")

    async def create_plan_and_script(
        self,
        title: str,
        description: str,
        target_platforms: list[str],
        duration_seconds: int,
        aspect_ratio: str,
        existing_script: str = "",
    ) -> dict[str, Any]:
        fallback = LocalDeterministicPlanningAdapter()
        if not self.api_key or not self.model:
            return await fallback.create_plan_and_script(
                title, description, target_platforms, duration_seconds, aspect_ratio, existing_script
            )

        url = f"{self.base_url}/models/{self.model}:generateContent"
        prompt = (
            f"Write a concise {duration_seconds}-second spoken video narration script "
            f"(plain spoken sentences only, no stage directions) for '{title}'. "
            f"Context: {description}. Target platforms: {', '.join(target_platforms)}. "
            f"Aspect ratio: {aspect_ratio}."
        )
        if existing_script.strip():
            prompt += f" Refine this existing draft without changing its intent: {existing_script.strip()}"

        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                resp = await client.post(
                    url,
                    params={"key": self.api_key},
                    json={"contents": [{"parts": [{"text": prompt}]}]},
                )
                resp.raise_for_status()
                data = resp.json()
                candidates = data.get("candidates", [])
                text = (
                    candidates[0]["content"]["parts"][0]["text"].strip()
                    if candidates
                    else ""
                )
                if not text:
                    raise ValueError("Empty Gemini response")
                return {
                    "provider": "gemini_api",
                    "model": self.model,
                    "plan": {
                        "hook": f"AI-planned opening for {title}",
                        "pacing": f"{duration_seconds}s for {', '.join(target_platforms)}",
                        "aspect_ratio": aspect_ratio,
                    },
                    "visual_prompt": f"{title}: {description or text[:180]}",
                    "script": text,
                }
        except Exception as exc:
            result = await fallback.create_plan_and_script(
                title, description, target_platforms, duration_seconds, aspect_ratio, existing_script
            )
            result["fallback_reason"] = f"Gemini adapter unavailable ({type(exc).__name__}); used deterministic local adapter."
            return result


def get_planning_provider() -> PlanningProvider:
    settings = get_settings()
    if settings.gemini_provider == "local" or not settings.gemini_api_key:
        return LocalDeterministicPlanningAdapter()
    return GeminiPlanningAdapter(
        api_key=settings.gemini_api_key,
        model=settings.gemini_model,
        base_url=settings.gemini_api_base_url,
    )
