from __future__ import annotations

import json
import re
import time
from datetime import datetime, timezone
from typing import Any

import httpx
from sqlalchemy.orm import Session

from app.models.entities import utcnow
from app.models.growth_entities import (
    AgentTask,
    AudienceInsight,
    CompetitorAnalysis,
    ContentProject,
    FactCheck,
    ModelUsageLog,
    TrendReport,
)

# Short-TTL in-memory cache to avoid hammering public feeds
_TREND_CACHE: dict[str, tuple[float, list[dict[str, Any]]]] = {}
_CACHE_TTL_SECONDS = 300.0

SENSITIVE_ATTRIBUTE_TERMS = {
    "religion",
    "agama",
    "race",
    "ethnicity",
    "ras",
    "suku",
    "political",
    "politik",
    "medical",
    "health condition",
    "penyakit",
    "sexual orientation",
}


def _log_agent_activity(
    db: Session,
    agent_id: str,
    task_type: str,
    project_id: str | None = None,
    input_ref: str | None = None,
    output_ref: str | None = None,
    input_tokens: int = 180,
    output_tokens: int = 240,
) -> AgentTask:
    task = AgentTask(
        agent_id=agent_id,
        project_id=project_id,
        task_type=task_type,
        task_status="completed",
        input_reference=input_ref,
        output_reference=output_ref,
        completed_at=utcnow(),
    )
    db.add(task)
    db.flush()
    db.add(
        ModelUsageLog(
            agent_id=agent_id,
            provider="local_deterministic",
            model="growth-intel-v1",
            input_tokens=input_tokens,
            output_tokens=output_tokens,
            estimated_cost=0.0,
            task_id=task.id,
        )
    )
    return task


def _fetch_public_hn_signals(query: str, max_results: int = 4, allow_network: bool = True) -> tuple[list[dict[str, Any]], bool]:
    """
    Fetch real public technology/creator discussion signals from the public Hacker News Algolia API.
    Returns (signals, is_incomplete). Never fabricates numbers or URLs when offline or unreachable.
    """
    cache_key = f"{query.strip().lower()}::{max_results}"
    now = time.monotonic()
    cached = _TREND_CACHE.get(cache_key)
    if cached and (now - cached[0]) < _CACHE_TTL_SECONDS:
        return cached[1], False

    if not allow_network:
        return [], True

    url = "https://hn.algolia.com/api/v1/search"
    params = {"query": query, "tags": "story", "hitsPerPage": max_results}
    last_err: str | None = None
    for attempt in range(2):
        try:
            with httpx.Client(timeout=5.0) as client:
                resp = client.get(url, params=params)
                resp.raise_for_status()
                payload = resp.json()
                hits = payload.get("hits", [])
                signals: list[dict[str, Any]] = []
                for hit in hits:
                    title = (hit.get("title") or "").strip()
                    if not title:
                        continue
                    story_url = hit.get("url") or f"https://news.ycombinator.com/item?id={hit.get('objectID', '')}"
                    signals.append(
                        {
                            "title": title,
                            "source_name": "Hacker News Public API (Algolia)",
                            "source_url": story_url,
                            "source_date": hit.get("created_at"),
                            "points": hit.get("points"),
                            "num_comments": hit.get("num_comments"),
                        }
                    )
                if signals:
                    _TREND_CACHE[cache_key] = (now, signals)
                return signals, len(signals) == 0
        except Exception as exc:
            last_err = str(exc)
            if attempt == 0:
                time.sleep(0.25)

    return [{"error": last_err or "network_unavailable"}], True


def scan_trends(
    db: Session,
    niche: str,
    platform: str = "youtube",
    region: str = "ID",
    seed_topics: list[str] | None = None,
    allow_network: bool = True,
) -> list[TrendReport]:
    """
    Scan real authorized public signals for a niche.
    - Deduplicates by topic + platform + source_url.
    - Preserves provenance (source_name, source_url, source_date, observed_at).
    - If live public feed is unavailable, honestly marks is_incomplete=1 with conservative confidence
      and zero fabricated engagement metrics.
    """
    niche_clean = niche.strip() or "AI & Content Creation"
    signals, is_incomplete = _fetch_public_hn_signals(niche_clean, max_results=4, allow_network=allow_network)
    created: list[TrendReport] = []

    valid_signals = [s for s in signals if "title" in s]
    if valid_signals:
        for sig in valid_signals:
            topic = sig["title"][:200]
            source_url = sig["source_url"]
            existing = (
                db.query(TrendReport)
                .filter(
                    TrendReport.topic == topic,
                    TrendReport.platform == platform,
                    TrendReport.source_url == source_url,
                )
                .first()
            )
            if existing:
                created.append(existing)
                continue

            points = sig.get("points")
            comments = sig.get("num_comments")
            direction = "rising" if (points or 0) >= 50 or (comments or 0) >= 20 else "emerging"
            confidence = round(min(0.88, 0.58 + (0.05 if points else 0.0) + (0.05 if comments else 0.0)), 2)

            report_payload = {
                "data_label": "observed_public_signal",
                "observed_points": points,
                "observed_comments": comments,
                "relevance_note": f"Sinyal publik relevan untuk niche '{niche_clean}' di {platform} ({region}).",
                "missing_data": [
                    "Platform-specific search volume requires authorized YouTube/TikTok API credentials."
                ],
                "ai_recommendation": f"Angkat sudut edukatif atau studi kasus praktis dari topik '{topic}' untuk audiens {region}.",
            }
            row = TrendReport(
                topic=topic,
                niche=niche_clean,
                platform=platform,
                region=region,
                source_name=sig["source_name"],
                source_url=source_url,
                source_date=sig.get("source_date"),
                observed_at=utcnow(),
                trend_direction=direction,
                confidence=confidence,
                is_incomplete=0,
                report_data=json.dumps(report_payload),
            )
            db.add(row)
            created.append(row)
    else:
        # Honest incomplete fallback — zero fabricated stats or fake URLs
        fallback_topics = [t.strip() for t in (seed_topics or []) if t.strip()]
        if not fallback_topics:
            fallback_topics = [f"{niche_clean} — Manual Signal Check Required"]
        err_note = signals[0].get("error") if signals and "error" in signals[0] else "external_feed_unavailable"
        for topic in fallback_topics:
            row = TrendReport(
                topic=topic[:200],
                niche=niche_clean,
                platform=platform,
                region=region,
                source_name="incomplete_offline_fallback",
                source_url="",
                source_date=None,
                observed_at=utcnow(),
                trend_direction="unknown",
                confidence=0.25,
                is_incomplete=1,
                report_data=json.dumps(
                    {
                        "data_label": "incomplete_evidence",
                        "reason": err_note,
                        "observed_points": None,
                        "observed_comments": None,
                        "missing_data": [
                            "Live external trend feed was unreachable or disabled.",
                            "No view counts, search volumes, or virality metrics were fabricated.",
                        ],
                        "ai_recommendation": "Verifikasi tren secara manual atau sambungkan kredensial API resmi sebelum menetapkan prioritas tinggi.",
                    }
                ),
            )
            db.add(row)
            created.append(row)

    _log_agent_activity(
        db,
        agent_id="trend-scout",
        task_type="trend_scan",
        input_ref=f"niche={niche_clean},platform={platform},region={region}",
        output_ref=f"reports={len(created)},incomplete={int(is_incomplete)}",
    )
    db.commit()
    for row in created:
        db.refresh(row)
    return created


def analyze_audience(
    db: Session,
    segment: str,
    niche: str,
    observed_questions: list[str] | None = None,
    pain_points: list[str] | None = None,
    source_reference: str = "operator_input",
) -> AudienceInsight:
    """
    Build a structured Audience Intelligence profile without inferring sensitive personal attributes.
    """
    questions = [q.strip() for q in (observed_questions or []) if q.strip()]
    pains = [p.strip() for p in (pain_points or []) if p.strip()]

    # Privacy guard: strip any sensitive personal attribute inferences
    sanitized_questions = [
        q for q in questions if not any(term in q.lower() for term in SENSITIVE_ATTRIBUTE_TERMS)
    ]
    sanitized_pains = [
        p for p in pains if not any(term in p.lower() for term in SENSITIVE_ATTRIBUTE_TERMS)
    ]

    primary_problem = (
        sanitized_pains[0]
        if sanitized_pains
        else f"Kesulitan menemukan panduan {niche} yang ringkas, faktual, dan langsung bisa dipraktikkan."
    )
    primary_need = (
        f"Menjawab pertanyaan nyata audiens ({sanitized_questions[0]}) dengan contoh konkret dan langkah terukur."
        if sanitized_questions
        else f"Penjelasan visual langkah-demi-langkah seputar {niche} tanpa jargon berlebihan."
    )

    has_real_inputs = bool(sanitized_questions or sanitized_pains)
    confidence = 0.78 if has_real_inputs else 0.48
    profile = {
        "data_label": "evidence_backed_analysis" if has_real_inputs else "baseline_hypothesis",
        "segment": segment,
        "niche": niche,
        "core_interests": [niche, f"Praktik terbaik {niche}", "Studi kasus & hasil terukur"],
        "pain_points": sanitized_pains or [primary_problem],
        "recurring_questions": sanitized_questions,
        "preferred_formats": ["Short-form tutorial 30–60s", "Breakdown studi kasus 6–10m"],
        "privacy_compliance": "No sensitive personal attributes inferred or stored.",
        "missing_information": [] if has_real_inputs else ["Belum ada data komentar/pertanyaan audiens yang diimpor."],
    }

    row = AudienceInsight(
        segment=segment.strip() or "General Creators",
        interest=niche.strip() or "Technology & Media",
        audience_problem=primary_problem,
        content_need=primary_need,
        source_reference=source_reference,
        confidence=confidence,
        profile_json=json.dumps(profile),
    )
    db.add(row)
    _log_agent_activity(
        db,
        agent_id="audience-intel",
        task_type="audience_analysis",
        input_ref=f"segment={segment},niche={niche}",
        output_ref=row.id,
    )
    db.commit()
    db.refresh(row)
    return row


def analyze_competitor(
    db: Session,
    channel_name: str,
    platform: str,
    topic: str,
    observed_metrics: dict[str, Any] | None = None,
    notes: str = "",
) -> CompetitorAnalysis:
    """
    Record an honest competitor observation and identify content gaps without inventing unavailable metrics.
    """
    metrics = observed_metrics or {}
    clean_metrics = {
        "data_label": "operator_supplied_observation" if metrics else "metrics_unavailable",
        "observed_values": metrics,
        "notes": notes,
    }
    gap = (
        f"Kompetitor '{channel_name}' membahas '{topic}', namun masih terbuka celah untuk sudut pandang "
        "eksperimen terukur, breakdown visual lebih cepat di 30 detik pertama, dan langkah praktis untuk audiens lokal."
    )
    if notes.strip():
        gap = f"{gap} Catatan observasi: {notes.strip()}"

    row = CompetitorAnalysis(
        channel_name=channel_name.strip(),
        platform=platform.strip().lower() or "youtube",
        topic=topic.strip(),
        observed_metrics=json.dumps(clean_metrics),
        content_gap=gap,
    )
    db.add(row)
    _log_agent_activity(
        db,
        agent_id="trend-scout",
        task_type="competitor_analysis",
        input_ref=f"channel={channel_name},topic={topic}",
        output_ref=row.id,
    )
    db.commit()
    db.refresh(row)
    return row


def fact_check_project_claims(
    db: Session,
    project: ContentProject,
    claims: list[dict[str, Any]],
) -> list[FactCheck]:
    """
    Verify claims strictly against supplied sources.
    - Never fabricates citations or URLs.
    - Explicitly flags unsupported claims as 'unverified' with low confidence and clear guidance.
    """
    results: list[FactCheck] = []
    url_pattern = re.compile(r"^https?://[^\s]+$", re.IGNORECASE)

    for item in claims:
        claim_text = str(item.get("claim", "")).strip()
        if not claim_text:
            continue
        source_url = (item.get("source_url") or "").strip() or None
        source_date = (item.get("source_date") or "").strip() or None
        supporting_excerpt = (item.get("supporting_excerpt") or "").strip()

        has_valid_url = bool(source_url and url_pattern.match(source_url))
        if has_valid_url and supporting_excerpt:
            status = "verified"
            confidence = 0.85
            notes = (
                "Klaim didukung tautan sumber valid dan kutipan verifikasi yang disediakan. "
                "Pastikan konteks tanggal publikasi masih relevan."
            )
        elif has_valid_url:
            status = "partially_verified"
            confidence = 0.55
            notes = (
                "Tautan sumber valid disediakan, namun kutipan pendukung langsung belum dilampirkan. "
                "Tinjau sumber secara manual sebelum skrip final."
            )
        else:
            status = "unverified"
            confidence = 0.2
            notes = (
                "TIDAK TERVERIFIKASI: Tidak ada sumber primer valid yang dilampirkan. "
                "Jangan sajikan sebagai fakta pasti tanpa sumber; ubah menjadi opini/hipotesis atau tambahkan rujukan resmi."
            )
            source_url = None

        row = FactCheck(
            project_id=project.id,
            claim=claim_text,
            source_url=source_url,
            source_date=source_date,
            verification_status=status,
            confidence=confidence,
            notes=notes,
        )
        db.add(row)
        results.append(row)

    if any(r.verification_status == "unverified" for r in results):
        project.status = "fact_check_needs_sources"
    elif results:
        project.status = "fact_checked"
    project.updated_at = utcnow()

    _log_agent_activity(
        db,
        agent_id="fact-checker",
        task_type="fact_check",
        project_id=project.id,
        input_ref=f"claims={len(claims)}",
        output_ref=f"verified={sum(1 for r in results if r.verification_status == 'verified')},unverified={sum(1 for r in results if r.verification_status == 'unverified')}",
    )
    db.commit()
    for r in results:
        db.refresh(r)
    return results
